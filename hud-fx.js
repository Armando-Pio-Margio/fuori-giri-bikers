(function initHudCanvas() {
  const canvas = document.getElementById("fxCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);

  window.addEventListener("resize", () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });

  const nodes = Array.from({ length: 22 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.35,
    vy: (Math.random() - 0.5) * 0.35,
    r: Math.random() * 1.6 + 0.6,
    cyan: Math.random() > 0.45
  }));

  function draw() {
    ctx.clearRect(0, 0, w, h);

    for (const n of nodes) {
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0) n.x = w;
      if (n.x > w) n.x = 0;
      if (n.y < 0) n.y = h;
      if (n.y > h) n.y = 0;

      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fillStyle = n.cyan ? "rgba(0, 240, 255, 0.35)" : "rgba(255, 72, 0, 0.35)";
      ctx.fill();
    }

    requestAnimationFrame(draw);
  }

  draw();
})();

function updateLiveClocks() {
  const now = new Date();
  const d = now.toLocaleDateString("it-IT");
  const t = now.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  const topEl = document.getElementById("topClock");
  if (topEl) topEl.textContent = `${d} // ${t}`;

  const podEl = document.getElementById("podClock");
  if (podEl) podEl.textContent = `${d} // ${t}`;
}

setInterval(updateLiveClocks, 1000);
