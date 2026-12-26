
  /* ---------- robot drawing toolkit ---------- */
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  const fx = (v, d) => { const s = Number(v).toFixed(d === undefined ? 2 : d); return /^-0\.?0*$/.test(s) ? s.slice(1) : s; };
  const val = id => +$("#" + id).value;
  const setVal = (id, v) => { const el = $("#" + id); el.value = v; el.dispatchEvent(new Event("input")); };
  /* world (metres, y up) <-> screen mapping with equal scale on both axes */
  const mk = (W, H, cx, cy, s) => ({ W, H, s, X: x => W / 2 + (x - cx) * s, Y: y => H / 2 - (y - cy) * s,
    ix: px => (px - W / 2) / s + cx, iy: py => (H / 2 - py) / s + cy });
  const txt = (x, y, s, cls, anchor) => '<text class="' + (cls || "") + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : "") + ">" + s + "</text>";
  /* arrow in screen coordinates with a filled head; col is a CSS custom property name */
  function arr(x1, y1, x2, y2, col, w, dash) {
    const L = Math.hypot(x2 - x1, y2 - y1); if (L < 1.5) return "";
    const a = Math.atan2(y2 - y1, x2 - x1), h = Math.min(10, L * 0.6);
    const bx = x2 - h * Math.cos(a), by = y2 - h * Math.sin(a), nx = -Math.sin(a) * h * 0.42, ny = Math.cos(a) * h * 0.42;
    return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + bx.toFixed(1) + '" y2="' + by.toFixed(1) + '" style="stroke:var(' + col + ");stroke-width:" + (w || 2) + (dash ? ";stroke-dasharray:" + dash : "") + '"/>' +
      '<path d="M' + x2.toFixed(1) + " " + y2.toFixed(1) + "L" + (bx + nx).toFixed(1) + " " + (by + ny).toFixed(1) + "L" + (bx - nx).toFixed(1) + " " + (by - ny).toFixed(1) + 'z" style="fill:var(' + col + ')"/>';
  }
  function gridM(S, x0, x1, y0, y1, step) {
    let g = "";
    for (let x = Math.ceil(x0 / step - 1e-9) * step; x <= x1 + 1e-9; x += step) g += ln(S.X(x), S.Y(y0), S.X(x), S.Y(y1), "g");
    for (let y = Math.ceil(y0 / step - 1e-9) * step; y <= y1 + 1e-9; y += step) g += ln(S.X(x0), S.Y(y), S.X(x1), S.Y(y), "g");
    return g;
  }
  /* coordinate frame drawn as two arrows */
  function triad(S, x, y, th, len, colX, colY, w) {
    const c = Math.cos(th), s = Math.sin(th);
    return arr(S.X(x), S.Y(y), S.X(x + len * c), S.Y(y + len * s), colX, w || 2.5) + arr(S.X(x), S.Y(y), S.X(x - len * s), S.Y(y + len * c), colY, w || 2.5);
  }
  /* round differential-drive robot seen from above */
  function bot(S, x, y, th, r, extra) {
    const c = Math.cos(th), s = Math.sin(th), px = S.X(x), py = S.Y(y), R = r * S.s;
    return '<g' + (extra || "") + '><circle class="bot" cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="' + R.toFixed(1) + '"/>' +
      ln(px, py, px + R * c, py - R * s, "k") + "</g>";
  }
  /* tap or drag on an SVG stage; fn receives world coordinates */
  function onDrag(svg, S, fn) {
    const pos = e => { const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal; return [S.ix((e.clientX - r.left) / r.width * vb.width), S.iy((e.clientY - r.top) / r.height * vb.height)]; };
    let down = false;
    svg.addEventListener("pointerdown", e => { down = true; const p = pos(e); fn(p[0], p[1]); });
    svg.addEventListener("pointermove", e => { if (down) { const p = pos(e); fn(p[0], p[1]); } });
    ["pointerup", "pointercancel", "pointerleave"].forEach(t => svg.addEventListener(t, () => { down = false; }));
  }
  const status = (id, cls, html) => { const el = $("#" + id); el.className = "status " + cls; el.innerHTML = html; };
  /* symmetric 2x2 eigen-decomposition: [[a, b], [b, c]] -> {l1 >= l2, ang of the major axis} */
  function eig2(a, b, c) {
    const m = (a + c) / 2, d = Math.sqrt(((a - c) / 2) ** 2 + b * b);
    return { l1: m + d, l2: Math.max(m - d, 0), ang: 0.5 * Math.atan2(2 * b, a - c) };
  }
  const ellipse = (S, x, y, rx, ry, ang, cls) => '<ellipse class="' + cls + '" cx="' + S.X(x).toFixed(1) + '" cy="' + S.Y(y).toFixed(1) + '" rx="' + (rx * S.s).toFixed(1) + '" ry="' + (ry * S.s).toFixed(1) +
    '" transform="rotate(' + (-ang * R2D).toFixed(1) + " " + S.X(x).toFixed(1) + " " + S.Y(y).toFixed(1) + ')"/>';
  /* small dense-matrix helpers (arrays of rows) for the EKF benches */
  const mm = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
  const mT = A => A[0].map((_, j) => A.map(r => r[j]));
  const mAdd = (A, B) => A.map((r, i) => r.map((v, j) => v + B[i][j]));
  const inv2 = M => { const d = M[0][0] * M[1][1] - M[0][1] * M[1][0]; return [[M[1][1] / d, -M[0][1] / d], [-M[1][0] / d, M[0][0] / d]]; };
  const diag3 = (a, b, c) => [[a, 0, 0], [0, b, 0], [0, 0, c]];

  /* ---------- 1-A degrees of freedom ---------- */
  (function () {
    const opts = [1, 2, 3, 4, 6, 7];
    const items = [
      { q: "책상 위에서 미끄러지는 동전", a: 3, w: "평면 강체: 위치 (x, y)와 방향 θ." },
      { q: "공중에 떠 있는 드론", a: 6, w: "공간 강체: 위치 3개와 방향 3개(roll, pitch, yaw)." },
      { q: "경첩에 달린 문", a: 1, w: "회전 조인트 하나. 열린 각도 하나로 문 위의 모든 점이 정해집니다." },
      { q: "레일 위를 달리는 기차", a: 1, w: "레일을 따라 간 거리 하나면 됩니다. 레일이 휘어 있어도 자유도는 1입니다." },
      { q: "2링크 평면 로봇 팔", a: 2, w: "직렬 사슬이므로 조인트 자유도의 합: 1 + 1." },
      { q: "4절 링크 (자동차 와이퍼 기구)", a: 1, w: "그뤼블러: 3 × (4 − 1 − 4) + 4 = 1. 모터 하나로 전체가 움직입니다." },
      { q: "스카라 로봇 (회전 2 + 직선 1 + 회전 1)", a: 4, w: "x, y, z와 수직축 둘레 방향. 손을 기울이는 2자유도가 없습니다." },
      { q: "차동 구동 로봇의 바닥 위 자세 (바퀴가 돈 각도는 제외)", a: 3, w: "자세는 (x, y, θ) 3개. 그런데 명령할 수 있는 것은 좌우 바퀴 2개뿐이라 비홀로노믹입니다(8장)." },
      { q: "사람의 팔: 어깨(구 조인트) + 팔꿈치(회전) + 손목(구 조인트)", a: 7, w: "3 + 1 + 3 = 7. 손의 자세는 6자유도면 정해지므로 1개가 남습니다(여유 자유도). 손을 고정하고 팔꿈치만 움직일 수 있는 이유입니다." }
    ];
    const box = $("#dofItems"), picks = store.get("dof", {});
    const score = () => {
      const n = Object.keys(picks).length, ok = items.filter((it, i) => picks[i] === it.a).length;
      if (!n) return;
      status("dofScore", ok === items.length ? "g" : n === items.length ? "y" : "g", n + " / " + items.length + "개를 골랐고 그중 <strong>" + ok + "개</strong>가 맞았습니다." + (ok === items.length ? " 자유도를 세는 감이 잡혔습니다." : ""));
    };
    items.forEach((it, i) => {
      const d = document.createElement("div"); d.className = "item";
      d.innerHTML = '<div class="q">' + esc(it.q) + '</div><span class="seg" role="group" aria-label="자유도">' + opts.map(o => '<button type="button" data-o="' + o + '" aria-pressed="false">' + o + "</button>").join("") + '</span><div class="fb" hidden></div>';
      box.appendChild(d);
      const show = p => {
        $$("button", d).forEach(b => b.setAttribute("aria-pressed", +b.dataset.o === p));
        const fb = $(".fb", d); fb.hidden = false; fb.className = "fb " + (p === it.a ? "good" : "bad");
        fb.textContent = (p === it.a ? "맞습니다. " : "정답은 " + it.a + ". ") + it.w;
      };
      d.addEventListener("click", e => { const b = e.target.closest("button[data-o]"); if (!b) return; picks[i] = +b.dataset.o; store.set("dof", picks); show(picks[i]); score(); });
      if (picks[i] !== undefined) show(picks[i]);
    });
    score();
  })();

  /* ---------- 2-A SE(2) frame transformer ---------- */
  (function () {
    const svg = $("#s2Svg"), S = { s: 76, X: x => 40 + x * 76, Y: y => 372 - y * 76 }, LM = [5, 3];
    function draw() {
      const x = val("s2X"), y = val("s2Y"), th = val("s2Th") * D2R, px = val("s2Px"), py = val("s2Py");
      const c = Math.cos(th), s = Math.sin(th);
      const pw = [x + c * px - s * py, y + s * px + c * py];
      const dx = LM[0] - x, dy = LM[1] - y, lb = [c * dx + s * dy, -s * dx + c * dy];
      let g = "";
      for (let i = 0; i <= 7; i++) g += ln(S.X(i), S.Y(0), S.X(i), S.Y(4.6), "g") + txt(S.X(i), S.Y(0) + 16, i, "", "middle");
      for (let j = 0; j <= 4; j++) g += ln(S.X(0), S.Y(j), S.X(7.2), S.Y(j), "g") + txt(S.X(0) - 7, S.Y(j) + 4, j, "", "end");
      g += arr(S.X(0), S.Y(0), S.X(0.9), S.Y(0), "--muted", 3) + arr(S.X(0), S.Y(0), S.X(0), S.Y(0.9), "--muted", 3);
      g += txt(S.X(0.9) + 5, S.Y(0) - 7, "x_w", "lbl") + txt(S.X(0) + 7, S.Y(0.9) + 2, "y_w", "lbl");
      // landmark fixed in the world, and how the robot sees it
      g += ln(S.X(x), S.Y(y), S.X(LM[0]), S.Y(LM[1]), "ok", ' stroke-dasharray="3 5"') + '<rect class="fo" x="' + (S.X(LM[0]) - 6) + '" y="' + (S.Y(LM[1]) - 6) + '" width="12" height="12"/>';
      // point given in the robot frame: walk px along body x, then py along body y
      const mid = [x + c * px, y + s * px];
      g += ln(S.X(x), S.Y(y), S.X(mid[0]), S.Y(mid[1]), "sd") + ln(S.X(mid[0]), S.Y(mid[1]), S.X(pw[0]), S.Y(pw[1]), "sd");
      g += bot(S, x, y, th, 0.22) + triad(S, x, y, th, 0.85, "--accent", "--accent", 3);
      g += txt(S.X(x + 0.95 * c) + 4, S.Y(y + 0.95 * s) + 4, "x_b", "lbl") + txt(S.X(x - 0.95 * s) + 4, S.Y(y + 0.95 * c) + 4, "y_b", "lbl");
      g += dot(S.X(pw[0]), S.Y(pw[1]), "fs", 6) + txt(S.X(pw[0]) + 9, S.Y(pw[1]) - 7, "p", "lbl");
      svg.innerHTML = g;
      const r = v => fx(v, 2).padStart(6, " ");
      $("#s2Mat").textContent = "T_wb = [ " + r(c) + " " + r(-s) + " " + r(x) + " ]      p_w = T_wb · p_b\n       [ " + r(s) + " " + r(c) + " " + r(y) + " ]      p_b = (" + fx(px, 1) + ", " + fx(py, 1) + ")\n       [ " + r(0) + " " + r(0) + " " + r(1) + " ]";
      $("#s2Pw").textContent = "(" + fx(pw[0]) + ", " + fx(pw[1]) + ") m";
      $("#s2Lm").textContent = "(" + fx(lb[0]) + ", " + fx(lb[1]) + ") m";
      const side = (Math.abs(lb[1]) < 0.05 ? "정면 방향" : lb[1] > 0 ? "왼쪽으로 " + fx(Math.abs(lb[1])) + " m" : "오른쪽으로 " + fx(Math.abs(lb[1])) + " m");
      status("s2Note", "g", "로봇의 눈에는 초록 랜드마크가 <strong>" + (lb[0] >= 0 ? "앞으로 " : "뒤로 ") + fx(Math.abs(lb[0])) + " m, " + side + "</strong>에 보입니다. 랜드마크는 움직이지 않았습니다. 로봇이 움직이면 로봇 기준 좌표가 바뀝니다.");
    }
    const upd = ["s2X", "s2Y", "s2Px", "s2Py"].map(id => bindRange(id, v => fx(v, 1), draw));
    upd.push(bindRange("s2Th", v => v + "°", draw));
    upd.forEach(u => u());
  })();

  /* ---------- 3-A roll / pitch / yaw and gimbal lock ---------- */
  (function () {
    const svg = $("#r3Svg");
    const az = 28 * D2R, el = 24 * D2R;                       // fixed orthographic camera
    const rt = [-Math.sin(az), Math.cos(az), 0], up = [-Math.cos(az) * Math.sin(el), -Math.sin(az) * Math.sin(el), Math.cos(el)];
    const P = p => [300 + 135 * (p[0] * rt[0] + p[1] * rt[1] + p[2] * rt[2]), 200 - 135 * (p[0] * up[0] + p[1] * up[1] + p[2] * up[2])];
    const mul3 = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    const app = (R, v) => R.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
    const Rx = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
    const Ry = a => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
    const Rz = a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
    function quat(R) {                                        // (x, y, z, w), numerically safe branch selection
      const t = R[0][0] + R[1][1] + R[2][2]; let x, y, z, w;
      if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (R[2][1] - R[1][2]) / s; y = (R[0][2] - R[2][0]) / s; z = (R[1][0] - R[0][1]) / s; }
      else if (R[0][0] > R[1][1] && R[0][0] > R[2][2]) { const s = Math.sqrt(1 + R[0][0] - R[1][1] - R[2][2]) * 2; w = (R[2][1] - R[1][2]) / s; x = s / 4; y = (R[0][1] + R[1][0]) / s; z = (R[0][2] + R[2][0]) / s; }
      else if (R[1][1] > R[2][2]) { const s = Math.sqrt(1 + R[1][1] - R[0][0] - R[2][2]) * 2; w = (R[0][2] - R[2][0]) / s; x = (R[0][1] + R[1][0]) / s; y = s / 4; z = (R[1][2] + R[2][1]) / s; }
      else { const s = Math.sqrt(1 + R[2][2] - R[0][0] - R[1][1]) * 2; w = (R[1][0] - R[0][1]) / s; x = (R[0][2] + R[2][0]) / s; y = (R[1][2] + R[2][1]) / s; z = s / 4; }
      if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
      return [x, y, z, w];
    }
    function draw() {
      const ro = val("r3R"), pi = val("r3P"), ya = val("r3Y");
      const R = mul3(Rz(ya * D2R), mul3(Ry(pi * D2R), Rx(ro * D2R)));
      const o = P([0, 0, 0]); let g = "";
      [[[1.45, 0, 0], "x_w"], [[0, 1.45, 0], "y_w"], [[0, 0, 1.2], "z_w"]].forEach(a => { const e = P(a[0]); g += arr(o[0], o[1], e[0], e[1], "--muted", 1.5, "4 4") + txt(e[0] + 5, e[1] + 4, a[1], ""); });
      // body: a flat plate with a marked nose on its +x edge
      const plate = [[0.75, 0.42, 0], [-0.75, 0.42, 0], [-0.75, -0.42, 0], [0.75, -0.42, 0]].map(v => P(app(R, v)));
      const nose = [[0.75, 0.2, 0], [1.0, 0, 0], [0.75, -0.2, 0]].map(v => P(app(R, v)));
      const pts = a => a.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
      g += '<polygon points="' + pts(plate) + '" style="fill:color-mix(in srgb,var(--ink) 12%,transparent);stroke:var(--ink);stroke-width:1.5"/><polygon points="' + pts(nose) + '" style="fill:var(--ink);opacity:.7"/>';
      [["--bad", [1.25, 0, 0], "x"], ["--ok", [0, 1.25, 0], "y"], ["--accent", [0, 0, 1.0], "z"]].forEach(a => { const e = P(app(R, a[1])); g += arr(o[0], o[1], e[0], e[1], a[0], 3) + txt(e[0] + 6, e[1] - 4, a[2], "lbl"); });
      svg.innerHTML = g;
      const r = v => fx(v, 2).padStart(6, " ");
      $("#r3Mat").textContent = R.map(row => "[ " + row.map(r).join(" ") + " ]").join("\n");
      const q = quat(R);
      $("#r3Quat").textContent = "x = " + r(q[0]) + "\ny = " + r(q[1]) + "\nz = " + r(q[2]) + "\nw = " + r(q[3]);
      if (Math.abs(pi) >= 85) status("r3Note", "y", "<strong>짐벌 락.</strong> pitch가 ±90°에 있어 roll 축과 yaw 축이 같은 직선 위에 놓였습니다. 지금 회전 행렬은 " + (pi > 0 ? "roll − yaw = " + fx(wrapA((ro - ya) * D2R) * R2D, 0) : "roll + yaw = " + fx(wrapA((ro + ya) * D2R) * R2D, 0)) + "°라는 값 하나에만 의존합니다. " + (pi > 0 ? "\"roll과 yaw를 함께 +15°\"를 눌러도 행렬이 변하지 않습니다." : "roll을 올린 만큼 yaw를 내리면 행렬이 변하지 않습니다."));
      else if (Math.abs(pi) >= 60) status("r3Note", "g", "pitch가 ±90°에 가까워질수록 roll과 yaw가 비슷한 운동을 만들기 시작합니다. 두 슬라이더를 번갈아 움직여 물체의 움직임을 비교해 보세요.");
      else status("r3Note", "g", "빨강 x(앞), 초록 y(왼쪽), 파랑 z(위). 행렬의 세 열이 이 세 화살표를 세계 축에서 읽은 좌표입니다. pitch를 +로 올리면 코(빨강)가 아래로 내려갑니다.");
    }
    const upd = [bindRange("r3R", v => v + "°", draw), bindRange("r3P", v => v + "°", draw), bindRange("r3Y", v => v + "°", draw)];
    const w180 = v => ((v + 180) % 360 + 360) % 360 - 180;
    $("#r3Lock").addEventListener("click", () => setVal("r3P", 90));
    $("#r3Both").addEventListener("click", () => { setVal("r3R", w180(val("r3R") + 15)); setVal("r3Y", w180(val("r3Y") + 15)); });
    $("#r3Reset").addEventListener("click", () => { setVal("r3R", 0); setVal("r3P", 0); setVal("r3Y", 30); });
    upd.forEach(u => u());
  })();

  /* ---------- 4-A frame tree path finder ---------- */
  (function () {
    const tree = {                                            // child: [parent, who publishes it, changes over time?]
      odom: ["map", "위치 추정(AMCL, SLAM)", true],
      base_link: ["odom", "오도메트리", true],
      lidar: ["base_link", "고정 변환(URDF)", false],
      imu: ["base_link", "고정 변환(URDF)", false],
      camera_link: ["base_link", "고정 변환(URDF)", false],
      camera_optical: ["camera_link", "고정 변환(URDF)", false],
      wheel_left: ["base_link", "조인트 각도(robot_state_publisher)", true]
    };
    const frames = ["map", "odom", "base_link", "lidar", "imu", "camera_link", "camera_optical", "wheel_left"];
    const to = $("#tfTo"), from = $("#tfFrom");
    [to, from].forEach(sel => { sel.innerHTML = frames.map(f => "<option>" + f + "</option>").join(""); });
    to.value = "map"; from.value = "camera_optical";
    const chainUp = f => { const c = [f]; while (tree[f]) { f = tree[f][0]; c.push(f); } return c; };
    const T = (a, b) => "<var>T</var><sub>" + a + "," + b + "</sub>";
    function draw() {
      const t = to.value, s = from.value;
      if (t === s) { $("#tfChain").innerHTML = T(t, s) + " = <var>I</var>"; $("#tfPath").textContent = "같은 프레임입니다. 변환은 항등 행렬."; status("tfNote", "g", "target과 source가 같으면 아무것도 곱할 필요가 없습니다."); return; }
      const ct = chainUp(t), cs = chainUp(s), anc = ct.find(f => cs.includes(f));
      const upEdges = ct.slice(0, ct.indexOf(anc));           // frames climbed from target (each needs an inverse)
      const downFrames = cs.slice(0, cs.indexOf(anc)).reverse();
      const terms = [], lines = []; let dyn = false;
      upEdges.forEach(f => { terms.push("(" + T(tree[f][0], f) + ")<sup>−1</sup>"); lines.push("↑ " + f + " → " + tree[f][0] + "   역변환   [" + tree[f][1] + "]"); dyn = dyn || tree[f][2]; });
      downFrames.forEach(f => { terms.push(T(tree[f][0], f)); lines.push("↓ " + tree[f][0] + " → " + f + "   그대로   [" + tree[f][1] + "]"); dyn = dyn || tree[f][2]; });
      $("#tfChain").innerHTML = T(t, s) + " = " + terms.join(" · ");
      $("#tfPath").textContent = "공통 조상: " + anc + "\n" + lines.join("\n");
      status("tfNote", dyn ? "y" : "g", "변환 " + terms.length + "개를 곱합니다(역변환 " + upEdges.length + "개). " +
        (dyn ? "시간에 따라 변하는 변환이 끼어 있으므로 <strong>데이터가 찍힌 시각의 값</strong>으로 조회해야 합니다." : "고정 변환만 지나므로 로봇이 어디에 있든 값이 같습니다. 한 번 계산해 저장해 두어도 됩니다.") +
        " 결과를 " + s + " 프레임의 점에 곱하면 " + t + " 프레임의 점이 됩니다.");
    }
    to.addEventListener("change", draw); from.addEventListener("change", draw);
    draw();
  })();

  /* ---------- shared drawing for the planar 2R arm benches (5-A, 6-A, 7-A) ---------- */
  const armS = mk(600, 400, 0, 0.45, 78);
  function armBase(S, l1, l2) {
    let g = '<circle class="ws" cx="' + S.X(0) + '" cy="' + S.Y(0) + '" r="' + ((l1 + l2) * S.s).toFixed(1) + '"/>';
    if (Math.abs(l1 - l2) > 1e-6) g += '<circle class="hole" cx="' + S.X(0) + '" cy="' + S.Y(0) + '" r="' + (Math.abs(l1 - l2) * S.s).toFixed(1) + '"/>';
    g += ln(S.X(-3.7), S.Y(0), S.X(3.7), S.Y(0), "md") + ln(S.X(0), S.Y(-2), S.X(0), S.Y(2.9), "md");
    for (let i = -3; i <= 3; i++) if (i) g += txt(S.X(i), S.Y(0) + 15, i, "", "middle");
    for (let j = -1; j <= 2; j++) if (j) g += txt(S.X(0) - 7, S.Y(j) + 4, j, "", "end");
    return g;
  }
  function armLinks(S, l1, l2, t1, t2, ghost) {
    const e = [l1 * Math.cos(t1), l1 * Math.sin(t1)], p = [e[0] + l2 * Math.cos(t1 + t2), e[1] + l2 * Math.sin(t1 + t2)];
    let g = ln(S.X(0), S.Y(0), S.X(e[0]), S.Y(e[1]), ghost ? "ghost" : "ink") + ln(S.X(e[0]), S.Y(e[1]), S.X(p[0]), S.Y(p[1]), ghost ? "ghost" : "ink2");
    if (!ghost) g += dot(S.X(0), S.Y(0), "jt", 7) + dot(S.X(e[0]), S.Y(e[1]), "jt", 7);
    return { g, e, p };
  }

  /* ---------- 5-A forward kinematics ---------- */
  (function () {
    const svg = $("#fkSvg"), S = armS;
    function draw() {
      const t1 = val("fkT1") * D2R, t2 = val("fkT2") * D2R, l1 = val("fkL1"), l2 = val("fkL2");
      const A = armLinks(S, l1, l2, t1, t2);
      let g = armBase(S, l1, l2) + A.g + triad(S, A.p[0], A.p[1], t1 + t2, 0.42, "--signal", "--signal", 2.5) + dot(S.X(A.p[0]), S.Y(A.p[1]), "fs", 5);
      g += ln(S.X(A.p[0]), S.Y(A.p[1]), S.X(A.p[0]), S.Y(0), "md") + ln(S.X(A.p[0]), S.Y(A.p[1]), S.X(0), S.Y(A.p[1]), "md");
      svg.innerHTML = g;
      const reach = Math.hypot(A.p[0], A.p[1]);
      $("#fkX").textContent = fx(A.p[0], 3) + " m"; $("#fkY").textContent = fx(A.p[1], 3) + " m";
      $("#fkPhi").textContent = fx(wrapA(t1 + t2) * R2D, 0) + "°"; $("#fkReach").textContent = fx(reach, 3) + " m";
      const str = Math.abs(val("fkT2")) < 4, fold = Math.abs(Math.abs(val("fkT2")) - 170) < 1;
      status("fkNote", str ? "y" : "g", "팔꿈치는 (" + fx(A.e[0]) + ", " + fx(A.e[1]) + ")에 있고, 둘째 링크의 절대 방향은 θ₁ + θ₂ = " + fx((val("fkT1") + val("fkT2")), 0) + "°입니다. " +
        (str ? "<strong>팔을 거의 다 폈습니다.</strong> 끝점이 작업 공간의 바깥 경계 " + fx(l1 + l2) + " m에 있습니다." : fold ? "거의 다 접어 끝점이 안쪽 경계 근처에 있습니다." : "거리 " + fx(reach) + " m는 θ₂만으로 정해집니다. θ₁을 돌려 확인해 보세요."));
    }
    [bindRange("fkT1", v => v + "°", draw), bindRange("fkT2", v => v + "°", draw), bindRange("fkL1", v => fx(v, 2), draw), bindRange("fkL2", v => fx(v, 2), draw)].forEach(u => u());
  })();

  /* ---------- 6-A inverse kinematics ---------- */
  (function () {
    const svg = $("#ikSvg"), S = armS, l1 = 1.0, l2 = 0.8;
    function solve(x, y) {
      const D = (x * x + y * y - l1 * l1 - l2 * l2) / (2 * l1 * l2);
      if (Math.abs(D) > 1) return { D, sols: [] };
      return { D, sols: [1, -1].map(sg => { const t2 = sg * Math.acos(D); return [wrapA(Math.atan2(y, x) - Math.atan2(l2 * Math.sin(t2), l1 + l2 * Math.cos(t2))), t2]; }) };
    }
    function draw() {
      const x = val("ikX"), y = val("ikY"), r = solve(x, y);
      let g = armBase(S, l1, l2);
      const deg = s => "(" + fx(s[0] * R2D, 1) + "°, " + fx(s[1] * R2D, 1) + "°)";
      if (r.sols.length) {
        const B = armLinks(S, l1, l2, r.sols[1][0], r.sols[1][1], true), A = armLinks(S, l1, l2, r.sols[0][0], r.sols[0][1]);
        g += B.g + A.g + dot(S.X(x), S.Y(y), "fs", 7);
        $("#ikS1").textContent = deg(r.sols[0]); $("#ikS2").textContent = deg(r.sols[1]);
        $("#ikErr").textContent = (Math.hypot(A.p[0] - x, A.p[1] - y) * 1000).toExponential(1) + " mm";
        const near = 1 - Math.abs(r.D) < 0.03;
        status("ikNote", near ? "y" : "g", near ? "<strong>작업 공간의 경계 근처입니다.</strong> 두 해가 거의 겹쳤습니다. 경계에서는 해가 하나로 합쳐지고, 조금만 더 나가면 사라집니다." :
          "해가 두 개입니다. 같은 끝점을 팔꿈치를 반대로 꺾어 만듭니다. θ₂는 부호만 다르고(" + fx(r.sols[0][1] * R2D, 1) + "° / " + fx(r.sols[1][1] * R2D, 1) + "°) θ₁이 그에 맞춰 달라집니다.");
      } else {
        const a = Math.atan2(y, x), out = r.D > 1;
        g += armLinks(S, l1, l2, a, out ? 0 : Math.PI, true).g + dot(S.X(x), S.Y(y), "fb", 7);
        $("#ikS1").textContent = "없음"; $("#ikS2").textContent = "없음"; $("#ikErr").textContent = "—";
        status("ikNote", "r", "<strong>닿을 수 없습니다.</strong> " + (out ? "목표까지 거리 " + fx(Math.hypot(x, y)) + " m가 l₁ + l₂ = " + fx(l1 + l2, 1) + " m보다 멉니다. D &gt; 1이라 acos이 정의되지 않습니다." :
          "목표가 안쪽 구멍(|l₁ − l₂| = " + fx(Math.abs(l1 - l2), 1) + " m) 안에 있습니다. 팔을 다 접어도 닿지 않습니다. D &lt; −1."));
      }
      svg.innerHTML = g;
      $("#ikD").textContent = fx(r.D, 3);
    }
    const ux = bindRange("ikX", v => fx(v, 2), draw), uy = bindRange("ikY", v => fx(v, 2), draw);
    onDrag(svg, S, (x, y) => { $("#ikX").value = clamp(x, -2, 2); $("#ikY").value = clamp(y, -1.2, 2); $("#oIkY").textContent = fx(val("ikY"), 2); ux(); });
    ux(); uy();
  })();

  /* ---------- 7-A Jacobian and manipulability ellipse ---------- */
  (function () {
    const svg = $("#jaSvg"), S = armS, l1 = 1, l2 = 1, K = 0.45;   // K: metres drawn per (m/s per rad/s)
    function draw() {
      const t1 = val("jaT1") * D2R, t2 = val("jaT2") * D2R;
      const s1 = Math.sin(t1), c1 = Math.cos(t1), s12 = Math.sin(t1 + t2), c12 = Math.cos(t1 + t2);
      const J = [[-l1 * s1 - l2 * s12, -l2 * s12], [l1 * c1 + l2 * c12, l2 * c12]];
      const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
      const A = armLinks(S, l1, l2, t1, t2), p = A.p;
      const E = eig2(J[0][0] ** 2 + J[0][1] ** 2, J[0][0] * J[1][0] + J[0][1] * J[1][1], J[1][0] ** 2 + J[1][1] ** 2);
      const sg1 = Math.sqrt(E.l1), sg2 = Math.sqrt(E.l2);
      let g = armBase(S, l1, l2) + ellipse(S, p[0], p[1], Math.max(sg1 * K, 0.004), Math.max(sg2 * K, 0.004), E.ang, "ell") + A.g;
      g += arr(S.X(p[0]), S.Y(p[1]), S.X(p[0] + K * J[0][0]), S.Y(p[1] + K * J[1][0]), "--bad", 3) + arr(S.X(p[0]), S.Y(p[1]), S.X(p[0] + K * J[0][1]), S.Y(p[1] + K * J[1][1]), "--ok", 3);
      g += dot(S.X(p[0]), S.Y(p[1]), "fk", 4);
      svg.innerHTML = g;
      const r = v => fx(v, 3).padStart(7, " ");
      $("#jaMat").textContent = "J = [ " + r(J[0][0]) + " " + r(J[0][1]) + " ]\n    [ " + r(J[1][0]) + " " + r(J[1][1]) + " ]";
      $("#jaDet").textContent = fx(det, 3);
      $("#jaAx").textContent = fx(sg1, 2) + " / " + fx(sg2, 2);
      const reach = Math.hypot(p[0], p[1]); let qd = Infinity;
      if (Math.abs(det) > 1e-4 && reach > 1e-6) {
        const u = [0.1 * p[0] / reach, 0.1 * p[1] / reach];
        qd = Math.max(Math.abs((J[1][1] * u[0] - J[0][1] * u[1]) / det), Math.abs((-J[1][0] * u[0] + J[0][0] * u[1]) / det));
      }
      $("#jaQd").textContent = isFinite(qd) && qd < 1000 ? fx(qd, 2) + " rad/s" : "∞";
      const ad = Math.abs(det);
      if (ad < 0.09) status("jaNote", "r", "<strong>특이점" + (ad < 0.01 ? "" : " 근처") + ".</strong> 두 열(빨강·초록)이 거의 같은 직선 위에 있습니다. 팔이 뻗은 방향으로는 끝점을 움직일 수 없고, 억지로 움직이려면 조인트 속도가 폭주합니다.");
      else if (ad < 0.4) status("jaNote", "y", "타원이 납작해지고 있습니다. 짧은 축 방향(팔이 뻗은 방향)으로 움직이려면 조인트를 훨씬 빨리 돌려야 합니다.");
      else status("jaNote", "g", "타원이 둥글수록 어느 방향으로든 고르게 움직일 수 있습니다. |det J| = " + fx(ad, 2) + "는 타원 넓이에 비례하고, θ₂ = ±90°에서 가장 큽니다.");
    }
    [bindRange("jaT1", v => v + "°", draw), bindRange("jaT2", v => v + "°", draw)].forEach(u => u());
  })();
