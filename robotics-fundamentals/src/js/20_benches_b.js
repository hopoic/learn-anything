
  /* ---------- 8-A differential drive and odometry error ---------- */
  (function () {
    const svg = $("#ddSvg"), S = mk(600, 400, 1.6, 0.9, 58);
    const step = (p, dl, dr, b) => { const d = (dl + dr) / 2, dth = (dr - dl) / b, h = p[2] + dth / 2; return [p[0] + d * Math.cos(h), p[1] + d * Math.sin(h), p[2] + dth]; };
    function robot(p, b, col, op) {
      const c = Math.cos(p[2]), s = Math.sin(p[2]), X = S.X(p[0]), Y = S.Y(p[1]), R = Math.max(b / 2, 0.12) * S.s;
      const wheel = sgn => { const wx = p[0] - sgn * s * b / 2, wy = p[1] + sgn * c * b / 2; return '<line x1="' + S.X(wx - 0.09 * c).toFixed(1) + '" y1="' + S.Y(wy - 0.09 * s).toFixed(1) + '" x2="' + S.X(wx + 0.09 * c).toFixed(1) + '" y2="' + S.Y(wy + 0.09 * s).toFixed(1) + '" style="stroke:var(' + col + ');stroke-width:6;stroke-linecap:round"/>'; };
      return '<g opacity="' + op + '"><circle cx="' + X.toFixed(1) + '" cy="' + Y.toFixed(1) + '" r="' + R.toFixed(1) + '" style="fill:var(--panel);stroke:var(' + col + ');stroke-width:2"/>' + wheel(1) + wheel(-1) +
        '<line x1="' + X.toFixed(1) + '" y1="' + Y.toFixed(1) + '" x2="' + (X + R * c).toFixed(1) + '" y2="' + (Y - R * s).toFixed(1) + '" style="stroke:var(' + col + ');stroke-width:2"/></g>';
    }
    function draw() {
      const vl = val("ddVL"), vr = val("ddVR"), b = val("ddB"), err = val("ddErr") / 100, dt = 0.02, N = 500;
      let pt = [0, 0, 0], po = [0, 0, 0]; const xt = [0], yt = [0], xo = [0], yo = [0];
      for (let k = 0; k < N; k++) {
        pt = step(pt, vl * dt, vr * (1 + err) * dt, b); po = step(po, vl * dt, vr * dt, b);
        xt.push(pt[0]); yt.push(pt[1]); xo.push(po[0]); yo.push(po[1]);
      }
      const v = (vr + vl) / 2, w = (vr - vl) / b, R = Math.abs(w) < 1e-6 ? Infinity : v / w;
      let g = gridM(S, -4, 7, -3, 5, 1) + ln(S.X(-4), S.Y(0), S.X(7), S.Y(0), "md") + ln(S.X(0), S.Y(-3), S.X(0), S.Y(5), "md");
      for (let i = -3; i <= 6; i++) if (i) g += txt(S.X(i), S.Y(0) + 15, i, "", "middle");
      if (isFinite(R) && Math.abs(R) < 6) g += dot(S.X(0), S.Y(R), "fk", 4) + ln(S.X(0), S.Y(0), S.X(0), S.Y(R), "md") + txt(S.X(0) + 8, S.Y(R) + 4, "ICC", "lbl");
      const F = { X: S.X, Y: S.Y, T: 0, H: 400, B: 0 };
      if (err !== 0) g += poly(xo, yo, F, "sd") + robot(po, b, "--signal", 0.75);
      g += poly(xt, yt, F, "a") + robot([0, 0, 0], b, "--muted", 0.6) + robot(pt, b, "--accent", 1);
      svg.innerHTML = g;
      $("#ddV").textContent = fx(v, 3) + " m/s"; $("#ddW").textContent = fx(w, 3) + " rad/s (" + fx(w * R2D, 0) + "°/s)";
      $("#ddR").textContent = isFinite(R) ? fx(R, 3) + " m" : "∞ (직진)";
      const dpos = Math.hypot(pt[0] - po[0], pt[1] - po[1]), dth = (pt[2] - po[2]) * R2D;
      $("#ddDrift").textContent = fx(dpos, 2) + " m, " + fx(dth, 1) + "°";
      if (err !== 0 && dpos > 0.05) status("ddNote", "y", "엔코더 값은 같으므로 오도메트리(주황 점선)는 바퀴 오차를 모릅니다. 지름 " + fx(err * 100, 1) + "% 차이가 10초 만에 위치 " + fx(dpos, 2) + " m, 방향 " + fx(Math.abs(dth), 1) + "°의 차이를 만들었습니다. 방향 오차는 달릴수록 위치 오차를 키웁니다.");
      else if (Math.abs(w) < 1e-6) status("ddNote", "g", v === 0 ? "두 바퀴가 멈춰 있습니다." : "두 바퀴 속도가 같으면 직진합니다. 회전 반지름은 무한대입니다.");
      else if (Math.abs(v) < 1e-6) status("ddNote", "g", "두 바퀴가 같은 속력으로 반대로 돌면 제자리에서 돕니다. 회전 중심이 로봇 중심에 있습니다(R = 0).");
      else status("ddNote", "g", "회전 중심(ICC)은 로봇의 " + (R > 0 ? "왼쪽" : "오른쪽") + " " + fx(Math.abs(R), 2) + " m에 있습니다. " + (Math.abs(Math.abs(R) - b / 2) < 0.01 ? "한쪽 바퀴가 멈춰 있어 그 바퀴가 회전 중심입니다." : "바깥 바퀴는 반지름 " + fx(Math.abs(R) + b / 2, 2) + " m, 안쪽 바퀴는 " + fx(Math.abs(Math.abs(R) - b / 2), 2) + " m의 원을 돕니다."));
    }
    const u = [bindRange("ddVL", v => fx(v, 2), draw), bindRange("ddVR", v => fx(v, 2), draw), bindRange("ddB", v => fx(v, 2), draw), bindRange("ddErr", v => sgn(v, 1) + "%", draw)];
    $$("#ddBench [data-dd]").forEach(btn => btn.addEventListener("click", () => { const p = btn.dataset.dd.split(","); $("#ddVL").value = p[0]; $("#ddVR").value = p[1]; u[0](); u[1](); }));
    u.forEach(f => f());
  })();

  /* ---------- 10-A PID on a one-link arm ---------- */
  (function () {
    const svg = $("#pidSvg"), I = 2 * 0.25 / 3, B = 0.05, MGL = 2 * 9.81 * 0.25, TGT = 45 * D2R, TEND = 3, H = 0.0005;
    function draw() {
      const kp = val("pidKp"), ki = val("pidKi"), kd = val("pidKd"), lim = val("pidLim"), tc = val("pidDt") / 1000;
      const gc = segGet("pidG") === "1", aw = segGet("pidAw") === "1";
      const n = Math.round(TEND / H), every = Math.max(1, Math.round(tc / H));
      let th = 0, om = 0, integ = 0, prevY = 0, u = 0, diverged = false; const ts = [], ys = [], us = [];
      for (let k = 0; k < n; k++) {
        if (k % every === 0) {                                // the controller runs once per control period and holds its output
          const e = TGT - th, dy = k === 0 ? 0 : (th - prevY) / (every * H); prevY = th;
          const raw = kp * e + ki * integ - kd * dy + (gc ? MGL * Math.cos(th) : 0);
          u = clamp(raw, -lim, lim);
          if (!aw || u === raw || e * raw < 0) integ += e * every * H;
        }
        om += (u - B * om - MGL * Math.cos(th)) / I * H; th += om * H;
        if (!isFinite(th) || Math.abs(th) > 20) { diverged = true; break; }
        if (k % 10 === 0) { ts.push(k * H); ys.push(th * R2D); us.push(u); }
      }
      const F = frame({ W: 600, H: 300, x0: 0, x1: TEND, y0: -30, y1: 90, L: 40, R: 44, xt: [0, 0.5, 1, 1.5, 2, 2.5, 3], yt: [-30, 0, 30, 45, 60, 90], xlab: "시간 (s)", ylab: "각도 (°)", yf: v => v + "°" });
      const uy = us.map(v => 30 + v / lim * 55);              // torque drawn on its own scale: ±limit = ±55° of plot height
      let g = F.g + ln(F.X(0), F.Y(45), F.X(TEND), F.Y(45), "md") + poly(ts, uy, F, "s") + poly(ts, ys, F, "a");
      g += txt(600 - 40, F.Y(30 + 55) + 4, "+" + lim, "") + txt(600 - 40, F.Y(30) + 4, "0", "") + txt(600 - 40, F.Y(30 - 55) + 4, "−" + lim, "");
      svg.innerHTML = g;
      const wn = Math.sqrt(kp / I), ze = kp > 0 ? (B + kd) / (2 * Math.sqrt(kp * I)) : Infinity;
      $("#pidWz").textContent = kp > 0 ? fx(wn, 1) + " rad/s / " + fx(ze, 2) : "—";
      if (diverged) {
        ["pidOs", "pidTs", "pidEss"].forEach(id => { $("#" + id).textContent = "발산"; });
        status("pidNote", "r", "<strong>발산했습니다.</strong> " + (tc >= 0.004 ? "제어 주기 " + fx(tc * 1000, 0) + " ms가 이 게인이 만드는 빠르기(ω_n ≈ " + fx(wn, 0) + " rad/s)에 비해 너무 깁니다. 늦게 반응하는 댐퍼는 진동을 키웁니다. 주기를 줄이거나 게인을 낮추세요." : "게인이 너무 높습니다. K_i가 K_p·K_d에 비해 크면 불안정해집니다."));
        return;
      }
      const yEnd = ys[ys.length - 1], ymax = Math.max.apply(null, ys), os = Math.max(0, (ymax - 45) / 45 * 100);
      let last = -1; for (let i = ys.length - 1; i >= 0; i--) if (Math.abs(ys[i] - 45) > 0.9) { last = i; break; }
      const settled = last < ys.length - 1, tail = ys.slice(Math.floor(ys.length * 5 / 6));
      const ripple = Math.max.apply(null, tail) - Math.min.apply(null, tail), ess = 45 - yEnd;
      $("#pidOs").textContent = fx(os, 1) + "%"; $("#pidTs").textContent = settled ? fx(ts[last + 1] || 0, 2) + " s" : "정착 못 함"; $("#pidEss").textContent = fx(ess, 2) + "°";
      if (ripple > 2) status("pidNote", "y", "3초가 지나도 " + fx(ripple, 0) + "° 폭으로 출렁이고 있습니다. " + (kd < 0.5 ? "P만으로는 스프링에 매단 추와 같습니다. K_d로 댐퍼를 달아 주세요(ζ = " + fx(ze, 2) + ")." : tc >= 0.004 ? "제어 주기가 길어 감쇠가 제때 작동하지 못합니다. 주기를 줄이거나 게인을 낮추세요." : "적분 게인이 크거나 감쇠가 부족합니다."));
      else if (Math.abs(ess) > 1) status("pidNote", "y", "출렁임은 잡혔지만 <strong>" + fx(ess, 1) + "°의 오차가 남았습니다.</strong> 45° 자세의 중력 토크 " + fx(MGL * Math.cos(yEnd * D2R), 1) + " N·m를 K_p × 오차로 버티고 있기 때문입니다(" + fx(kp, 0) + " × " + fx(ess * D2R, 3) + " rad). 중력 보상을 켜거나 K_i를 넣으세요.");
      else if (os > 10) status("pidNote", "y", "목표에는 도착하지만 " + fx(os, 0) + "% 지나쳤습니다. " + (ki > 0 && !aw ? "적분값이 포화 중에 과하게 쌓였을 수 있습니다(와인드업)." : "K_d를 올리거나 K_i를 낮추세요."));
      else status("pidNote", "g", "오버슈트 " + fx(os, 1) + "%, 남은 오차 " + fx(ess, 2) + "°. " + (gc ? "중력은 피드포워드가 맡고, 피드백은 남은 오차만 처리합니다." : "적분항이 중력 토크를 떠맡았습니다. 중력 보상을 켰을 때와 도착 시간을 비교해 보세요."));
    }
    const u = [bindRange("pidKp", v => fx(v, 0), draw), bindRange("pidKd", v => fx(v, 1), draw), bindRange("pidKi", v => fx(v, 0), draw), bindRange("pidLim", v => fx(v, 0), draw), bindRange("pidDt", v => v + " ms", draw)];
    segBind("pidG", draw); segBind("pidAw", draw);
    u.forEach(f => f());
  })();

  /* ---------- 11-A trajectory profiles ---------- */
  (function () {
    const svg = $("#tjSvg"), QA = 10 / Math.sqrt(3);
    function draw() {
      const kind = segGet("tjKind"), D = val("tjD"), vm = val("tjV"), am = val("tjA");
      let T, lim, f;
      if (kind === "trap") {
        const tri = D < vm * vm / am, vp = tri ? Math.sqrt(D * am) : vm, ta = vp / am, tcr = tri ? 0 : (D - vm * vm / am) / vm;
        T = 2 * ta + tcr; lim = tri ? "가속도 (삼각형)" : "속도와 가속도";
        f = t => t < ta ? [0.5 * am * t * t, am * t, am] : t < ta + tcr ? [0.5 * am * ta * ta + vp * (t - ta), vp, 0] :
          (td => [0.5 * am * ta * ta + vp * tcr + vp * td - 0.5 * am * td * td, vp - am * td, -am])(Math.min(t, T) - ta - tcr);
      } else if (kind === "cubic") {
        const tv = 1.5 * D / vm, tA = Math.sqrt(6 * D / am); T = Math.max(tv, tA); lim = tv > tA ? "속도" : "가속도";
        f = t => { const s = clamp(t / T, 0, 1); return [D * (3 * s * s - 2 * s * s * s), D / T * (6 * s - 6 * s * s), D / (T * T) * (6 - 12 * s)]; };
      } else {
        const tv = 1.875 * D / vm, tA = Math.sqrt(QA * D / am); T = Math.max(tv, tA); lim = tv > tA ? "속도" : "가속도";
        f = t => { const s = clamp(t / T, 0, 1); return [D * (10 * s ** 3 - 15 * s ** 4 + 6 * s ** 5), D / T * (30 * s * s - 60 * s ** 3 + 30 * s ** 4), D / (T * T) * (60 * s - 180 * s * s + 120 * s ** 3)]; };
      }
      const n = 400, ts = [], q = [], v = [], a = [];
      for (let i = 0; i <= n; i++) { const t = T * i / n * 0.99999, r = f(t); ts.push(T * i / n); q.push(r[0]); v.push(r[1]); a.push(r[2]); }
      const pv = Math.max.apply(null, v), pa = Math.max.apply(null, a.map(Math.abs));
      const tick = T <= 1.2 ? 0.2 : T <= 3 ? 0.5 : T <= 7 ? 1 : 2, xt = []; for (let t = 0; t <= T + 1e-9; t += tick) xt.push(+t.toFixed(2));
      const panel = (i, y0, y1, yt, lab, last) => frame({ W: 600, H: 420, x0: 0, x1: T, y0, y1, L: 46, R: 14, T: 8 + i * 136, B: 420 - (8 + i * 136) - 112, xt, yt, ylab: lab, xlab: last ? "시간 (s)" : "", xf: last ? (x => x) : (() => "") });
      const Fq = panel(0, 0, D * 1.1, [0, +(D / 2).toFixed(2), D], "위치 (rad)"), Fv = panel(1, 0, vm * 1.25, [0, vm], "속도 (rad/s)"), Fa = panel(2, -am * 1.75, am * 1.75, [-am, 0, am], "가속도 (rad/s²)", true);
      svg.innerHTML = Fq.g + poly(ts, q, Fq, "a") + Fv.g + ln(Fv.X(0), Fv.Y(vm), Fv.X(T), Fv.Y(vm), "md") + poly(ts, v, Fv, "s") +
        Fa.g + ln(Fa.X(0), Fa.Y(am), Fa.X(T), Fa.Y(am), "md") + ln(Fa.X(0), Fa.Y(-am), Fa.X(T), Fa.Y(-am), "md") + poly(ts, a, Fa, "b");
      $("#tjT").textContent = fx(T, 3) + " s"; $("#tjPv").textContent = fx(pv, 3) + " rad/s"; $("#tjPa").textContent = fx(pa, 3) + " rad/s²"; $("#tjLim").textContent = lim;
      status("tjNote", "g", kind === "trap" ? (lim.indexOf("삼각형") >= 0 ? "이동 거리가 짧아 최대 속도에 닿기 전에 감속을 시작합니다(삼각형). 정점 속도 √(D·a) = " + fx(pv, 2) + " rad/s." : "가속 → 순항 → 감속. 두 한계를 끝까지 쓰므로 가장 빠르지만, 가속도가 네 번 계단처럼 뜁니다.") :
        kind === "cubic" ? "속도는 포물선, 가속도는 직선입니다. 출발과 도착 순간 가속도가 0에서 " + fx(6 * D / (T * T), 2) + " rad/s²로 뜁니다. 최대 속도 = 1.5·D/T." :
        "가속도가 0에서 시작해 0으로 끝납니다. 가장 부드럽지만 같은 한계에서 가장 오래 걸립니다. 최대 속도 = 1.875·D/T.");
    }
    const u = [bindRange("tjD", v => fx(v, 2), draw), bindRange("tjV", v => fx(v, 2), draw), bindRange("tjA", v => fx(v, 1), draw)];
    segBind("tjKind", draw);
    u.forEach(f => f());
  })();

  /* ---------- EKF for a planar robot, shared by 12-A and 14-A ---------- */
  function ekfPredict(x, P, d, dth, Q) {
    const thm = x[2] + dth / 2, c = Math.cos(thm), s = Math.sin(thm), F = [[1, 0, -d * s], [0, 1, d * c], [0, 0, 1]];
    return { x: [x[0] + d * c, x[1] + d * s, wrapA(x[2] + dth)], P: mAdd(mm(mm(F, P), mT(F)), Q) };
  }
  function ekfUpdate(x, P, z, lm, R, gate) {
    const dx = lm[0] - x[0], dy = lm[1] - x[1], r2 = dx * dx + dy * dy, r = Math.sqrt(r2);
    const Hm = [[-dx / r, -dy / r, 0], [dy / r2, -dx / r2, -1]];
    const nu = [z[0] - r, wrapA(z[1] - wrapA(Math.atan2(dy, dx) - x[2]))];      // innovation, angle wrapped
    const Si = inv2(mAdd(mm(mm(Hm, P), mT(Hm)), R));
    if (gate && nu[0] * (Si[0][0] * nu[0] + Si[0][1] * nu[1]) + nu[1] * (Si[1][0] * nu[0] + Si[1][1] * nu[1]) > gate) return { x, P };
    const K = mm(mm(P, mT(Hm)), Si), KH = mm(K, Hm);
    return { x: [x[0] + K[0][0] * nu[0] + K[0][1] * nu[1], x[1] + K[1][0] * nu[0] + K[1][1] * nu[1], wrapA(x[2] + K[2][0] * nu[0] + K[2][1] * nu[1])],
      P: mm(KH.map((row, i) => row.map((v, j) => (i === j ? 1 : 0) - v)), P) };
  }
  const odoStep = (p, d, dth) => { const h = p[2] + dth / 2; return [p[0] + d * Math.cos(h), p[1] + d * Math.sin(h), wrapA(p[2] + dth)]; };

  /* ---------- 12-A odometry vs EKF localisation ---------- */
  (function () {
    const svg = $("#ekSvg"), S = { s: 50, X: x => x * 50, Y: y => 400 - y * 50 }, LMS = [[1.2, 1], [10.8, 1], [10.8, 7], [1.2, 7]];
    let seed = 11;
    function draw() {
      const bias = val("ekB") * D2R, nm = val("ekN"), sr = val("ekR"), per = val("ekP"), upd = segGet("ekUpd") === "1";
      const dt = 0.1, N = 600, v = 0.6, Rc = 2.6, d = v * dt, dth = v / Rc * dt, every = Math.max(1, Math.round(per / dt)), SB = 2 * D2R;
      const gs = gauss(rng(seed), 4 * N + 4); let gi = 0;
      let tr = [6 + Rc, 4, Math.PI / 2], dr = tr.slice(), E = { x: tr.slice(), P: diag3(0.01, 0.01, 0.0004) };
      const Q = diag3(9e-6, 9e-6, 1.6e-5), R = [[sr * sr, 0], [0, SB * SB]];
      const xt = [], yt = [], xd = [], yd = [], xe = [], ye = [], ells = []; let sumErr = 0;
      for (let k = 0; k < N; k++) {
        tr = odoStep(tr, d, dth);
        const dm = d * 1.02 + 0.002 * nm * gs[gi++], tm = dth + bias * dt + 0.0015 * nm * gs[gi++];   // what the encoders report
        dr = odoStep(dr, dm, tm);
        E = ekfPredict(E.x, E.P, dm, tm, Q);
        const g1 = gs[gi++], g2 = gs[gi++];
        if (upd && k % every === every - 1) {
          let lm = LMS[0], best = 1e9; LMS.forEach(l => { const q = Math.hypot(l[0] - tr[0], l[1] - tr[1]); if (q < best) { best = q; lm = l; } });
          const z = [best + sr * g1, wrapA(Math.atan2(lm[1] - tr[1], lm[0] - tr[0]) - tr[2] + SB * g2)];
          E = ekfUpdate(E.x, E.P, z, lm, R, 0);
        }
        xt.push(tr[0]); yt.push(tr[1]); xd.push(dr[0]); yd.push(dr[1]); xe.push(E.x[0]); ye.push(E.x[1]);
        sumErr += Math.hypot(E.x[0] - tr[0], E.x[1] - tr[1]);
        if (k % 60 === 59) ells.push([E.x[0], E.x[1], eig2(E.P[0][0], E.P[0][1], E.P[1][1])]);
      }
      const F = { X: S.X, Y: S.Y, T: 0, H: 400, B: 0 };
      let g = gridM(S, 0, 12, 0, 8, 2);
      ells.forEach(e => { g += ellipse(S, e[0], e[1], Math.min(3 * Math.sqrt(e[2].l1), 6), Math.min(3 * Math.sqrt(e[2].l2), 6), e[2].ang, "ell"); });
      g += poly(xt, yt, F, "k") + poly(xd, yd, F, "s") + poly(xe, ye, F, "a");
      LMS.forEach(l => { g += '<rect class="fo" x="' + (S.X(l[0]) - 7) + '" y="' + (S.Y(l[1]) - 7) + '" width="14" height="14"/>'; });
      g += dot(S.X(tr[0]), S.Y(tr[1]), "fk", 6) + dot(S.X(dr[0]), S.Y(dr[1]), "fs", 6) + dot(S.X(E.x[0]), S.Y(E.x[1]), "fa", 6);
      svg.innerHTML = g;
      const eo = Math.hypot(dr[0] - tr[0], dr[1] - tr[1]), ee = Math.hypot(E.x[0] - tr[0], E.x[1] - tr[1]), sg = Math.sqrt(E.P[0][0] + E.P[1][1]);
      $("#ekEo").textContent = fx(eo, 2) + " m"; $("#ekEe").textContent = fx(ee, 2) + " m"; $("#ekEm").textContent = fx(sumErr / N, 2) + " m"; $("#ekSig").textContent = fx(sg, 2) + " m";
      if (!upd) status("ekNote", "y", "보정이 없으면 EKF의 평균은 오도메트리와 똑같이 움직이고(파랑이 주황과 겹침) 타원만 커집니다. 예측은 불확실성을 늘리기만 합니다. 줄이는 것은 바깥을 보는 관측뿐입니다.");
      else if (ee > 3 * sg + 0.05) status("ekNote", "r", "실제 오차 " + fx(ee, 2) + " m가 필터가 믿는 σ " + fx(sg, 2) + " m의 3배를 넘습니다. 필터가 <strong>자기 오차를 과소평가</strong>하고 있습니다. 방향 편향은 평균 0인 잡음이 아니어서 Q가 이를 덮지 못합니다. 관측을 더 자주 하거나 Q를 키우거나 편향을 상태로 추정해야 합니다.");
      else status("ekNote", "g", "오도메트리만으로는 " + fx(eo, 2) + " m 틀어졌지만 EKF는 " + fx(ee, 2) + " m 안에 있습니다. 타원은 관측 사이에 커졌다가 관측 순간 줄어듭니다. 관측 간격 " + fx(per, 1) + " s 동안 로봇은 " + fx(v * per, 1) + " m를 예측만으로 갑니다.");
    }
    const u = [bindRange("ekB", v => fx(v, 2) + "°/s", draw), bindRange("ekN", v => "×" + fx(v, 1), draw), bindRange("ekR", v => fx(v, 2), draw), bindRange("ekP", v => fx(v, 1), draw)];
    segBind("ekUpd", draw);
    $("#ekSeed").addEventListener("click", () => { seed += 1; draw(); });
    u.forEach(f => f());
  })();

  /* ---------- 13-A pure pursuit ---------- */
  (function () {
    const svg = $("#ppSvg"), S = mk(600, 360, 4.5, 1.6, 58);
    function path(kind) {
      const P = [];
      if (kind === "s") for (let x = 0; x <= 8.8; x += 0.01) P.push([x, 1.6 + 1.3 * Math.sin(2 * Math.PI * x / 5.5)]);
      else if (kind === "corner") { for (let x = 0.3; x < 5.5; x += 0.01) P.push([x, 0]); for (let y = 0; y <= 3.9; y += 0.01) P.push([5.5, y]); }
      else for (let x = 0; x <= 8.8; x += 0.01) P.push([x, 1.4]);
      return P;
    }
    function draw() {
      const kind = segGet("ppPath"), Ld = val("ppLd"), v = val("ppV"), lag = val("ppLag"), P = path(kind), n = P.length, dt = 0.02;
      let p = kind === "line" ? [0.2, 2.2, 0] : [P[0][0], P[0][1], Math.atan2(P[5][1] - P[0][1], P[5][0] - P[0][0])];
      let idx = 0, w = 0, t = 0, maxE = 0, sumE = 0, cnt = 0, maxW = 0, flips = 0, prevSide = 0; const xs = [p[0]], ys = [p[1]], snaps = [];
      while (t < 60) {
        let best = 1e9, bi = idx;
        for (let k = idx; k < Math.min(n, idx + 150); k++) { const q = Math.hypot(P[k][0] - p[0], P[k][1] - p[1]); if (q < best) { best = q; bi = k; } }
        idx = bi;
        if (idx >= n - 2 && best < 0.2) break;
        let tg = P[n - 1];
        for (let k = idx; k < n; k++) if (Math.hypot(P[k][0] - p[0], P[k][1] - p[1]) >= Ld) { tg = P[k]; break; }
        const dx = tg[0] - p[0], dy = tg[1] - p[1], xl = Math.cos(p[2]) * dx + Math.sin(p[2]) * dy, yl = -Math.sin(p[2]) * dx + Math.cos(p[2]) * dy;
        const wc = clamp(v * 2 * yl / Math.max(xl * xl + yl * yl, 1e-6), -3, 3);
        w = lag > 0 ? w + (wc - w) * Math.min(1, dt / lag) : wc;
        p = odoStep(p, v * dt, w * dt); t += dt;
        xs.push(p[0]); ys.push(p[1]); maxW = Math.max(maxW, Math.abs(w));
        const k2 = Math.min(idx + 1, n - 1), k1 = Math.max(k2 - 1, 0), side = Math.sign((P[k2][0] - P[k1][0]) * (p[1] - P[k1][1]) - (P[k2][1] - P[k1][1]) * (p[0] - P[k1][0]));
        if (best > 0.03 && side && prevSide && side !== prevSide) flips++;
        if (best > 0.03 && side) prevSide = side;
        maxE = Math.max(maxE, best); sumE += best * best; cnt++;
        if (cnt % 150 === 60 && snaps.length < 4) snaps.push([p[0], p[1], tg[0], tg[1]]);
      }
      const F = { X: S.X, Y: S.Y, T: 0, H: 360, B: 0 };
      let g = gridM(S, -1, 10, -2, 5, 1) + poly(P.filter((_, i) => i % 5 === 0).map(q => q[0]), P.filter((_, i) => i % 5 === 0).map(q => q[1]), F, "m");
      snaps.forEach(s => { g += ln(S.X(s[0]), S.Y(s[1]), S.X(s[2]), S.Y(s[3]), "sd") + dot(S.X(s[2]), S.Y(s[3]), "fs", 4) + dot(S.X(s[0]), S.Y(s[1]), "fa", 3); });
      g += poly(xs, ys, F, "a") + bot(S, p[0], p[1], p[2], 0.18);
      svg.innerHTML = g;
      const rms = Math.sqrt(sumE / Math.max(cnt, 1));
      $("#ppMax").textContent = fx(maxE, 2) + " m"; $("#ppRms").textContent = fx(rms, 3) + " m"; $("#ppW").textContent = fx(maxW, 2) + " rad/s";
      if (t >= 60) status("ppNote", "r", "60초 안에 끝에 도착하지 못했습니다. 경로를 놓치고 맴돌고 있습니다. 주시 거리를 늘리거나 속도를 낮추세요.");
      else if (maxE > (kind === "line" ? 1.2 : 1.0)) status("ppNote", "r", "<strong>경로를 놓쳤습니다</strong>(최대 " + fx(maxE, 1) + " m 벗어남). 로봇이 낼 수 있는 회전 속도(3 rad/s)와 응답 지연으로는 이 속도에서 이렇게 가까운 주시점을 따라갈 수 없습니다. 주시 거리를 늘리거나 속도를 낮추세요.");
      else if (flips >= 5) status("ppNote", "y", "<strong>경로를 " + flips + "번 넘나들며 흔들렸습니다.</strong> 주시 거리 " + fx(Ld, 2) + " m는 속도 " + fx(v, 2) + " m/s와 응답 지연 " + fx(lag, 2) + " s에 비해 너무 짧습니다(주시 시간 " + fx(Ld / v, 2) + " s). 게인이 너무 높은 제어기와 같습니다.");
      else if (kind !== "line" && maxE > 0.25) status("ppNote", "y", "부드럽지만 경로에서 최대 " + fx(maxE, 2) + " m 벗어났습니다. 주시 거리가 길어 굽은 곳을 안쪽으로 잘라 먹습니다. 통로가 좁다면 벽에 닿을 거리입니다.");
      else status("ppNote", "g", "주시 시간(L_d / v) " + fx(Ld / v, 2) + " s. 흔들림 없이 경로를 " + fx(kind === "line" ? rms : maxE, 2) + " m 이내로 따라갑니다. 주황 점은 도중 몇 순간의 주시점입니다.");
    }
    const u = [bindRange("ppLd", v => fx(v, 2), draw), bindRange("ppV", v => fx(v, 2), draw), bindRange("ppLag", v => fx(v, 2), draw)];
    segBind("ppPath", draw);
    u.forEach(f => f());
  })();

  /* ---------- 14-A mini navigation stack (same algorithm as code/mini_nav.py) ---------- */
  (function () {
    const ROWS = ["########################", "#..........#...........#", "#..........#...........#", "#..........#.....##....#", "#....##..........##....#", "#....##................#",
      "#....##................#", "#......................#", "#..........#...####....#", "#..........#...####....#", "#..........#...........#", "########################"];
    const RES = 0.5, RAD = 0.2, TRACK = 0.3, W = 24, HH = 12, LMS = [[1, 1], [11, 1], [11, 5], [1, 5], [6.5, 3]], START = [1.5, 1.5, 0];
    const grid = ROWS.slice().reverse().map(r => r.split("").map(c => c === "#")), obst = [];
    for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) if (grid[j][i]) obst.push([(i + 0.5) * RES, (j + 0.5) * RES]);
    const svg = $("#nvSvg"), S = { s: 50, X: x => x * 50, Y: y => 305 - y * 50, ix: px => px / 50, iy: py => (305 - py) / 50 };
    const distObs = (x, y) => { let m = 1e9; for (let k = 0; k < obst.length; k++) { const q = Math.hypot(Math.max(Math.abs(x - obst[k][0]) - RES / 2, 0), Math.max(Math.abs(y - obst[k][1]) - RES / 2, 0)); if (q < m) m = q; } return m; };
    const cell = p => [Math.floor(p[0] / RES), Math.floor(p[1] / RES)], centre = c => [(c[0] + 0.5) * RES, (c[1] + 0.5) * RES];
    let goal = [10.5, 4.5], timer = null, last = null;
    function inflate(margin) { return grid.map((row, j) => row.map((b, i) => b || distObs((i + 0.5) * RES, (j + 0.5) * RES) < RAD + margin - 1e-9)); }
    function astar(blocked, s, g) {
      if (blocked[s[1]][s[0]] || blocked[g[1]][g[0]]) return null;
      const key = c => c[1] * W + c[0], h = c => Math.hypot(c[0] - g[0], c[1] - g[1]), G = new Map([[key(s), 0]]), par = new Map(), open = [[h(s), s]];
      const moves = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
      while (open.length) {
        let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
        const cur = open.splice(bi, 1)[0][1];
        if (cur[0] === g[0] && cur[1] === g[1]) { const out = [cur]; let c = cur; while (par.has(key(c))) { c = par.get(key(c)); out.push(c); } return out.reverse(); }
        for (const m of moves) {
          const nx = [cur[0] + m[0], cur[1] + m[1]];
          if (nx[0] < 0 || nx[0] >= W || nx[1] < 0 || nx[1] >= HH || blocked[nx[1]][nx[0]]) continue;
          if (m[0] && m[1] && (blocked[cur[1]][nx[0]] || blocked[nx[1]][cur[0]])) continue;
          const ng = G.get(key(cur)) + m[2];
          if (ng < (G.has(key(nx)) ? G.get(key(nx)) : Infinity)) { G.set(key(nx), ng); par.set(key(nx), cur); open.push([ng + h(nx), nx]); }
        }
      }
      return null;
    }
    function densify(pts) {
      const out = [pts[0]];
      for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)); for (let q = 1; q <= n; q++) out.push([a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n]); }
      return out;
    }
    function run() {
      const margin = val("nvInfl"), Ld = val("nvLd"), werr = val("nvErr") / 100, fix = val("nvFix"), useLm = segGet("nvLoc") === "1";
      const blocked = inflate(margin), cells = astar(blocked, cell(START), cell(goal));
      if (!cells) return { blocked, path: null };
      const path = densify([START.slice(0, 2)].concat(cells.slice(1, -1).map(centre), [goal])), n = path.length;
      let len = 0; for (let k = 1; k < n; k++) len += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]);
      const r = rng(7), gs = gauss(r, 4 * 2400 + 4), dt = 0.05, every = Math.max(1, Math.round(fix / dt)), Rm = [[0.0025, 0], [0, (2 * D2R) ** 2]];
      let gi = 0, tr = START.slice(), E = { x: START.slice(), P: diag3(0.0004, 0.0004, (1 * D2R) ** 2) }, v = 0, t = 0, steps = 0, clr = 1e9;
      const tx = [tr[0]], ty = [tr[1]], ex = [tr[0]], ey = [tr[1]], poses = [tr.slice()];
      while (t < 120) {
        const est = E.x, dg = Math.hypot(path[n - 1][0] - est[0], path[n - 1][1] - est[1]);
        if (dg < 0.05) break;                                 // the robot believes it has arrived
        let best = 1e9, bi = 0; const ds = path.map(q => Math.hypot(q[0] - est[0], q[1] - est[1]));
        ds.forEach((q, k) => { if (q < best) { best = q; bi = k; } });
        let tg = path[n - 1]; for (let k = bi; k < n; k++) if (ds[k] >= Ld) { tg = path[k]; break; }
        const dx = tg[0] - est[0], dy = tg[1] - est[1], xl = Math.cos(est[2]) * dx + Math.sin(est[2]) * dy, yl = -Math.sin(est[2]) * dx + Math.cos(est[2]) * dy;
        const kap = 2 * yl / Math.max(xl * xl + yl * yl, 1e-6);
        let vt = Math.min(0.8, Math.sqrt(2 * 0.6 * dg), 1.5 * dg + 0.02); if (Math.abs(kap) > 1e-6) vt = Math.min(vt, Math.sqrt(0.5 / Math.abs(kap)));
        v = clamp(vt, v - 0.6 * dt, v + 0.6 * dt);
        const om = clamp(v * kap, -2, 2), vl = v - om * TRACK / 2, vr = v + om * TRACK / 2;
        const tdl = vl * dt * (1 + 0.01 * gs[gi++]), tdr = vr * dt * (1 + werr) * (1 + 0.01 * gs[gi++]);       // the real wheels
        tr = odoStep(tr, (tdl + tdr) / 2, (tdr - tdl) / TRACK);
        const d = (vl + vr) / 2 * dt, dth = (vr - vl) * dt / TRACK, qh = 0.3 * Math.abs(d) + 0.05 * Math.abs(dth);  // what the encoders say
        E = ekfPredict(E.x, E.P, d, dth, diag3((0.05 * d) ** 2 + 1e-9, (0.05 * d) ** 2 + 1e-9, qh * qh + 1e-9));
        t += dt; steps++;
        const g1 = gs[gi++], g2 = gs[gi++];
        if (useLm && steps % every === 0) {
          let lm = LMS[0], bd = 1e9; LMS.forEach(l => { const q = Math.hypot(l[0] - tr[0], l[1] - tr[1]); if (q < bd) { bd = q; lm = l; } });
          E = ekfUpdate(E.x, E.P, [bd + 0.05 * g1, wrapA(Math.atan2(lm[1] - tr[1], lm[0] - tr[0]) - tr[2] + 2 * D2R * g2)], lm, Rm, 11.8);
        }
        clr = Math.min(clr, distObs(tr[0], tr[1]) - RAD);
        if (steps % 2 === 0) { tx.push(tr[0]); ty.push(tr[1]); ex.push(E.x[0]); ey.push(E.x[1]); poses.push(tr.slice()); }
      }
      return { blocked, path, len, t, tx, ty, ex, ey, poses, clr, gerr: Math.hypot(path[n - 1][0] - tr[0], path[n - 1][1] - tr[1]), timeout: t >= 120, useLm };
    }
    function staticMarkup(R) {
      let g = "";
      for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) {
        if (grid[j][i]) g += '<rect class="wall" x="' + i * 25 + '" y="' + (305 - (j + 1) * 25) + '" width="25" height="25"/>';
        else if (R.blocked[j][i]) g += '<rect class="infl" x="' + i * 25 + '" y="' + (305 - (j + 1) * 25) + '" width="25" height="25"/>';
      }
      LMS.forEach(l => { g += '<rect class="fo" x="' + (S.X(l[0]) - 5) + '" y="' + (S.Y(l[1]) - 5) + '" width="10" height="10"/>'; });
      const F = { X: S.X, Y: S.Y, T: 0, H: 310, B: 0 };
      if (R.path) g += poly(R.path.map(q => q[0]), R.path.map(q => q[1]), F, "md") + poly(R.ex, R.ey, F, "sd") + poly(R.tx, R.ty, F, "a");
      g += dot(S.X(START[0]), S.Y(START[1]), "fk", 5) + '<path d="M' + (S.X(goal[0]) - 7) + " " + (S.Y(goal[1]) - 7) + "l14 14m0 -14l-14 14" + '" style="stroke:var(--bad);stroke-width:3"/>';
      return g;
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } $("#nvPlay").textContent = "재생"; }
    function draw() {
      stop();
      const R = last = run();
      svg.innerHTML = staticMarkup(R) + '<g class="rb">' + (R.path ? bot(S, R.poses[R.poses.length - 1][0], R.poses[R.poses.length - 1][1], R.poses[R.poses.length - 1][2], RAD) : bot(S, START[0], START[1], START[2], RAD)) + "</g>";
      if (!R.path) {
        ["nvLen", "nvTime", "nvErrOut", "nvClr"].forEach(id => { $("#" + id).textContent = "—"; });
        status("nvNote", "r", "<strong>경로가 없습니다.</strong> 목표가 장애물 또는 부풀린 영역 안에 있거나, 부풀린 뒤 통로가 모두 막혔습니다. 부풀림 여유를 줄이거나 다른 곳을 눌러 보세요.");
        return;
      }
      $("#nvLen").textContent = fx(R.len, 2) + " m"; $("#nvTime").textContent = R.timeout ? "120 s 초과" : fx(R.t, 1) + " s";
      $("#nvErrOut").textContent = fx(R.gerr, 2) + " m"; $("#nvClr").textContent = R.clr < 0 ? "충돌 (" + fx(R.clr, 2) + " m)" : fx(R.clr, 2) + " m";
      if (R.clr < 0) status("nvNote", "r", "<strong>장애물과 부딪쳤습니다.</strong> " + (R.useLm ? "계획 경로는 안전했지만 추종 오차와 추정 오차의 합이 여유를 넘었습니다. 부풀림 여유를 늘리거나, 주시 거리를 줄이거나, 관측을 더 자주 하세요." : "로봇이 믿은 길(주황)은 계획 경로 위에 있습니다. 로봇은 자기가 벗어난 줄 모릅니다. 오도메트리만으로는 바퀴 오차를 알 방법이 없습니다."));
      else if (R.gerr > 0.3 || R.timeout) status("nvNote", "y", "로봇은 도착했다고 믿고 멈췄지만 실제로는 목표에서 <strong>" + fx(R.gerr, 2) + " m</strong> 떨어져 있습니다. 추정이 틀리면 제어기는 틀린 곳으로 정확히 갑니다.");
      else status("nvNote", "g", "목표에서 " + fx(R.gerr * 100, 0) + " cm 안에 도착했고, 장애물과의 최소 간격은 " + fx(R.clr, 2) + " m였습니다. " + (R.useLm ? "바퀴 오차는 그대로지만 랜드마크 관측이 쌓이는 오차를 지워 주었습니다." : "바퀴 오차가 작아 오도메트리만으로 버텼습니다. 더 먼 목표에서는 어떨까요?"));
    }
    const u = [bindRange("nvInfl", v => fx(v, 2), draw), bindRange("nvLd", v => fx(v, 2), draw), bindRange("nvErr", v => sgn(v, 1) + "%", draw), bindRange("nvFix", v => fx(v, 2), draw)];
    segBind("nvLoc", draw);
    onDrag(svg, S, (x, y) => { goal = [clamp(x, 0.75, 11.25), clamp(y, 0.75, 5.25)]; draw(); });
    $("#nvPlay").addEventListener("click", () => {
      if (timer) { stop(); return; }
      if (!last || !last.path || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      let k = 0; const layer = svg.querySelector("g.rb"), ps = last.poses, inc = Math.max(1, Math.round(ps.length / 240));
      $("#nvPlay").textContent = "멈춤";
      timer = setInterval(() => { k = Math.min(k + inc, ps.length - 1); layer.innerHTML = bot(S, ps[k][0], ps[k][1], ps[k][2], RAD); if (k >= ps.length - 1) stop(); }, 33);
    });
    u.forEach(f => f());
  })();
