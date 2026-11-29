/* C++ track: shared script for the hub page and the week pages.
 * - progress, answers and code are kept in localStorage under the "cpt:" prefix
 * - exercises are compiled and run through CppRunner (assets/runner.js)
 * - the optional Claude tutor calls api.anthropic.com directly from this browser;
 *   the API key is typed in locally and never leaves this browser except in
 *   requests to api.anthropic.com
 */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- storage ---------- */
  const PFX = "cpt:";
  const store = {
    get(k, d) { try { const v = localStorage.getItem(PFX + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(PFX + k); } catch (e) {} }
  };

  const TRACK = window.TRACK || { week: null, exercises: {}, check: "" };
  const WEEK = TRACK.week;

  /* ---------- theme ---------- */
  const themeBtn = $("#themeBtn");
  const applyTheme = (t) => { if (t === "system") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t); };
  let theme = store.get("theme", "system");
  applyTheme(theme);
  if (themeBtn) themeBtn.addEventListener("click", () => {
    theme = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
    store.set("theme", theme); applyTheme(theme);
  });

  /* ---------- TOC: collapse on mobile, highlight the active section ---------- */
  const tocd = $("#tocd");
  if (tocd && window.matchMedia("(max-width:960px)").matches) tocd.open = false;
  const links = $$("#tocl a[href^='#']");
  if (links.length && "IntersectionObserver" in window) {
    const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((ents) => {
      ents.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => a.classList.remove("active"));
        const a = byId.get(en.target.id); if (a) a.classList.add("active");
      });
    }, { rootMargin: "-10% 0px -80% 0px" });
    byId.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  /* ---------- C/C++ syntax highlight ---------- */
  const KW = "alignas|alignof|auto|bool|break|case|catch|char|char8_t|class|concept|const|consteval|constexpr|constinit|const_cast|continue|co_await|co_return|co_yield|decltype|default|delete|do|double|dynamic_cast|else|enum|explicit|export|extern|false|final|float|for|friend|goto|if|inline|int|long|mutable|namespace|new|noexcept|nullptr|operator|override|private|protected|public|register|reinterpret_cast|requires|restrict|return|short|signed|sizeof|static|static_assert|static_cast|struct|switch|template|this|thread_local|throw|true|try|typedef|typeid|typename|union|unsigned|using|virtual|void|volatile|while|NULL";
  const TOK = new RegExp(
    "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)" +                // 1 comment
    "|(^[ \\t]*#[^\\n]*)" +                                   // 2 preprocessor line
    "|(\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])+')" + // 3 string / char
    "|\\b(" + KW + ")\\b" +                                    // 4 keyword
    "|\\b(std)(?=::)" +                                        // 5 std
    "|\\b(\\d[\\d'.]*(?:[xX][\\da-fA-F']+)?[uUlLfF]*)\\b", "gm"); // 6 number
  function highlight(src) {
    let out = "", last = 0, m;
    TOK.lastIndex = 0;
    while ((m = TOK.exec(src))) {
      if (m[0] === "") { TOK.lastIndex++; continue; }
      out += esc(src.slice(last, m.index));
      const cls = m[1] ? "tk-c" : m[2] ? "tk-p" : m[3] ? "tk-s" : m[4] ? "tk-k" : m[5] ? "tk-t" : "tk-n";
      out += '<span class="' + cls + '">' + esc(m[0]) + "</span>";
      last = TOK.lastIndex;
    }
    return out + esc(src.slice(last));
  }
  function paint(root) {
    $$("pre code[data-lang]", root || document).forEach((el) => { if (!el.dataset.hl) { el.innerHTML = highlight(el.textContent); el.dataset.hl = "1"; } });
  }
  paint();

  /* ---------- engine settings ---------- */
  const engineSel = $("#engineSel");
  if (engineSel) {
    engineSel.value = store.get("engine", "auto");
    engineSel.addEventListener("change", () => store.set("engine", engineSel.value));
  }
  const engine = () => (engineSel ? engineSel.value : "auto");

  /* ---------- autosaved fields: [data-ans] textareas and [data-field] inputs ---------- */
  function bindFields(root) {
    $$("[data-ans],[data-field]", root || document).forEach((el) => {
      if (el._bound) return; el._bound = true;
      const key = el.dataset.ans ? "ans:" + el.dataset.ans : "fld:" + el.dataset.field;
      const v = store.get(key, null);
      if (v != null) el.value = v;
      el.addEventListener("input", () => { store.set(key, el.value); refreshProgress(); });
    });
  }
  const ans = (id) => store.get("ans:" + id, "");
  const fld = (id) => store.get("fld:" + id, "");

  /* ---------- exercises ---------- */
  const exState = (id) => store.get("ex:" + WEEK + ":" + id, {});
  const setExState = (id, patch) => { const s = Object.assign(exState(id), patch); store.set("ex:" + WEEK + ":" + id, s); return s; };
  const lastRun = {};   // exercise id -> text of the last compiler/run output (for the tutor)

  // Builds one translation unit: check.hpp + the learner's file + the test file.
  // #line directives keep file names and line numbers in diagnostics meaningful.
  function assemble(ex, code, tier) {
    const stripLocal = (src) => src.split("\n").map((l) => (/^\s*#\s*include\s*"/.test(l) || /^\s*#\s*pragma\s+once/.test(l)) ? "" : l).join("\n");
    if (ex.type === "run") return code;
    return [
      "#define TIER " + tier,
      '#line 1 "check.hpp"', stripLocal(TRACK.check),
      '#line 1 "' + ex.file + '"', stripLocal(code),
      '#line 1 "' + ex.testFile + '"', stripLocal(ex.test), ""
    ].join("\n");
  }
  window.__assemble = assemble;   // used by the build check

  function renderExercise(host) {
    const id = host.dataset.ex, ex = TRACK.exercises[id];
    if (!ex) { host.textContent = "exercise data missing: " + id; return; }
    const saved = exState(id);
    const tiers = ex.tiers || 1;
    const tierSel = tiers > 1
      ? '<label>단계 <select class="tier">' + Array.from({ length: tiers }, (_, i) => '<option value="' + (i + 1) + '">' + (i + 1) + " / " + tiers + "</option>").join("") + "</select></label>"
      : "";
    host.innerHTML =
      '<div class="code exbox"><div class="bar"><span class="fn">' + esc(ex.file) + '</span><span class="acts">' + tierSel +
      '<button type="button" class="resetb">원래대로</button><button type="button" class="dlb">내려받기</button>' +
      '<button type="button" class="rb">▶ ' + (ex.type === "run" ? "실행" : "테스트 실행") + "</button></span></div>" +
      '<div class="edwrap"><div class="gutter" aria-hidden="true"></div><textarea class="ed" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="' + esc(ex.file) + ' 편집기"></textarea></div>' +
      (ex.test ? '<details class="src"><summary>테스트 코드 보기 · ' + esc(ex.testFile) + '</summary><pre><code data-lang="cpp"></code></pre></details>' : "") +
      '<div class="runout"><div class="rhead"><span class="chip"><i class="dot"></i><span class="st">대기</span></span><span class="acts"><button type="button" class="stopb" hidden>■ 중지</button></span></div>' +
      '<div class="prog" hidden><i></i></div><pre class="o-note"></pre><pre class="o-comp"></pre><pre class="o-out"></pre><pre class="o-err"></pre></div></div>' +
      '<div class="exmeta"><span class="best"></span><label>실제 시간 <input class="min" type="number" min="0" inputmode="numeric" data-field="' + WEEK + "." + id + '.min" placeholder="분"></label>' +
      '<input class="stuck" type="text" data-field="' + WEEK + "." + id + '.stuck" placeholder="막힌 곳 (한 줄)"></div>';

    const ta = $("textarea.ed", host), gutter = $(".gutter", host), out = $(".runout", host);
    const sel = $("select.tier", host);
    ta.value = saved.code != null ? saved.code : ex.skeleton;
    if (sel && saved.tierSel) sel.value = String(Math.min(tiers, saved.tierSel));
    if (ex.test) $("details.src code", host).textContent = ex.test;

    const syncGutter = () => {
      const n = ta.value.split("\n").length;
      if (gutter._n !== n) { gutter._n = n; gutter.textContent = Array.from({ length: n }, (_, i) => i + 1).join("\n"); }
      gutter.scrollTop = ta.scrollTop;
    };
    const fit = () => { ta.rows = Math.min(46, Math.max(8, ta.value.split("\n").length + 1)); };
    fit(); syncGutter();
    ta.addEventListener("scroll", () => { gutter.scrollTop = ta.scrollTop; });
    let saveT = 0;
    ta.addEventListener("input", () => { syncGutter(); clearTimeout(saveT); saveT = setTimeout(() => setExState(id, { code: ta.value }), 300); });
    ta.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); return; }
      if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); ta.setRangeText("    ", ta.selectionStart, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input")); }
    });
    if (sel) sel.addEventListener("change", () => setExState(id, { tierSel: +sel.value }));
    $(".resetb", host).addEventListener("click", () => {
      if (ta.value !== ex.skeleton && !window.confirm("작성한 코드를 지우고 처음 상태로 되돌릴까요?")) return;
      ta.value = ex.skeleton; setExState(id, { code: ex.skeleton }); fit(); syncGutter();
    });
    $(".dlb", host).addEventListener("click", () => download(ex.file, ta.value));

    const setSt = (dot, text) => { $(".dot", out).className = "dot " + dot; $(".st", out).textContent = text; };
    const showBest = () => {
      const s = exState(id), el = $(".best", host);
      if (ex.type === "run") { el.textContent = s.ran ? "실행함" : "아직 실행 안 함"; el.classList.toggle("ok", !!s.ran); return; }
      const b = s.best || 0;
      el.textContent = "통과한 단계 " + b + " / " + tiers; el.classList.toggle("ok", b >= tiers);
    };
    showBest();

    let busy = false, ctl = null;
    $(".stopb", out).addEventListener("click", () => { if (ctl) ctl.abort(); });
    async function run() {
      if (busy || !window.CppRunner) return;
      busy = true; const rb = $(".rb", host); rb.disabled = true;
      ctl = new AbortController(); $(".stopb", out).hidden = false;
      ["o-note", "o-comp", "o-out", "o-err"].forEach((c) => { $("." + c, out).textContent = ""; });
      const prog = $(".prog", out), bar = $(".prog i", out), notes = [];
      const tier = sel ? +sel.value : 1;
      setExState(id, { code: ta.value });
      setSt("busy", "준비 중…");
      const res = await window.CppRunner.run({ code: assemble(ex, ta.value, tier), stdin: "", std: "c++20", opt: "1", engine: engine() }, ctl.signal, {
        phase(p) {
          if (p.startsWith("remote:")) setSt("busy", "컴파일·실행 중 · " + window.CppRunner.ENGINE_LABEL[p.slice(7)] + " …");
          else if (p === "compile") setSt("busy", "컴파일 중 · 브라우저 내장 Clang …");
          else if (p === "run") { setSt("busy", "실행 중 …"); prog.hidden = true; }
        },
        progress(f, bytes) {
          prog.hidden = false;
          bar.style.width = (f == null ? Math.min(95, bytes / 1048576) : f * 100) + "%";
          setSt("busy", "내장 컴파일러 준비 중 " + (f == null ? Math.round(bytes / 1048576) + " MB" : Math.round(f * 100) + "%") + " (최초 1회)");
        },
        stream(kind, text) { $(kind === "stdout" ? ".o-out" : ".o-err", out).textContent = text; },
        note(t) { notes.push(t); $(".o-note", out).textContent = notes.join("\n"); }
      });
      prog.hidden = true; $(".stopb", out).hidden = true; busy = false; rb.disabled = false; ctl = null;
      $(".o-note", out).textContent = res.fallbackNote ? res.fallbackNote.split("\n").map((s) => "· " + s).join("\n") + "\n→ " + res.label + "(으)로 실행했습니다." : "";
      const comp = (res.compile || "").trim();
      $(".o-comp", out).textContent = comp;
      $(".o-out", out).textContent = res.stdout;
      let err = res.stderr || "";
      if (res.signal) err += (err ? "\n" : "") + "[" + res.signal + "]";
      if (res.error) err += (err ? "\n" : "") + res.error + "\n네트워크 연결을 확인하거나, 실행 엔진을 '브라우저 내장'으로 바꿔 보세요.";
      $(".o-err", out).textContent = err;
      lastRun[id] = ("[tier " + tier + "]\n" + [comp, res.stdout, err].filter(Boolean).join("\n")).slice(0, 6000);
      if (!res.engine) { setSt("bad", res.signal || "실행하지 못함"); return; }
      const meta = " · " + (res.ms / 1000).toFixed(1) + "s · " + res.label;
      if (!res.compiled) { setSt("bad", "컴파일 오류" + meta); return; }
      if (ex.type === "run") {
        setSt(res.exitCode === 0 ? "ok" : "bad", "exit " + res.exitCode + meta);
        setExState(id, { ran: true });
      } else {
        const pass = res.exitCode === 0 && /->\s*PASS/.test(res.stdout);
        setSt(pass ? "ok" : "bad", (pass ? "단계 " + tier + " 통과" : "단계 " + tier + " 실패") + meta);
        if (pass) setExState(id, { best: Math.max(exState(id).best || 0, tier) });
      }
      showBest(); refreshProgress();
    }
    $(".rb", host).addEventListener("click", run);
    host._code = () => ta.value;
  }

  function download(name, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    a.download = name; document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      const ta = document.createElement("textarea"); ta.value = text; document.body.append(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (e2) {}
      ta.remove(); return ok;
    }
  }

  /* ---------- Claude integration (bring your own key; kept in this browser only) ---------- */
  const CL_KEY = PFX + "claude";
  const MODELS = [
    ["claude-sonnet-5-5", "Claude Sonnet 5.5"],
    ["claude-opus-5-5", "Claude Opus 5.5"],
    ["claude-haiku-5-5", "Claude Haiku 5.5"],
    ["claude-fable-5-2", "Claude Fable 5.2"]
  ];
  const DEFAULT_MODEL = "claude-sonnet-5-5", DEFAULT_REVIEW_MODEL = "claude-opus-5-5";
  let memCfg = null;   // "this tab only" mode keeps the key in memory + sessionStorage
  function claudeCfg() {
    if (memCfg) return memCfg;
    try {
      const s = sessionStorage.getItem(CL_KEY) || localStorage.getItem(CL_KEY);
      if (s) return JSON.parse(s);
    } catch (e) {}
    return null;
  }
  function saveClaudeCfg(cfg, persist) {
    try { localStorage.removeItem(CL_KEY); sessionStorage.removeItem(CL_KEY); } catch (e) {}
    memCfg = cfg;
    if (!cfg) return;
    try { (persist ? localStorage : sessionStorage).setItem(CL_KEY, JSON.stringify(cfg)); } catch (e) {}
  }
  const hasClaude = () => { const c = claudeCfg(); return !!(c && c.key); };

  // Output limits leave room for models whose thinking is always on (it counts against max_tokens).
  const MAX_TOKENS = { chat: 6000, review: 12000, test: 512 };
  const modelFor = (cfg, mode) => (mode === "review" ? (cfg.reviewModel || cfg.model) : cfg.model);
  async function callClaude(system, messages, opts) {
    opts = opts || {};
    const cfg = opts.cfg || claudeCfg();
    if (!cfg || !cfg.key) throw new Error("API 키가 설정되지 않았습니다.");
    const model = opts.model || cfg.model;
    let r;
    try {
      r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": cfg.key,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify({ model, max_tokens: opts.maxTokens || MAX_TOKENS.chat, system, messages })
      });
    } catch (e) { throw new Error("네트워크 오류로 api.anthropic.com에 연결하지 못했습니다."); }
    let data = null; try { data = await r.json(); } catch (e) {}
    if (!r.ok) {
      const m = data && data.error ? data.error.type + ": " + data.error.message : "HTTP " + r.status;
      throw new Error(r.status === 401 ? "인증 실패(키를 확인하세요) — " + m : m);
    }
    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
    if (opts.raw) return text;
    if (!text.trim()) throw new Error("모델이 길이 한도 안에서 답을 내지 못했습니다. 다시 시도하거나 다른 모델을 고르세요.");
    return data.stop_reason === "max_tokens" ? text + "\n\n(응답이 길이 한도에서 잘렸습니다. 이어서 질문하면 계속합니다.)" : text;
  }

  const TUTOR_SYSTEM = [
    "You are a C++ tutor inside a self-study training track.",
    "Learner: a systems software engineer with about 20 years of C and embedded Linux experience (BSP, drivers, bootloaders) who is new to C++. The goal is real expertise, so the learner must do the thinking and the typing.",
    "Language: reply in Korean. Code, identifiers and code comments stay in English.",
    "Rules:",
    "- Never write the full solution to an exercise, and never rewrite the learner's whole file. A code fragment in a reply is at most 6 lines.",
    "- HINT mode has levels. Level 1: a guiding question or the direction to look, no API names needed beyond what the exercise text already says. Level 2: name the exact language feature or library call and what it does. Level 3: a short fragment (at most 6 lines) that shows the idiom on a different, smaller example — not the exercise's answer.",
    "- ERROR mode: explain what the first compiler error or failing check means and why the compiler says it, map it to the line in the learner's file, and say what to look at. Do not paste the corrected code.",
    "- REVIEW mode: act as a strict but fair senior reviewer. Give at most five findings, most important first: correctness, then C++ idiom (explicit, const-correctness, parameter passing, member initializer lists, invariants, ownership), then naming and complexity. For each: what, why it matters, and a pointer to the fix. Then one thing that was done well. Where useful, contrast with how it would look in C.",
    "- ANSWERS mode: the learner wrote short answers to conceptual questions. For each answer say whether it is correct, partly correct or wrong, correct any misconception precisely, and add the one detail an expert would add. Do not just restate the answer.",
    "- ASK mode: answer the question directly and concisely, but if answering would hand over the exercise solution, give a level-2 hint instead and say so.",
    "- Be precise about C++ semantics (C++20). If you are not sure, say so. Do not flatter. Keep replies under about 300 words unless reviewing."
  ].join("\n");

  function exerciseContext(id) {
    const ex = TRACK.exercises[id], host = $('.ex[data-ex="' + id + '"]');
    const parts = ["Exercise: " + ex.title + " (" + ex.file + ")"];
    parts.push("--- Exercise specification / starting file ---\n" + ex.skeleton);
    if (ex.test) parts.push("--- Test file (" + ex.testFile + ") ---\n" + ex.test.slice(0, 7000));
    parts.push("--- Learner's current code ---\n" + (host && host._code ? host._code() : ""));
    const s = exState(id);
    if (ex.type !== "run") parts.push("Highest tier passed so far: " + (s.best || 0) + " of " + (ex.tiers || 1));
    if (lastRun[id]) parts.push("--- Output of the last build/run ---\n" + lastRun[id]);
    return parts.join("\n\n");
  }
  function answersContext(prefix) {
    const rows = $$('[data-ans^="' + prefix + '"]').map((el) => {
      const q = el.closest(".qa"); const qt = q ? ($("p", q) || q).textContent.trim() : el.dataset.ans;
      return "Q (" + el.dataset.ans + "): " + qt + "\nA: " + (el.value.trim() || "(blank)");
    });
    return rows.join("\n\n");
  }

  // Very small Markdown renderer for tutor replies: fences, inline code, bold, lists.
  function md(text) {
    const outp = [];
    text.split(/```/).forEach((seg, i) => {
      if (i % 2) {
        const body = seg.replace(/^[a-zA-Z+]*\n/, "");
        outp.push("<pre><code>" + highlight(body.replace(/\n$/, "")) + "</code></pre>");
      } else {
        seg.split(/\n{2,}/).forEach((p) => {
          if (!p.trim()) return;
          let h = esc(p.trim())
            .replace(/`([^`\n]+)`/g, "<code>$1</code>")
            .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
            .replace(/^#{1,4}\s+(.*)$/gm, "<strong>$1</strong>")
            .replace(/^\s*[-*]\s+/gm, "• ")
            .replace(/\n/g, "<br>");
          outp.push("<p>" + h + "</p>");
        });
      }
    });
    return outp.join("");
  }

  function renderTutor(host) {
    const id = host.dataset.tutor, hasEx = !!TRACK.exercises[id];
    const ansPrefix = host.dataset.answers || "";
    const btn = (mode, label) => '<button type="button" class="btn" data-mode="' + mode + '">' + label + "</button>";
    host.innerHTML =
      '<header><b>Claude 튜터</b><span class="tstate"></span></header><div class="row">' +
      (hasEx ? btn("hint", "힌트 1/3") + btn("error", "오류 설명") + btn("review", "코드 리뷰") : "") +
      (ansPrefix ? btn("answers", host.dataset.answersLabel || "답안 피드백") : "") +
      '</div><div class="ask"><textarea placeholder="질문을 적으세요 (예: const 참조와 값 전달 중 무엇을 골라야 하나요?)" aria-label="튜터에게 질문"></textarea>' +
      '<button type="button" class="btn pri" data-mode="ask">질문</button></div><div class="tlog" aria-live="polite"></div>' +
      '<div class="tnote"></div>';
    const log = $(".tlog", host), note = $(".tnote", host), state = $(".tstate", host);
    const history = [];
    let hintLevel = 1, busy = false;
    const paintState = () => {
      const on = hasClaude();
      const c = claudeCfg();
      const rm = on ? modelFor(c, "review") : "";
      state.textContent = on ? "연동됨 · " + c.model + (hasEx && rm !== c.model ? " · 리뷰 " + rm : "") : "연동 안 됨";
      note.innerHTML = on
        ? "힌트는 세 단계로 나옵니다. 15분 이상 스스로 시도한 뒤에 쓰세요."
        : 'API 키가 없어도 됩니다. 버튼을 누르면 질문 내용을 복사하니 Claude 대화에 붙여넣으세요. 페이지 안에서 바로 답을 받으려면 <a href="#" class="opencl">Claude 연동 설정</a>을 여세요.';
      const l = $(".opencl", note); if (l) l.addEventListener("click", (e) => { e.preventDefault(); openClaudeDialog(); });
    };
    paintState(); host._paint = paintState;
    const add = (cls, html) => { const d = document.createElement("div"); d.className = "tmsg " + cls; d.innerHTML = html; log.append(d); return d; };

    async function send(mode) {
      if (busy) return;
      const q = $(".ask textarea", host);
      let label, body;
      if (mode === "hint") { label = "힌트 " + hintLevel + "단계 요청"; body = "MODE: HINT, level " + hintLevel + ".\n\n" + exerciseContext(id); }
      else if (mode === "error") { label = "오류 설명 요청"; body = "MODE: ERROR. Explain the first error or failing check in the last build/run output.\n\n" + exerciseContext(id); if (!lastRun[id]) { add("err", "먼저 테스트를 한 번 실행하세요."); return; } }
      else if (mode === "review") { label = "코드 리뷰 요청"; body = "MODE: REVIEW.\n\n" + exerciseContext(id); }
      else if (mode === "answers") { label = "답안 피드백 요청"; body = "MODE: ANSWERS.\n\n" + (hasEx ? exerciseContext(id) + "\n\n" : "") + "--- Learner's written answers ---\n" + answersContext(ansPrefix); }
      else {
        if (!q.value.trim()) { q.focus(); return; }
        label = q.value.trim(); body = "MODE: ASK.\nQuestion: " + q.value.trim() + (hasEx ? "\n\n" + exerciseContext(id) : "");
      }
      if (!hasClaude()) {
        const ok = await copyText(TUTOR_SYSTEM + "\n\n=====\n\n" + body);
        add("me", esc(label));
        add(ok ? "" : "err", ok ? "질문과 코드를 클립보드에 복사했습니다. Claude 대화에 붙여넣으세요." : "복사하지 못했습니다. 브라우저의 클립보드 권한을 확인하세요.");
        return;
      }
      busy = true; $$("button", host).forEach((b) => { b.disabled = true; });
      add("me", esc(label));
      const wait = add("", "답을 기다리는 중…");
      history.push({ role: "user", content: body });
      try {
        const review = mode === "review";
        const reply = await callClaude(TUTOR_SYSTEM, history.slice(-6), { model: modelFor(claudeCfg(), mode), maxTokens: review ? MAX_TOKENS.review : MAX_TOKENS.chat });
        history.push({ role: "assistant", content: reply });
        wait.innerHTML = md(reply);
        if (mode === "hint") { hintLevel = Math.min(3, hintLevel + 1); const hb = $('[data-mode="hint"]', host); if (hb) hb.textContent = "힌트 " + hintLevel + "/3"; }
        if (mode === "ask") q.value = "";
      } catch (e) {
        history.pop();
        wait.className = "tmsg err"; wait.textContent = "요청 실패: " + e.message;
      }
      busy = false; $$("button", host).forEach((b) => { b.disabled = false; });
    }
    host.addEventListener("click", (e) => { const b = e.target.closest("button[data-mode]"); if (b) send(b.dataset.mode); });
  }

  /* settings dialog */
  const picker = (cls, label) =>
    "<label>" + label + '<select class="' + cls + '">' + MODELS.map((m) => '<option value="' + m[0] + '">' + esc(m[1]) + "</option>").join("") +
    '<option value="custom">직접 입력…</option></select></label><label hidden>모델 ID<input type="text" class="' + cls + 'c" spellcheck="false" placeholder="claude-…"></label>';
  let dlg = null;
  function openClaudeDialog() {
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.className = "dlg";
      dlg.innerHTML =
        '<header><span>Claude 연동 설정</span><button type="button" class="x" aria-label="닫기">×</button></header><div class="body">' +
        "<ul><li>API 키는 <b>이 브라우저에만</b> 저장됩니다. 저장소나 이 사이트의 서버로는 전송되지 않습니다.</li>" +
        "<li>키는 <code>api.anthropic.com</code>으로 요청을 보낼 때만 쓰입니다. 튜터에게 보내는 코드와 답안도 그 요청에 담겨 Anthropic API로 전송됩니다.</li>" +
        "<li>사용량은 본인 API 계정에 과금됩니다. 지출 한도를 건 전용 키를 쓰는 것을 권합니다.</li>" +
        "<li>이 브라우저 프로필을 쓰는 사람과 <code>hopoic.github.io</code>의 다른 페이지는 저장된 키를 읽을 수 있습니다. 공용 PC에서는 '이 탭에서만'을 고르세요.</li></ul>" +
        '<label>Anthropic API 키<input type="password" class="k" autocomplete="off" spellcheck="false" placeholder="sk-ant-…"></label>' +
        picker("m", "기본 모델 — 힌트, 오류 설명, 질문, 답안 피드백 (권장: Sonnet 5.5)") +
        picker("r", "코드 리뷰 모델 (권장: Opus 5.5)") +
        '<div><label class="radio"><input type="radio" name="clp" value="local" checked><span>이 브라우저에 저장 (다음에도 유지)</span></label>' +
        '<label class="radio"><input type="radio" name="clp" value="session"><span>이 탭에서만 사용 (탭을 닫으면 사라짐)</span></label></div>' +
        '<div class="row"><button type="button" class="btn pri save">저장</button><button type="button" class="btn test">연결 테스트</button><button type="button" class="btn clear">키 지우기</button></div>' +
        '<div class="status"></div></div>';
      document.body.append(dlg);
      const k = $(".k", dlg), st = $(".status", dlg);
      const say = (cls, t) => { st.className = "status " + cls; st.textContent = t; };
      const pick = (c) => { const sel = $("select." + c, dlg); return sel.value === "custom" ? $("input." + c + "c", dlg).value.trim() : sel.value; };
      const setPick = (c, v) => {
        const sel = $("select." + c, dlg), inp = $("input." + c + "c", dlg), known = MODELS.some((x) => x[0] === v);
        sel.value = known ? v : "custom"; inp.value = known ? "" : v; inp.parentElement.hidden = known;
      };
      ["m", "r"].forEach((c) => $("select." + c, dlg).addEventListener("change", (e) => { $("input." + c + "c", dlg).parentElement.hidden = e.target.value !== "custom"; }));
      const read = () => ({ key: k.value.trim(), model: pick("m"), reviewModel: pick("r") });
      $(".x", dlg).addEventListener("click", () => dlg.close());
      $(".save", dlg).addEventListener("click", () => {
        const c = read();
        if (!c.key) { say("r", "API 키를 입력하세요."); return; }
        if (!c.model || !c.reviewModel) { say("r", "모델 ID를 입력하세요."); return; }
        saveClaudeCfg(c, $('input[name="clp"]:checked', dlg).value === "local");
        say("g", "저장했습니다."); refreshClaudeUi();
      });
      $(".test", dlg).addEventListener("click", async () => {
        const c = read();
        if (!c.key || !c.model || !c.reviewModel) { say("r", "키와 모델을 먼저 입력하세요."); return; }
        const models = c.model === c.reviewModel ? [c.model] : [c.model, c.reviewModel];
        say("y", "연결 확인 중…");
        try {
          for (const model of models) await callClaude("Reply with the single word: ok", [{ role: "user", content: "ping" }], { cfg: c, model, maxTokens: MAX_TOKENS.test, raw: true });
          say("g", "연결되었습니다 (" + models.join(", ") + ").");
        } catch (e) { say("r", "실패: " + e.message); }
      });
      $(".clear", dlg).addEventListener("click", () => { saveClaudeCfg(null); memCfg = null; k.value = ""; say("y", "이 브라우저에서 키를 지웠습니다."); refreshClaudeUi(); });
      dlg._fill = () => {
        const c = claudeCfg(); st.className = "status"; st.textContent = "";
        k.value = c ? c.key : "";
        setPick("m", c && c.model ? c.model : DEFAULT_MODEL);
        setPick("r", c && c.reviewModel ? c.reviewModel : c && c.model ? c.model : DEFAULT_REVIEW_MODEL);
        let persisted = false; try { persisted = !!localStorage.getItem(CL_KEY); } catch (e) {}
        $('input[name="clp"][value="' + (c && !persisted ? "session" : "local") + '"]', dlg).checked = true;
      };
    }
    dlg._fill();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  }
  function refreshClaudeUi() {
    const b = $("#claudeBtn");
    if (b) { const on = hasClaude(); $(".st", b).textContent = on ? "연동됨" : "설정 안 됨"; $(".st", b).classList.toggle("on", on); }
    $$(".tutor").forEach((t) => { if (t._paint) t._paint(); });
  }
  const claudeBtn = $("#claudeBtn");
  if (claudeBtn) claudeBtn.addEventListener("click", openClaudeDialog);
  $$("[data-open-claude]").forEach((el) => el.addEventListener("click", (e) => { e.preventDefault(); openClaudeDialog(); }));

  /* ---------- retrieval rounds: due dates from the base date ---------- */
  function refreshDue() {
    $$("details.round").forEach((d) => {
      const base = fld(d.dataset.base), due = $(".due", d);
      if (!due) return;
      if (!base) { due.textContent = "기준일을 입력하면 날짜가 표시됩니다"; return; }
      const t = new Date(base + "T00:00:00"); t.setDate(t.getDate() + (+d.dataset.offset || 0));
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const diff = Math.round((t - today) / 86400000);
      const done = fld(d.dataset.score) !== "";
      due.textContent = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0") +
        (done ? " · 완료" : diff > 0 ? " · " + diff + "일 뒤" : diff === 0 ? " · 오늘" : " · " + (-diff) + "일 지남");
    });
  }

  /* ---------- progress ---------- */
  function weekProgress(week, exIds, tiersOf, rounds) {
    let done = 0;
    exIds.forEach((id) => {
      const s = store.get("ex:" + week + ":" + id, {});
      if (tiersOf[id] === 0 ? !!s.ran : (s.best || 0) >= tiersOf[id]) done++;
    });
    let ret = 0; for (let r = 1; r <= rounds; r++) if (store.get("fld:" + week + ".ret.r" + r + ".score", "") !== "") ret++;
    return { done, total: exIds.length, ret, rounds };
  }
  function refreshProgress() {
    refreshDue();
    if (WEEK) {
      const ids = Object.keys(TRACK.exercises);
      ids.forEach((id) => {
        const ex = TRACK.exercises[id], s = exState(id);
        const ok = ex.type === "run" ? !!s.ran : (s.best || 0) >= (ex.tiers || 1);
        const chk = $('.chk[data-c="' + id + '"]'); if (chk) chk.textContent = ok ? "✓" : "";
      });
      const tiersOf = {}; ids.forEach((id) => { tiersOf[id] = TRACK.exercises[id].type === "run" ? 0 : (TRACK.exercises[id].tiers || 1); });
      const p = weekProgress(WEEK, ids, tiersOf, 3);
      const meter = $("#meter"); if (meter) meter.textContent = "과제 " + p.done + " / " + p.total;
    }
    $$("[data-week-prog]").forEach((el) => {
      const spec = JSON.parse(el.dataset.weekProg);
      const p = weekProgress(spec.week, Object.keys(spec.tiers), spec.tiers, spec.rounds || 3);
      el.textContent = "과제 " + p.done + "/" + p.total + " · 인출 " + p.ret + "/" + p.rounds;
    });
  }

  /* ---------- export for review ---------- */
  function buildExport() {
    const L = [];
    L.push("# C++ 트랙 " + (TRACK.weekTitle || WEEK) + " 제출");
    L.push("");
    L.push("| 과제 | 통과 단계 | 실제 시간(분) | 막힌 곳 |"); L.push("|---|---|---|---|");
    Object.keys(TRACK.exercises).forEach((id) => {
      const ex = TRACK.exercises[id], s = exState(id);
      L.push("| " + id + " " + ex.title + " | " + (ex.type === "run" ? (s.ran ? "실행함" : "-") : (s.best || 0) + " / " + (ex.tiers || 1)) + " | " + (fld(WEEK + "." + id + ".min") || "-") + " | " + (fld(WEEK + "." + id + ".stuck") || "-").replace(/\|/g, "/") + " |");
    });
    Object.keys(TRACK.exercises).forEach((id) => {
      const ex = TRACK.exercises[id], host = $('.ex[data-ex="' + id + '"]');
      L.push(""); L.push("## " + id + " — " + ex.title); L.push("");
      L.push("`" + ex.file + "`"); L.push("```cpp"); L.push((host && host._code ? host._code() : (exState(id).code || ex.skeleton)).replace(/\s+$/, "")); L.push("```");
      const qs = $$('[data-ans^="' + WEEK + "." + id + '."]');
      if (qs.length) {
        L.push(""); L.push("### 답안");
        qs.forEach((el) => {
          const q = el.closest(".qa"), p = q ? $("p", q) : null;
          L.push(""); L.push("**" + (p ? p.textContent.trim().replace(/\s+/g, " ") : el.dataset.ans) + "**"); L.push("");
          L.push(el.value.trim() || "(빈칸)");
        });
      }
    });
    const rounds = $$("details.round");
    if (rounds.length) {
      L.push(""); L.push("## 인출 복습"); L.push("");
      L.push("기준일: " + (fld(WEEK + ".ret.base") || "-"));
      rounds.forEach((d) => {
        const r = d.dataset.round, score = fld(d.dataset.score), missed = fld(WEEK + ".ret.r" + r + ".missed");
        L.push(""); L.push("### " + r + "회차 — 막힘 없이 답한 수: " + (score || "-") + " / 10" + (missed ? " · 막힌 문항: " + missed : ""));
        $$("[data-ans]", d).forEach((el, i) => { if (el.value.trim()) { L.push(""); L.push((i + 1) + ". " + el.value.trim()); } });
      });
    }
    return L.join("\n") + "\n";
  }
  const expBtn = $("#exportCopy"), expDl = $("#exportDl"), expSt = $("#exportStatus");
  if (expBtn) expBtn.addEventListener("click", async () => {
    const ok = await copyText(buildExport());
    expSt.hidden = false;
    expSt.className = "status " + (ok ? "g" : "r");
    expSt.textContent = ok ? "제출 내용을 복사했습니다. Claude 대화에 붙여넣으세요." : "복사하지 못했습니다. '파일로 받기'를 쓰세요.";
  });
  if (expDl) expDl.addEventListener("click", () => download("cpp-track-" + WEEK + "-submission.md", buildExport()));

  /* ---------- boot ---------- */
  $$(".ex[data-ex]").forEach(renderExercise);
  $$(".tutor[data-tutor]").forEach(renderTutor);
  bindFields(); paint(); refreshClaudeUi(); refreshProgress();
  if (window.CppRunner && $("#engineStatus")) {
    window.CppRunner.onStatus((s) => {
      const el = $("#engineStatus");
      el.textContent = s.localStatus === "ready" ? "브라우저 내장 컴파일러 준비됨" : s.localStatus === "downloading" ? "내장 컴파일러 내려받는 중…" : "";
    });
  }
})();
