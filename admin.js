let adminState = JSON.parse(JSON.stringify(window.FGB_DATA));
let adminKey = sessionStorage.getItem("fgb_admin_key") || "";

document.getElementById("adminAuthBtn").onclick = async () => {
  const key = document.getElementById("adminKeyInput").value.trim();
  const status = document.getElementById("adminAuthStatus");
  if (!key) return;
  status.textContent = "Verifica chiave su Cloudflare Worker...";
  try {
    const res = await fetch(`${adminState.apiBase}/auth`, {
      method: "POST",
      headers: { "X-Admin-Key": key }
    });
    if (res.ok) {
      adminKey = key;
      sessionStorage.setItem("fgb_admin_key", key);
      status.textContent = "Accesso Direzione Gara autorizzato ✅";
      await loadAdminState();
    } else {
      status.textContent = "Chiave non valida ❌";
    }
  } catch (e) {
    status.textContent = "Errore di rete Worker (modalità locale attiva).";
    adminKey = key;
    await loadAdminState();
  }
};

async function loadAdminState() {
  try {
    const res = await fetch(`${adminState.apiBase}/state`, { cache: "no-store" });
    if (res.ok) {
      const remote = await res.json();
      if (remote && typeof remote === "object") adminState = { ...adminState, ...remote };
    }
  } catch (e) {}
  document.getElementById("adminAuthBox").classList.add("hidden");
  document.getElementById("adminControls").classList.remove("hidden");
  document.getElementById("fixedSaveBar").classList.remove("hidden");
  renderAdminForms();
}

function renderAdminForms() {
  document.getElementById("admPitBoard").value = adminState.pitBoard || "";
  document.getElementById("admSponsorEmail").value = adminState.channels?.sponsorEmail || "";

  document.getElementById("admStatsInputs").innerHTML = adminState.stats.map((s, i) => `
    <div style="display:flex; gap:6px;">
      <input type="text" value="${s.label}" onchange="adminState.stats[${i}].label=this.value" />
      <input type="text" value="${s.value}" onchange="adminState.stats[${i}].value=this.value" style="max-width:110px;" />
    </div>
  `).join("");

  document.getElementById("admSponsorsEditor").innerHTML = adminState.sponsors.map((sp, i) => `
    <div style="border:1px solid rgba(255,255,255,0.1); padding:10px; border-radius:10px;">
      <strong>${sp.name}</strong>
      <label class="field-label">Vantaggio VIP:</label>
      <input type="text" value="${sp.benefitsByLevel.vip || ''}" onchange="adminState.sponsors[${i}].benefitsByLevel.vip=this.value; updateSmartChecklist();" />
      <label class="field-label">Vantaggio FUORIGIRI:</label>
      <input type="text" value="${sp.benefitsByLevel.fuorigiri || ''}" onchange="adminState.sponsors[${i}].benefitsByLevel.fuorigiri=this.value; updateSmartChecklist();" />
    </div>
  `).join("");

  document.getElementById("admPhotographersEditor").innerHTML = adminState.photographers.map((p, i) => `
    <div style="margin-bottom:8px; display:flex; flex-direction:column; gap:4px;">
      <input type="text" value="${p.name}" placeholder="Nome Fotografo" onchange="adminState.photographers[${i}].name=this.value" />
      <input type="text" value="${p.spot}" placeholder="Passo / Curva" onchange="adminState.photographers[${i}].spot=this.value" />
      <input type="text" value="${p.hours}" placeholder="Orario" onchange="adminState.photographers[${i}].hours=this.value" />
    </div>
  `).join("");

  document.getElementById("admNewsEditor").innerHTML = adminState.news.map((n, i) => `
    <div style="margin-bottom:8px; display:flex; flex-direction:column; gap:4px;">
      <input type="text" value="${n.title}" onchange="adminState.news[${i}].title=this.value" />
      <input type="text" value="${n.sourceUrl}" onchange="adminState.news[${i}].sourceUrl=this.value" />
    </div>
  `).join("");

  document.getElementById("admMembersEditor").innerHTML = adminState.members.map((m, i) => `
    <div style="display:flex; gap:6px; margin-bottom:6px;">
      <input type="text" value="${m.name}" onchange="adminState.members[${i}].name=this.value" />
      <input type="text" value="${m.code}" style="max-width:95px;" onchange="adminState.members[${i}].code=this.value" />
      <select onchange="adminState.members[${i}].level=this.value">
        <option value="ospite" ${m.level==='ospite'?'selected':''}>Ospite</option>
        <option value="vip" ${m.level==='vip'?'selected':''}>VIP</option>
        <option value="fuorigiri" ${m.level==='fuorigiri'?'selected':''}>FUORIGIRI</option>
      </select>
    </div>
  `).join("");

  updateSmartChecklist();
}

function updateSmartChecklist() {
  const missing = [];
  if (!adminState.channels?.sponsorEmail) missing.push("Inserire l'email di ricezione sponsorizzazioni.");
  adminState.sponsors.forEach(sp => {
    if ((sp.benefitsByLevel.vip || "").includes("da definire") || (sp.benefitsByLevel.fuorigiri || "").includes("da definire")) {
      missing.push(`Completare i vantaggi VIP / FUORIGIRI per ${sp.name}.`);
    }
  });
  if (adminState.members.length < 5) missing.push("Completare il roster dei membri tesserati VIP e FUORIGIRI.");

  const box = document.getElementById("smartChecklistBox");
  const list = document.getElementById("smartChecklistList");
  if (missing.length === 0) {
    box.classList.add("hidden");
  } else {
    box.classList.remove("hidden");
    list.innerHTML = missing.map(item => `<li>${item}</li>`).join("");
  }
}

function addPhotographerRow() {
  adminState.photographers.push({ id: "ph-" + Date.now(), name: "Nuovo Fotografo", spot: "Nuovo Passo", hours: "10:00 - 13:00", instagram: "https://www.instagram.com/fuori.giri.bikers" });
  renderAdminForms();
}

function addMemberRow() {
  adminState.members.push({ name: "Nuovo Rider", code: "FGB-00" + (adminState.members.length + 1), level: "vip", bike: "" });
  renderAdminForms();
}

function resetVotesAndAttendance() {
  adminState.poll.options.forEach(o => o.votes = 0);
  adminState.attendance = { Venerdi: [], Sabato: [], Domenica: [] };
  alert("Voti e presenze weekend azzerati! Ricorda di cliccare PUBBLICA SU CLOUD.");
}

function exportJsonBackup() {
  const blob = new Blob([JSON.stringify(adminState, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "fgb-cockpit-backup-v23-1.json";
  a.click();
}

document.getElementById("publishCloudBtn").onclick = async () => {
  adminState.pitBoard = document.getElementById("admPitBoard").value;
  adminState.channels.sponsorEmail = document.getElementById("admSponsorEmail").value;
  const status = document.getElementById("saveCloudStatus");
  status.textContent = "Pubblicazione in corso...";
  try {
    const res = await fetch(`${adminState.apiBase}/state`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": adminKey
      },
      body: JSON.stringify(adminState)
    });
    if (res.ok) status.textContent = "✅ Pubblicato su Cloudflare KV con successo!";
    else status.textContent = "❌ Errore salvataggio: verifica X-Admin-Key.";
  } catch (e) {
    status.textContent = "❌ Errore di connessione al Worker.";
  }
};
