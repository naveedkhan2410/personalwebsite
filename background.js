// Circuit-board background: fixed traces, with small signals travelling along them.
(() => {
  const STEP = 26;
  const COLORS = ["#f7b928", "#62c394", "#f28fae", "#7cc0ea"];
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = document.querySelector("#motion");

  const board = document.createElement("canvas");
  const signals = document.createElement("canvas");
  for (const c of [signals, board]) { // prepended in turn, so signals end up on top
    c.className = "circuit";
    c.setAttribute("aria-hidden", "true");
    document.body.prepend(c);
  }
  const b = board.getContext("2d");
  const s = signals.getContext("2d");

  let width = 0, height = 0, traces = [], pulses = [], frame = 0, last = 0, paused = false;

  // Seeded, so the board looks the same on every visit.
  let seed;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  function route() {
    const cols = Math.ceil(width / STEP) + 1, rows = Math.ceil(height / STEP) + 1;
    const used = new Set();
    traces = [];
    for (let i = 0; i < cols * rows / 7; i++) {
      let x = Math.floor(random() * cols), y = Math.floor(random() * rows);
      if (used.has(x + "," + y)) continue;
      let dir = Math.floor(random() * 4) * 2;
      const points = [[x, y]];
      used.add(x + "," + y);
      const length = 6 + random() * 20;
      for (let n = 0; n < length; n++) {
        if (n > 1 && random() < 0.22) dir = (dir + (random() < 0.5 ? 1 : 7)) % 8;
        const nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
        const crosses = DIRS[dir][0] && DIRS[dir][1] && used.has(nx + "," + y) && used.has(x + "," + ny);
        if (nx < 0 || ny < 0 || nx > cols || ny > rows || crosses || used.has(nx + "," + ny)) break;
        x = nx; y = ny;
        used.add(x + "," + y);
        points.push([x, y]);
      }
      if (points.length > 4) traces.push(points.map(([px, py]) => [px * STEP, py * STEP]));
    }
  }

  function drawBoard() {
    b.clearRect(0, 0, width, height);
    b.lineWidth = 1.5;
    b.lineJoin = "round";
    b.strokeStyle = "#3d2a4d";
    b.beginPath();
    for (const t of traces) t.forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y)));
    b.stroke();
    b.fillStyle = "#170d20";
    b.strokeStyle = "#5a4170";
    b.beginPath();
    for (const t of traces) {
      for (const [x, y] of [t[0], t[t.length - 1]]) {
        b.moveTo(x + 3.5, y);
        b.arc(x, y, 3.5, 0, Math.PI * 2);
      }
    }
    b.fill();
    b.stroke();
  }

  function launch(pulse) {
    pulse.trace = traces[Math.floor(Math.random() * traces.length)];
    pulse.at = -Math.random() * 12;
    pulse.speed = 5 + Math.random() * 4;
    return pulse;
  }

  function pointOn(trace, at) {
    const i = Math.min(Math.max(Math.floor(at), 0), trace.length - 2);
    const f = Math.min(Math.max(at - i, 0), 1);
    return [trace[i][0] + (trace[i + 1][0] - trace[i][0]) * f, trace[i][1] + (trace[i + 1][1] - trace[i][1]) * f];
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now - last < 30) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    s.clearRect(0, 0, width, height);
    for (const p of pulses) {
      p.at += p.speed * dt;
      if (p.at - 3 > p.trace.length - 1) launch(p);
      if (p.at < 0) continue;
      s.strokeStyle = s.fillStyle = p.color;
      s.lineWidth = 2;
      for (let k = 0; k < 9; k++) {
        const [x1, y1] = pointOn(p.trace, p.at - k / 3), [x2, y2] = pointOn(p.trace, p.at - (k + 1) / 3);
        s.globalAlpha = 0.75 * (1 - k / 9);
        s.beginPath();
        s.moveTo(x1, y1);
        s.lineTo(x2, y2);
        s.stroke();
      }
      s.globalAlpha = 1;
    }
  }

  function run() {
    cancelAnimationFrame(frame);
    s.clearRect(0, 0, width, height);
    toggle.hidden = reduced.matches;
    if (!paused && !reduced.matches && traces.length) frame = requestAnimationFrame(tick);
  }

  function build() {
    // Size to the tallest the viewport can get (100lvh), so the board does not
    // change when a phone browser hides its toolbar.
    board.style.height = "100vh";
    board.style.height = "100lvh";
    const tallest = Math.max(board.offsetHeight, innerHeight);
    board.style.height = height + "px";
    if (innerWidth === width && tallest <= height) return;
    width = innerWidth;
    height = tallest;
    const sharp = Math.min(devicePixelRatio || 1, 2);
    // Signals are redrawn constantly, so they use a lighter, lower-resolution canvas.
    for (const [c, ratio] of [[board, sharp], [signals, 1]]) {
      c.width = width * ratio;
      c.height = height * ratio;
      c.style.width = width + "px";
      c.style.height = height + "px";
      c.getContext("2d").setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    seed = 42;
    route();
    drawBoard();
    const count = Math.max(5, Math.min(16, Math.round(width / 100)));
    pulses = traces.length ? Array.from({ length: count }, (_, i) => launch({ color: COLORS[i % 4] })) : [];
    run();
  }

  toggle.addEventListener("click", () => {
    paused = !paused;
    toggle.textContent = paused ? "Play background animation" : "Pause background animation";
    run();
  });
  reduced.addEventListener("change", run);
  addEventListener("resize", build);
  build();
})();
