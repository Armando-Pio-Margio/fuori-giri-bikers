// ============================================================================
// FUORI GIRI BIKERS — DIGITAL COCKPIT, MEMBER APPROVAL FLOW & FULL ADMIN CMS
// ============================================================================

const GEARS = [
  { gear: 1, label: 'CLUB & EVENTI', shortLabel: 'CLUB', rpm: 2400, leds: 2, dashOffset: 850 },
  { gear: 2, label: 'SONDAGGI & RADAR', shortLabel: 'RADAR', rpm: 4800, leds: 3, dashOffset: 680 },
  { gear: 3, label: 'MERCATINO', shortLabel: 'MARKET', rpm: 7200, leds: 5, dashOffset: 510 },
  { gear: 4, label: 'PARTNER & SCONTI', shortLabel: 'PARTNER', rpm: 9500, leds: 6, dashOffset: 340 },
  { gear: 5, label: 'IL MIO BOX', shortLabel: 'MIO BOX', rpm: 11800, leds: 7, dashOffset: 170 },
  { gear: 6, label: 'MOTOGP NEWS', shortLabel: 'NEWS', rpm: 13900, leds: 8, dashOffset: 0 }
];

// ============================================================================
// 1. CRYPTOGRAPHIC SECURITY ENGINE (SHA-256 + RANDOM SALT)
// ============================================================================
const SecurityEngine = {
  failedAttempts: 0,
  lockUntil: 0,

  generateSalt(bytes = 16) {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
  },

  async hashPassword(password, salt) {
    const enc = new TextEncoder();
    const data = enc.encode(`${salt}:${password}:FGB_CLUB_PEPPER_2026`);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  },

  async verifyPassword(password, salt, expectedHash) {
    const computed = await this.hashPassword(password, salt);
    return computed === expectedHash;
  },

  checkLockout() {
    const now = Date.now();
    if (now < this.lockUntil) {
      const sec = Math.ceil((this.lockUntil - now) / 1000);
      return `Troppi tentativi errati. Riprova tra ${sec} secondi.`;
    }
    return null;
  },

  recordFailure() {
    this.failedAttempts++;
    if (this.failedAttempts >= 5) {
      this.lockUntil = Date.now() + 30000;
      this.failedAttempts = 0;
    }
  },

  resetFailures() {
    this.failedAttempts = 0;
    this.lockUntil = 0;
  },

  async initVaults() {
    let usersVault = JSON.parse(localStorage.getItem('fgb_users_vault'));
    if (!usersVault) {
      const saltFounder = this.generateSalt();
      const hashFounder = await this.hashPassword('FGB#Z800e!', saltFounder);
      usersVault = [
        {
          id: 'u-founder-1',
          username: 'armando',
          cardId: 'FGB-001',
          fullName: 'Armando',
          bike: 'Kawasaki Z800e • SC-Project GP M2',
          role: 'Founder / Admin',
          status: 'approved',
          salt: saltFounder,
          passwordHash: hashFounder,
          createdAt: new Date().toISOString()
        }
      ];
      localStorage.setItem('fgb_users_vault', JSON.stringify(usersVault));
    }

    let adminVault = JSON.parse(localStorage.getItem('fgb_admin_vault'));
    if (!adminVault) {
      const adminSalt = this.generateSalt();
      const adminHash = await this.hashPassword('FGB#Admin2026!', adminSalt);
      adminVault = { salt: adminSalt, passwordHash: adminHash };
      localStorage.setItem('fgb_admin_vault', JSON.stringify(adminVault));
    }
  }
};

// ============================================================================
// 2. CENTRALIZED CMS STATE (EVERYTHING EDITABLE FROM ADMIN PORTAL)
// ============================================================================
const DEFAULT_CMS = {
  clubName: 'FUORI GIRI BIKERS',
  clubSub: '1° CLUB & EVENTI • CAMPANIA',
  heroDesc: 'Il quartier generale digitale dei Fuori Giri Bikers. Esplora eventi, vota le uscite domenicali, consulta i partner e registra la tua tessera.',
  nextRide: 'Passo del Matese • Dom 09:00',
  igUrl: 'https://instagram.com/fuori.giri.bikers',
  waMsg: 'Bacheca Ufficiale FGB: Per entrare nel gruppo WhatsApp ufficiale, scrivi in DM a @fuori.giri.bikers con nome e modello moto.',
  kpis: [
    { val: '2024', lbl: 'Anno Fondazione' },
    { val: '12+', lbl: 'Eventi & Raduni' },
    { val: '85+', lbl: 'Rider Attivi' },
    { val: '4', lbl: 'Partner Ufficiali' }
  ],
  checklist: [
    { id: 'chk-logo', title: 'Carica i tuoi file logo nella cartella assets/', desc: 'Inserisci logo.png (FGB) e vr46.png (Edizione VR46) in assets/.', tab: 'tab-general', done: false },
    { id: 'chk-admin-pass', title: 'Imposta la tua Password Master Admin definitiva', desc: 'Cambia la password iniziale nella scheda Sicurezza & Backup.', tab: 'tab-security', done: false },
    { id: 'chk-home', title: 'Verifica testi Home, Prossima Uscita e link Instagram', desc: 'Controlla descrizione, KPI e appuntamento domenicale.', tab: 'tab-general', done: false },
    { id: 'chk-polls', title: 'Imposta il Sondaggio Uscita & Fotografi della settimana', desc: 'Aggiungi o aggiorna le mete domenicali e i fotografi sui passi.', tab: 'tab-polls', done: false },
    { id: 'chk-partners', title: 'Controlla convenzioni e sconti Partner ufficiali', desc: 'Verifica Adrenalin Bike, CS Selleria, Dieffework e BKLF Academy.', tab: 'tab-market-partners', done: false },
    { id: 'chk-members', title: 'Approva le richieste di registrazione dei nuovi membri', desc: 'Controlla i nuovi iscritti e assegna il numero tessera FGB.', tab: 'tab-members', done: false }
  ],
  polls: [
    { id: 'matese', title: 'Passo del Matese & Lago di Gallo', distance: '165 km • Curve tecniche', votes: 34, photographer: 'Marco Lens Motorsport (Tornanti Bocca della Selva)' },
    { id: 'amalfi', title: 'Costiera Amalfitana & Valico di Chiunzi', distance: '140 km • Panoramico', votes: 27, photographer: 'Valico Photo Crew (Active 09:30 - 12:30)' },
    { id: 'forca', title: "Forca d'Acero & Pescasseroli", distance: '230 km • Full Day Touring', votes: 19, photographer: 'Nessun fotografo confermato' }
  ],
  events: [
    { id: 'bklf-2026', date: '07 GIUGNO 2026 • EVENTO UFFICIALE', title: 'Raduno Ufficiale FGB • BKLF Academy', summary: 'Esposizione club, contest moto, area partner ufficiali e premiazioni.', details: 'Oltre 120 moto presenti nel paddock BKLF Academy. Contest Best Naked, Best Supersport, area ristoro e stand tecnici ufficiali.' },
    { id: 'notturna-2026', date: '18 LUGLIO 2026 • NIGHT RUN', title: 'Night Run Agro Aversano & Lungomare', summary: 'Partenza serale da Carinaro, sosta fotografica e ritrovo sul litorale.', details: 'Ritrovo ore 21:00 presso Villetta Carinaro, briefing sicurezza e partenza in formazione verso il litorale.' }
  ],
  listings: [
    { id: 101, title: 'Terminale SC-Project GP M2 Titanio (Z800 / Z800e)', category: 'ricambi', price: 310, seller: 'Armando • #FGB-001', desc: 'Omologato con db-killer estraibile e certificato. Condizioni pari al nuovo.', approved: true },
    { id: 102, title: 'Tuta Divisibile Dainese Avro D1 Tg. 50', category: 'abbigliamento', price: 390, seller: 'Lorenzo • #FGB-002', desc: 'Pelle bovina, saponette nuove, igienizzata e trattata regolarmente.', approved: true }
  ],
  partners: [
    { name: 'Adrenalin Bike', category: 'Officina, Ricambi & Pneumatici', baseDiscount: '10% su tagliandi e ricambi', proDiscount: '15% + montaggio gomme prioritario', location: 'Area Aversa / Agro Aversano' },
    { name: 'CS Selleria', category: 'Selle Custom & Rivestimenti', baseDiscount: '10% su personalizzazione sella', proDiscount: '18% + ricamo logo FGB incluso', location: 'Campania' },
    { name: 'Dieffework', category: 'Abbigliamento Tecnico & Grafiche', baseDiscount: '10% su stampe e abbigliamento', proDiscount: '20% su kit personalizzati rider', location: 'Partner Ufficiale Merch' },
    { name: 'BKLF Academy', category: 'Location Eventi & Training', baseDiscount: 'Accesso area club riservata', proDiscount: 'Ingresso VIP + track experience scontata', location: 'Campania' }
  ],
  news: [
    { tag: 'MOTOGP • PADDOCK', title: 'Analisi Telemetria: perché le staccate al limite decidono la Sprint', summary: 'Confronto tra carico sull’anteriore, gestione del freno motore e temperatura delle mescole hard.' },
    { tag: 'WORLDSBK • TECNICA', title: 'Sviluppo aerodinamico e mappature elettroniche nelle derivate di serie', summary: 'Come le soluzioni testate in Superbike arrivano sulle naked e supersportive stradali.' }
  ]
};

