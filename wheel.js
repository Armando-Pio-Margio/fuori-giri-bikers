/* ============================================================
   wheel.js · Motore Ruota della Fortuna FGB (window.FGBWheel)
   ============================================================ */
(function () {
  const SLICES = [
    { id: "pts50",   label: "+50 Punti",      icon: "🪙", color: "#1d3557", weight: 28 },
    { id: "retry",   label: "Riprova",        icon: "🔄", color: "#2b2d42", weight: 26 },
    { id: "pts100",  label: "+100 Punti",     icon: "💎", color: "#0f766e", weight: 18 },
    { id: "sticker", label: "Adesivo FGB",    icon: "🏍️", color: "#b45309", weight: 14 },
    { id: "drink",   label: "Caffè / Drink",  icon: "☕", color: "#7c2d12", weight: 10 },
    { id: "jackpot", label: "Buono Store €10",icon: "🏆", color: "#b91c1c", weight: 4 }
  ];

  const COST = 100;
  let state = {
    points: 0,
    level: "ospite",
    isTemporary: false,
    profileComplete: false,
    hasShirt: false,
    hasDeposit: true,
    firstSpinBoost: false
  };
  let angle = 0;
  let spinning = false;

  function drawWheel() {
    const canvas = document.getElementById("fgbWheelCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const r = cx - 8;
    const step = (Math.PI * 2) / SLICES.length;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    SLICES.forEach((s, i) => {
      const start = angle + i * step - Math.PI / 2;
      const end = start + step;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + step / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#fff";
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.fillText(`${s.icon} ${s.label}`, r - 14, 5);
      ctx.restore();
    });

    // Mozzo centrale
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fillStyle = "#0b1220";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffb020";
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FGB", cx, cy + 4);
  }

  function updateUI() {
    const spinBtn = document.getElementById("fgbWheelSpinBtn");
    const profileBtn = document.getElementById("fgbWheelProfileBtn");
    const statusBar = document.getElementById("fgbWheelStatusBar");

    if (!spinBtn || !statusBar) return;

    if (!state.profileComplete) {
      statusBar.textContent = "⚠️ Completa il profilo (Nome, WhatsApp, Email, Taglia) per sbloccare la ruota.";
      spinBtn.disabled = true;
      profileBtn?.classList.remove("hidden");
    } else if (state.points < COST) {
      statusBar.textContent = `Punti insufficienti (${state.points} / ${COST} PT). Accumula punti o usa il pannello a destra.`;
      spinBtn.disabled = true;
      profileBtn?.classList.add("hidden");
    } else {
      const boostTxt = state.firstSpinBoost ? " · ⚡ Boost 75% ATTIVO" : "";
      statusBar.textContent = `✅ Pronto a girare! Saldo: ${state.points} PT${boostTxt}`;
      spinBtn.disabled = spinning;
      profileBtn?.classList.add("hidden");
    }
  }

  function pickSlice() {
    // Se Boost 75% attivo, aumenta la probabilità degli spicchi premio
    const pool = SLICES.map((s) => {
      let w = s.weight;
      if (state.firstSpinBoost && s.id !== "retry") w *= 3;
      return { s, w };
    });
    const total = pool.reduce((acc, item) => acc + item.w, 0);
    let rnd = Math.random() * total;
    for (const item of pool) {
      rnd -= item.w;
      if (rnd <= 0) return item.s;
    }
    return SLICES[0];
  }

  function spin() {
    if (spinning || !state.profileComplete || state.points < COST) return;
    spinning = true;
    const banner = document.getElementById("fgbWheelResultBanner");
    banner?.classList.add("hidden");

    const chosen = pickSlice();
    const idx = SLICES.findIndex((s) => s.id === chosen.id);
    const step = (Math.PI * 2) / SLICES.length;
    const targetSliceCenter = idx * step + step / 2;
    const extraSpins = 6 * Math.PI * 2;
    const startAngle = angle;
    const finalAngle = extraSpins + (Math.PI * 2 - targetSliceCenter);
    const duration = 3600;
    const startTime = performance.now();

    updateUI();

    function frame(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      angle = startAngle + (finalAngle - startAngle) * ease;
      drawWheel();

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        angle = angle % (Math.PI * 2);
        spinning = false;
        const reward = chosen.id === "pts50" ? 50 : chosen.id === "pts100" ? 100 : 0;
        state.points = Math.max(0, state.points - COST + reward);
        if (state.firstSpinBoost) state.firstSpinBoost = false;

        if (banner) {
          banner.textContent = `Hai vinto: ${chosen.icon} ${chosen.label}! Saldo: ${state.points} PT`;
          banner.classList.remove("hidden");
        }
        updateUI();

        if (typeof window.FGBWheel.onResult === "function") {
          window.FGBWheel.onResult({
            slice: chosen,
            label: chosen.label,
            points: state.points
          });
        }
      }
    }
    requestAnimationFrame(frame);
  }

  window.FGBWheel = {
    onRequestProfileComplete: null,
    onResult: null,
    setUser(partial) {
      state = { ...state, ...(partial || {}) };
      updateUI();
    },
    getState() {
      return { ...state };
    },
    spin,
    init() {
      drawWheel();
      updateUI();
      document.getElementById("fgbWheelSpinBtn")?.addEventListener("click", spin);
      document.getElementById("fgbWheelProfileBtn")?.addEventListener("click", () => {
        if (typeof window.FGBWheel.onRequestProfileComplete === "function") {
          window.FGBWheel.onRequestProfileComplete();
        }
      });
    }
  };
})();
