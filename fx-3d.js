/* ============================================================
   FUORI GIRI BIKERS · FX-3D ENGINE (v25)
   3D Interactive Tilt + Specular Light + Neon Speed Particles
   Zero interference with app.js / vetrina.js / admin.js
   ============================================================ */
(() => {
  'use strict';

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReducedMotion()) return;

  const isTouchDevice = () =>
    'ontouchstart' in window || navigator.maxTouchPoints > 0;

  /* ------------------------------------------------------------
     1. 3D INTERACTIVE TILT + SPECULAR HIGHLIGHT
     ------------------------------------------------------------ */
  const TILT_SELECTORS = [
    '.hero-box',
    '.logo-halo',
    '.rider-license-card',
    '.vault-unlocked',
    '.growth-banner-card',
    '.guest-hero-showcase',
    '.stat-box',
    '.item-card.featured-event'
  ].join(', ');

  function bindTiltElement(el) {
    if (!el || el.dataset.fxTiltBound === '1') return;
    el.dataset.fxTiltBound = '1';
    el.classList.add('fx-tilt-enabled');

    const isLogoHalo = el.classList.contains('logo-halo');
    const maxDeg = isLogoHalo ? 14 : 6.5;
    let rafId = null;

    const applyTilt = (clientX, clientY) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

      const rotY = (relX - 0.5) * (maxDeg * 2);
      const rotX = (0.5 - relY) * (maxDeg * 2);

      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        el.classList.add('fx-tilting');
        el.style.setProperty('--fx-mx', `${(relX * 100).toFixed(1)}%`);
        el.style.setProperty('--fx-my', `${(relY * 100).toFixed(1)}%`);
        el.style.transform = `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(6px)`;
      });
    };

    const resetTilt = () => {
      if (rafId) cancelAnimationFrame(rafId);
      el.classList.remove('fx-tilting');
      el.style.transform = '';
      el.style.removeProperty('--fx-mx');
      el.style.removeProperty('--fx-my');
    };

    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      applyTilt(e.clientX, e.clientY);
    }, { passive: true });

    el.addEventListener('pointerleave', resetTilt, { passive: true });

    el.addEventListener('touchmove', (e) => {
      if (!e.touches || !e.touches[0]) return;
      applyTilt(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    el.addEventListener('touchend', resetTilt, { passive: true });
    el.addEventListener('touchcancel', resetTilt, { passive: true });
  }

  function scanAndBindTilt(root = document) {
    if (!root || !root.querySelectorAll) return;
    if (root.matches && root.matches(TILT_SELECTORS)) {
      bindTiltElement(root);
    }
    root.querySelectorAll(TILT_SELECTORS).forEach(bindTiltElement);
  }

  /* ------------------------------------------------------------
     2. 3D NEON PARTICLES / WARP TRAILS CANVAS
     ------------------------------------------------------------ */
  function initParticlesCanvas() {
    if (document.querySelector('.fx-particles-canvas')) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'fx-particles-canvas';
    Object.assign(canvas.style, {
      position: 'fixed',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
      zIndex: '-1'
    });
    document.body.prepend(canvas);

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles = [];
    let animId = null;

    const getAccentColor = () => {
      const map = document.documentElement.getAttribute('data-map') || 'ROAD';
      if (map === 'SPORT') return { r: 255, g: 138, b: 0 };
      if (map === 'RACE') return { r: 255, g: 59, b: 0 };
      if (map === '46') return { r: 223, g: 255, b: 0 };
      return { r: 0, g: 240, b: 255 };
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = isTouchDevice()
        ? Math.min(34, Math.max(18, Math.floor(width / 22)))
        : Math.min(65, Math.max(30, Math.floor(width / 24)));

      particles = Array.from({ length: count }, () => spawnParticle(true));
    };

    const spawnParticle = (randomZ = false) => ({
      x: (Math.random() - 0.5) * width * 1.4,
      y: (Math.random() - 0.5) * height * 1.4,
      z: randomZ ? Math.random() * 900 + 100 : 1000,
      pz: 1000,
      speed: 2.2 + Math.random() * 3.6,
      hot: Math.random() < 0.22
    });

    const render = () => {
      if (document.hidden) {
        animId = requestAnimationFrame(render);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      const cx = width * 0.5;
      const cy = height * 0.44;
      const fov = 340;
      const accent = getAccentColor();

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.pz = p.z;
        p.z -= p.speed;

        if (p.z <= 12) {
          particles[i] = spawnParticle(false);
          continue;
        }

        const sx = cx + (p.x / p.z) * fov;
        const sy = cy + (p.y / p.z) * fov;
        const px = cx + (p.x / p.pz) * fov;
        const py = cy + (p.y / p.pz) * fov;

        if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) {
          particles[i] = spawnParticle(false);
          continue;
        }

        const depthRatio = 1 - p.z / 1000;
        const alpha = Math.min(0.75, depthRatio * 0.85);
        const lineWidth = Math.max(0.7, depthRatio * 2.1);

        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sx, sy);
        if (p.hot) {
          ctx.strokeStyle = `rgba(255, 59, 0, ${alpha.toFixed(3)})`;
        } else {
          ctx.strokeStyle = `rgba(${accent.r}, ${accent.g}, ${accent.b}, ${alpha.toFixed(3)})`;
        }
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      animId = requestAnimationFrame(render);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    animId = requestAnimationFrame(render);

    window.addEventListener('beforeunload', () => {
      if (animId) cancelAnimationFrame(animId);
    });
  }

  /* ------------------------------------------------------------
     3. BOOT & MUTATION OBSERVER (for dynamic cards in app.js)
     ------------------------------------------------------------ */
  function boot() {
    scanAndBindTilt(document);
    initParticlesCanvas();

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType === 1) {
            scanAndBindTilt(node);
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