let cmsData = JSON.parse(localStorage.getItem('fgb_cms_data')) || structuredClone(DEFAULT_CMS);
function saveCMS() {
  localStorage.setItem('fgb_cms_data', JSON.stringify(cmsData));
}

const state = {
  activeGear: 1,
  theme: localStorage.getItem('fgb_theme') || 'fgb',
  currentUser: JSON.parse(sessionStorage.getItem('fgb_active_session')) || null,
  adminUnlocked: false,
  votedPollId: localStorage.getItem('fgb_voted_poll') || null
};

// ============================================================================
// 3. SMART LOGO LOADER (TROVA AUTOMATICAMENTE LOGO IN ROOT O IN assets/)
// ============================================================================
function loadSmartLogo(themeName) {
  const logoImg = document.getElementById('header-brand-img');
  const fallbackWrap = document.getElementById('header-brand-fallback');
  const fallbackTxt = document.getElementById('header-fallback-text');

  fallbackWrap.style.display = 'none';
  logoImg.style.display = 'block';

  const candidates = themeName === 'vr46'
    ? ['assets/vr46.png', 'assets/vr46.jpg', 'assets/vr46.jpeg', 'assets/vr46.webp', 'vr46.png', 'vr46.jpg', 'vr46.jpeg', 'vr46.webp']
    : ['assets/logo.png', 'assets/logo.jpg', 'assets/logo.jpeg', 'assets/logo.webp', 'assets/fgb.png', 'logo.png', 'logo.jpg', 'fgb.png'];

  let idx = 0;
  logoImg.onerror = () => {
    idx++;
    if (idx < candidates.length) {
      logoImg.src = candidates[idx];
    } else {
      logoImg.style.display = 'none';
      fallbackWrap.style.display = 'grid';
      fallbackTxt.textContent = themeName === 'vr46' ? 'VR46' : 'FGB';
    }
  };
  logoImg.src = candidates[0];
}

function applyTheme(themeName) {
  state.theme = themeName;
  localStorage.setItem('fgb_theme', themeName);
  document.body.setAttribute('data-theme', themeName);

  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.themeSet === themeName);
  });

  loadSmartLogo(themeName);

  if (themeName === 'vr46') {
    document.getElementById('hero-telemetry-tag').textContent = 'VR46 TRIBUTE EDITION • MARCIA 01';
    document.getElementById('badge-3d-label').textContent = 'VR46 3D TELEMETRY';
  } else {
    document.getElementById('hero-telemetry-tag').textContent = 'TELEMETRIA UFFICIALE • MARCIA 01';
    document.getElementById('badge-3d-label').textContent = '3D TELEMETRY CORE';
  }
}

