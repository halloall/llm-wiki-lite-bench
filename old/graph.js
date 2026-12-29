// Knowledge graph on a canvas: force layout, clusters, hover, zoom, folder filter.
(async () => {
  const box = document.querySelector("[data-graph]");
  if (!box) return;
  const data = await fetch("graph.json").then((r) => r.json());
  const full = box.classList.contains("full");
  const make = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };

  // ---- data
  const nodes = data.nodes.map((n, i) => ({ ...n, i, r: 5 + 2.2 * Math.sqrt(n.links), vx: 0, vy: 0, near: new Set() }));
  const edges = data.edges.map(([a, b, w]) => ({ a: nodes[a], b: nodes[b], w }));
  for (const { a, b } of edges) { a.near.add(b); b.near.add(a); }
  const hidden = new Set();
  const shown = (n) => !hidden.has(n.folder);

  // Three hues stay distinguishable for colour-blind readers; other folders share grey.
  const hue = {};
  const usual = ["entities", "concepts", "sources"];
  const plain = ["comparisons", "synthesis", "queries", "pages"];
  usual.forEach((f, i) => { if (data.folders.includes(f)) hue[f] = i + 1; });
  for (const f of data.folders.filter((f) => !usual.includes(f) && !plain.includes(f))) {
    const free = [1, 2, 3].find((i) => !Object.values(hue).includes(i));
    if (free) hue[f] = free;
  }
  const hueVar = (f) => `--hue-${hue[f] ?? "rest"}`;

  // ---- elements
  const canvas = make("canvas", { role: "img", ariaLabel:
    `Graph of ${nodes.length} pages and ${edges.length} links. The folder lists in the menu hold the same pages as text.` });
  const tip = make("div", { className: "tip", hidden: true });
  const button = (label, text, onclick) => make("button", { type: "button", ariaLabel: label, title: label, onclick }, text);
  const zoomBar = make("div", { className: "zoom" },
    button("Zoom in", "+", () => zoom(1.3)), button("Zoom out", "−", () => zoom(1 / 1.3)),
    button("Fit the whole graph", "Fit", () => { auto = true; draw(); }));
  const legend = make("div", { className: "legend" }, ...data.folders.map((f) => {
    const dot = make("i");
    dot.style.background = `var(${hueVar(f)})`;
    const check = make("input", { type: "checkbox", checked: true, onchange: () => {
      check.checked ? hidden.delete(f) : hidden.add(f);
      heat = Math.max(heat, 0.3);
      run();
    } });
    return make("label", {}, check, dot, f.replaceAll("-", " "));
  }));
  box.append(canvas, zoomBar, legend, tip);
  const ctx = canvas.getContext("2d");

  let colors, W, H, view = { x: 0, y: 0, k: 1 }, auto = true, heat = 1, hover = null, frame = 0;
  const readColors = () => {
    const css = getComputedStyle(document.documentElement);
    colors = (name) => css.getPropertyValue(name).trim();
  };

  // ---- layout
  [...nodes].sort((a, b) => a.cluster - b.cluster).forEach((n, i) => {
    const angle = i * 2.39996, radius = 26 * Math.sqrt(i + 0.5);
    n.x = radius * Math.cos(angle); n.y = radius * Math.sin(angle);
  });

  function step() {
    const live = nodes.filter(shown);
    const wide = Math.min(Math.max(W / H, 0.7), 2.4); // spread the layout to the shape of the box
    const centers = {};
    for (const n of live) {
      const c = (centers[n.cluster] ??= { x: 0, y: 0, n: 0 });
      c.x += n.x; c.y += n.y; c.n++;
    }
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j];
        const dx = a.x - b.x || 0.1, dy = a.y - b.y || 0.1, d2 = dx * dx + dy * dy + 40;
        if (d2 > 250000) continue;
        const f = (a.cluster === b.cluster ? 3500 : 8000) / d2 * heat / Math.sqrt(d2);
        a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
      }
      const c = centers[a.cluster];
      a.vx += ((c.x / c.n - a.x) * 0.03 - a.x * 0.014 / wide) * heat;
      a.vy += ((c.y / c.n - a.y) * 0.03 - a.y * 0.014 * wide) * heat;
    }
    for (const { a, b, w } of edges) {
      if (!shown(a) || !shown(b)) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const f = (d - 90) / d * 0.05 * Math.min(w / 4, 2) * heat / Math.sqrt(Math.min(a.near.size, b.near.size) || 1);
      a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
    }
    for (const n of live) {
      n.vx *= 0.6; n.vy *= 0.6;
      if (n !== drag?.node) { n.x += n.vx; n.y += n.vy; }
    }
    heat *= 0.985;
  }

  // ---- drawing
  function fit() {
    const live = nodes.filter(shown);
    if (!live.length) return;
    const xs = live.map((n) => n.x), ys = live.map((n) => n.y), pad = full ? 60 : 45;
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    view.k = Math.min((W - 2 * pad) / (x1 - x0 || 1), (H - 2 * pad) / (y1 - y0 || 1), 1.8);
    view.x = W / 2 - view.k * (x0 + x1) / 2;
    view.y = H / 2 - view.k * (y0 + y1) / 2;
  }

  function hull(points) {
    points = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
    const half = (list) => {
      const out = [];
      for (const p of list) {
        while (out.length > 1) {
          const [o, a] = out.slice(-2);
          if ((a.x - o.x) * (p.y - o.y) - (a.y - o.y) * (p.x - o.x) > 0) break;
          out.pop();
        }
        out.push(p);
      }
      return out.slice(0, -1);
    };
    return [...half(points), ...half(points.reverse())];
  }

  function draw() {
    if (auto) fit();
    const { k } = view, live = nodes.filter(shown);
    const lit = (n) => !hover || n === hover || hover.near.has(n);
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.translate(view.x, view.y);
    ctx.scale(k, k);

    ctx.fillStyle = ctx.strokeStyle = colors("--wash");
    ctx.lineJoin = "round";
    ctx.lineWidth = 46;
    for (const group of Map.groupBy(live, (n) => n.cluster).values()) {
      if (group.length < 3) continue;
      ctx.beginPath();
      hull(group).forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    for (const { a, b, w } of edges) {
      if (!shown(a) || !shown(b)) continue;
      const active = hover && (a === hover || b === hover);
      ctx.strokeStyle = colors(active ? "--ink" : "--hue-rest");
      ctx.globalAlpha = active ? 0.9 : hover ? 0.15 : 0.5;
      ctx.lineWidth = Math.min(0.6 + w / 8, 2.5) / Math.sqrt(k);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    for (const n of live) {
      ctx.globalAlpha = lit(n) ? 1 : 0.25;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, 7);
      ctx.fillStyle = colors(hueVar(n.folder)); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = colors("--paper"); ctx.stroke();
    }

    // Labels: best-connected pages first, skipping any that would overlap.
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    ctx.font = `${full ? 13 : 12.5}px ${colors("--ui")}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const placed = [];
    const dots = live.map((n) => {
      const x = n.x * k + view.x, y = n.y * k + view.y, r = n.r * k - 1;
      return [x - r, y - r, x + r, y + r];
    });
    const clash = (a) => (b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const order = [...live].sort((a, b) => (b === hover) - (a === hover) || b.near.size - a.near.size);
    for (const n of order) {
      if (!lit(n)) continue;
      const text = n.title.length > 34 ? n.title.slice(0, 32) + "…" : n.title;
      const w = ctx.measureText(text).width + 8, gap = n.r * k + 11;
      const x = Math.min(Math.max(n.x * k + view.x, w / 2), W - w / 2);
      let y, rect;
      for (const side of [1, -1]) { // below the dot, or above it if that is taken
        y = n.y * k + view.y + side * gap;
        rect = [x - w / 2, y - 8, x + w / 2, y + 8];
        if (n === hover || !(placed.some(clash(rect)) || dots.some(clash(rect)))) break;
        rect = null;
      }
      if (!rect) continue;
      placed.push(rect);
      ctx.globalAlpha = n === hover ? 1 : 0.82;
      ctx.fillStyle = colors(n === hover ? "--marker" : "--paper");
      ctx.fillRect(rect[0], rect[1], w, 16);
      ctx.globalAlpha = 1;
      ctx.fillStyle = colors(n === hover ? "--marker-ink" : "--ink");
      ctx.fillText(text, x, y);
    }
  }

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function run() {
    if (still) while (heat > 0.02) step();
    cancelAnimationFrame(frame);
    const tick = () => {
      if (heat > 0.02) { step(); frame = requestAnimationFrame(tick); }
      draw();
    };
    tick();
  }

  // ---- interaction
  function zoom(factor, x = W / 2, y = H / 2) {
    auto = false;
    const k = Math.min(Math.max(view.k * factor, 0.05), 6);
    view = { k, x: x - (x - view.x) * k / view.k, y: y - (y - view.y) * k / view.k };
    draw();
  }
  const spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function hit([x, y]) {
    let best = null, near = 1e9;
    for (const n of nodes) {
      const d = Math.hypot(n.x * view.k + view.x - x, n.y * view.k + view.y - y);
      if (shown(n) && d < Math.max(n.r * view.k + 5, 14) && d < near) { best = n; near = d; }
    }
    return best;
  }
  function point(n) {
    if (n === hover) return;
    hover = n;
    canvas.classList.toggle("over", !!n);
    tip.hidden = !n;
    if (n) {
      tip.replaceChildren(make("b", {}, n.title), n.summary);
      const x = n.x * view.k + view.x, y = n.y * view.k + view.y, off = n.r * view.k + 24;
      tip.style.left = Math.max(0, Math.min(x - tip.offsetWidth / 2, W - tip.offsetWidth)) + "px";
      tip.style.top = (y + off + tip.offsetHeight > H ? y - n.r * view.k - 10 - tip.offsetHeight : y + off) + "px";
    }
    draw();
  }

  var drag = null;
  canvas.onpointerdown = (e) => {
    const at = spot(e);
    drag = { at, from: at, node: hit(at), moved: false };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    const at = spot(e);
    if (!drag) return point(hit(at));
    if (!drag.moved && Math.hypot(at[0] - drag.from[0], at[1] - drag.from[1]) < 5) return;
    drag.moved = true; auto = false;
    point(null);
    const dx = at[0] - drag.at[0], dy = at[1] - drag.at[1];
    drag.at = at;
    if (drag.node) {
      drag.node.x += dx / view.k; drag.node.y += dy / view.k;
      if (still) return draw(); // reduced motion: move only the dragged page
      heat = Math.max(heat, 0.15);
      run();
    } else { view.x += dx; view.y += dy; draw(); }
  };
  canvas.onpointerup = (e) => {
    const { node, moved } = drag ?? {};
    drag = null;
    if (!node || moved) return;
    // On touch screens the first tap previews a page and the second opens it.
    if (e.pointerType !== "mouse" && hover !== node) return point(node);
    location.href = node.url;
  };
  canvas.onpointercancel = () => { drag = null; };
  canvas.onpointerleave = (e) => { if (e.pointerType === "mouse") point(null); };
  canvas.addEventListener("wheel", (e) => {
    if (!full && !e.ctrlKey) return; // let the overview page scroll normally
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.0015), ...spot(e));
  }, { passive: false });

  // ---- start
  function size() {
    W = box.clientWidth; H = box.clientHeight - legend.offsetHeight;
    canvas.style.height = H + "px";
    canvas.width = W * devicePixelRatio; canvas.height = H * devicePixelRatio;
    draw();
  }
  W = box.clientWidth; H = box.clientHeight;
  readColors();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readColors(); draw(); });
  for (let i = 0; i < 80; i++) step(); // start from a rough layout, then settle on screen
  new ResizeObserver(size).observe(box);
  size();
  run();

  const focus = () => {
    let id = location.hash.slice(1);
    try { id = decodeURIComponent(id); } catch { return; } // damaged link
    const n = nodes.find((n) => n.id === id);
    if (!n) return;
    while (heat > 0.02) step();
    fit(); auto = false;
    view = { k: Math.max(view.k, 1.2), x: 0, y: 0 };
    view.x = W / 2 - n.x * view.k; view.y = H / 2 - n.y * view.k;
    point(n); draw();
  };
  addEventListener("hashchange", focus);
  focus();
})();
