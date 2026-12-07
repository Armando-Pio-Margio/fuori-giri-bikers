(function () {
  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  window.updateLiveClocks = function () {
    const now = new Date();
    const str = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()} · ${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
    const clock = document.getElementById("podClock");
    if (clock) clock.textContent = str;
  };

  setInterval(() => {
    if (typeof window.updateLiveClocks === "function") {
      window.updateLiveClocks();
    }
  }, 1000);

  const canvas = document.getElementById("fxCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);

  window.addEventListener("resize", () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });

  const particles = Array.from({ length: 28 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: 1 + Math.random() * 1.6,
    vx: -0.25 + Math.random() * 0.5,
    vy: -0.45 - Math.random() * 0.55,
    alpha: 0.18 + Math.random() * 0.35
  }));

  function renderParticles() {
    ctx.clearRect(0, 0, w, h);
    const isRace = document.body.classList.contains("map-race");
    const isRoad = document.body.classList.contains("map-road");
    const color = isRace ? "0, 255, 157" : (isRoad ? "56, 189, 248" : "0, 240, 255");

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -10) {
        p.y = h + 10;
        p.x = Math.random() * w;
      }
      if (p.x < -10) p.x = w + 10;
      if (p.x > w + 10) p.x = -10;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${color}, ${p.alpha})`;
      ctx.fill();
    }
    requestAnimationFrame(renderParticles);
  }

  requestAnimationFrame(renderParticles);
})();
