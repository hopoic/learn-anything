
  /* ---------- 7-A schedule simulator ---------- */
  {
    const T = [5, 8, 20], NM = ["A", "B", "C"], H = 40, Q = 0.5;
    const draw = () => {
      const pol = segGet("scP"), C = [val("scA"), val("scB"), val("scC")], U = C.reduce((s, c, i) => s + c / T[i], 0);
      const order = pol === "inv" ? [2, 1, 0] : [0, 1, 2], rank = i => order.indexOf(i);
      const q = [[], [], []], seg = [], R = [0, 0, 0], miss = [0, 0, 0];
      for (let k = 0; k < H / Q; k++) {
        const t = k * Q;
        T.forEach((p, i) => { if (Math.abs(t / p - Math.round(t / p)) < 1e-9) q[i].push({ r: t, d: t + p, left: C[i] }); });
        const c = [0, 1, 2].filter(i => q[i].length);
        if (!c.length) continue;
        c.sort((a, b) => pol === "edf" ? q[a][0].d - q[b][0].d || a - b : rank(a) - rank(b));
        const i = c[0], j = q[i][0]; seg.push([i, t, t >= j.d]); j.left -= Q;
        if (j.left <= 1e-9) { const f = t + Q; R[i] = Math.max(R[i], f - j.r); if (f > j.d + 1e-9) miss[i]++; q[i].shift(); }
      }
      q.forEach((v, i) => v.forEach(j => { if (j.d <= H) { miss[i]++; R[i] = Math.max(R[i], H - j.r); } }));
      const F = frame({ W: 640, H: 244, L: 34, R: 14, B: 42, x0: 0, x1: H, y0: 0, y1: 3, xt: [0, 5, 10, 15, 20, 25, 30, 35, 40], xlab: "ms" }), Y = i => F.T + 14 + i * 60;
      let g = F.g;
      T.forEach((p, i) => { g += txt(F.L - 8, Y(i) + 26, NM[i], "lbl", "end"); for (let t = 0; t <= H; t += p) g += ln(F.X(t), Y(i) - 8, F.X(t), Y(i) + 40, "md"); });
      seg.forEach(s => { g += rect(F.X(s[1]), Y(s[0]), F.X(Q) - F.X(0) + 0.4, 38, s[2] ? "t4" : ["t1", "t2", "t3"][s[0]]); });
      $("#scSvg").innerHTML = g;
      const rta = i => { const hi = order.slice(0, rank(i)); let r = C[i], p = 0, n = 0; while (Math.abs(r - p) > 1e-9 && r <= 200 && n++ < 200) { p = r; r = C[i] + hi.reduce((s, j) => s + Math.ceil(p / T[j] - 1e-9) * C[j], 0); } return r; };
      tiles("scOut", [["이용률 U", U.toFixed(3)]].concat(NM.map((n, i) => { const r = pol === "edf" ? null : rta(i); return [n + (r === null ? " 관측 최악 / 주기" : " RTA / 주기"), (r === null ? R[i] : r > 200 ? "발산" : r) + " / " + T[i] + " ms"]; })));
      const bad = NM.filter((n, i) => miss[i] || (pol !== "edf" && rta(i) > T[i]));
      const lim = 3 * (Math.pow(2, 1 / 3) - 1);
      if (U > 1) status("scNote", "r", "이용률이 1을 넘었습니다. 어떤 스케줄러도 이 일을 다 할 수 없습니다.");
      else if (bad.length) status("scNote", "r", bad.join(", ") + "가 데드라인을 넘깁니다. " + (pol === "inv" ? "긴 주기를 먼저 돌리면 이용률이 낮아도 짧은 주기가 무너집니다." : "CPU는 아직 " + ((1 - U) * 100).toFixed(0) + "% 남는데도 고정 우선순위로는 배치할 수 없습니다. EDF로 바꿔 보세요."));
      else status("scNote", "g", "모두 지킵니다. " + (pol === "edf" ? "EDF는 단일 코어에서 이용률 1까지 가능합니다." : U <= lim ? "이용률이 한계 " + lim.toFixed(3) + " 이하라 계산 없이도 보장됩니다." : "이용률은 한계 " + lim.toFixed(3) + "을 넘었지만 RTA로 통과를 확인했습니다."));
    };
    segBind("scP", draw); ["scA", "scB", "scC"].forEach(i => bindRange(i, v => v.toFixed(1), draw)());
  }

  /* ---------- 8-A priority inversion ---------- */
  {
    const draw = () => {
      const p = segGet("piP"), Lc = val("piL"), Mx = val("piM"), Ht = val("piT"), dt = 0.5;
      let l = { cs: Lc, rest: 3 }, m = Mx, h = { cs: 2, own: 1 }, owner = "L", got = null;
      const log = [];
      for (let t = 0; t < 80; t += dt) {
        const hr = t >= Ht && (h.cs > 0 || h.own > 0), mr = t >= Ht + 1 && m > 0, lr = l.cs > 0 || l.rest > 0;
        const hBlocked = hr && h.cs > 0 && owner === "L";
        let lp = 1; if (owner === "L" && l.cs > 0) { if (p === "pc") lp = 3.5; else if (p === "pi" && hBlocked) lp = 3; }
        const c = []; if (hr && !hBlocked) c.push(["H", 3]); if (mr) c.push(["M", 2]); if (lr) c.push(["L", lp]);
        if (!c.length) break;
        c.sort((a, b) => b[1] - a[1]); const w = c[0][0];
        if (w === "H") { if (h.cs > 0) { if (got === null) got = t; owner = "H"; h.cs -= dt; if (h.cs <= 0) owner = null; log.push([t, "H", h.cs >= 0 && (owner === "H" || h.cs === 0)]); } else { h.own -= dt; log.push([t, "H", false]); } }
        else if (w === "M") { m -= dt; log.push([t, "M", false]); }
        else { if (l.cs > 0) { l.cs -= dt; log.push([t, "L", true]); if (l.cs <= 0) owner = null; } else { l.rest -= dt; log.push([t, "L", false]); } }
      }
      const end = log[log.length - 1][0] + dt, x1 = Math.max(20, Math.ceil(end / 5) * 5), F = frame({ W: 640, H: 226, L: 34, R: 14, B: 42, x0: 0, x1, y0: 0, y1: 3, xt: Array.from({ length: Math.floor(x1 / 5) + 1 }, (_, i) => i * 5), xlab: "ms" });
      const row = { H: 0, M: 1, L: 2 }, cls = { H: "t1", M: "t2", L: "t3" }, Y = i => F.T + 10 + i * 54;
      let g = F.g; ["H", "M", "L"].forEach((n, i) => { g += txt(F.L - 8, Y(i) + 25, n, "lbl", "end"); });
      const w = F.X(dt) - F.X(0);
      log.forEach(s => { g += rect(F.X(s[0]), Y(row[s[1]]), w + 0.4, 36, cls[s[1]]); });
      let i = 0; while (i < log.length) { if (!log[i][2]) { i++; continue; } let j = i; while (j + 1 < log.length && log[j + 1][2] && log[j + 1][1] === log[i][1] && Math.abs(log[j + 1][0] - log[j][0] - dt) < 1e-6) j++; g += rect(F.X(log[i][0]), Y(row[log[i][1]]), F.X(log[j][0] + dt) - F.X(log[i][0]), 36, "hold"); i = j + 1; }
      const wait = got === null ? 0 : got - Ht;
      if (wait > 0) g += ln(F.X(Ht), Y(0) + 18, F.X(got), Y(0) + 18, "b") + txt((F.X(Ht) + F.X(got)) / 2, Y(0) + 12, "대기 " + wait + "ms", "lbl", "middle");
      g += ln(F.X(Ht), Y(0) - 6, F.X(Ht), Y(0) + 40, "k");
      $("#piSvg").innerHTML = g;
      if (Ht >= Lc) status("piNote", "g", "H가 깨어났을 때 L은 이미 락을 놓았습니다. 역전은 늘 일어나지 않습니다. <strong>그래서 시험에서 놓칩니다.</strong>");
      else if (p === "none") status("piNote", Mx ? "r" : "y", "H는 <strong>" + wait + "ms</strong>를 기다렸습니다. L이 락을 쥘 시간은 " + (Lc - Ht) + "ms만 남아 있었는데, M의 " + Mx + "ms가 끼어들었습니다.");
      else if (p === "pi") status("piNote", "g", "H의 대기는 <strong>" + wait + "ms</strong>, L의 남은 임계 구역뿐입니다. L이 H의 우선순위를 빌려 M보다 먼저 돌았습니다. M을 아무리 늘려도 이 숫자는 변하지 않습니다.");
      else status("piNote", "g", "L은 락을 잡는 순간부터 높은 우선순위로 돌았습니다. H의 대기는 <strong>" + wait + "ms</strong>. 경합이 없어도 올라가므로, 이 락을 쓰지 않는 다른 중간 태스크까지 잠깐씩 늦춥니다.");
    };
    segBind("piP", draw); ["piL", "piM", "piT"].forEach(i => bindRange(i, v => v + "", draw)());
  }

  /* ---------- 9-A driver review ---------- */
  triage("dvList", "dvScore", ["안전하다", "RT 커널에서 깨진다", "동작하지만 최악 지연을 늘린다"], [
    { c: "devm_request_irq(dev, irq, handler, 0, …);  // handler: spin_lock(&s)", a: 0, w: "RT 커널이 핸들러를 스레드로 옮기므로 잠드는 락을 써도 됩니다. 평범한 드라이버 대부분이 수정 없이 도는 이유입니다." },
    { c: "devm_request_irq(dev, irq, handler, IRQF_NO_THREAD, …);  // handler: spin_lock(&s)", a: 1, w: "진짜 hardirq에 남겨 놓고 잠드는 락을 부릅니다. 플래그를 빼거나 raw_spinlock_t로 바꿉니다." },
    { c: "raw_spin_lock_irqsave(&r, f);  p = kmalloc(64, GFP_ATOMIC);", a: 1, w: "RT 커널의 메모리 할당자는 잠드는 락을 씁니다. GFP_ATOMIC이어도 안 됩니다. 락 밖에서 미리 할당하세요." },
    { c: "raw_spin_lock_irqsave(&r, f);  while (!(readl(base + STATUS) & DONE)) ;", a: 2, w: "문법은 맞지만 하드웨어가 답할 때까지 인터럽트가 꺼져 있습니다. 상한이 없습니다. 이 코어의 모든 RT 약속이 여기에 묶입니다." },
    { c: "local_irq_disable();  spin_lock(&s);", a: 1, w: "RT에서 spin_lock은 인터럽트를 끈 채 부를 수 없습니다. spin_lock_irqsave() 하나로 쓰거나 local_lock을 씁니다." },
    { c: "request_threaded_irq(irq, NULL, thread_fn, IRQF_ONESHOT, …);  // thread_fn: mutex_lock(&m)", a: 0, w: "스레드이므로 뮤텍스도, I2C 전송처럼 잠드는 호출도 됩니다. 일반 커널에서도 똑같이 옳은 모범 형태입니다." },
    { c: "preempt_disable();  this = per_cpu_ptr(&stat, cpu);  spin_lock(&this->lock);", a: 1, w: "선점을 끈 채 잠드는 락을 부릅니다. per-CPU 데이터 보호에는 local_lock_t를 씁니다." },
    { c: "spin_lock_irqsave(&s, f);  memcpy(dst, src, 512 * 1024);", a: 0, w: "RT 커널에서는 이 구간도 선점되므로 내 RT 스레드를 막지 않습니다. 단, 같은 락을 쓰는 태스크는 기다리고, 일반 커널에서는 심한 지연 원인입니다." }
  ]);

  /* ---------- 10-A RT path review ---------- */
  triage("ptList", "ptScore", ["괜찮다", "조건을 확인하고", "안 된다"], [
    { c: "clock_gettime(CLOCK_MONOTONIC, &t);", a: 0, w: "vDSO라서 커널에 들어가지 않습니다. 수십 ns로 일정합니다." },
    { c: "printf(\"%f\\n\", err);", a: 2, w: "stdio 내부 락, 버퍼가 차면 write(), 터미널이나 파이프가 막히면 무한 대기입니다. 링 버퍼로 보내세요." },
    { c: "samples.push_back(x);   // reserve(100000) 했음", a: 1, w: "예약한 크기 안에서는 괜찮습니다. 넘는 순간 재할당과 복사가 일어나므로, 크기를 검사하거나 고정 크기 배열을 씁니다." },
    { c: "pthread_mutex_lock(&log_lock);   // 로거 스레드와 공유, 기본 속성", a: 2, w: "PI가 없으니 무한 우선순위 역전이 가능합니다. 로거가 락을 쥔 채 디스크를 기다리면 그만큼 멈춥니다." },
    { c: "if (pthread_mutex_trylock(&cfg_lock) == 0) { … } // 실패하면 옛 설정 사용", a: 0, w: "기다리지 않습니다. 놓을 때 기다리는 스레드를 깨우는 시스템 콜이 있을 수 있지만 짧고 상한이 있습니다. 일반 쪽의 대기를 위해 PI 속성은 켜 두세요." },
    { c: "auto msg = std::make_shared<Cmd>();", a: 2, w: "힙 할당입니다. 할당기 내부 락, 커널에서 메모리 받아 오기, 페이지 폴트가 모두 가능합니다. 시작할 때 만든 풀에서 꺼내세요." },
    { c: "ioctl(spi_fd, SPI_IOC_MESSAGE(1), &xfer);   // 32바이트, 10MHz", a: 1, w: "전송 시간 26µs에 드라이버의 처리 시간이 더해집니다. 드라이버가 DMA와 인터럽트를 쓰는지, 그 IRQ 스레드의 우선순위가 충분한지 확인하고 최악을 재야 합니다." },
    { c: "u = kp * e + ki * integ + kd * sinf(th);", a: 0, w: "고정된 연산입니다. 라이브러리 함수가 처음 불릴 때의 동적 링크 지연은 링크 옵션 -z now나 시작 때 한 번 불러 두는 것으로 없앱니다." },
    { c: "if (!ok) throw std::runtime_error(\"sensor\");", a: 2, w: "던지는 순간 할당, 스택 되감기 표 검색, 경우에 따라 락이 따라옵니다. 하필 문제가 생긴 주기에 가장 늦어집니다. 상태 코드로 돌려주세요." },
    { c: "sem_post(&wake_logger);   // 일반 스레드를 깨움", a: 1, w: "기다리지 않으므로 대개 괜찮지만, 매 주기 시스템 콜과 깨우기 비용이 듭니다. 로거가 스스로 주기적으로 확인하게 하면 필요 없습니다." }
  ]);

  /* ---------- 11-A boot configuration generator ---------- */
  {
    const span = (a, b) => a > b ? "" : a === b ? "" + a : a + "-" + b;
    const text = () => $("#gnWhere").textContent + "\n" + $("#gnCmd").textContent + "\n\n" + $("#gnRun").textContent;
    const draw = () => {
      const p = $("#gnP").value, poll = $("#gnW").value === "poll", n = val("gnN"), r = Math.min(val("gnR"), n - 1);
      const rt = span(n - r, n - 1), hk = span(0, n - r - 1), mask = ((1 << (n - r)) - 1).toString(16);
      let a = ["isolcpus=managed_irq,domain," + rt, "irqaffinity=" + hk], run = [], note = [];
      if (p !== "pi" || poll) a.push("rcu_nocbs=" + rt);
      if (poll) a.push("nohz_full=" + rt);
      if (p === "orin") { a.push("kthread_cpus=" + hk); $("#gnWhere").textContent = "/boot/extlinux/extlinux.conf — APPEND 줄 끝에 추가, DEFAULT real-time"; run.push("sudo nvpmodel -q        # check the power mode keeps all needed cores online", "sudo jetson_clocks      # lock CPU, GPU and memory clocks"); note.push("<code>efi=runtime</code>이 있으면 지우세요."); if (poll) { run.push("sudo sysctl kernel.sched_rt_runtime_us=-1   # kernel 6.8 throttles RT at 95%"); note.push("6.8 커널이라 RT throttling을 꺼야 busy-poll이 1초마다 멈추지 않습니다. 폭주 방지도 함께 사라집니다."); } note.push("<code>nohz_full</code>과 <code>rcu_nocbs</code>는 커널 설정에 켜져 있을 때만 효과가 있습니다."); if (n > 4) note.push("RT 코어 " + rt + "가 한 클러스터에 있는지, 그 클러스터에 메모리를 많이 쓰는 일이 없는지 확인하세요."); }
      if (p === "pi") { $("#gnWhere").textContent = "/boot/firmware/cmdline.txt — 한 줄의 끝에 추가 · config.txt에 kernel=kernel8_rt.img"; run.push("echo performance | sudo tee /sys/devices/system/cpu/cpu*/cpufreq/scaling_governor", "vcgencmd get_throttled  # must be 0x0"); if (poll) note.push("<strong>Pi OS 커널은 <code>NO_HZ_FULL</code>과 <code>RCU_NOCB_CPU</code>가 꺼져 있어</strong> 뒤의 두 파라미터가 무시됩니다. 직접 빌드해야 합니다."); if (n !== 4) note.push("Pi 5의 코어는 4개입니다."); }
      if (p === "amd") { a.push("kthread_cpus=" + hk, "nosoftlockup", "nmi_watchdog=0"); $("#gnWhere").textContent = "/etc/default/grub — GRUB_CMDLINE_LINUX_DEFAULT에 추가 후 sudo update-grub"; run.push("sudo cpupower frequency-set -g performance", "cat /sys/devices/system/clocksource/clocksource0/current_clocksource   # must be tsc"); note.push("하이퍼스레딩을 켜 두었다면 RT 코어의 형제 코어도 함께 격리하세요."); }
      run.push("sudo swapoff -a", "sudo systemctl disable --now irqbalance 2>/dev/null", "echo " + mask + " | sudo tee /sys/devices/virtual/workqueue/cpumask   # unbound work stays on " + hk, "cat /sys/devices/system/cpu/isolated          # expect " + rt);
      if (!poll) note.push("자고 깨는 루프라서 <code>nohz_full</code>은 뺐습니다. 먼저 이대로 재 보고, tick이 문제로 보일 때만 더하세요.");
      note.push("RT 스레드는 코어 " + rt + "에 <strong>하나씩 직접 고정</strong>해야 합니다. 격리된 코어에는 저절로 배치되지 않습니다.");
      $("#gnCmd").textContent = a.join(" "); $("#gnRun").textContent = run.join("\n");
      status("gnNote", "y", note.join("<br>"));
    };
    bindRange("gnN", v => v + "", draw)(); bindRange("gnR", v => v + "", draw)();
    $("#gnW").addEventListener("change", draw);
    $("#gnP").addEventListener("change", () => { const el = $("#gnN"); el.value = $("#gnP").value === "pi" ? 4 : 8; el.dispatchEvent(new Event("input")); });
    $("#gnCopy").addEventListener("click", () => copyText($("#gnCopy"), text(), "모두 복사")); draw();
  }
  function copyText(btn, s, label) {
    const done = t => { btn.textContent = t; setTimeout(() => { btn.textContent = label; }, 1500); };
    try { navigator.clipboard.writeText(s).then(() => done("복사됨"), () => done("복사할 수 없음 · 직접 선택하세요")); } catch (e) { done("복사할 수 없음 · 직접 선택하세요"); }
  }

  /* ---------- 12-A trace detective ---------- */
  {
    const CASES = [
      { log: "video-901  [003] d..1  100.000000: (timer due)\nvideo-901  [003] d..1  100.000143: irqs re-enabled, stack:\n                         vendor_isp_poll_ready+0x5c\n                         vendor_isp_start_frame+0x120\nvideo-901  [003] d.h1  100.000144: #812 context    irq timer_latency  144210 ns\n<...>-1035 [003] ....  100.000149: #812 context thread timer_latency  149020 ns",
        o: ["벤더 ISP 드라이버가 인터럽트를 끈 채 하드웨어를 기다렸다", "우선순위가 더 높은 스레드가 돌고 있었다", "네트워크 softirq가 길었다", "펌웨어(EL3)가 CPU를 가져갔다"], a: 0, w: "IRQ 지연 자체가 144µs이고, 스택에 인터럽트를 다시 켠 함수가 찍혀 있습니다. 이름에 poll_ready가 있으니 레지스터를 기다리며 돌았을 것입니다. RT 커널로 바꿔도 사라지지 않습니다. 드라이버를 고치거나 이 드라이버를 다른 코어로 보냅니다." },
      { log: "<idle>-0   [003] d.h1  100.000003: #977 context    irq timer_latency    3120 ns\n<idle>-0   [003] dNh2  100.000005: sched_waking: comm=timerlatu/3 prio=9\nswapper/3  [003] ..s1  100.000006: softirq_entry: vec=3 [action=NET_RX]\nswapper/3  [003] ..s1  100.000268: softirq_exit:  vec=3 [action=NET_RX]\n<...>-1035 [003] ....  100.000274: #977 context thread timer_latency  274330 ns",
        o: ["타이머가 늦게 울렸다", "일반 커널에서 NET_RX softirq가 262µs 동안 RT 스레드를 막았다", "페이지 폴트가 났다", "RT 스레드의 우선순위가 낮았다"], a: 1, w: "타이머는 3µs 만에 울렸고 스레드도 바로 깨웠습니다. 그 뒤 softirq가 끝날 때까지 기다렸습니다. prio=9(FIFO 90)로도 못 이깁니다. 네트워크 IRQ를 다른 코어로 옮기거나 PREEMPT_RT로 바꾸면 사라집니다." },
      { log: "nav-1422   [003] d.h.  100.000002: #410 context    irq timer_latency    2480 ns\nnav-1422   [003] dNh1  100.000004: sched_waking: comm=ctrl prio=39\nnav-1422   [003] d..2  100.000811: sched_switch: prev=nav prev_prio=29 prev_state=S ==> next=ctrl next_prio=39\nctrl-1200  [003] ....  100.000813: sys_clock_nanosleep -> 0x0",
        o: ["ctrl이 캐시 미스로 느렸다", "nav가 락을 쥐고 있었다", "nav(FIFO 70)가 ctrl(FIFO 60)보다 우선순위가 높아서 끝날 때까지 기다렸다", "인터럽트가 꺼져 있었다"], a: 2, w: "prev_prio=29는 FIFO 70, next_prio=39는 FIFO 60입니다. 커널은 시킨 대로 했습니다. 주기가 짧은 ctrl에 더 높은 우선순위를 주거나 다른 코어로 나눠야 합니다. 튜닝이 아니라 설계의 문제입니다." },
      { log: "CPU 3: all interrupts enabled, no IRQ, no softirq, no switch recorded\nhwlat/3    [003] ....  100.000000: #55 inner/outer(us): 187/2\nhwlat/3    [003] ....  160.000000: #56 inner/outer(us): 186/3\nhwlat/3    [003] ....  220.000000: #57 inner/outer(us): 188/2",
        o: ["RCU 콜백", "커널 밖의 무언가(펌웨어, SMI, 하이퍼바이저)가 60초마다 CPU를 멈춘다", "스케줄러 tick", "cyclictest의 버그"], a: 1, w: "커널에는 아무 기록이 없는데 시계만 187µs 건너뛰었습니다. 60초 간격은 온도 감시 같은 펌웨어 작업의 전형입니다. 커널 설정으로는 못 고칩니다. BIOS나 펌웨어 설정, 제조사 문의, 보드 교체가 답입니다." }
    ];
    const draw = () => {
      const c = CASES[+segGet("tcSeg")]; $("#tcLog").textContent = c.log; $("#tcFb").hidden = true;
      $("#tcOpts").innerHTML = c.o.map((o, i) => '<button type="button" class="btn" style="display:block;width:100%;text-align:left;margin-bottom:6px" data-i="' + i + '">' + o + "</button>").join("");
    };
    segBind("tcSeg", draw);
    $("#tcOpts").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const c = CASES[+segGet("tcSeg")], ok = +b.dataset.i === c.a, f = $("#tcFb"); f.hidden = false; f.className = "fb " + (ok ? "good" : "bad"); f.textContent = ok ? "맞습니다. " + c.w : "증거를 다시 보세요. IRQ 지연과 스레드 지연 중 어느 쪽이 큰가요? 그 사이에 무엇이 기록되어 있나요?"; });
    draw();
  }

  /* ---------- 12-B lab notebook (kept in this browser only) ---------- */
  {
    const ROWS = [
      ["jit", "jitter: FIFO 최대 (µs)", 25.0], ["rel", "drift: 상대 수면 밀림 (ms)", 479.3], ["brn", "branch: 섞인 ÷ 정렬 (배)", 8.6],
      ["l1", "chase: 32KiB (ns)", 1.8], ["l2", "chase: 1024KiB (ns)", 7.3], ["mem", "chase: 262144KiB (ns)", 140.1],
      ["flt", "fault: 첫 접근 평균 (ns)", 764], ["fsh", "falseshare: 같은 라인 (ns)", 32.0], ["sys", "crossing: 시스템 콜 (ns)", 141],
      ["csw", "crossing: 전환 (ns)", 1103], ["idl", "cyclictest: 한가할 때 최대 (µs)", 631], ["lod", "cyclictest: 부하 속 최대 (µs)", 558]
    ];
    let data = store.get("notes", {});
    $("#nbB").value = data.board || "";
    $("#nbGrid").innerHTML = ROWS.map(r => '<label for="nb_' + r[0] + '">' + r[1] + ' <span class="tokc">책: ' + r[2] + '</span><input type="number" inputmode="decimal" step="any" id="nb_' + r[0] + '"></label>').join("");
    ROWS.forEach(r => { if (data[r[0]] !== undefined) $("#nb_" + r[0]).value = data[r[0]]; });
    const read = () => {
      data = { board: $("#nbB").value }; ROWS.forEach(r => { const v = $("#nb_" + r[0]).value; if (v !== "") data[r[0]] = +v; });
      store.set("notes", data); const m = [], n = ROWS.filter(r => data[r[0]] !== undefined).length;
      if (data.idl && data.lod) m.push(data.idl > data.lod * 1.3 ? "한가할 때가 부하 속보다 나쁩니다. <strong>절전 상태</strong>를 먼저 의심하세요(11장)." : data.lod > data.idl * 2 ? "부하를 걸면 크게 나빠집니다. IRQ, 락, 메모리 경쟁을 찾아보세요(5, 9장)." : "한가할 때와 바쁠 때가 비슷합니다. 좋은 신호입니다.");
      if (data.mem && data.l1) m.push("이 보드에서 DRAM 접근은 L1보다 <strong>" + (data.mem / data.l1).toFixed(0) + "배</strong> 느립니다(책의 기계 78배).");
      if (data.lod) m.push(data.lod <= 140 ? "부하 속 최댓값이 1장의 예산 140µs 안에 있습니다. 이제 시험 시간을 늘릴 차례입니다." : "부하 속 최댓값이 1장의 예산 140µs를 넘습니다.");
      status("nbNote", n ? "g" : "y", n ? n + " / " + ROWS.length + " 항목 기록됨. " + m.join(" ") : "아직 비어 있습니다. 예제를 하나 돌리고 첫 숫자를 적어 보세요.");
    };
    $("#noteBench").addEventListener("input", read);
    $("#nbCopy").addEventListener("click", () => copyText($("#nbCopy"), "보드\t" + (data.board || "") + "\n항목\t내 보드\t책\n" + ROWS.map(r => r[1] + "\t" + (data[r[0]] === undefined ? "" : data[r[0]]) + "\t" + r[2]).join("\n"), "표로 복사"));
    let armed = false;
    $("#nbClear").addEventListener("click", () => { const b = $("#nbClear"); if (!armed) { armed = true; b.textContent = "한 번 더 누르면 지웁니다"; setTimeout(() => { armed = false; b.textContent = "비우기"; }, 3000); return; } $("#nbB").value = ""; ROWS.forEach(r => { $("#nb_" + r[0]).value = ""; }); armed = false; b.textContent = "비우기"; read(); });
    read();
  }

  /* ---------- 13-A buffering ---------- */
  {
    const draw = () => {
      const J = val("bfJ"), S = val("bfS"), D = val("bfD"), T = val("bfT"), N = 60, r = rng(5), ts = 30 * T;
      const arr = []; for (let k = 0; k < N; k++) { let a = k * T + J * r(); if (S && a >= ts && a < ts + S) a = ts + S; arr.push(a); }
      let need = 0; arr.forEach((a, k) => { need = Math.max(need, Math.ceil((a - k * T) / T - 1e-9)); });
      let level = D, i = 0, under = 0; const xs = [0], ys = [D], bad = [];
      for (let k = 0; k < N; k++) {
        const t = k * T; while (i < N && arr[i] <= t + 1e-9) { xs.push(arr[i], arr[i]); ys.push(level, level + 1); level++; i++; }
        xs.push(t); ys.push(level); if (level >= 1) level--; else { under++; bad.push(t); } xs.push(t); ys.push(level);
      }
      const top = Math.max(...ys, 3) + 2, F = frame({ W: 640, H: 246, B: 42, x0: 0, x1: N * T, y0: 0, y1: top, xt: [0, 1, 2, 3, 4].map(k => k * N * T / 4), yt: [0, Math.round(top / 2), Math.floor(top)], xlab: "ms", ylab: "버퍼 안의 개수" });
      let g = F.g; if (S) g += rect(F.X(ts), F.T, F.X(ts + S) - F.X(ts), F.H - F.T - F.B, "zone2");
      g += poly(xs, ys, F, "a"); bad.forEach(t => { g += dot(F.X(t), F.Y(0), "fb", 4); });
      $("#bfSvg").innerHTML = g;
      tiles("bfOut", [["끊김", under + "번"], ["추가 지연", D * T + " ms"], ["필요한 최소 개수", need + "개"], ["그때의 지연", need * T + " ms"]]);
      status("bfNote", under ? "r" : D > need ? "y" : "g", under ? "하드웨어가 내보낼 값이 없던 순간이 <strong>" + under + "번</strong>(빨간 점) 있었습니다. 멈춤이 " + S + "ms인데 버퍼는 " + D * T + "ms분뿐입니다." : D > need ? "끊김이 없습니다. 하지만 필요한 것보다 " + (D - need) + "개 많아 " + (D - need) * T + "ms를 공짜로 늦추고 있습니다. 여유로 남길지 결정하세요." : "끊김이 없고 버퍼도 딱 필요한 만큼입니다. 실제로는 한 칸 정도 여유를 더합니다.");
    };
    ["bfJ", "bfS", "bfD", "bfT"].forEach(i => bindRange(i, v => v + "", draw)());
  }

  /* ---------- 14-A cyclictest histogram judge ---------- */
  {
    $("#hsIn").value = "# Histogram (grouped into 10 us bins, upper edge)\n" + [[9, 578], [19, 7956], [29, 959], [39, 171], [49, 63], [59, 48], [69, 42], [79, 23], [89, 9], [99, 17], [109, 11], [119, 10], [129, 14], [139, 8], [149, 10], [159, 13], [169, 6], [179, 11], [189, 7], [199, 12], [209, 4], [219, 1], [229, 6], [239, 2], [249, 4], [259, 4], [269, 2], [299, 1], [309, 1], [329, 1], [349, 1], [359, 1], [399, 1]].map(p => String(p[0]).padStart(6, "0") + " " + String(p[1]).padStart(6, "0")).join("\n") + "\n# Total: 000009997\n# Min Latencies: 00004\n# Avg Latencies: 00016\n# Max Latencies: 00558\n# Histogram Overflows: 00003";
    const draw = () => {
      const h = [], src = $("#hsIn").value; let max = 0, over = 0;
      src.split("\n").forEach(l => { let m; if ((m = l.match(/^\s*(\d+)\s+(\d+)/))) { if (+m[2] > 0) h.push([+m[1], +m[2]]); } else if ((m = l.match(/^#\s*Max Latencies:\s*(\d+)/))) max = +m[1]; else if ((m = l.match(/^#\s*Histogram Overflows:\s*(\d+)/))) over = +m[1]; });
      const n = h.reduce((s, b) => s + b[1], 0) + over, lim = val("hsL"), allow = +$("#hsR").value;
      if (!n) { $("#hsSvg").innerHTML = ""; tiles("hsOut", []); status("hsNote", "y", "히스토그램 줄을 찾지 못했습니다. <code>000012 004531</code>처럼 '지연 횟수' 형식의 줄이 필요합니다."); return; }
      const last = h.length ? h[h.length - 1][0] : 0; max = Math.max(max, last);
      const pct = p => { let s = 0; for (const b of h) { s += b[1]; if (s >= p * n) return b[0] + " µs"; } return "> " + last + " µs"; };
      const ex = h.filter(b => b[0] > lim).reduce((s, b) => s + b[1], 0) + (max > lim ? over : 0);
      const x1 = Math.max(max, lim) * 1.08, top = Math.ceil(Math.log10(n)) + 0.8, F = frame({ W: 640, H: 246, B: 42, x0: 0, x1, y0: 0, y1: top, xt: [0, 1, 2, 3, 4].map(k => Math.round(x1 * k / 4 / 10) * 10), yt: [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(v => v <= top && (top < 5 || v % 2 === 0)), yf: v => v ? "10^" + v : "1", xlab: "지연 (µs)", ylab: "횟수 (로그)" });
      const gap = h.length > 1 ? Math.min(...h.slice(1).map((b, i) => b[0] - h[i][0])) : 1, bw = Math.max(F.X(gap) - F.X(0) - 0.6, 1.2);
      let g = F.g; h.forEach(b => { const y = F.Y(Math.log10(b[1]) + 0.1); g += rect(F.X(b[0]) - bw, y, bw, F.H - F.B - y, b[0] > lim ? "t4" : "t1"); });
      if (over) g += rect(F.X(max) - 5, F.Y(Math.log10(over) + 0.1), 5, F.H - F.B - F.Y(Math.log10(over) + 0.1), "t4");
      g += ln(F.X(lim), F.T, F.X(lim), F.H - F.B, "sd") + txt(F.X(lim) + 4, F.T + 26, "허용", "lbl"); $("#hsSvg").innerHTML = g;
      const day = 8.64e7, est = (ex || 3) / n * day, needN = 3 / (allow / day), hrs = needN / 3.6e6;
      tiles("hsOut", [["표본", num(n)], ["p99 / p99.9", pct(0.99) + " / " + pct(0.999)], ["최대", max + " µs"], [ex ? "하루 예상 초과" : "하루 초과 상한 (95%)", num(est) + "번"]]);
      if (ex && est > allow) status("hsNote", "r", "<strong>불합격.</strong> " + num(n) + "번 중 " + ex + "번이 " + lim + "µs를 넘었습니다. 1kHz로 하루를 돌리면 약 " + num(est) + "번입니다. 최댓값의 순간을 추적해 원인을 찾을 차례입니다.");
      else if (ex) status("hsNote", "y", "<strong>기준 안입니다.</strong> " + ex + "번 넘었고 하루 예상은 약 " + num(est) + "번으로 허용치 " + allow + "번 이내입니다. 넘은 주기를 코드가 안전하게 처리하는지 확인하세요.");
      else if (est > allow) status("hsNote", "y", "<strong>아직 판정할 수 없습니다.</strong> 한 번도 넘지 않았지만 표본이 적습니다. 1kHz로 <strong>" + (hrs < 48 ? hrs.toFixed(1) + "시간" : (hrs / 24).toFixed(1) + "일") + "</strong>을 무실패로 돌려야 '하루 " + allow + "번 이하'를 95% 신뢰로 말할 수 있습니다.");
      else status("hsNote", "g", "<strong>합격.</strong> 표본 수와 결과 모두 요구를 만족합니다. 단, 이 부하 조건에서 그렇다는 뜻입니다.");
    };
    $("#hsIn").addEventListener("input", draw); $("#hsR").addEventListener("change", draw); bindRange("hsL", v => v + "", draw)();
  }
