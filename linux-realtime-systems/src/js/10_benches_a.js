
  /* ---------- shared bench helpers ---------- */
  const val = id => +$("#" + id).value;
  const txt = (x, y, s, cls, anchor) => '<text class="' + (cls || "") + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : "") + ">" + s + "</text>";
  const rect = (x, y, w, h, cls, extra) => '<rect class="' + cls + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(w, 0).toFixed(1) + '" height="' + h.toFixed(1) + '"' + (extra || "") + "/>";
  const status = (id, cls, html) => { const el = $("#" + id); el.className = "status " + cls; el.innerHTML = html; };
  const tiles = (id, arr) => { $("#" + id).innerHTML = arr.map(a => "<div><small>" + a[0] + "</small><b>" + a[1] + "</b></div>").join(""); };
  const num = v => v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + "백만" : Math.round(v).toLocaleString("ko-KR");
  /* "pick one" review lists, shared by the driver and RT-path benches */
  function triage(listId, scoreId, opts, items) {
    const pick = {};
    $("#" + listId).innerHTML = items.map((it, i) => '<div class="item" data-i="' + i + '"><div class="q"><code>' + esc(it.c) + "</code>" + (it.d ? "<br>" + it.d : "") + '</div><div class="seg">' +
      opts.map((o, k) => '<button type="button" data-k="' + k + '" aria-pressed="false">' + o + "</button>").join("") + '</div><div class="fb" hidden></div></div>').join("");
    $("#" + listId).addEventListener("click", e => {
      const b = e.target.closest("button[data-k]"); if (!b) return;
      const box = b.closest(".item"), i = +box.dataset.i, k = +b.dataset.k, it = items[i], fb = $(".fb", box);
      $$("button", box).forEach(x => x.setAttribute("aria-pressed", x === b));
      pick[i] = k; fb.hidden = false; fb.className = "fb " + (k === it.a ? "good" : "bad");
      fb.innerHTML = (k === it.a ? "맞습니다. " : "다시 보세요. 정답은 “" + opts[it.a] + "”. ") + it.w;
      const n = Object.keys(pick).length, ok = Object.keys(pick).filter(j => pick[j] === items[j].a).length;
      $("#" + scoreId).textContent = n + " / " + items.length + " 답함 · " + ok + "개 정답";
    });
  }

  /* ---------- 1-A tail latency ---------- */
  {
    const DUR = [["10초", 10], ["1분", 60], ["10분", 600], ["1시간", 3600], ["8시간", 28800], ["하루", 86400], ["일주일", 604800]];
    let seed = 7;
    const poisson = (r, m) => {
      if (m > 60) return Math.max(0, Math.round(m + Math.sqrt(m) * gauss(r, 2)[0]));
      let k = 0, p = Math.exp(-m), s = p, u = r(); while (u > s && k < 400) { k++; p *= m / k; s += p; } return k;
    };
    const cdf = x => { const z = Math.log(Math.max(x, 1e-9) / 12) / 0.35, t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), a = Math.abs(z) / Math.SQRT2;
      const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a); return z >= 0 ? (1 + e) / 2 : (1 - e) / 2; };
    const draw = () => {
      const r = rng(seed), p = Math.pow(10, val("tlP")), S = val("tlS"), D = DUR[val("tlN")], N = D[1] * 1000, lim = val("tlD");
      const x1 = Math.max(S * 1.35, lim * 1.15), nb = 60, w = x1 / nb, h = new Float64Array(nb);
      for (let i = 0; i < nb; i++) { const m = N * (cdf((i + 1) * w) - cdf(i * w)); h[i] = m > 0.02 ? poisson(r, m) : 0; }
      const nt = poisson(r, N * p); let max = 12 * Math.exp(0.35 * Math.sqrt(2 * Math.log(N))), over = 0, sum = 0;
      const show = Math.min(nt, 4000);
      for (let i = 0; i < show; i++) { const v = S * (0.7 + 0.6 * r()); max = Math.max(max, v); sum += v; if (v > lim) over++; h[Math.min(nb - 1, Math.floor(v / w))] += nt / show; }
      over = show ? Math.round(over * nt / show) : 0;
      const avg = 12.8 + (show ? sum / show : 0) * nt / N;
      const top = Math.ceil(Math.log10(N)) + 0.9, F = frame({ W: 600, H: 236, B: 42, T: 10, x0: 0, x1, y0: 0, y1: top, xt: [0, 1, 2, 3, 4].map(k => Math.round(x1 * k / 4 / 10) * 10), yt: [0, 2, 4, 6, 8].filter(v => v <= top), yf: v => v === 0 ? "1" : "10^" + v, xlab: "지연 (µs)", ylab: "횟수 (로그)" });
      let g = F.g;
      for (let i = 0; i < nb; i++) if (h[i] >= 1) { const y = F.Y(Math.max(Math.log10(h[i]), 0) + 0.12); g += rect(F.X(i * w) + 0.5, y, F.X(w) - F.X(0) - 1, F.H - F.B - y, (i + 0.5) * w > lim ? "t4" : "t1"); }
      g += ln(F.X(lim), F.T, F.X(lim), F.H - F.B, "sd") + txt(F.X(lim) + 4, F.T + 26, "허용", "lbl");
      $("#tlSvg").innerHTML = g;
      tiles("tlOut", [["평균", avg.toFixed(1) + " µs"], ["최대", max.toFixed(0) + " µs"], ["허용 초과", over.toLocaleString("ko-KR") + "번"], ["표본 수", num(N)]]);
      const day = 8.64e7 * p * (S * 0.7 > lim ? 1 : Math.max(0, Math.min(1, (S * 1.3 - lim) / (0.6 * S))));
      if (over) status("tlNote", "r", "허용 지연을 <strong>" + over.toLocaleString("ko-KR") + "번</strong> 넘겼습니다. 평균은 여전히 " + avg.toFixed(1) + "µs입니다. 평균만 보고했다면 아무도 몰랐을 것입니다.");
      else if (day > 0.5) status("tlNote", "y", "이번 측정은 통과입니다. 하지만 이 시스템은 하루에 평균 <strong>" + num(day) + "번</strong> 허용 지연을 넘깁니다. 측정이 짧아서 못 본 것입니다.");
      else status("tlNote", "g", "이 측정에서 넘지 않았습니다. 95% 신뢰로 말할 수 있는 것은 주기당 실패 확률이 " + (3 / N).toExponential(1) + " 이하라는 것까지입니다.");
    };
    bindRange("tlP", v => "10^" + v, draw)(); bindRange("tlS", v => v + "", draw)(); bindRange("tlN", v => DUR[v][0], draw)(); bindRange("tlD", v => v + "", draw)();
    $("#tlGo").addEventListener("click", () => { seed = (seed * 48271 + 11) % 2147483647; draw(); });
  }

  /* ---------- 2-A drift ---------- */
  {
    const draw = () => {
      const C = val("drC"), L = val("drL"), N = val("drN"), H = $("#drH").value, q = H === "hr" ? 0 : 1e6 / +H, r = rng(3);
      const up = t => q ? Math.ceil(t / q - 1e-9) * q : t, xs = [0], rel = [0], abs = [0];
      let tr = 0, ta = 0;
      for (let k = 1; k <= N; k++) {
        const j = L * (0.6 + 0.8 * r());
        tr = up(tr + C + 1000) + j;
        ta = ta + C >= k * 1000 ? ta + C : up(k * 1000) + j;
        xs.push(k); rel.push((tr - k * 1000) / 1000); abs.push((ta - k * 1000) / 1000);
      }
      const top = Math.max(rel[N], ...abs, 0.5) * 1.12, F = frame({ W: 600, H: 246, B: 42, x0: 0, x1: N, y0: 0, y1: top, xt: [0, N / 2, N], yt: [0, top / 2, top], yf: v => v < 10 ? v.toFixed(1) : v.toFixed(0), xlab: "주기 번호", ylab: "예정보다 늦은 시간 (ms)" });
      $("#drSvg").innerHTML = F.g + poly(xs, rel, F, "s") + poly(xs, abs, F, "a");
      tiles("drOut", [["상대: 총 밀림", rel[N].toFixed(1) + " ms"], ["절대: 총 밀림", abs[N].toFixed(2) + " ms"], ["상대: 실제 주파수", (N / (N + rel[N]) * 1000).toFixed(0) + " Hz"], ["절대: 최대 지연", Math.max(...abs).toFixed(2) + " ms"]]);
      if (q > 1000) status("drNote", "r", "알람이 " + q / 1000 + "ms 격자에서만 울립니다. 절대 시각을 써도 최대 " + Math.max(...abs).toFixed(1) + "ms 늦고, 놓친 주기가 한꺼번에 몰려 옵니다.");
      else if (C + L > 1000) status("drNote", "r", "일하는 시간과 지연의 합이 주기를 넘었습니다. 절대 시각으로도 따라잡지 못합니다. 이것은 드리프트가 아니라 과부하입니다.");
      else status("drNote", "y", "상대 수면은 주기마다 약 " + (rel[N] / N * 1000).toFixed(0) + "µs씩 밀립니다. 1kHz로 설계한 제어기가 실제로는 " + (N / (N + rel[N]) * 1000).toFixed(0) + "Hz로 돕니다. 절대 수면의 오차는 쌓이지 않습니다.");
    };
    bindRange("drC", v => v + "", draw)(); bindRange("drL", v => v + "", draw)(); bindRange("drN", v => v + "", draw)();
    $("#drH").addEventListener("change", draw); draw();
  }

  /* ---------- 3-A five-stage pipeline ---------- */
  {
    const S5 = ["IF", "ID", "EX", "MEM", "WB"], run = (n, st) => [n, st], blank = k => Array(k).fill("");
    const SC = {
      ideal: { rows: ["add x1, x2, x3", "sub x4, x5, x6", "and x7, x8, x9", "orr x10, x11, x12", "eor x13, x14, x15"].map((n, i) => run(n, blank(i).concat(S5))), n: 5,
        t: c => c < 5 ? "라인이 차오르는 중입니다. 명령어마다 한 단계씩 뒤에서 따라옵니다." : c < 9 ? "5클럭부터 매 클럭 하나씩 완성됩니다. 이것이 파이프라인의 힘입니다." : "명령어 5개에 9클럭. 하나씩 했다면 25클럭입니다." },
      load: { rows: [run("ldr x1, [x0]", S5), run("add x2, x1, #1", ["", "IF", "ID", "–", "EX", "MEM", "WB"]), run("sub x4, x5, x6", ["", "", "IF", "–", "ID", "EX", "MEM", "WB"]), run("orr x7, x8, x9", blank(4).concat(S5)), run("eor x3, x6, x9", blank(5).concat(S5))], n: 5,
        t: c => c < 4 ? "add는 ldr이 읽어 올 x1이 필요합니다." : c === 4 ? "x1은 MEM이 끝나야 나옵니다. add는 EX에 못 들어가고 한 클럭 멈춥니다. 뒤도 줄줄이 멈춥니다." : c < 10 ? "MEM의 결과를 바로 넘겨받아(포워딩) 다시 흐릅니다." : "10클럭. 한 클럭의 거품(bubble)이 끝까지 남았습니다." },
      miss: { rows: [run("ldr x1, [x0]", ["IF", "ID", "EX", "MEM", "MEM", "MEM", "WB"]), run("add x2, x1, #1", ["", "IF", "ID", "–", "–", "–", "EX", "MEM", "WB"]), run("sub x4, x5, x6", ["", "", "IF", "–", "–", "–", "ID", "EX", "MEM", "WB"]), run("orr x7, x8, x9", blank(6).concat(S5)), run("eor x3, x6, x9", blank(7).concat(S5))], n: 5,
        t: c => c < 4 ? "이번에는 ldr의 데이터가 L1 캐시에 없습니다." : c < 7 ? "MEM이 끝나지 않습니다. 그림에서는 3클럭으로 줄였지만, 실제로 DRAM까지 가면 300클럭이 넘습니다." : c < 12 ? "데이터가 도착했습니다. 비순차 코어라면 기다리는 동안 상관없는 sub를 먼저 했을 것입니다." : "12클럭. 순차 코어에서는 캐시 미스 하나가 라인 전체를 세웁니다." },
      branch: { rows: [run("b.ne target", S5), run("add (잘못 예측)", ["", "IF", "ID", "×"]), run("sub (잘못 예측)", ["", "", "IF", "×"]), run("target: ldr x1,…", blank(3).concat(S5)), run("orr x7, x8, x9", blank(4).concat(S5))], n: 3,
        t: c => c < 3 ? "분기 결과를 모르는 채 다음 명령어를 가져옵니다. 예측기는 '안 뛴다'에 걸었습니다." : c === 3 ? "EX에서 결과가 나왔습니다. 뛰어야 합니다! 예측이 틀렸습니다." : c === 4 ? "이미 들어온 두 명령어를 버리고(×), 진짜 목적지에서 다시 시작합니다." : c < 9 ? "버린 두 칸이 빈자리로 남았습니다. 13단계 파이프라인이라면 10칸이 넘습니다." : "쓸모 있는 명령어 3개에 9클럭. 맞혔다면 7클럭입니다." }
    };
    let cur = 1, key = "ideal";
    const total = () => Math.max(...SC[key].rows.map(r => r[1].length));
    const draw = () => {
      const T = total(); cur = clamp(cur, 1, T);
      let h = '<div class="pr"><span></span>' + Array.from({ length: 12 }, (_, i) => '<span class="' + (i + 1 === cur ? "now" : "") + '">' + (i + 1) + "</span>").join("") + "</div>";
      SC[key].rows.forEach(r => { h += '<div class="pr"><span>' + r[0] + "</span>" + Array.from({ length: 12 }, (_, i) => { const s = i < cur ? r[1][i] || "" : ""; return '<span class="' + (s === "–" ? "st" : s === "×" ? "fl" : s ? "s" : "") + '">' + s + "</span>"; }).join("") + "</div>"; });
      $("#ppGrid").innerHTML = h; $("#ppNote").textContent = SC[key].t(cur); $("#ppCyc").textContent = "클럭 " + cur + " / " + T + " · 명령어 " + SC[key].n + "개";
      $("#ppPrev").disabled = cur <= 1; $("#ppNext").disabled = cur >= T;
    };
    segBind("ppSeg", () => { key = segGet("ppSeg"); cur = 1; draw(); });
    $("#ppPrev").addEventListener("click", () => { cur--; draw(); }); $("#ppNext").addEventListener("click", () => { cur++; draw(); });
    $("#ppAll").addEventListener("click", () => { cur = 99; draw(); }); draw();
  }

  /* ---------- 4-A memory ordering: enumerate every allowed execution ---------- */
  {
    const outcomes = (t0, t1, ord0, ord1) => {              // each thread: two ops; ordN = list of allowed orders
      const res = new Set();
      ord0.forEach(o0 => ord1.forEach(o1 => {
        const a = o0.map(i => t0[i]), b = o1.map(i => t1[i]);
        const go = (i, j, mem, reg) => {
          if (i === 2 && j === 2) { res.add(JSON.stringify(reg)); return; }
          const step = (op) => { const m = Object.assign({}, mem), g = Object.assign({}, reg); if (op[0] === "W") m[op[1]] = op[2]; else g[op[2]] = m[op[1]]; return [m, g]; };
          if (i < 2) { const s = step(a[i]); go(i + 1, j, s[0], s[1]); }
          if (j < 2) { const s = step(b[j]); go(i, j + 1, s[0], s[1]); }
        };
        go(0, 0, { x: 0, y: 0 }, {});
      }));
      return Array.from(res).map(s => JSON.parse(s));
    };
    const orders = (ops, model, fence) => {
      const both = [[0, 1], [1, 0]], one = [[0, 1]];
      if (fence || model === "sc") return one;
      if (model === "arm") return both;
      return ops[0][0] === "W" && ops[1][0] === "R" ? both : one;   // TSO: only store -> load may be reordered
    };
    const draw = () => {
      const M = $("#mmM").value, T = $("#mmT").value, w = $("#mmW").value === "1", r = $("#mmR").value === "1", mp = T === "mp";
      const lab = (id, a, b, name) => { const el = $("#" + id); el.options[0].textContent = a; el.options[1].textContent = b; document.querySelector('label[for="' + id + '"]').textContent = name; };
      const x86 = M === "tso";
      if (mp) { lab("mmW", "배리어 없음", x86 ? "release (mov 그대로)" : "release (stlr)", "쓰는 쪽"); lab("mmR", "배리어 없음", x86 ? "acquire (mov 그대로)" : "acquire (ldar)", "읽는 쪽"); }
      else { lab("mmW", "배리어 없음", x86 ? "완전 배리어 (mfence)" : "완전 배리어 (dmb ish)", "core 0"); lab("mmR", "배리어 없음", x86 ? "완전 배리어 (mfence)" : "완전 배리어 (dmb ish)", "core 1"); }
      const f = x86 ? "mfence" : "dmb ish";
      $("#mmA").textContent = mp ? "payload = 42;\n" + (w ? "store_release(ready, 1);" : "ready = 1;") : "flag0 = 1;\n" + (w ? f + "\n" : "") + "r0 = flag1;";
      $("#mmB").textContent = mp ? (r ? "a = load_acquire(ready);" : "a = ready;") + "\nb = payload;" : "flag1 = 1;\n" + (r ? f + "\n" : "") + "r1 = flag0;";
      const t0 = mp ? [["W", "x", 42], ["W", "y", 1]] : [["W", "x", 1], ["R", "y", "a"]];
      const t1 = mp ? [["R", "y", "a"], ["R", "x", "b"]] : [["W", "y", 1], ["R", "x", "b"]];
      const res = outcomes(t0, t1, orders(t0, M, w), orders(t1, M, r)), has = (a, b) => res.some(o => o.a === a && o.b === b);
      let bad;
      if (mp) {
        bad = has(1, 0);
        tiles("mmOut", [["깃발 아직 (a = 0)", has(0, 0) || has(0, 42) ? "가능" : "불가능"], ["깃발 보고 새 값 (1, 42)", has(1, 42) ? "가능" : "불가능"], ["깃발 보고 옛 값 (1, 0)", bad ? "가능 ✗" : "불가능 ✓"]]);
      } else {
        bad = has(0, 0);
        tiles("mmOut", [["(1, 1)", has(1, 1) ? "가능" : "불가능"], ["(0, 1) 또는 (1, 0)", has(0, 1) || has(1, 0) ? "가능" : "불가능"], ["둘 다 못 봄 (0, 0)", bad ? "가능 ✗" : "불가능 ✓"]]);
      }
      const why = mp
        ? (bad ? (w || r ? "한쪽만 막았습니다. 남은 쪽이 순서를 바꿀 수 있어 여전히 깨집니다. <strong>release와 acquire는 짝</strong>이어야 합니다." : "쓰기 둘의 순서도, 읽기 둘의 순서도 보장되지 않습니다. 소비자가 깃발을 보고도 <strong>옛 데이터</strong>를 읽을 수 있습니다.")
          : M === "tso" && !(w && r) ? "TSO에서는 쓰기끼리, 읽기끼리의 순서가 지켜져 <strong>우연히</strong> 맞습니다. 컴파일러가 순서를 바꾸면 여기서도 깨지므로 C에서는 여전히 원자 연산이 필요합니다." : "깃발을 봤다면 데이터도 반드시 새 값입니다.")
        : (bad ? "두 코어 모두 '상대는 아직 안 왔다'고 봅니다. " + (M === "tso" ? "<strong>amd64도 '쓰고 나서 읽기'의 순서는 바꿉니다.</strong> 쓰기가 저장 버퍼에 머무는 동안 읽기가 먼저 끝나기 때문입니다." : "이 모양으로 직접 만든 락은 둘을 동시에 들여보냅니다.") : "적어도 한쪽은 상대를 봅니다.");
      status("mmNote", bad ? "r" : "g", why);
    };
    ["mmM", "mmT", "mmW", "mmR"].forEach(i => $("#" + i).addEventListener("change", draw)); draw();
  }

  /* ---------- 5-A interrupt latency timeline ---------- */
  {
    const draw = () => {
      const rt = segGet("iqK") === "rt", off = val("iqOff"), h = val("iqH"), s = val("iqS"), l = val("iqL");
      const parts = [["인터럽트 꺼짐", off, "t4"]];
      if (rt) parts.push(["NIC (깨우기만)", 2, "t2"], ["타이머 핸들러", 2, "t2"]);
      else parts.push(["NIC 핸들러", h, "t2"], ["타이머 핸들러", 2, "t2"], ["softirq", s, "t2"], ["spinlock", l, "t5"]);
      parts.push(["문맥 전환", 3, "t5"]);
      const L = parts.reduce((a, p) => a + p[1], 0), x1 = Math.max(200, L * 1.25), F = frame({ W: 600, H: 226, L: 12, R: 20, B: 42, x0: 0, x1, y0: 0, y1: 1, xt: [0, 1, 2, 3, 4].map(k => Math.round(x1 * k / 4)), xlab: "알람 이후 시간 (µs)" });
      let g = F.g, t = 0, row = 0;
      parts.forEach(p => { if (p[1] <= 0) return; const X = F.X(t), w = F.X(t + p[1]) - X; g += rect(X, 60, w, 44, p[2]); const half = p[0].length * 8 + 4; if (w > half * 2) g += txt(X + w / 2, 88, p[0], "in", "middle"); else { const y = 124 + (row % 3) * 19; row++; g += ln(X + w / 2, 104, X + w / 2, y - 14, "m") + txt(clamp(X + w / 2, 12 + half, 580 - half), y, p[0], "lbl", "middle"); } t += p[1]; });
      g += rect(F.X(t), 60, F.X(x1) - F.X(t), 44, "t1") + txt(F.X(x1), 50, "RT 스레드 시작 " + L + "µs", "lbl", "end") + txt(F.X(0) + 2, 34, "▼ 알람", "lbl");
      if (rt) g += "";
      $("#iqSvg").innerHTML = g;
      status("iqNote", L <= 60 ? "g" : L <= 150 ? "y" : "r", rt
        ? "최악 지연 <strong>" + L + "µs</strong>. 그중 인터럽트를 끈 구간이 " + off + "µs(" + Math.round(off / L * 100) + "%)입니다. 핸들러 본체, softirq, spinlock 구간은 아무리 늘려도 이 숫자가 변하지 않습니다."
        : "최악 지연 <strong>" + L + "µs</strong>. softirq가 " + Math.round(s / L * 100) + "%를 차지합니다. RT 스레드의 우선순위가 99여도 이 시간은 줄지 않습니다.");
    };
    segBind("iqK", draw); ["iqOff", "iqH", "iqS", "iqL"].forEach(i => bindRange(i, v => v + "", draw)());
  }

  /* ---------- 6-A wake-up path ---------- */
  {
    const P = [
      ["카운터가 비교값에 닿는다", "CNTVCT ≥ CNTV_CVAL", "TSC ≥ TSC_DEADLINE", "2장", "최악: 눈금 하나(수십 ns 이하). 이 책에서 가장 정직한 부품입니다. 코어가 깊이 자고 있었다면 깨는 시간이 여기 붙습니다(11장)."],
      ["인터럽트 컨트롤러가 코어에 알린다", "GIC: PPI pending", "LAPIC: 벡터 pending", "5장", "최악: 보안 펌웨어나 하이퍼바이저가 코어를 쥐고 있으면 끝날 때까지. 커널에게는 보이지 않습니다."],
      ["인터럽트가 허용될 때까지 기다린다", "PSTATE.I = 0 ?", "RFLAGS.IF = 1 ?", "5장", "최악: <strong>인터럽트를 끈 구간의 길이</strong>. RT 커널에서도 남는 가장 큰 항입니다."],
      ["파이프라인을 정리하고 벡터로 뛴다", "ELR_EL1, SPSR_EL1 저장", "IDT, 스택에 RIP·RFLAGS", "3장", "최악: 확정을 기다리는 느린 장치 읽기 하나. 보통 수십 ns입니다."],
      ["레지스터를 저장한다", "x0–x30 → pt_regs", "GPR 15개 → pt_regs", "6장", "거의 일정합니다. 벡터 코드와 커널 스택이 캐시에 없으면 미스 몇 번이 붙습니다."],
      ["누가 불렀는지 묻고 접수한다", "IAR 읽기 (Pi 5: MMIO, Orin: 시스템 레지스터)", "벡터 번호로 바로 앎", "5장", "거의 일정합니다. 먼저 와 있던 다른 인터럽트가 있으면 그 핸들러부터 끝납니다."],
      ["만료된 타이머를 찾아 스레드를 깨운다", "hrtimer_interrupt → hrtimer_wakeup", "같음", "2장", "최악: 같은 시각에 만료된 다른 타이머들의 콜백. 스레드는 '실행 가능'이 되고 NEED_RESCHED가 섭니다."],
      ["접수를 마치고 softirq를 처리한다", "EOIR 쓰기 → irq_exit", "EOI → irq_exit", "5·9장", "최악: 일반 커널에서는 <strong>softirq 전부</strong>. RT 커널에서는 스레드로 넘어가 사라집니다."],
      ["선점해도 되는지 확인한다", "preempt_count = 0 ?", "같음", "6장", "최악: <strong>선점 금지 구간의 남은 길이</strong>. 일반 커널은 spinlock 구간까지, RT 커널은 raw spinlock만."],
      ["다음 태스크를 고른다", "stop → dl → rt → fair", "같음", "7장", "최악: 나보다 높은 우선순위가 있으면 그것이 끝날 때까지. RTA로 계산하는 항입니다."],
      ["문맥을 바꾼다", "cpu_switch_to: x19–x29, sp, lr, TTBR0", "__switch_to: 스택, CR3", "6장", "직접 비용 1µs 안팎. 더 큰 것은 이어지는 캐시 미스입니다."],
      ["유저 코드로 돌아간다", "eret → EL0, 첫 명령어", "sysret → ring 3, 첫 명령어", "4·10장", "최악: 첫 명령어나 데이터에서 <strong>페이지 폴트</strong>. mlockall을 안 했다면 여기서 모든 노력이 무너집니다."]
    ];
    let cur = 0;
    const draw = () => {
      const x = segGet("wkA") === "x86";
      $("#wkList").innerHTML = P.map((p, i) => '<li class="' + (i === cur ? "on" : i < cur ? "was" : "") + '"><span>' + (i + 1) + "</span><span>" + p[0] + "</span><small>" + p[3] + "</small></li>").join("");
      status("wkNote", "g", "<code>" + P[cur][x ? 2 : 1] + "</code><br>" + P[cur][4]);
      $("#wkPrev").disabled = cur === 0; $("#wkNext").disabled = cur === P.length - 1;
    };
    segBind("wkA", draw);
    $("#wkNext").addEventListener("click", () => { cur = Math.min(cur + 1, P.length - 1); draw(); }); $("#wkPrev").addEventListener("click", () => { cur = Math.max(cur - 1, 0); draw(); }); $("#wkReset").addEventListener("click", () => { cur = 0; draw(); }); draw();
  }
