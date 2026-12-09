/* =========================================================
   FUORI GIRI BIKERS — CLOUDFLARE WORKER API v93
   Binding KV richiesto: FGB_STATE
   Secret/Env richiesto: ADMIN_KEY
   ========================================================= */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Admin-Key"
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS
    }
  });
}

async function getState(env) {
  const raw = await env.FGB_STATE.get("club_state_v93");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

async function saveState(env, stateObj) {
  await env.FGB_STATE.put("club_state_v93", JSON.stringify(stateObj));
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      // GET /api/state (o /state)
      if ((path === "/api/state" || path === "/state") && request.method === "GET") {
        const state = await getState(env);
        return jsonResponse(state || {});
      }

      // PUT /api/state (o /state) — Protetto da X-Admin-Key
      if ((path === "/api/state" || path === "/state") && request.method === "PUT") {
        const providedKey = request.headers.get("X-Admin-Key") || "";
        if (!env.ADMIN_KEY || providedKey !== env.ADMIN_KEY) {
          return jsonResponse({ error: "Unauthorized: X-Admin-Key non valida" }, 401);
        }
        const incoming = await request.json();
        if (!incoming || typeof incoming !== "object") {
          return jsonResponse({ error: "Payload non valido" }, 400);
        }

        // Sincronizza automaticamente eventuali passi dei fotografi attivi
        if (Array.isArray(incoming.photographers) && incoming.poll && Array.isArray(incoming.poll.options)) {
          for (const ph of incoming.photographers) {
            if (!ph.active || !ph.passName) continue;
            const exists = incoming.poll.options.some(
              (o) => o.label.toLowerCase().trim() === ph.passName.toLowerCase().trim()
            );
            if (!exists) {
              incoming.poll.options.push({
                id: "opt-auto-" + ph.id,
                label: ph.passName,
                km: "Spot Fotografo",
                mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ph.passName)}`,
                votes: 0,
                voters: [],
                autoAddedByPhotographer: true
              });
            }
          }
        }

        await saveState(env, incoming);
        return jsonResponse({ ok: true, updatedAt: new Date().toISOString() });
      }

      // POST /api/vote — Votazione sondaggio o proposte itinerario
      if ((path === "/api/vote" || path === "/vote") && request.method === "POST") {
        const body = await request.json();
        const state = await getState(env);
        if (!state || !state.poll) return jsonResponse({ error: "Stato non inizializzato" }, 404);

        if (body.type === "sunday" && body.optionId && body.voter) {
          for (const opt of state.poll.options || []) {
            opt.voters = opt.voters || [];
            if (opt.voters.includes(body.voter)) {
              opt.voters = opt.voters.filter((v) => v !== body.voter);
              opt.votes = Math.max(0, (opt.votes || 1) - 1);
            }
          }
          const target = (state.poll.options || []).find((o) => o.id === body.optionId);
          if (target) {
            target.voters.push(body.voter);
            target.votes = (target.votes || 0) + 1;
          }
        } else if (body.type === "proposal" && body.proposalId) {
          const prop = (state.poll.proposals || []).find((p) => p.id === body.proposalId);
          if (prop) prop.votes = (prop.votes || 0) + 1;
        } else if (body.type === "new_proposal" && body.proposal) {
          state.poll.proposals = state.poll.proposals || [];
          state.poll.proposals.push(body.proposal);
        }

        await saveState(env, state);
        return jsonResponse({ ok: true });
      }

      // POST /api/attendance — Presenze Venerdì, Sabato, Domenica
      if ((path === "/api/attendance" || path === "/attendance") && request.method === "POST") {
        const { day, member } = await request.json();
        if (!["venerdi", "sabato", "domenica"].includes(day) || !member) {
          return jsonResponse({ error: "Parametri non validi" }, 400);
        }
        const state = await getState(env);
        if (!state) return jsonResponse({ error: "Stato non inizializzato" }, 404);
        state.attendance = state.attendance || { venerdi: [], sabato: [], domenica: [] };
        const list = state.attendance[day] || [];
        const idx = list.indexOf(member);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(member);
        state.attendance[day] = list;
        await saveState(env, state);
        return jsonResponse({ ok: true });
      }

      // POST /api/market — Nuovo annuncio in attesa moderazione
      if ((path === "/api/market" || path === "/market") && request.method === "POST") {
        const item = await request.json();
        const state = await getState(env);
        if (!state) return jsonResponse({ error: "Stato non inizializzato" }, 404);
        state.marketItems = state.marketItems || [];
        item.status = "pending";
        state.marketItems.push(item);
        await saveState(env, state);
        return jsonResponse({ ok: true });
      }

      // POST /api/gallery — Nuova foto community in attesa moderazione
      if ((path === "/api/gallery" || path === "/gallery") && request.method === "POST") {
        const item = await request.json();
        const state = await getState(env);
        if (!state) return jsonResponse({ error: "Stato non inizializzato" }, 404);
        state.galleryItems = state.galleryItems || [];
        item.status = "pending";
        state.galleryItems.push(item);
        await saveState(env, state);
        return jsonResponse({ ok: true });
      }

      // POST /api/chat — Messaggio Bacheca Live
      if ((path === "/api/chat" || path === "/chat") && request.method === "POST") {
        const msg = await request.json();
        const state = await getState(env);
        if (!state) return jsonResponse({ error: "Stato non inizializzato" }, 404);
        state.chatMessages = state.chatMessages || [];
        state.chatMessages.push(msg);
        if (state.chatMessages.length > 60) state.chatMessages = state.chatMessages.slice(-60);
        await saveState(env, state);
        return jsonResponse({ ok: true });
      }

      // POST /api/member-request — Richiesta nuova tessera
      if ((path === "/api/member-request" || path === "/member-request") && request.method === "POST") {
        const reqItem = await request.json();
        const state = await getState(env);
        if (!state) return jsonResponse({ error: "Stato non inizializzato" }, 404);
        state.pendingMemberRequests = state.pendingMemberRequests || [];
        state.pendingMemberRequests.push(reqItem);
        await saveState(env, state);
        return jsonResponse({ ok: true });
      }

      return jsonResponse({ error: "Endpoint non trovato" }, 404);
    } catch (err) {
      return jsonResponse({ error: err.message || "Errore interno Worker" }, 500);
    }
  }
};