// ============================================================================
// 4. 3D WEBGL TELEMETRY ENGINE
// ============================================================================
let miniRingMat = null;
function init3DScenes() {
  if (typeof THREE === 'undefined') return;

  const bgCanvas = document.getElementById('bg-3d-canvas');
  const bgRenderer = new THREE.WebGLRenderer({ canvas: bgCanvas, alpha: true, antialias: true });
  bgRenderer.setSize(window.innerWidth, window.innerHeight);
  bgRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const bgScene = new THREE.Scene();
  const bgCamera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
  bgCamera.position.set(0, 2.2, 8);

  const gridHelper = new THREE.GridHelper(36, 36, 0xff2a32, 0x1e2433);
  gridHelper.position.y = -2.2;
  bgScene.add(gridHelper);

  const miniContainer = document.getElementById('hero-mini-3d');
  const miniRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  miniRenderer.setSize(miniContainer.clientWidth || 360, miniContainer.clientHeight || 190);
  miniRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  miniContainer.appendChild(miniRenderer.domElement);

  const miniScene = new THREE.Scene();
  const miniCamera = new THREE.PerspectiveCamera(45, (miniContainer.clientWidth || 360) / (miniContainer.clientHeight || 190), 0.1, 100);
  miniCamera.position.set(0, 0, 5.2);

  const outerRingGeo = new THREE.TorusGeometry(1.55, 0.09, 16, 64);
  miniRingMat = new THREE.MeshStandardMaterial({ color: 0xff2a32, metalness: 0.75, roughness: 0.25, emissive: 0x330508 });
  const outerRing = new THREE.Mesh(outerRingGeo, miniRingMat);
  miniScene.add(outerRing);

  const coreGeo = new THREE.IcosahedronGeometry(0.95, 1);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.55 });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  miniScene.add(coreMesh);

  const pLight1 = new THREE.PointLight(0xffffff, 2.2, 20);
  pLight1.position.set(4, 4, 5);
  miniScene.add(pLight1);

  let mouseX = 0;
  window.addEventListener('mousemove', (e) => { mouseX = (e.clientX / window.innerWidth - 0.5) * 2; });

  window.addEventListener('resize', () => {
    bgCamera.aspect = window.innerWidth / window.innerHeight;
    bgCamera.updateProjectionMatrix();
    bgRenderer.setSize(window.innerWidth, window.innerHeight);
    if (miniContainer.clientWidth > 0) {
      miniCamera.aspect = miniContainer.clientWidth / miniContainer.clientHeight;
      miniCamera.updateProjectionMatrix();
      miniRenderer.setSize(miniContainer.clientWidth, miniContainer.clientHeight);
    }
  });

  function animate() {
    requestAnimationFrame(animate);
    if (miniRingMat) {
      miniRingMat.color.setHex(state.theme === 'vr46' ? 0xd9f900 : 0xff2a32);
    }
    const speedFactor = state.activeGear * 0.006;
    gridHelper.position.z = (gridHelper.position.z + 0.03 + speedFactor) % 1;
    bgCamera.position.x += (mouseX * 0.8 - bgCamera.position.x) * 0.04;
    bgRenderer.render(bgScene, bgCamera);

    outerRing.rotation.x += 0.01 + speedFactor;
    outerRing.rotation.y += 0.015 + speedFactor;
    coreMesh.rotation.y -= 0.02 + speedFactor;
    miniRenderer.render(miniScene, miniCamera);
  }
  animate();
}

// ============================================================================
// 5. DIGITAL COCKPIT TACHOMETER — SOLO SPICCHI INTERATTIVI E NUMERO MARCIA
// ============================================================================
function buildCompactTachometer() {
  const group = document.getElementById('gear-segments-group');
  if (!group) return;
  group.innerHTML = '';

  const cx = 380;
  const cy = 204;
  const rInner = 82;
  const rOuter = 292;
  const rGearNum = 135;
  const rLabel = 228;

  const startAngleDeg = -176;
  const endAngleDeg = -4;
  const totalSpan = endAngleDeg - startAngleDeg;
  const step = totalSpan / GEARS.length;
  const gapDeg = 1.6;

  const isVR46 = state.theme === 'vr46';
  const activeFill = isVR46 ? 'rgba(217, 249, 0, 0.24)' : 'rgba(255, 42, 50, 0.26)';
  const activeStroke = isVR46 ? '#d9f900' : '#ff2a32';
  const idleFill = 'rgba(255, 255, 255, 0.055)';
  const idleStroke = 'rgba(255, 255, 255, 0.16)';

  GEARS.forEach((g, idx) => {
    const isActive = g.gear === state.activeGear;
    const deg1 = startAngleDeg + idx * step + gapDeg / 2;
    const deg2 = startAngleDeg + (idx + 1) * step - gapDeg / 2;
    const degMid = (deg1 + deg2) / 2;

    const a1 = (deg1 * Math.PI) / 180;
    const a2 = (deg2 * Math.PI) / 180;
    const aMid = (degMid * Math.PI) / 180;

    // Punti arco esterno e interno per creare lo spicchio completo
    const ox1 = cx + rOuter * Math.cos(a1);
    const oy1 = cy + rOuter * Math.sin(a1);
    const ox2 = cx + rOuter * Math.cos(a2);
    const oy2 = cy + rOuter * Math.sin(a2);

    const ix2 = cx + rInner * Math.cos(a2);
    const iy2 = cy + rInner * Math.sin(a2);
    const ix1 = cx + rInner * Math.cos(a1);
    const iy1 = cy + rInner * Math.sin(a1);

    const dSlice = [
      `M ${ox1.toFixed(2)} ${oy1.toFixed(2)}`,
      `A ${rOuter} ${rOuter} 0 0 1 ${ox2.toFixed(2)} ${oy2.toFixed(2)}`,
      `L ${ix2.toFixed(2)} ${iy2.toFixed(2)}`,
      `A ${rInner} ${rInner} 0 0 0 ${ix1.toFixed(2)} ${iy1.toFixed(2)}`,
      'Z'
    ].join(' ');

    const gEl = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    gEl.setAttribute('class', `gear-sector ${isActive ? 'active' : ''}`);
    gEl.setAttribute('role', 'button');
    gEl.setAttribute('tabindex', '0');
    gEl.setAttribute('aria-label', `Marcia ${g.gear}: ${g.label}`);

    // Spicchio cliccabile ben visibile
    const slicePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    slicePath.setAttribute('d', dSlice);
    slicePath.setAttribute('fill', isActive ? activeFill : idleFill);
    slicePath.setAttribute('stroke', isActive ? activeStroke : idleStroke);
    slicePath.setAttribute('stroke-width', isActive ? '2.2' : '1.2');
    slicePath.setAttribute('class', 'sector-wedge');

    // Numero della marcia adattato nello spazio interno dello spicchio
    const gx = cx + rGearNum * Math.cos(aMid);
    const gy = cy + rGearNum * Math.sin(aMid);
    const rotDeg = degMid + 90;

    const gearNumText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    gearNumText.setAttribute('x', gx.toFixed(1));
    gearNumText.setAttribute('y', gy.toFixed(1));
    gearNumText.setAttribute('text-anchor', 'middle');
    gearNumText.setAttribute('dominant-baseline', 'middle');
    gearNumText.setAttribute('transform', `rotate(${rotDeg.toFixed(1)}, ${gx.toFixed(1)}, ${gy.toFixed(1)})`);
    gearNumText.setAttribute('class', 'sector-gear-num');
    gearNumText.setAttribute('fill', isActive ? activeStroke : '#f8fafc');
    gearNumText.textContent = String(g.gear);

    // Etichetta sezione nella parte esterna dello spicchio
    const lx = cx + rLabel * Math.cos(aMid);
    const ly = cy + rLabel * Math.sin(aMid);

    const labelText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    labelText.setAttribute('x', lx.toFixed(1));
    labelText.setAttribute('y', ly.toFixed(1));
    labelText.setAttribute('text-anchor', 'middle');
    labelText.setAttribute('dominant-baseline', 'middle');
    labelText.setAttribute('transform', `rotate(${rotDeg.toFixed(1)}, ${lx.toFixed(1)}, ${ly.toFixed(1)})`);
    labelText.setAttribute('class', 'sector-label');
    labelText.setAttribute('fill', isActive ? '#ffffff' : '#cbd5e1');
    labelText.textContent = g.shortLabel;

    gEl.appendChild(slicePath);
    gEl.appendChild(gearNumText);
    gEl.appendChild(labelText);

    gEl.addEventListener('click', () => switchGear(g.gear));
    gEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        switchGear(g.gear);
      }
    });

    group.appendChild(gEl);
  });
}

