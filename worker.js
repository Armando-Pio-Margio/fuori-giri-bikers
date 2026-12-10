const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Admin-Key"
};

const VALID_LEVELS = ["Ospite", "VIP", "FUORIGIRI"];

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS
    }
  });
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return bytes;
}

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

async function hashPassword(password, existingSaltHex = null) {
  const enc = new TextEncoder();
  const saltBytes = existingSaltHex
    ? fromHex(existingSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations: 100000,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  return {
    salt: toHex(saltBytes),
    hash: toHex(derivedBits)
  };
}

async function verifyPassword(password, memberObj) {
  if (!memberObj || !memberObj.passwordHash || !memberObj.passwordSalt) {
    return false;
  }
  const { hash } = await hashPassword(password, memberObj.passwordSalt);
  return timingSafeEqual(hash, memberObj.passwordHash);
}

function sanitizePublicState(stateObj) {
  if (!stateObj || typeof stateObj !== "object") return stateObj;
  const clone = JSON.parse(JSON.stringify(stateObj));

  if (clone.membri && typeof clone.membri === "object") {
    for (const k of Object.keys(clone.membri)) {
      delete clone.membri[k].password;
      delete clone.membri[k].passwordHash;
      delete clone.membri[k].passwordSalt;
    }
  }

  if (Array.isArray(clone.pendingMembers)) {
    clone.pendingMembers = clone.pendingMembers.map((m) => ({
      id: m.id,
      username: m.username,
      nome: m.nome || m.username,
      moto: m.moto || "",
      createdAt: m.createdAt || ""
    }));
  }

  return clone;
}

function sanitizeAdminState(stateObj) {
  if (!stateObj || typeof stateObj !== "object") return stateObj;
  const clone = JSON.parse(JSON.stringify(stateObj));

  // Neppure l'Admin riceve password in chiaro o hash/salt crittografici in lettura;
  // l'Admin imposta/resetta una nuova password tramite campo newPassword dedicato.
  if (clone.membri && typeof clone.membri === "object") {
    for (const k of Object.keys(clone.membri)) {
      const m = clone.membri[k];
      m.hasPassword = Boolean(m.passwordHash && m.passwordSalt);
      delete m.password;
      delete m.passwordHash;
      delete m.passwordSalt;
    }
  }

  if (Array.isArray(clone.pendingMembers)) {
    clone.pendingMembers = clone.pendingMembers.map((m) => {
      const copy = { ...m };
      copy.hasPassword = Boolean(copy.passwordHash && copy.passwordSalt);
      delete copy.password;
      delete copy.passwordHash;
      delete copy.passwordSalt;
      return copy;
    });
  }

  return clone;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const adminKey = request.headers.get("X-Admin-Key") || "";
    const isAdmin = Boolean(env.ADMIN_SECRET && timingSafeEqual(adminKey, env.ADMIN_SECRET));

    // 1. AUTENTICAZIONE & RICHIESTA REGISTRAZIONE
    if (path === "/auth" && request.method === "POST") {
      let body = {};
      try {
        body = await request.json();
      } catch (e) {
        return jsonResponse({ ok: false, error: "JSON non valido" }, 400);
      }

      // Accesso Portale Admin (verifica esclusivamente contro env.ADMIN_SECRET)
      if (body.role === "admin" || adminKey) {
        if (isAdmin) {
          return jsonResponse({ ok: true, role: "admin" });
        }
        return jsonResponse({ ok: false, error: "Password Admin errata" }, 401);
      }

      // Richiesta registrazione nuovo account (resta in pendingMembers finché Admin non approva e assegna livello)
      if (body.role === "register") {
        const username = String(body.username || "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
        const password = String(body.password || "");
        const nome = String(body.nome || username).trim().slice(0, 60);
        const moto = String(body.moto || "").trim().slice(0, 80);

        if (!username || username.length < 3) {
          return jsonResponse({ ok: false, error: "Username non valido (minimo 3 caratteri alfanumerici)" }, 400);
        }
        if (!password || password.length < 6) {
          return jsonResponse({ ok: false, error: "Password troppo corta (minimo 6 caratteri)" }, 400);
        }

        const raw = await env.FGB_KV.get("state");
        const state = raw ? JSON.parse(raw) : { membri: {}, pendingMembers: [] };
        state.membri = state.membri || {};
        state.pendingMembers = state.pendingMembers || [];

        if (state.membri[username]) {
          return jsonResponse({ ok: false, error: "Username già registrato" }, 409);
        }
        if (state.pendingMembers.some((p) => p.username === username)) {
          return jsonResponse({ ok: false, error: "Richiesta già inviata e in attesa di approvazione Admin" }, 409);
        }

        const { salt, hash } = await hashPassword(password);
        // Il livello NON viene mai accettato dal client: resta null fino all'approvazione Admin
        state.pendingMembers.push({
          id: "req_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
          username,
          nome,
          moto,
          passwordHash: hash,
          passwordSalt: salt,
          requestedLevel: null,
          createdAt: new Date().toISOString()
        });

        await env.FGB_KV.put("state", JSON.stringify(state));
        return jsonResponse({
          ok: true,
          message: "Richiesta inviata. L'account sarà attivo dopo l'approvazione e l'assegnazione del livello da parte dell'Admin."
        });
      }

      // Accesso Membro Approvato
      if (body.role === "member") {
        const username = String(body.username || "").trim().toLowerCase();
        const password = String(body.password || "");
        if (!username || !password) {
          return jsonResponse({ ok: false, error: "Credenziali mancanti" }, 400);
        }

        const raw = await env.FGB_KV.get("state");
        const state = raw ? JSON.parse(raw) : { membri: {}, pendingMembers: [] };

        if (Array.isArray(state.pendingMembers) && state.pendingMembers.some((p) => p.username === username)) {
          return jsonResponse({ ok: false, error: "Account in attesa di approvazione Admin" }, 403);
        }

        const member = state.membri && state.membri[username];
        if (!member || member.approved !== true) {
          return jsonResponse({ ok: false, error: "Utente non trovato o non ancora approvato" }, 401);
        }

        const valid = await verifyPassword(password, member);
        if (!valid) {
          return jsonResponse({ ok: false, error: "Password errata" }, 401);
        }

        const safeMember = { ...member };
        delete safeMember.password;
        delete safeMember.passwordHash;
        delete safeMember.passwordSalt;
        safeMember.livello = VALID_LEVELS.includes(safeMember.livello) ? safeMember.livello : "Ospite";

        return jsonResponse({ ok: true, role: "member", member: safeMember });
      }

      return jsonResponse({ ok: false, error: "Richiesta non valida" }, 400);
    }

    // 2. LETTURA STATO CLOUD
    if (path === "/state" && request.method === "GET") {
      const raw = await env.FGB_KV.get("state");
      if (!raw) {
        return jsonResponse({ empty: true });
      }
      const parsed = JSON.parse(raw);
      return jsonResponse(isAdmin ? sanitizeAdminState(parsed) : sanitizePublicState(parsed));
    }

    // 3. SCRITTURA / AGGIORNAMENTO COMPLETO STATO (SOLO ADMIN)
    if (path === "/state" && request.method === "PUT") {
      if (!isAdmin) {
        return jsonResponse({ ok: false, error: "Non autorizzato" }, 401);
      }

      const prevRaw = await env.FGB_KV.get("state");
      const prevState = prevRaw ? JSON.parse(prevRaw) : { membri: {}, pendingMembers: [] };
      const nextState = await request.json();

      // Preserva gli hash/salt esistenti dei membri e applica eventuali nuove password impostate dall'Admin
      nextState.membri = nextState.membri || {};
      for (const uname of Object.keys(nextState.membri)) {
        const incoming = nextState.membri[uname];
        const existing = (prevState.membri && prevState.membri[uname]) || {};
        const pendingMatch = Array.isArray(prevState.pendingMembers)
          ? prevState.pendingMembers.find((p) => p.username === uname)
          : null;

        incoming.username = uname;
        incoming.approved = true;
        incoming.livello = VALID_LEVELS.includes(incoming.livello) ? incoming.livello : "VIP";

        if (incoming.newPassword && String(incoming.newPassword).trim().length >= 4) {
          const { salt, hash } = await hashPassword(String(incoming.newPassword).trim());
          incoming.passwordSalt = salt;
          incoming.passwordHash = hash;
        } else if (existing.passwordHash && existing.passwordSalt) {
          incoming.passwordSalt = existing.passwordSalt;
          incoming.passwordHash = existing.passwordHash;
        } else if (pendingMatch && pendingMatch.passwordHash && pendingMatch.passwordSalt) {
          incoming.passwordSalt = pendingMatch.passwordSalt;
          incoming.passwordHash = pendingMatch.passwordHash;
        }

        delete incoming.newPassword;
        delete incoming.password;
      }

      // Preserva hash/salt per eventuali richieste ancora in pendingMembers
      if (Array.isArray(nextState.pendingMembers)) {
        nextState.pendingMembers = nextState.pendingMembers.map((p) => {
          const prevP = Array.isArray(prevState.pendingMembers)
            ? prevState.pendingMembers.find((x) => x.username === p.username || x.id === p.id)
            : null;
          const clean = { ...p };
          if (prevP) {
            clean.passwordHash = prevP.passwordHash;
            clean.passwordSalt = prevP.passwordSalt;
          }
          delete clean.password;
          return clean;
        });
      }

      await env.FGB_KV.put("state", JSON.stringify(nextState));
      return jsonResponse({ ok: true });
    }

    // 4. AZIONI CONTROLLATE UTENTI / PUBBLICHE (MAI LIVELLI O APPROVAZIONI)
    if (path === "/action" && request.method === "POST") {
      const { type, payload } = await request.json();
      const raw = await env.FGB_KV.get("state");
      const state = raw ? JSON.parse(raw) : {};

      if (type === "vote_poll" && payload && payload.voterId && payload.metaId) {
        state.votiPerUtente = state.votiPerUtente || {};
        state.votiDomenica = state.votiDomenica || {};
        const voterKey = String(payload.voterId).trim().slice(0, 60);
        const prev = state.votiPerUtente[voterKey];
        if (prev && state.votiDomenica[prev] > 0) {
          state.votiDomenica[prev] -= 1;
        }
        state.votiPerUtente[voterKey] = String(payload.metaId);
        state.votiDomenica[payload.metaId] = (state.votiDomenica[payload.metaId] || 0) + 1;
      }

      if (type === "rsvp" && payload && payload.username && payload.dayKey) {
        const uname = String(payload.username).trim().toLowerCase();
        if (state.membri && state.membri[uname] && state.membri[uname].approved) {
          state.presenzeSettimana = state.presenzeSettimana || { venerdi: {}, sabato: {}, domenica: {} };
          state.presenzeSettimana[payload.dayKey] = state.presenzeSettimana[payload.dayKey] || {};
          state.presenzeSettimana[payload.dayKey][uname] = Boolean(payload.val);
        }
      }

      if (type === "mercatino_add" && payload) {
        // Finisce sempre in coda moderazione Admin, mai pubblicato direttamente
        state.mercatinoPending = state.mercatinoPending || [];
        state.mercatinoPending.unshift({
          id: "merc_" + Date.now(),
          titolo: String(payload.titolo || "").slice(0, 100),
          categoria: String(payload.categoria || "Accessori & Ricambi").slice(0, 50),
          prezzo: String(payload.prezzo || "").slice(0, 30),
          descrizione: String(payload.descrizione || "").slice(0, 800),
          contatto: String(payload.contatto || "").slice(0, 80),
          autore: String(payload.autore || "Membro").slice(0, 50),
          foto: payload.foto || "",
          createdAt: new Date().toISOString()
        });
      }

      if (type === "proposal_add" && payload) {
        state.proposteGiri = state.proposteGiri || [];
        state.proposteGiri.unshift({
          titolo: String(payload.titolo || "").slice(0, 120),
          autore: String(payload.autore || "Rider").slice(0, 50),
          note: String(payload.note || "").slice(0, 500),
          voti: 1,
          createdAt: new Date().toISOString()
        });
      }

      if (type === "profile_update" && payload && payload.username && payload.password) {
        const uname = String(payload.username).trim().toLowerCase();
        const member = state.membri && state.membri[uname];
        if (member && member.approved && (await verifyPassword(String(payload.password), member))) {
          // L'utente può aggiornare SOLO i dati della propria moto, MAI livello o stato approvazione
          member.moto = String(payload.moto ?? member.moto ?? "").slice(0, 80);
          member.motoAnno = String(payload.motoAnno ?? member.motoAnno ?? "").slice(0, 20);
          member.motoGomme = String(payload.motoGomme ?? member.motoGomme ?? "").slice(0, 80);
          member.motoPressioni = String(payload.motoPressioni ?? member.motoPressioni ?? "").slice(0, 40);
          member.kmAttuali = String(payload.kmAttuali ?? member.kmAttuali ?? "").slice(0, 30);
          member.scadenzaAssicurazione = String(payload.scadenzaAssicurazione ?? member.scadenzaAssicurazione ?? "").slice(0, 20);
          member.scadenzaRevisione = String(payload.scadenzaRevisione ?? member.scadenzaRevisione ?? "").slice(0, 20);
        } else {
          return jsonResponse({ ok: false, error: "Autenticazione membro non valida" }, 401);
        }
      }

      await env.FGB_KV.put("state", JSON.stringify(state));
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ ok: false, error: "Endpoint non trovato" }, 404);
  }
};
