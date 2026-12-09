// FALLBACK SVG SE vr46.png NON È ANCORA STATO MESSO NELLA CARTELLA
const vr46FallbackSvg = "data:image/svg+xml;utf8," + encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140">
    <defs>
      <linearGradient id="g46" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#dfff00"/>
        <stop offset="100%" stop-color="#9eff00"/>
      </linearGradient>
    </defs>
    <text x="110" y="106" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-style="italic" font-weight="900" font-size="112" fill="url(#g46)" stroke="#0033a0" stroke-width="8" paint-order="stroke">46</text>
  </svg>
`);

["vr46-bg-img", "vr46-fab-img"].forEach(id => {
  const img = document.getElementById(id);
  if (img) {
    img.onerror = () => { img.src = vr46FallbackSvg; };
  }
});

// CONFIGURAZIONE CONTAGIRI & 6 SPICCHI
const TOTAL_GEARS = 6;
const START_ANGLE = -135; // -135° = 0 RPM
const END_ANGLE = 135;    // +135° = 16.000 RPM
const TOTAL_SWEEP = END_ANGLE - START_ANGLE; // 270°
const SECTOR_SWEEP = TOTAL_SWEEP / TOTAL_GEARS; // 45° per spicchio
const MAX_RPM = 16000;

const gearLabels = ["START", "AERO", "ENGINE", "MAPS", "TRACK", "MAX RPM"];
let currentGear = 1;
let isManualScrolling = false;
let easterEggFound = false;
let hubClickCount = 0;
let hubClickTimer = null;

const cx = 185, cy = 185;
const outerR = 168;
const innerR = 76;

function polarToCartesian(centerX, centerY, radius, angleInDegrees) {
  const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
  return {
    x: centerX + (radius * Math.cos(angleInRadians)),
    y: centerY + (radius * Math.sin(angleInRadians))
  };
}

function describeSector(x, y, rIn, rOut, startAngle, endAngle) {
  const startOuter = polarToCartesian(x, y, rOut, endAngle);
  const endOuter = polarToCartesian(x, y, rOut, startAngle);
  const startInner = polarToCartesian(x, y, rIn, endAngle);
  const endInner = polarToCartesian(x, y, rIn, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  return [
    "M", startOuter.x, startOuter.y,
    "A", rOut, rOut, 0, largeArcFlag, 0, endOuter.x, endOuter.y,
    "L", endInner.x, endInner.y,
    "A", rIn, rIn, 0, largeArcFlag, 1, startInner.x, startInner.y,
    "Z"
  ].join(" ");
}

// COSTRUZIONE SPICCHI INTERATTIVI E TACCHE RPM
function buildTachometer() {
  const sectorsGroup = document.getElementById("sectorsGroup");
  const ticksGroup = document.getElementById("ticksGroup");

  for (let g = 1; g <= TOTAL_GEARS; g++) {
    const sAngle = START_ANGLE + (g - 1) * SECTOR_SWEEP;
    const eAngle = sAngle + SECTOR_SWEEP;
    const midAngle = (sAngle + eAngle) / 2;

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", describeSector(cx, cy, innerR, outerR, sAngle + 0.8, eAngle - 0.8));
    path.setAttribute("class", `gear-sector ${g === 1 ? "active" : ""}`);
    path.setAttribute("data-sector-gear", g);
    path.addEventListener("click", () => shiftToGear(g));
    sectorsGroup.appendChild(path);

    // Etichetta spicchio (numero marcia + nome sezione)
    const labelPos = polarToCartesian(cx, cy, 114, midAngle);
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("x", labelPos.x);
    text.setAttribute("y", labelPos.y);
    text.setAttribute("class", `sector-label ${g === 1 ? "active" : ""}`);
    text.setAttribute("data-sector-label", g);
    text.textContent = `${g}•${gearLabels[g - 1]}`;
    sectorsGroup.appendChild(text);
  }

  // Tacche da 0 a 16 (ogni 1000 RPM)
  for (let rpm = 0; rpm <= 16; rpm++) {
    const angle = START_ANGLE + (rpm / 16) * TOTAL_SWEEP;
    const isMajor = rpm % 2 === 0;
    const p1 = polarToCartesian(cx, cy, outerR, angle);
    const p2 = polarToCartesian(cx, cy, outerR - (isMajor ? 14 : 8), angle);

    const tick = document.createElementNS("http://www.w3.org/2000/svg", "line");
    tick.setAttribute("x1", p1.x);
    tick.setAttribute("y1", p1.y);
    tick.setAttribute("x2", p2.x);
    tick.setAttribute("y2", p2.y);
    tick.setAttribute("stroke", rpm >= 14 ? "#ff3b3b" : "rgba(255,255,255,0.5)");
    tick.setAttribute("stroke-width", isMajor ? "2.4" : "1.2");
    ticksGroup.appendChild(tick);

    if (isMajor) {
      const numPos = polarToCartesian(cx, cy, outerR - 25, angle);
      const num = document.createElementNS("http://www.w3.org/2000/svg", "text");
      num.setAttribute("x", numPos.x);
      num.setAttribute("y", numPos.y);
      num.setAttribute("class", `rpm-num ${rpm >= 14 ? "redline" : ""}`);
      num.textContent = rpm;
      ticksGroup.appendChild(num);
    }
  }
}

// CAMBIO MARCIA CLICCANDO LO SPICCHIO
function shiftToGear(gear) {
  const targetSection = document.getElementById(`gear-${gear}`);
  if (!targetSection) return;

  isManualScrolling = true;
  setActiveGearVisuals(gear);

  const yOffset = -84;
  const y = targetSection.getBoundingClientRect().top + window.scrollY + yOffset;
  window.scrollTo({ top: y, behavior: "smooth" });

  setTimeout(() => {
    isManualScrolling = false;
    updateNeedleFromScroll();
  }, 650);
}

function setActiveGearVisuals(gear) {
  currentGear = gear;
  document.getElementById("gearDisplay").textContent = gear;
  document.getElementById("gearPageLabel").textContent = gearLabels[gear - 1];

  document.querySelectorAll(".gear-sector").forEach(el => {
    el.classList.toggle("active", Number(el.dataset.sectorGear) === gear);
  });
  document.querySelectorAll(".sector-label").forEach(el => {
    el.classList.toggle("active", Number(el.dataset.sectorLabel) === gear);
  });
  document.querySelectorAll(".race-section").forEach(sec => {
    sec.classList.toggle("active-gear-page", Number(sec.dataset.gear) === gear);
  });
}

// CALCOLO POSIZIONE LANCETTA NELLO SPICCHIO IN BASE ALLO SCROLL DELLA PAGINA
function updateNeedleFromScroll() {
  const sections = Array.from(document.querySelectorAll(".race-section"));
  const viewportAnchor = window.scrollY + window.innerHeight * 0.32;

  let activeSection = sections[0];
  for (const sec of sections) {
    if (viewportAnchor >= sec.offsetTop) {
      activeSection = sec;
    }
  }

  const gear = Number(activeSection.dataset.gear);
  if (gear !== currentGear) {
    setActiveGearVisuals(gear);
  }

  // Progresso interno alla sezione corrente (0.0 -> 1.0)
  const secTop = activeSection.offsetTop;
  const secHeight = Math.max(activeSection.offsetHeight - window.innerHeight * 0.45, 220);
  let progress = (viewportAnchor - secTop) / secHeight;
  progress = Math.max(0.05, Math.min(1, progress));

  // Angolo della lancetta confinante all'interno dello spicchio della pagina corrente
  const sectorStartAngle = START_ANGLE + (gear - 1) * SECTOR_SWEEP;
  const needleAngle = sectorStartAngle + progress * SECTOR_SWEEP;

  // Calcolo RPM corrispondenti all'angolo
  const normalizedTotal = (needleAngle - START_ANGLE) / TOTAL_SWEEP;
  const currentRpm = Math.round(normalizedTotal * MAX_RPM);

  const needlePivot = document.getElementById("needlePivot");
  needlePivot.style.setProperty("--needle-deg", `${needleAngle}deg`);
  needlePivot.style.transform = `rotate(${needleAngle}deg)`;

  // Aggiorna telemetria testuale
  document.getElementById("rpmReadout").textContent = currentRpm.toLocaleString("it-IT");
  document.getElementById("sectorPctReadout").textContent = `${Math.round(progress * 100)}%`;

  // Shift prompt quando sei a fine sezione (> 84%)
  const shiftPrompt = document.getElementById("shiftPrompt");
  if (gear < TOTAL_GEARS && progress >= 0.84) {
    shiftPrompt.textContent = `SHIFT UP! CLICCA LO SPICCHIO ${gear + 1} (${gearLabels[gear]})`;
    shiftPrompt.classList.add("ready-shift");
  } else if (gear === TOTAL_GEARS && currentRpm >= 14500) {
    shiftPrompt.textContent = "⚠️ LIMITATORE FUORIGIRI — MAX RPM RAGGIUNTI!";
    shiftPrompt.classList.add("ready-shift");
  } else {
    shiftPrompt.textContent = `MARCIA ${gear} INSERITA • SCORRI PER SALIRE DI GIRI`;
    shiftPrompt.classList.remove("ready-shift");
  }

  // Vibrazione lancetta arrivati al fuorigiri (>= 14.500 RPM)
  if (currentRpm >= 14500) {
    needlePivot.classList.add("rev-limiter");
  } else {
    needlePivot.classList.remove("rev-limiter");
  }

  // Accensione LED barra superiore
  updateShiftLeds(progress, currentRpm >= 14500);

  // Easter Egg automatico se in modalità VR46 passi vicino ai 4600 RPM
  const mode = document.documentElement.getAttribute("data-mode");
  if (mode === "vr46" && !easterEggFound && Math.abs(currentRpm - 4600) < 220) {
    easterEggFound = true;
    triggerVr46EasterEgg();
  }
}

function updateShiftLeds(progress, isLimiter) {
  const bar = document.getElementById("shiftLightBar");
  const leds = bar.querySelectorAll(".shift-led");
  const isVr46 = document.documentElement.getAttribute("data-mode") === "vr46";
  const litCount = isLimiter ? 10 : Math.round(progress * 10);

  bar.classList.toggle("limiter-flash", isLimiter);

  leds.forEach((led, idx) => {
    led.className = "shift-led";
    if (idx < litCount) {
      if (isVr46) {
        led.classList.add("on-vr46");
      } else if (idx < 4) {
        led.classList.add("on-green");
      } else if (idx < 7) {
        led.classList.add("on-amber");
      } else {
        led.classList.add("on-red");
      }
    }
  });
}

// GESTIONE RIDING MODES (ROAD, RACE, RAIN, VR46)
function setRidingMode(mode) {
  document.documentElement.setAttribute("data-mode", mode);
  document.getElementById("mapReadout").textContent = mode.toUpperCase();

  document.querySelectorAll(".mode-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.setMode === mode);
  });

  if (mode === "vr46") {
    triggerVr46EasterEgg();
  }
  updateNeedleFromScroll();
}

document.querySelectorAll(".mode-btn").forEach(btn => {
  btn.addEventListener("click", () => setRidingMode(btn.dataset.setMode));
});

// TOGGLE PULSANTE ACCESSO RAPIDO (+ <-> X E 46 <-> X IN VR46)
const quickContainer = document.getElementById("quickAccessContainer");
const fabTrigger = document.getElementById("fabTrigger");

function toggleQuickAccess(forceState) {
  const nextState = typeof forceState === "boolean"
    ? forceState
    : !quickContainer.classList.contains("open");
  quickContainer.classList.toggle("open", nextState);
  fabTrigger.setAttribute("aria-expanded", String(nextState));
}

fabTrigger.addEventListener("click", () => toggleQuickAccess());

// EASTER EGG VR46 (4 CLICK SUL CONTAMARCE CENTRALE O 4600 RPM IN VR46)
function triggerVr46EasterEgg() {
  const toast = document.getElementById("vr46Toast");
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 4600);
}

document.getElementById("centerGearHub").addEventListener("click", () => {
  hubClickCount++;
  clearTimeout(hubClickTimer);
  hubClickTimer = setTimeout(() => { hubClickCount = 0; }, 1400);

  if (hubClickCount >= 4) {
    hubClickCount = 0;
    setRidingMode("vr46");
    triggerVr46EasterEgg();
  }
});

// SUPPORTO TASTIERA 1-6 PER CAMBIARE MARCIA AL VOLO
window.addEventListener("keydown", (e) => {
  if (e.key >= "1" && e.key <= "6") {
    shiftToGear(Number(e.key));
  }
});

window.addEventListener("scroll", updateNeedleFromScroll, { passive: true });
window.addEventListener("resize", updateNeedleFromScroll);

// INIT
buildTachometer();
updateNeedleFromScroll();