function switchGear(gearNum) {
  state.activeGear = Number(gearNum);
  const cfg = GEARS.find(g => g.gear === state.activeGear) || GEARS[0];

  document.querySelectorAll('.gear-page').forEach(p => p.classList.toggle('active', Number(p.dataset.gear) === state.activeGear));

  buildCompactTachometer();
  document.getElementById('hud-gear-number').textContent = String(state.activeGear);
  document.getElementById('rpm-active-arc').style.strokeDashoffset = cfg.dashOffset;
  document.getElementById('live-rpm-text').textContent = `${cfg.rpm.toLocaleString('it-IT')} RPM`;

  document.querySelectorAll('#shift-lights .led').forEach((led, idx) => led.classList.toggle('on', idx < cfg.leds));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================================
// 6. FRONTEND RENDERERS (SYNCED WITH CMS DATA)
// ============================================================================
function renderCMSGeneral() {
  document.getElementById('header-club-name').textContent = cmsData.clubName;
  document.getElementById('header-club-sub').textContent = cmsData.clubSub;
  document.getElementById('hero-description').textContent = cmsData.heroDesc;
  document.getElementById('next-ride-display').textContent = cmsData.nextRide;
  const igEl = document.getElementById('hero-ig-link');
  igEl.href = cmsData.igUrl;

  cmsData.kpis.forEach((k, idx) => {
    const vEl = document.getElementById(`kpi-${idx + 1}-val`);
    const lEl = document.getElementById(`kpi-${idx + 1}-lbl`);
    if (vEl) vEl.textContent = k.val;
    if (lEl) lEl.textContent = k.lbl;
  });
}

function renderEvents() {
  document.getElementById('events-container').innerHTML = cmsData.events.map(ev => `
    <article class="item-card">
      <span class="event-date">${ev.date}</span>
      <h4>${ev.title}</h4>
      <p>${ev.summary}</p>
      <button class="btn-glass btn-sm" onclick="openEventModal('${ev.id}')">Racconto &amp; Dettagli</button>
    </article>
  `).join('');
}

function openEventModal(id) {
  const ev = cmsData.events.find(e => e.id === id);
  if (!ev) return;
  document.getElementById('event-modal-title').textContent = ev.title;
  document.getElementById('event-modal-body').innerHTML = `
    <p style="color:var(--accent-secondary);font-family:var(--font-mono);font-size:12px;margin-bottom:10px;">${ev.date}</p>
    <p style="line-height:1.6;color:#e2e8f0;margin-bottom:16px;">${ev.details}</p>
  `;
  document.getElementById('modal-event').style.display = 'grid';
}

function renderPollsAndRadar() {
  const totalVotes = cmsData.polls.reduce((acc, p) => acc + p.votes, 0);
  document.getElementById('poll-options-list').innerHTML = cmsData.polls.map(p => {
    const pct = totalVotes > 0 ? Math.round((p.votes / totalVotes) * 100) : 0;
    const isSelected = state.votedPollId === p.id;
    return `
      <div class="poll-option ${isSelected ? 'selected' : ''}" onclick="votePoll('${p.id}')">
        <div class="poll-bar-fill" style="width:${pct}%"></div>
        <div class="poll-content">
          <div>
            <strong>${p.title}</strong>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">${p.distance}</div>
          </div>
          <div style="text-align:right;font-family:var(--font-mono);">
            <strong style="font-size:15px;color:#fff;">${pct}%</strong>
            <div style="font-size:11px;color:var(--text-secondary);">${p.votes} voti</div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('poll-total-votes').textContent = `Totale voti registrati: ${totalVotes}`;
  document.getElementById('btn-reset-vote').style.display = state.votedPollId ? 'inline-block' : 'none';

  const sorted = [...cmsData.polls].sort((a, b) => b.votes - a.votes);
  document.getElementById('photographers-list').innerHTML = sorted.map((p, idx) => {
    const isTop = idx === 0 && !p.photographer.toLowerCase().includes('nessun');
    return `
      <div class="photo-spot">
        <div>
          <strong>${p.title}</strong>
          <small>${p.photographer}</small>
        </div>
        <span class="spot-status ${isTop ? 'active' : 'standby'}">${isTop ? 'CONFERMATO' : 'MONITORAGGIO'}</span>
      </div>
    `;
  }).join('');
}

function votePoll(id) {
  if (!state.currentUser) {
    alert('Solo i Rider con account approvato possono votare. Accedi o registrati nella Marcia 5 (Il Mio Box).');
    switchGear(5);
    return;
  }
  if (state.votedPollId === id) return;
  if (state.votedPollId) {
    const prev = cmsData.polls.find(p => p.id === state.votedPollId);
    if (prev && prev.votes > 0) prev.votes--;
  }
  const target = cmsData.polls.find(p => p.id === id);
  if (target) {
    target.votes++;
    state.votedPollId = id;
    localStorage.setItem('fgb_voted_poll', id);
    saveCMS();
    renderPollsAndRadar();
  }
}

function renderMarketplace(filter = 'all') {
  const visible = cmsData.listings.filter(item => item.approved && (filter === 'all' || item.category === filter));
  document.getElementById('marketplace-container').innerHTML = visible.map(item => `
    <article class="item-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span class="event-date" style="margin:0;text-transform:uppercase;">${item.category}</span>
        <span class="price-tag">€ ${item.price}</span>
      </div>
      <h4>${item.title}</h4>
      <p>${item.desc}</p>
      <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border-subtle);padding-top:10px;">
        <small style="color:var(--text-secondary);">${item.seller}</small>
        <button class="btn-mini" onclick="alert('Contatta ${item.seller} nel gruppo WhatsApp del club!')">Contatta</button>
      </div>
    </article>
  `).join('');
}

function renderPartners() {
  const isApprovedUser = Boolean(state.currentUser);
  document.getElementById('user-tier-display').textContent = isApprovedUser
    ? `Socio Approvato: ${state.currentUser.fullName} (${state.currentUser.cardId})`
    : 'Stato: Ospite (Accedi per sbloccare gli sconti)';

  const lockedOverlay = !isApprovedUser
    ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(10,12,18,0.55);backdrop-filter:blur(1.5px);pointer-events:none;z-index:2;">
         <span style="font-size:32px;font-weight:900;color:rgba(239,68,68,0.88);line-height:1;text-shadow:0 2px 10px rgba(0,0,0,0.95);">&#10005;</span>
       </div>`
    : '';

  document.getElementById('partners-container').innerHTML = cmsData.partners.map(pt => `
    <article class="item-card">
      <span class="event-date">${pt.category}</span>
      <h4>${pt.name}</h4>
      <p>Sede: ${pt.location}</p>

      <!-- VANTAGGIO BASE -->
      <div style="position:relative;overflow:hidden;background:${isApprovedUser ? 'rgba(255,255,255,0.05)' : 'rgba(148,163,184,0.04)'};border:1px solid ${isApprovedUser ? 'rgba(255,255,255,0.12)' : 'rgba(148,163,184,0.12)'};padding:10px;border-radius:10px;margin-bottom:8px;${!isApprovedUser ? 'filter:grayscale(1);opacity:0.48;pointer-events:none;user-select:none;' : ''}">
        ${lockedOverlay}
        <small style="display:block;color:var(--text-secondary);font-size:11px;">
          ${isApprovedUser ? 'SBLOCCATO • Vantaggio Base:' : 'Bloccato (Accedi per sbloccare) • Vantaggio Base:'}
        </small>
        <strong style="font-size:13px;color:${isApprovedUser ? '#fff' : '#64748b'};">${pt.baseDiscount}</strong>
      </div>

      <!-- VANTAGGIO SOCIO APPROVATO -->
      <div style="position:relative;overflow:hidden;background:${isApprovedUser ? 'rgba(16,185,129,0.12)' : 'rgba(148,163,184,0.04)'};border:1px solid ${isApprovedUser ? 'rgba(16,185,129,0.35)' : 'rgba(148,163,184,0.12)'};padding:10px;border-radius:10px;${!isApprovedUser ? 'filter:grayscale(1);opacity:0.48;pointer-events:none;user-select:none;' : ''}">
        ${lockedOverlay}
        <small style="display:block;color:${isApprovedUser ? '#10b981' : 'var(--text-secondary)'};font-size:11px;">
          ${isApprovedUser ? 'SBLOCCATO • Vantaggio Socio Approvato:' : 'Bloccato • Riservato ai Membri Approvati:'}
        </small>
        <strong style="font-size:13px;color:${isApprovedUser ? '#fff' : '#64748b'};">${pt.proDiscount}</strong>
      </div>
    </article>
  `).join('');
}

function renderNews() {
  document.getElementById('news-container').innerHTML = cmsData.news.map(n => `
    <article class="item-card">
      <span class="event-date">${n.tag}</span>
      <h4>${n.title}</h4>
      <p>${n.summary}</p>
    </article>
  `).join('');
}

function syncAllUI() {
  renderCMSGeneral();
  renderEvents();
  renderPollsAndRadar();
  renderMarketplace();
  renderPartners();
  renderNews();

  const user = state.currentUser;
  const authGate = document.getElementById('auth-gate-container');
  const authBox = document.getElementById('authenticated-box-container');
  const logoutBtn = document.getElementById('btn-logout');

  if (user) {
    document.getElementById('hero-rider-name').textContent = user.fullName;
    document.getElementById('hero-cta-label').textContent = 'Apri il Mio Box';
    document.getElementById('rider-label').textContent = `${user.fullName} • ${user.cardId}`;
    document.getElementById('rider-dot').classList.add('online');

    authGate.style.display = 'none';
    authBox.style.display = 'grid';
    logoutBtn.style.display = 'inline-block';

    document.getElementById('pass-club-title').textContent = cmsData.clubName;
    document.getElementById('pass-holder-name').textContent = user.fullName;
    document.getElementById('pass-bike-model').textContent = user.bike;
    document.getElementById('pass-id-code').textContent = `#${user.cardId} (@${user.username})`;
    document.getElementById('upd-rider-name').value = user.fullName;
    document.getElementById('upd-rider-bike').value = user.bike;
  } else {
    document.getElementById('hero-rider-name').textContent = 'Ospite';
    document.getElementById('hero-cta-label').textContent = 'Accedi / Richiedi Tessera';
    document.getElementById('rider-label').textContent = 'Ospite • Accedi al Box';
    document.getElementById('rider-dot').classList.remove('online');

    authGate.style.display = 'grid';
    authBox.style.display = 'none';
    logoutBtn.style.display = 'none';
  }

  document.getElementById('admin-panel').style.display = state.adminUnlocked ? 'block' : 'none';
  if (state.adminUnlocked) {
    renderAdminPortal();
  }
}

// ============================================================================
// 7. ADMIN PORTAL RENDERER & FULL MANAGEMENT ACTIONS
// ============================================================================
function renderAdminPortal() {
  const doneCount = cmsData.checklist.filter(c => c.done).length;
  document.getElementById('checklist-progress-badge').textContent = `${doneCount} / ${cmsData.checklist.length} Completati`;

  document.getElementById('admin-guided-checklist').innerHTML = cmsData.checklist.map((c, idx) => `
    <div class="check-step ${c.done ? 'done' : ''}">
      <div class="check-step-left">
        <input type="checkbox" ${c.done ? 'checked' : ''} onchange="toggleChecklistItem(${idx})" />
        <div>
          <strong>${c.title}</strong>
          <small>${c.desc}</small>
        </div>
      </div>
      <button type="button" class="btn-mini" onclick="openAdminTab('${c.tab}')">Vai</button>
    </div>
  `).join('');

  const vault = JSON.parse(localStorage.getItem('fgb_users_vault')) || [];
  const pendingUsers = vault.filter(u => u.status === 'pending');
  const activeUsers = vault.filter(u => u.status !== 'pending');

  document.getElementById('pending-users-count').textContent = pendingUsers.length;

  document.getElementById('admin-pending-users-list').innerHTML = pendingUsers.length === 0
    ? '<p style="font-size:12px;color:var(--text-secondary);">Nessuna richiesta di registrazione in sospeso.</p>'
    : pendingUsers.map(u => `
      <div class="admin-list-row">
        <div>
          <strong style="font-size:13px;display:block;">${u.fullName} (@${u.username})</strong>
          <small style="color:var(--text-secondary);">Moto: ${u.bike}</small>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn-success" onclick="adminApproveUser('${u.id}')">Approva &amp; Assegna Tessera</button>
          <button type="button" class="btn-danger" onclick="adminDeleteUser('${u.id}')">Rifiuta</button>
        </div>
      </div>
    `).join('');

  document.getElementById('admin-approved-users-list').innerHTML = activeUsers.map(u => `
    <div class="admin-list-row">
      <div>
        <strong style="font-size:13px;display:block;">${u.fullName} • <span style="color:var(--accent-primary);">${u.cardId}</span> (@${u.username})</strong>
        <small style="color:var(--text-secondary);">${u.bike} • Stato: <strong style="color:${u.status === 'approved' ? '#10b981' : '#f87171'};">${u.status.toUpperCase()}</strong></small>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn-glass btn-sm" onclick="adminEditUserCard('${u.id}')">Modifica Tessera</button>
        <button type="button" class="btn-glass btn-sm" onclick="adminResetUserPass('${u.id}')">Reset Password</button>
        ${u.username !== 'armando' ? `<button type="button" class="btn-danger" onclick="adminToggleSuspend('${u.id}')">${u.status === 'approved' ? 'Sospendi' : 'Riattiva'}</button>` : ''}
      </div>
    </div>
  `).join('');

  document.getElementById('adm-club-name').value = cmsData.clubName;
  document.getElementById('adm-club-sub').value = cmsData.clubSub;
  document.getElementById('adm-hero-desc').value = cmsData.heroDesc;
  document.getElementById('adm-next-ride').value = cmsData.nextRide;
  document.getElementById('adm-ig-url').value = cmsData.igUrl;
  document.getElementById('adm-wa-msg').value = cmsData.waMsg;
  cmsData.kpis.forEach((k, idx) => {
    document.getElementById(`adm-kpi${idx + 1}-v`).value = k.val;
    document.getElementById(`adm-kpi${idx + 1}-l`).value = k.lbl;
  });

  document.getElementById('admin-events-list').innerHTML = cmsData.events.map((ev, idx) => `
    <div class="admin-list-row">
      <div>
        <strong style="font-size:13px;display:block;">${ev.title}</strong>
        <small style="color:var(--text-secondary);">${ev.date}</small>
      </div>
      <button type="button" class="btn-danger" onclick="adminDeleteEvent(${idx})">Elimina</button>
    </div>
  `).join('');

  document.getElementById('admin-polls-list').innerHTML = cmsData.polls.map((p, idx) => `
    <div class="admin-list-row">
      <div>
        <strong style="font-size:13px;display:block;">${p.title} (${p.votes} voti)</strong>
        <small style="color:var(--text-secondary);">Fotografo: ${p.photographer}</small>
      </div>
      <button type="button" class="btn-danger" onclick="adminDeletePoll(${idx})">Rimuovi</button>
    </div>
  `).join('');

  const pendingListings = cmsData.listings.filter(l => !l.approved);
  document.getElementById('admin-pending-listings').innerHTML = pendingListings.length === 0
    ? '<p style="font-size:12px;color:var(--text-secondary);">Nessun annuncio in attesa.</p>'
    : pendingListings.map(l => `
      <div class="admin-list-row">
        <div>
          <strong style="font-size:13px;display:block;">${l.title} (€${l.price})</strong>
          <small style="color:var(--text-secondary);">${l.seller}</small>
        </div>
        <button type="button" class="btn-success" onclick="adminApproveListing(${l.id})">Approva Annuncio</button>
      </div>
    `).join('');

  document.getElementById('admin-partners-list').innerHTML = cmsData.partners.map((pt, idx) => `
    <div class="admin-list-row">
      <div>
        <strong style="font-size:12px;display:block;">${pt.name}</strong>
        <small style="color:var(--text-secondary);">${pt.baseDiscount} / ${pt.proDiscount}</small>
      </div>
      <button type="button" class="btn-danger" onclick="adminDeletePartner(${idx})">Elimina</button>
    </div>
  `).join('');

  document.getElementById('admin-news-list').innerHTML = cmsData.news.map((n, idx) => `
    <div class="admin-list-row">
      <div>
        <strong style="font-size:12px;display:block;">${n.title}</strong>
        <small style="color:var(--text-secondary);">${n.tag}</small>
      </div>
      <button type="button" class="btn-danger" onclick="adminDeleteNews(${idx})">Elimina</button>
    </div>
  `).join('');
}

function openAdminTab(tabId) {
  document.querySelectorAll('.admin-tab').forEach(b => b.classList.toggle('active', b.dataset.atab === tabId));
  document.querySelectorAll('.admin-tab-content').forEach(c => c.classList.toggle('active', c.id === tabId));
}

function toggleChecklistItem(idx) {
  cmsData.checklist[idx].done = !cmsData.checklist[idx].done;
  saveCMS();
  renderAdminPortal();
}

function adminApproveUser(userId) {
  const vault = JSON.parse(localStorage.getItem('fgb_users_vault')) || [];
  const u = vault.find(x => x.id === userId);
  if (!u) return;
  const nextNum = String(vault.filter(x => x.status === 'approved').length + 1).padStart(3, '0');
  const assignedCard = prompt(`Assegna numero tessera ufficiale per ${u.fullName}:`, `FGB-${nextNum}`);
  if (!assignedCard) return;
  u.cardId = assignedCard.trim().toUpperCase();
  u.status = 'approved';
  localStorage.setItem('fgb_users_vault', JSON.stringify(vault));
  renderAdminPortal();
  alert(`Account di ${u.fullName} approvato con tessera ${u.cardId}! Ora può accedere con la sua password.`);
}

function adminDeleteUser(userId) {
  if (!confirm('Vuoi rifiutare ed eliminare questa richiesta?')) return;
  let vault = JSON.parse(localStorage.getItem('fgb_users_vault')) || [];
  vault = vault.filter(x => x.id !== userId);
  localStorage.setItem('fgb_users_vault', JSON.stringify(vault));
  renderAdminPortal();
}

function adminEditUserCard(userId) {
  const vault = JSON.parse(localStorage.getItem('fgb_users_vault')) || [];
  const u = vault.find(x => x.id === userId);
  if (!u) return;
  const newCard = prompt('Modifica Codice Tessera:', u.cardId);
  if (newCard) {
    u.cardId = newCard.trim().toUpperCase();
    localStorage.setItem('fgb_users_vault', JSON.stringify(vault));
    renderAdminPortal();
  }
}

async function adminResetUserPass(userId) {
  const vault = JSON.parse(localStorage.getItem('fgb_users_vault')) || [];
  const u = vault.find(x => x.id === userId);
  if (!u) return;
  const tempPass = prompt(`Inserisci una nuova password temporanea per ${u.fullName} (min. 6 caratteri):`);
  if (!tempPass || tempPass.length < 6) return;
  const newSalt = SecurityEngine.generateSalt();
  u.salt = newSalt;
  u.passwordHash = await SecurityEngine.hashPassword(tempPass, newSalt);
  localStorage.setItem('fgb_users_vault', JSON.stringify(vault));
  alert(`Password crittografata aggiornata per ${u.fullName}!`);
}

function adminToggleSuspend(userId) {
  const vault = JSON.parse(localStorage.getItem('fgb_users_vault')) || [];
  const u = vault.find(x => x.id === userId);
  if (!u) return;
  u.status = u.status === 'approved' ? 'suspended' : 'approved';
  localStorage.setItem('fgb_users_vault', JSON.stringify(vault));
  renderAdminPortal();
}

function adminDeleteEvent(idx) { cmsData.events.splice(idx, 1); saveCMS(); syncAllUI(); }
function adminDeletePoll(idx) { cmsData.polls.splice(idx, 1); saveCMS(); syncAllUI(); }
function adminDeletePartner(idx) { cmsData.partners.splice(idx, 1); saveCMS(); syncAllUI(); }
function adminDeleteNews(idx) { cmsData.news.splice(idx, 1); saveCMS(); syncAllUI(); }
function adminApproveListing(id) {
  const item = cmsData.listings.find(l => l.id === id);
  if (item) { item.approved = true; saveCMS(); syncAllUI(); }
}

// ============================================================================
// 8. EVENT LISTENERS & BOOTSTRAP
// ============================================================================
document.addEventListener('DOMContentLoaded', async () => {
  await SecurityEngine.initVaults();
  applyTheme(state.theme);
  init3DScenes();
  buildCompactTachometer();
  syncAllUI();

  document.getElementById('btn-rider-profile').addEventListener('click', () => switchGear(5));
  document.getElementById('btn-open-auth').addEventListener('click', () => switchGear(5));

  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.themeSet);
      buildCompactTachometer();
    });
  });

  document.getElementById('btn-whatsapp-hub').addEventListener('click', () => alert(cmsData.waMsg));

  document.getElementById('form-rider-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = document.getElementById('rider-login-feedback');
    const lockMsg = SecurityEngine.checkLockout();
    if (lockMsg) { fb.className = 'feedback-banner error'; fb.textContent = lockMsg; fb.style.display = 'block'; return; }

    const identifier = document.getElementById('login-username').value.trim().toLowerCase();
    const password = document.getElementById('login-password').value;
    const vault = JSON.parse(localStorage.getItem('fgb_users_vault')) || [];

    const account = vault.find(u => u.username.toLowerCase() === identifier || u.cardId.toLowerCase() === identifier);
    if (!account) {
      SecurityEngine.recordFailure();
      fb.className = 'feedback-banner error';
      fb.textContent = 'Account non trovato. Controlla il Nome Utente o invia una richiesta di registrazione.';
      fb.style.display = 'block';
      return;
    }

    const valid = await SecurityEngine.verifyPassword(password, account.salt, account.passwordHash);
    if (!valid) {
      SecurityEngine.recordFailure();
      fb.className = 'feedback-banner error';
      fb.textContent = 'Password errata. Accesso negato.';
      fb.style.display = 'block';
      return;
    }

    if (account.status === 'pending') {
      fb.className = 'feedback-banner pending';
      fb.textContent = 'La tua registrazione è corretta, ma il tuo account è ancora IN ATTESA DI APPROVAZIONE da parte dell’Admin nel Portale Staff.';
      fb.style.display = 'block';
      return;
    }

    if (account.status === 'suspended') {
      fb.className = 'feedback-banner error';
      fb.textContent = 'Questo account è stato temporaneamente sospeso dall’Admin.';
      fb.style.display = 'block';
      return;
    }

    SecurityEngine.resetFailures();
    fb.style.display = 'none';
    state.currentUser = { id: account.id, username: account.username, cardId: account.cardId, fullName: account.fullName, bike: account.bike, role: account.role };
    sessionStorage.setItem('fgb_active_session', JSON.stringify(state.currentUser));
    e.target.reset();
    syncAllUI();
  });

  document.getElementById('form-rider-register').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = document.getElementById('rider-reg-feedback');
    const username = document.getElementById('reg-username').value.trim().toLowerCase().replace(/\s+/g, '_');
    const fullName = document.getElementById('reg-fullname').value.trim();
    const bike = document.getElementById('reg-bike').value.trim();
    const password = document.getElementById('reg-password').value;

    const vault = JSON.parse(localStorage.getItem('fgb_users_vault')) || [];
    if (vault.some(u => u.username.toLowerCase() === username)) {
      fb.className = 'feedback-banner error';
      fb.textContent = 'Questo Nome Utente è già in uso. Scegline un altro.';
      fb.style.display = 'block';
      return;
    }

    const salt = SecurityEngine.generateSalt();
    const passwordHash = await SecurityEngine.hashPassword(password, salt);

    vault.push({
      id: 'u-' + Date.now(),
      username,
      cardId: 'IN ATTESA',
      fullName,
      bike,
      role: 'Rider',
      status: 'pending',
      salt,
      passwordHash,
      createdAt: new Date().toISOString()
    });
    localStorage.setItem('fgb_users_vault', JSON.stringify(vault));

    e.target.reset();
    fb.className = 'feedback-banner success';
    fb.textContent = `Richiesta inviata per @${username}! La tua password è stata criptata. Attendi l'approvazione dell'Admin per effettuare il login.`;
    fb.style.display = 'block';
    if (state.adminUnlocked) renderAdminPortal();
  });

  document.getElementById('profile-update-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.currentUser) return;
    const newName = document.getElementById('upd-rider-name').value.trim();
    const newBike = document.getElementById('upd-rider-bike').value.trim();
    const newPass = document.getElementById('upd-new-pass').value;

    const vault = JSON.parse(localStorage.getItem('fgb_users_vault')) || [];
    const idx = vault.findIndex(u => u.id === state.currentUser.id);
    if (idx !== -1) {
      vault[idx].fullName = newName;
      vault[idx].bike = newBike;
      if (newPass && newPass.length >= 6) {
        const newSalt = SecurityEngine.generateSalt();
        vault[idx].salt = newSalt;
        vault[idx].passwordHash = await SecurityEngine.hashPassword(newPass, newSalt);
      }
      localStorage.setItem('fgb_users_vault', JSON.stringify(vault));
      state.currentUser.fullName = newName;
      state.currentUser.bike = newBike;
      sessionStorage.setItem('fgb_active_session', JSON.stringify(state.currentUser));
      document.getElementById('upd-new-pass').value = '';
      syncAllUI();
      alert('Profilo e password aggiornati con successo!');
    }
  });

  document.getElementById('btn-logout').addEventListener('click', () => {
    state.currentUser = null;
    sessionStorage.removeItem('fgb_active_session');
    syncAllUI();
  });

  document.getElementById('btn-open-admin-auth').addEventListener('click', () => {
    if (state.adminUnlocked) return;
    document.getElementById('admin-auth-error').style.display = 'none';
    document.getElementById('modal-admin-login').style.display = 'grid';
  });

  document.getElementById('form-admin-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('admin-auth-error');
    const lockMsg = SecurityEngine.checkLockout();
    if (lockMsg) { errEl.textContent = lockMsg; errEl.style.display = 'block'; return; }

    const inputPass = document.getElementById('admin-pass-input').value;
    const adminVault = JSON.parse(localStorage.getItem('fgb_admin_vault'));
    const valid = await SecurityEngine.verifyPassword(inputPass, adminVault.salt, adminVault.passwordHash);

    if (!valid) {
      SecurityEngine.recordFailure();
      errEl.textContent = 'Password Admin errata.';
      errEl.style.display = 'block';
      return;
    }

    SecurityEngine.resetFailures();
    e.target.reset();
    document.getElementById('modal-admin-login').style.display = 'none';
    state.adminUnlocked = true;
    syncAllUI();
  });

  document.getElementById('btn-lock-admin').addEventListener('click', () => {
    state.adminUnlocked = false;
    syncAllUI();
  });

  document.querySelectorAll('.admin-tab').forEach(btn => {
    btn.addEventListener('click', () => openAdminTab(btn.dataset.atab));
  });

  document.getElementById('admin-form-general').addEventListener('submit', (e) => {
    e.preventDefault();
    cmsData.clubName = document.getElementById('adm-club-name').value.trim();
    cmsData.clubSub = document.getElementById('adm-club-sub').value.trim();
    cmsData.heroDesc = document.getElementById('adm-hero-desc').value.trim();
    cmsData.nextRide = document.getElementById('adm-next-ride').value.trim();
    cmsData.igUrl = document.getElementById('adm-ig-url').value.trim();
    cmsData.waMsg = document.getElementById('adm-wa-msg').value.trim();
    for (let i = 0; i < 4; i++) {
      cmsData.kpis[i].val = document.getElementById(`adm-kpi${i + 1}-v`).value.trim();
      cmsData.kpis[i].lbl = document.getElementById(`adm-kpi${i + 1}-l`).value.trim();
    }
    saveCMS();
    syncAllUI();
    alert('Modifiche Home e Identità salvate!');
  });

  document.getElementById('admin-form-add-event').addEventListener('submit', (e) => {
    e.preventDefault();
    cmsData.events.unshift({
      id: 'ev-' + Date.now(),
      date: document.getElementById('adm-ev-date').value.trim(),
      title: document.getElementById('adm-ev-title').value.trim(),
      summary: document.getElementById('adm-ev-summary').value.trim(),
      details: document.getElementById('adm-ev-details').value.trim()
    });
    saveCMS();
    e.target.reset();
    syncAllUI();
  });

  document.getElementById('admin-form-add-poll').addEventListener('submit', (e) => {
    e.preventDefault();
    cmsData.polls.push({
      id: 'poll-' + Date.now(),
      title: document.getElementById('adm-poll-title').value.trim(),
      distance: document.getElementById('adm-poll-dist').value.trim(),
      votes: 0,
      photographer: document.getElementById('adm-poll-photo').value.trim()
    });
    saveCMS();
    e.target.reset();
    syncAllUI();
  });

  document.getElementById('adm-btn-reset-all-votes').addEventListener('click', () => {
    if (!confirm('Vuoi azzerare tutti i voti del sondaggio?')) return;
    cmsData.polls.forEach(p => p.votes = 0);
    localStorage.removeItem('fgb_voted_poll');
    state.votedPollId = null;
    saveCMS();
    syncAllUI();
  });

  document.getElementById('admin-form-add-partner').addEventListener('submit', (e) => {
    e.preventDefault();
    cmsData.partners.push({
      name: document.getElementById('adm-pt-name').value.trim(),
      category: document.getElementById('adm-pt-cat').value.trim(),
      baseDiscount: document.getElementById('adm-pt-base').value.trim(),
      proDiscount: document.getElementById('adm-pt-pro').value.trim(),
      location: document.getElementById('adm-pt-loc').value.trim()
    });
    saveCMS();
    e.target.reset();
    syncAllUI();
  });

  document.getElementById('admin-form-add-news').addEventListener('submit', (e) => {
    e.preventDefault();
    cmsData.news.unshift({
      tag: document.getElementById('adm-news-tag').value.trim(),
      title: document.getElementById('adm-news-title').value.trim(),
      summary: document.getElementById('adm-news-summary').value.trim()
    });
    saveCMS();
    e.target.reset();
    syncAllUI();
  });

  document.getElementById('btn-set-admin-pass').addEventListener('click', async () => {
    if (!state.adminUnlocked) return;
    const newMaster = document.getElementById('new-admin-master').value;
    if (!newMaster || newMaster.length < 8) { alert('Inserisci almeno 8 caratteri.'); return; }
    const newSalt = SecurityEngine.generateSalt();
    const newHash = await SecurityEngine.hashPassword(newMaster, newSalt);
    localStorage.setItem('fgb_admin_vault', JSON.stringify({ salt: newSalt, passwordHash: newHash }));
    document.getElementById('new-admin-master').value = '';
    alert('Nuova Password Admin crittografata salvata!');
  });

  document.getElementById('btn-export-backup').addEventListener('click', () => {
    const payload = {
      cmsData,
      usersVault: JSON.parse(localStorage.getItem('fgb_users_vault')) || []
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fgb-backup-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
  });

  document.getElementById('input-import-backup').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (parsed.cmsData) { cmsData = parsed.cmsData; saveCMS(); }
        if (parsed.usersVault) { localStorage.setItem('fgb_users_vault', JSON.stringify(parsed.usersVault)); }
        syncAllUI();
        alert('Backup ripristinato correttamente!');
      } catch {
        alert('File JSON non valido.');
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-new-listing').addEventListener('click', () => {
    if (!state.currentUser) {
      alert('Solo i Rider con account approvato possono pubblicare annunci. Accedi nella Marcia 5.');
      switchGear(5);
      return;
    }
    document.getElementById('modal-listing').style.display = 'grid';
  });

  document.getElementById('form-new-listing').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.currentUser) return;
    cmsData.listings.unshift({
      id: Date.now(),
      title: document.getElementById('list-title').value,
      category: document.getElementById('list-cat').value,
      price: Number(document.getElementById('list-price').value),
      seller: `${state.currentUser.fullName} • #${state.currentUser.cardId}`,
      desc: document.getElementById('list-desc').value,
      approved: false
    });
    saveCMS();
    syncAllUI();
    document.getElementById('modal-listing').style.display = 'none';
    e.target.reset();
    alert('Annuncio inviato in approvazione nel Portale Admin!');
  });

  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      renderMarketplace(chip.dataset.cat);
    });
  });

  document.getElementById('btn-reset-vote').addEventListener('click', () => {
    if (state.votedPollId) {
      const prev = cmsData.polls.find(p => p.id === state.votedPollId);
      if (prev && prev.votes > 0) prev.votes--;
      state.votedPollId = null;
      localStorage.removeItem('fgb_voted_poll');
      saveCMS();
      renderPollsAndRadar();
    }
  });

  document.querySelectorAll('.close-modal').forEach(btn => {
    btn.addEventListener('click', () => { document.getElementById(btn.dataset.close).style.display = 'none'; });
  });
});
