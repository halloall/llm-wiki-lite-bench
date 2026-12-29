// Search, mobile menu, and math/diagram rendering (loaded only on pages that need it).
(() => {
  const up = document.currentScript.dataset.up;
  const $ = (s) => document.querySelector(s);
  document.documentElement.classList.add("js");

  const menu = $(".menu");
  menu.onclick = () => menu.setAttribute("aria-expanded", $("#nav").classList.toggle("open"));

  const input = $(".search input"), results = $(".results");
  let index;
  const load = () => (index ??= fetch(up + "search.json").then((r) => r.json()));
  const count = (text, word) => Math.min(text.split(word).length - 1, 5);

  async function search() {
    const words = input.value.normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
    results.hidden = !words.length;
    if (!words.length) return;
    const pages = await load();
    const hits = [];
    for (const p of pages) {
      const f = (p.low ??= Object.fromEntries(
        ["title", "tags", "summary", "text"].map((k) => [k, p[k].normalize("NFKC").toLowerCase()])));
      let score = 0;
      for (const w of words) {
        const s = 10 * f.title.includes(w) + 5 * f.tags.includes(w) + 3 * f.summary.includes(w) + count(f.text, w);
        if (!s) { score = 0; break; }
        score += s;
      }
      if (score) hits.push([score, p]);
    }
    hits.sort((a, b) => b[0] - a[0]);
    results.replaceChildren(...hits.slice(0, 12).map(([, p]) => {
      const li = document.createElement("li"), a = document.createElement("a"), small = document.createElement("small");
      a.href = up + p.url;
      small.textContent = p.summary;
      a.append(p.title, small);
      li.append(a);
      return li;
    }));
    if (!hits.length) {
      const p = document.createElement("p");
      p.textContent = "No pages match. Try fewer or different words.";
      results.append(p);
    }
  }
  input.onfocus = load;
  input.oninput = search;
  input.onkeydown = (e) => { if (e.key === "Enter" && !results.hidden) results.querySelector("a")?.click(); };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") results.hidden = true;
    if (e.key === "/" && !e.target.closest("input, textarea")) { e.preventDefault(); input.focus(); }
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".search")) results.hidden = true; });

  const cdn = "https://cdn.jsdelivr.net/npm/";
  const add = (tag, attrs) => new Promise((resolve, reject) => {
    const el = Object.assign(document.createElement(tag), { crossOrigin: "anonymous", onload: resolve, onerror: reject }, attrs);
    document.head.append(el);
  });

  const math = document.querySelectorAll(".math");
  if (math.length) {
    add("link", { rel: "stylesheet", href: cdn + "katex@0.19.2/dist/katex.min.css",
      integrity: "sha384-pHXqrv3W6LFGpC4ffQEL90CJmTBI3rdcCWFOTfFiHrD3lMEY5zC3v4hYBhS2YGIi" });
    add("script", { src: cdn + "katex@0.19.2/dist/katex.min.js",
      integrity: "sha384-e3vlPAvhDRdkx+oYeJja1PD+npQ2/+zdMck4nH0/fqHOCK2iDt9S3/RYjeuZwKFJ" })
      .then(() => math.forEach((el) => katex.render(el.textContent, el,
        { displayMode: el.classList.contains("block"), throwOnError: false })));
  }

  if ($("pre.mermaid")) {
    add("script", { src: cdn + "mermaid@13.0.0/dist/mermaid.min.js",
      integrity: "sha384-TxQHtmX41zT7+Usuq2Lc2q3Scx8O5jnvSSzQp9Gc4i6ikEsihcZ8gi3eLehP3b5F" })
      .then(() => {
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict",
          theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "neutral" });
        return mermaid.run({ suppressErrors: true });
      });
  }
})();
