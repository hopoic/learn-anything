(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const store = {
    get(k, d) { try { const v = localStorage.getItem("rt:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("rt:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const TOTAL = {{N_CH}};

  /* ---------- theme ---------- */
  const root = document.documentElement;
  const applyTheme = t => { if (t) root.setAttribute("data-theme", t); else root.removeAttribute("data-theme"); };
  let theme = store.get("theme", null); applyTheme(theme);
  const themeLabel = { null: "시스템", light: "라이트", dark: "다크" };
  const themeBtn = $("#themeBtn");
  const showTheme = () => { themeBtn.textContent = "테마: " + themeLabel[theme] + " (눌러서 전환)"; };
  showTheme();
  themeBtn.addEventListener("click", () => {
    theme = theme === null ? "light" : theme === "light" ? "dark" : null;
    applyTheme(theme); store.set("theme", theme); showTheme();
  });

  /* ---------- TOC: collapse on mobile, highlight active ---------- */
  const tocd = $("#tocd");
  const narrow = () => window.matchMedia("(max-width: 960px)").matches;
  if (narrow()) tocd.open = false;
  const links = $$("#tocl a");
  const byId = {}; links.forEach(a => byId[a.getAttribute("href").slice(1)] = a);
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { links.forEach(l => l.classList.remove("active")); const a = byId[e.target.id]; if (a) a.classList.add("active"); } });
    }, { rootMargin: "-20% 0px -70% 0px" });
    $$("section.chapter").forEach(s => io.observe(s));
  }
  links.forEach(a => a.addEventListener("click", () => { if (narrow()) tocd.open = false; }));

  /* ---------- progress ---------- */
  let done = store.get("done", {});
  function renderDone() {
    $$(".done-btn").forEach(b => { const on = !!done[b.dataset.done]; b.setAttribute("aria-pressed", on); b.textContent = on ? "완료함 ✓" : "이 장을 마쳤어요"; });
    $$(".toc .chk").forEach(c => c.textContent = done[c.dataset.c] ? "✓" : "");
    $("#meter").textContent = Object.values(done).filter(Boolean).length + " / " + TOTAL + " 완료";
  }
  $$(".done-btn").forEach(b => b.addEventListener("click", () => { done[b.dataset.done] = !done[b.dataset.done]; store.set("done", done); renderDone(); }));
  renderDone();

  /* ---------- code highlight + copy ---------- */
  const KW = {
    py: "def|return|if|elif|else|for|while|in|not|and|or|import|from|class|try|except|raise|with|as|None|True|False|break|continue|lambda|pass|is|assert|global|nonlocal|yield",
    c: "int|unsigned|signed|char|short|long|float|double|void|const|constexpr|static|static_cast|struct|typedef|return|if|else|for|while|do|break|continue|sizeof|include|define|pragma|auto|bool|true|false|template|typename|namespace|using|class|public|private|explicit|operator|this|nullptr|inline|_Atomic|_Alignas|_Static_assert|goto|enum|NULL|u64|uint32_t|uint64_t|int32_t|int64_t|size_t",
    v: "module|endmodule|input|output|inout|wire|reg|integer|parameter|localparam|always|initial|begin|end|if|else|for|assign|posedge|negedge|signed|case|endcase|default|generate|endgenerate|genvar|function|endfunction"
  };
  const TOKRE = {};
  Object.keys(KW).forEach(l => {
    const com = l === "py" ? "#[^\\n]*" : "\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/";
    const str = l === "py" ? '"""[\\s\\S]*?"""|f?"(?:\\\\.|[^"\\\\\\n])*"|f?\'(?:\\\\.|[^\'\\\\\\n])*\'' : '"(?:\\\\.|[^"\\\\\\n])*"';
    TOKRE[l] = new RegExp("(" + com + ")|(" + str + ")|\\b(" + KW[l] + ")\\b|(\\$\\w+|`\\w+|#\\s*(?:include|define|pragma)\\b)", "g");
  });
  TOKRE.asm = /(\/\/[^\n]*|;[^\n]*)|("[^"]*")|(?:^|(?<=\n))([a-z]\w*)|(#-?\w+)/g;
  TOKRE.sh = /((?:^|(?<=\s))#[^\n]*)|("[^"\n]*"|'[^'\n]*')|\b(sudo|echo|cat|for|do|done|in|cd|grep|if|then|fi)\b(?!-)|(\$\{?\w+\}?)/g;
  TOKRE.xml = /(<!--[\s\S]*?-->)|("[^"]*")|(<\/?[\w:]+|\/?>)|(\b[\w:]+(?==))/g;
  $$("pre code[data-lang]").forEach(el => {
    const re = TOKRE[el.dataset.lang]; if (!re) return;
    const src = el.textContent; let out = "", last = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      const cls = m[1] ? "tk-c" : m[2] ? "tk-s" : m[3] ? "tk-k" : "tk-p";
      out += '<span class="' + cls + '">' + esc(m[0]) + "</span>";
      last = re.lastIndex;
    }
    el.innerHTML = out + esc(src.slice(last));
  });
  $$(".cp").forEach(btn => btn.addEventListener("click", () => {
    const code = btn.closest(".code").querySelector("code");
    const ok = () => { btn.textContent = "복사됨"; setTimeout(() => btn.textContent = "복사", 1400); };
    const fallback = () => { const r = document.createRange(); r.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(r); btn.textContent = "선택됨 · Ctrl+C"; };
    try { navigator.clipboard.writeText(code.textContent).then(ok, fallback); } catch (e) { fallback(); }
  }));

  /* ---------- tabs: plain tabs, and arm64/amd64 tabs that switch together ---------- */
  const showTab = (box, i) => { $$("[role=tab]", box).forEach((t, k) => t.setAttribute("aria-selected", k === i)); $$(":scope > .panel", box).forEach((p, k) => { p.hidden = k !== i; }); };
  const setArch = a => { $$(".tabs[data-arch]").forEach(b => showTab(b, a === "x86" ? 1 : 0)); };
  $$(".tabs").forEach(box => $$("[role=tab]", box).forEach((t, i) => t.addEventListener("click", () => {
    if (box.hasAttribute("data-arch")) {
      const y = box.getBoundingClientRect().top; setArch(t.dataset.a); store.set("arch", t.dataset.a);
      window.scrollBy({ top: box.getBoundingClientRect().top - y, behavior: "instant" });
    } else showTab(box, i);
  })));
  setArch(store.get("arch", "arm"));

  /* ---------- small math + plotting toolkit ---------- */
  const TAU = 2 * Math.PI;
  const db = v => 20 * Math.log10(Math.max(v, 1e-12));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const f1 = (v, d = 1) => Number(v).toFixed(d);
  function rng(seed) {                         // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function gauss(r, n) {                        // n standard normal samples
    const g = new Float64Array(n);
    for (let i = 0; i < n; i += 2) {
      const u = Math.max(r(), 1e-12), v = r(), m = Math.sqrt(-2 * Math.log(u));
      g[i] = m * Math.cos(TAU * v); if (i + 1 < n) g[i + 1] = m * Math.sin(TAU * v);
    }
    return g;
  }
  /* axes: returns mappers and grid markup */
  function frame(o) {
    const { W, H } = o, L = o.L ?? 44, R = o.R ?? 26, T = o.T ?? 10, B = o.B ?? 26;
    const X = x => L + (x - o.x0) / (o.x1 - o.x0) * (W - L - R);
    const Y = y => T + (1 - (y - o.y0) / (o.y1 - o.y0)) * (H - T - B);
    let g = "";
    (o.yt || []).forEach(v => { g += '<line class="g" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="' + (L - 5) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + (o.yf ? o.yf(v) : v) + "</text>"; });
    (o.xt || []).forEach(v => { g += '<line class="g" x1="' + X(v) + '" x2="' + X(v) + '" y1="' + T + '" y2="' + (H - B) + '"/><text x="' + X(v) + '" y="' + (H - B + 15) + '" text-anchor="middle">' + (o.xf ? o.xf(v) : v) + "</text>"; });
    g += '<rect x="' + L + '" y="' + T + '" width="' + (W - L - R) + '" height="' + (H - T - B) + '" fill="none" class="ax"/>';
    if (o.xlab) g += '<text x="' + (W - R) + '" y="' + (H - 2) + '" text-anchor="end">' + o.xlab + "</text>";
    if (o.ylab) g += '<text class="yl" x="' + (L + 5) + '" y="' + (T + 13) + '">' + o.ylab + "</text>";
    return { X, Y, g, L, R, T, B, W, H, cy: (a, b) => clamp(Y(a), T, H - B) };
  }
  const poly = (xs, ys, F, cls) => {
    let d = "";
    for (let i = 0; i < xs.length; i++) d += (i ? "L" : "M") + F.X(xs[i]).toFixed(1) + " " + clamp(F.Y(ys[i]), F.T - 2, F.H - F.B + 2).toFixed(1);
    return '<path class="' + cls + '" d="' + d + '"/>';
  };
  const bindRange = (id, fmt, fn) => {
    const el = $("#" + id), out = $("#o" + id.charAt(0).toUpperCase() + id.slice(1));
    const upd = () => { if (out) out.textContent = fmt(+el.value); fn(); };
    el.addEventListener("input", upd);
    return upd;
  };
  const segGet = id => { const b = $("#" + id + " button[aria-pressed=true]"); return b ? b.dataset.v : null; };
  const segBind = (id, fn) => $("#" + id).addEventListener("click", e => {
    const b = e.target.closest("button[data-v]"); if (!b) return;
    $$("#" + id + " button").forEach(x => x.setAttribute("aria-pressed", x === b));
    fn();
  });

  /* clipped, unclamped path: pen lifts on non-finite values */
  const clipDef = (id, F) => '<defs><clipPath id="' + id + '"><rect x="' + F.L + '" y="' + F.T + '" width="' + (F.W - F.L - F.R) + '" height="' + (F.H - F.T - F.B) + '"/></clipPath></defs>';
  function pathU(xs, ys, F, cls, clip) {
    let d = "", pen = false;
    for (let i = 0; i < xs.length; i++) {
      const y = F.Y(ys[i]);
      if (!isFinite(y)) { pen = false; continue; }
      d += (pen ? "L" : "M") + F.X(xs[i]).toFixed(1) + " " + clamp(y, -5000, 5000).toFixed(1);
      pen = true;
    }
    return '<path class="' + cls + '" d="' + d + '"' + (clip ? ' clip-path="url(#' + clip + ')"' : "") + "/>";
  }
  const ln = (x1, y1, x2, y2, cls, extra) => '<line class="' + cls + '" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"' + (extra || "") + "/>";
  const dot = (x, y, cls, r) => '<circle class="' + cls + '" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (r || 4) + '"/>';
  const sgn = (v, d) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(d);
  const fmtNum = v => { const a = Math.abs(v); return a !== 0 && (a < 0.001 || a >= 1e5) ? v.toExponential(2) : v.toFixed(a < 1 ? 4 : a < 100 ? 3 : 1); };

