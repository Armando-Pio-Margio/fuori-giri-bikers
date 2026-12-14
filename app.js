// Fuori Giri Bikers - Cockpit Core Sicuro & Aggiornato

const ALLOWED_WHATSAPP_NUMBER = "3336614845";

export function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isSafeHttpUrl(url = "") {
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function buildSafeWaUrl(phone = ALLOWED_WHATSAPP_NUMBER, text = "") {
  const cleanPhone = String(phone).replace(/[^0-9]/g, "") || ALLOWED_WHATSAPP_NUMBER;
  const safeText = encodeURIComponent(String(text || "").slice(0, 600));
  return `https://wa.me/${cleanPhone}?text=${safeText}`;
}

export function normalizeGuestAndLogoLayout() {
  const badge = document.getElementById("userLevelBadge");
  const levelText = (badge?.textContent || "Ospite").trim().toLowerCase();
  const isGuest = levelText === "ospite";

  document.body.classList.toggle("guest-showcase-mode", isGuest);

  document.querySelectorAll('img[src*="logo-fgb"]').forEach((img) => {
    if (img.closest(".topbar")) {
      img.style.maxWidth = "36px";
      img.style.maxHeight = "36px";
      img.style.width = "auto";
      img.style.height = "auto";
      img.style.objectFit = "contain";
      return;
    }
    img.style.maxWidth = "104px";
    img.style.maxHeight = "88px";
    img.style.width = "auto";
    img.style.height = "auto";
    img.style.objectFit = "contain";
    img.style.margin = "0 auto 10px";
    img.style.display = "block";
  });
}

function initCookieGate() {
  const modal = document.getElementById("welcomeGateModal");
  const checkbox = document.getElementById("gateCookieCheckbox");
  const enterBtn = document.getElementById("btnEnterAsGuest");

  if (!modal || !checkbox || !enterBtn) return;

  const alreadyAccepted = localStorage.getItem("fgb_cookie_accepted") === "1";
  if (!alreadyAccepted) {
    modal.classList.remove("hidden");
  }

  const syncBtnState = () => {
    const ok = Boolean(checkbox.checked);
    enterBtn.disabled = !ok;
    enterBtn.setAttribute("aria-disabled", String(!ok));
    enterBtn.classList.toggle("gate-choice-disabled", !ok);
  };

  checkbox.addEventListener("change", syncBtnState);

  enterBtn.addEventListener("click", () => {
    if (!checkbox.checked) return;
    localStorage.setItem("fgb_cookie_accepted", "1");
    modal.classList.add("hidden");
    normalizeGuestAndLogoLayout();
  });

  syncBtnState();
}

function initRenderers() {
  const data = window.FGB_DATA || {};
  const statsGrid = document.getElementById("clubStatsGrid");
  if (statsGrid && Array.isArray(data.clubStats)) {
    statsGrid.innerHTML = data.clubStats
      .map(
        (s) => `
      <div class="stat-box">
        <div class="stat-val">${escapeHtml(s.value)}</div>
        <div class="stat-lbl">${escapeHtml(s.label)}</div>
      </div>`
      )
      .join("");
  }

  const sponsorTrack = document.getElementById("homeSponsorTrack");
  if (sponsorTrack && Array.isArray(data.sponsors) && data.sponsors.length > 0) {
    const items = [...data.sponsors, ...data.sponsors];
    sponsorTrack.innerHTML = items
      .map((sp) => {
        const initials = escapeHtml((sp.name || "FGB").slice(0, 2).toUpperCase());
        const logoSrc = isSafeHttpUrl(sp.logo) || /^[a-zA-Z0-9._-]+$/.test(sp.logo || "")
          ? `<img src="${escapeHtml(sp.logo)}" alt="${escapeHtml(sp.name)}" onerror="this.remove();" />`
          : "";
        return `
        <div class="sponsor-ticker-item">
          <div class="sponsor-ticker-logo">${logoSrc || initials}</div>
          <div>
            <div style="font-weight:700;font-size:0.88rem;color:#fff;">${escapeHtml(sp.name)}</div>
            <div class="hint-text">${escapeHtml(sp.sector || "")}</div>
          </div>
        </div>`;
      })
      .join("");
  }
}

function initActions() {
  const openAuthModal = (mode = "register") => {
    const authModal = document.getElementById("authModal");
    if (!authModal) return;
    authModal.classList.remove("hidden");
    document.querySelectorAll(".auth-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.authMode === mode);
    });
    document.getElementById("loginForm")?.classList.toggle("hidden", mode !== "login");
    document.getElementById("registerForm")?.classList.toggle("hidden", mode !== "register");
  };

  document.getElementById("btnOpenAuth")?.addEventListener("click", () => openAuthModal("login"));
  document.getElementById("btnBannerAuth")?.addEventListener("click", () => openAuthModal("register"));
  document.getElementById("btnGuestActivatePass")?.addEventListener("click", () => openAuthModal("register"));

  const requestKeyWa = () => {
    const url = buildSafeWaUrl(
      ALLOWED_WHATSAPP_NUMBER,
      "Ciao Staff Fuori Giri Bikers, vorrei richiedere la mia Key per accedere al Digital Cockpit."
    );
    window.open(url, "_blank", "noopener,noreferrer");
  };

  document.getElementById("btnGuestRequestKeyWa")?.addEventListener("click", requestKeyWa);
  document.getElementById("btnAuthRequestKeyWa")?.addEventListener("click", requestKeyWa);

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-close-modal");
      if (targetId) document.getElementById(targetId)?.classList.add("hidden");
    });
  });

  document.querySelectorAll("[data-install-os]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const os = btn.getAttribute("data-install-os");
      document.querySelectorAll("[data-install-os]").forEach((b) => b.classList.toggle("active", b === btn));
      document.getElementById("installGuideIos")?.classList.toggle("hidden", os !== "ios");
      document.getElementById("installGuideAndroid")?.classList.toggle("hidden", os !== "android");
    });
  });

  document.getElementById("btnDismissInstallBanner")?.addEventListener("click", () => {
    document.getElementById("installAppBanner")?.classList.add("hidden");
    document.getElementById("btnReopenInstallBanner")?.classList.remove("hidden");
  });

  document.getElementById("btnReopenInstallBanner")?.addEventListener("click", () => {
    document.getElementById("installAppBanner")?.classList.remove("hidden");
    document.getElementById("btnReopenInstallBanner")?.classList.add("hidden");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initCookieGate();
  initRenderers();
  initActions();
  normalizeGuestAndLogoLayout();
});
