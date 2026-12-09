(() => {
  function wait(ms, bag) {
    return new Promise((resolve) => {
      const id = setTimeout(resolve, ms);
      if (bag) {
        bag.push(id);
      }
    });
  }

  function clearBag(bag) {
    bag.splice(0).forEach((id) => clearTimeout(id));
  }

  // --- Locality preference ---
  (() => {
    const btn = document.getElementById("mr-locality-btn");
    const status = document.getElementById("mr-locality-status");
    const framing = document.getElementById("mr-locality-framing");
    const viz = document.getElementById("mr-loc-viz");
    if (!btn || !viz) {
      return;
    }

    const racks = [...viz.querySelectorAll(".mr-loc-rack")];
    const hosts = [...viz.querySelectorAll(".mr-loc-host")];
    const core = viz.querySelector(".mr-loc-core");
    const steps = [
      {
        host: "a0",
        rack: "A",
        status: "tier 1 · same machine",
        frame: "Best: schedule the map on a machine that already holds a replica. Input read uses no network.",
        cross: false,
      },
      {
        host: "a1",
        rack: "A",
        status: "tier 2 · same rack",
        frame: "If that host is busy: nearby on the same switch/rack. Short transfer, still avoids the core.",
        cross: false,
      },
      {
        host: "b0",
        rack: "B",
        status: "tier 3 · elsewhere",
        frame: "Last resort: another rack. Correct, but burns scarce cross-rack bandwidth.",
        cross: true,
      },
    ];

    let bag = [];
    let token = 0;
    let running = false;

    function reset() {
      clearBag(bag);
      hosts.forEach((host) => {
        host.classList.remove("is-chosen");
        const map = host.querySelector(".mr-loc-map");
        if (map) {
          map.classList.add("is-hidden");
        }
      });
      racks.forEach((rack) => rack.classList.remove("is-preferred", "is-dim"));
      if (core) {
        core.classList.remove("is-hot");
      }
      status.textContent = "ready";
      framing.textContent =
        "1) Same machine as a replica. 2) Nearby (same rack / switch). 3) Elsewhere. Large jobs often read most input with no network.";
      btn.disabled = false;
      btn.textContent = "Show preference";
    }

    async function run() {
      if (running) {
        return;
      }
      running = true;
      const t = ++token;
      reset();
      btn.disabled = true;
      btn.textContent = "Showing…";

      for (const step of steps) {
        if (t !== token) {
          return;
        }
        hosts.forEach((host) => {
          host.classList.remove("is-chosen");
          const map = host.querySelector(".mr-loc-map");
          if (map) {
            map.classList.add("is-hidden");
          }
        });
        racks.forEach((rack) => {
          const match = rack.dataset.rack === step.rack;
          rack.classList.toggle("is-preferred", match);
          rack.classList.toggle("is-dim", !match);
        });
        if (core) {
          core.classList.toggle("is-hot", step.cross);
        }
        const host = hosts.find((el) => el.dataset.host === step.host);
        if (host) {
          host.classList.add("is-chosen");
          const map = host.querySelector(".mr-loc-map");
          if (map) {
            map.classList.remove("is-hidden");
          }
        }
        status.textContent = step.status;
        framing.textContent = step.frame;
        await wait(1100, bag);
      }

      if (t !== token) {
        return;
      }
      racks.forEach((rack) => rack.classList.remove("is-dim"));
      if (core) {
        core.classList.remove("is-hot");
      }
      status.textContent = "done";
      btn.disabled = false;
      btn.textContent = "Show preference";
      running = false;
      await wait(800, bag);
      if (t === token) {
        status.textContent = "ready";
      }
    }

    btn.addEventListener("click", run);
    reset();
  })();

  // --- Worker failure ---
  (() => {
    const FLIGHT_MS = 1120;
    const btn = document.getElementById("mr-worker-fail-btn");
    const status = document.getElementById("mr-worker-fail-status");
    const framing = document.getElementById("mr-worker-fail-framing");
    const master = document.getElementById("mr-fail-master");
    const workers = [...document.querySelectorAll("[data-fail-worker]")];
    const pings = [...document.querySelectorAll(".mr-fail-ping")];
    if (!btn || workers.length === 0) {
      return;
    }

    let bag = [];
    let token = 0;
    let running = false;

    function clearFlyers() {
      document.querySelectorAll(".mr-fail-flyer").forEach((el) => el.remove());
    }

    function flyTask(fromEl, toEl, label) {
      return new Promise((resolve) => {
        const from = fromEl.getBoundingClientRect();
        const to = toEl.getBoundingClientRect();
        const flyer = document.createElement("span");
        flyer.className = "mr-fail-flyer mr-assign-task-flyer";
        flyer.textContent = label;
        const startW = Math.max(from.width * 0.9, 88);
        const startH = Math.max(from.height * 0.75, 30);
        flyer.style.left = `${from.left + (from.width - startW) / 2}px`;
        flyer.style.top = `${from.top + (from.height - startH) / 2}px`;
        flyer.style.width = `${startW}px`;
        flyer.style.height = `${startH}px`;
        document.body.appendChild(flyer);

        flyer.getBoundingClientRect();
        const dx = to.left + to.width / 2 - (from.left + from.width / 2);
        const dy = to.top + to.height / 2 - (from.top + from.height / 2);
        flyer.style.transform = `translate(${dx}px, ${dy}px) scale(0.92)`;
        flyer.style.opacity = "0.95";

        const fadeId = setTimeout(() => {
          flyer.style.opacity = "0";
          const doneId = setTimeout(() => {
            flyer.remove();
            resolve();
          }, 160);
          bag.push(doneId);
        }, FLIGHT_MS);
        bag.push(fadeId);
      });
    }

    const timeoutEl = document.getElementById("mr-fail-timeout");

    function setTimeoutLabel(text, mode) {
      if (!timeoutEl) {
        return;
      }
      timeoutEl.textContent = text;
      timeoutEl.classList.remove("is-wait", "is-fail", "is-ok");
      if (mode) {
        timeoutEl.classList.add(mode);
      }
    }

    function reset() {
      clearBag(bag);
      clearFlyers();
      master.classList.remove("is-active");
      setTimeoutLabel("", null);
      pings.forEach((ping) => ping.classList.remove("is-live", "is-miss"));
      workers.forEach((worker) => {
        worker.classList.remove("is-dead", "is-target", "is-running", "is-idle", "is-done", "is-waiting");
        const id = worker.dataset.failWorker;
        const task = worker.querySelector(".mr-fail-task");
        const note = worker.querySelector(".mr-fail-note");
        if (id === "0") {
          worker.classList.add("is-running", "has-replica");
          task.className = "mr-fail-task mr-split-f1";
          task.textContent = "map · split 0";
          note.textContent = "local map output";
        } else if (id === "1") {
          worker.classList.add("is-idle", "has-replica");
          task.className = "mr-fail-task is-empty";
          task.textContent = "idle";
          note.textContent = "same bytes, free";
        } else {
          worker.classList.add("is-done");
          worker.classList.remove("has-replica");
          task.className = "mr-fail-task mr-split-f2";
          task.textContent = "reduce · R0";
          note.textContent = "reduce out in GFS";
        }
      });
      status.textContent = "ready";
      framing.innerHTML =
        "Mechanism: timeout → mark failed → reassign (map output on the dead worker is lost; finished reduce in GFS stays). Evidence: Fig. 3 (c) recovers with only a small delay after mass worker death.";
      btn.disabled = false;
      btn.textContent = "Fail a worker";
    }

    async function run() {
      if (running) {
        return;
      }
      running = true;
      const t = ++token;
      reset();
      btn.disabled = true;
      btn.textContent = "Failing…";
      master.classList.add("is-active");
      status.textContent = "ping workers";
      setTimeoutLabel("ping · expecting replies", "is-ok");

      for (let round = 0; round < 2; round += 1) {
        if (t !== token) {
          return;
        }
        pings.forEach((ping) => {
          ping.classList.add("is-live");
          ping.classList.remove("is-miss");
        });
        await wait(560, bag);
        pings.forEach((ping) => ping.classList.remove("is-live"));
        await wait(360, bag);
      }

      if (t !== token) {
        return;
      }
      const failed = workers.find((w) => w.dataset.failWorker === "0");
      const standby = workers.find((w) => w.dataset.failWorker === "1");
      status.textContent = "no reply from W0";
      setTimeoutLabel("no reply from W0 · waiting…", "is-wait");
      failed.classList.add("is-waiting");
      pings[0].classList.add("is-miss");
      framing.textContent =
        "Silence is not failure yet. The master keeps waiting for a reply for a configured timeout.";
      await wait(1600, bag);
      if (t !== token) {
        return;
      }

      setTimeoutLabel("still no reply · timeout reached", "is-wait");
      status.textContent = "timeout…";
      await wait(1400, bag);
      if (t !== token) {
        return;
      }

      failed.classList.remove("is-running", "is-waiting");
      failed.classList.add("is-dead");
      failed.querySelector(".mr-fail-task").textContent = "marked failed";
      failed.querySelector(".mr-fail-note").textContent = "replica unreachable too";
      setTimeoutLabel("marked failed after timeout", "is-fail");
      framing.textContent =
        "Only after long enough with no reply does the master mark W0 failed. Then it reassigns the task. W1 still has F1 · C1 locally.";
      status.textContent = "master → W1 · task";
      standby.classList.add("is-target");
      await wait(900, bag);

      if (t !== token) {
        return;
      }
      await flyTask(master, standby.querySelector(".mr-worker") || standby, "task");
      if (t !== token) {
        return;
      }

      standby.classList.remove("is-idle");
      standby.classList.add("is-running", "has-replica");
      const task = standby.querySelector(".mr-fail-task");
      task.className = "mr-fail-task mr-split-f1";
      task.textContent = "map · split 0";
      standby.querySelector(".mr-fail-note").textContent = "local input · re-run";
      await wait(1200, bag);
      standby.classList.remove("is-target");

      status.textContent = "reduce output kept";
      framing.innerHTML =
        "Re-execution on W1’s replica. Paper Fig. 3 (a) vs (c): killing 200 workers adds a second input/shuffle bump, but Done stays near normal.";
      master.classList.remove("is-active");
      btn.disabled = false;
      btn.textContent = "Fail a worker";
      running = false;
      await wait(1800, bag);
      if (t === token) {
        status.textContent = "ready";
      }
    }

    btn.addEventListener("click", run);
    reset();
  })();

  // --- Master failure ---
  (() => {
    const btn = document.getElementById("mr-master-fail-btn");
    const status = document.getElementById("mr-master-fail-status");
    const framing = document.getElementById("mr-master-fail-framing");
    const node = document.getElementById("mr-master-fail-node");
    const ckpt = document.getElementById("mr-master-fail-ckpt");
    const outcome = document.getElementById("mr-master-fail-outcome");
    const state = document.getElementById("mr-master-fail-state");
    const choices = outcome ? [...outcome.querySelectorAll(".mr-master-choice")] : [];
    if (!btn || !node) {
      return;
    }

    const defaultFrame =
      "Paper: failure is unlikely with one master, so the shipped system just aborts. Checkpoint restart is the obvious alternative; they describe it but do not rely on it.";

    let bag = [];
    let token = 0;
    let running = false;

    function reset() {
      clearBag(bag);
      node.classList.remove("is-dead", "is-active");
      ckpt.classList.remove("is-saved");
      outcome.classList.remove("is-shown");
      choices.forEach((choice) => choice.classList.remove("is-lit", "is-dim"));
      if (state) {
        state.style.opacity = "1";
      }
      if (framing) {
        framing.textContent = defaultFrame;
      }
      status.textContent = "ready";
      btn.disabled = false;
      btn.textContent = "Kill master";
    }

    async function run() {
      if (running) {
        return;
      }
      running = true;
      const t = ++token;
      reset();
      btn.disabled = true;
      btn.textContent = "Checkpointing…";
      node.classList.add("is-active");
      status.textContent = "write checkpoint";
      await wait(700, bag);
      if (t !== token) {
        return;
      }
      ckpt.classList.add("is-saved");
      await wait(500, bag);
      status.textContent = "master dies";
      node.classList.add("is-dead");
      node.classList.remove("is-active");
      if (state) {
        state.style.opacity = "0.25";
      }
      await wait(600, bag);
      if (t !== token) {
        return;
      }
      outcome.classList.add("is-shown");
      status.textContent = "weigh choices";
      if (framing) {
        framing.textContent = "Several recoveries are imaginable. The paper names two; only one was the shipped default.";
      }
      await wait(900, bag);
      if (t !== token) {
        return;
      }
      choices.forEach((choice) => {
        const preferred = choice.classList.contains("is-preferred");
        choice.classList.toggle("is-lit", preferred);
        choice.classList.toggle("is-dim", !preferred);
      });
      status.textContent = "prefer abort";
      if (framing) {
        framing.textContent =
          "Google’s pick: abort. Master failure is rare enough that retrying the whole job is fine. Checkpoint restart stays on the table, unused.";
      }
      btn.disabled = false;
      btn.textContent = "Kill master";
      running = false;
      await wait(1200, bag);
      if (t === token) {
        status.textContent = "ready";
      }
    }

    btn.addEventListener("click", run);
    reset();
  })();

  // --- Task granularity ---
  (() => {
    const mInput = document.getElementById("mr-gran-m");
    const rInput = document.getElementById("mr-gran-r");
    const mOut = document.getElementById("mr-gran-m-out");
    const rOut = document.getElementById("mr-gran-r-out");
    const status = document.getElementById("mr-gran-status");
    const caption = document.getElementById("mr-gran-caption");
    const framing = document.getElementById("mr-gran-framing");
    const rSlots = document.getElementById("mr-gran-r-slots");
    const rRow = document.getElementById("mr-gran-r-row");
    const workersEl = document.getElementById("mr-gran-workers");
    const mxrToggle = document.getElementById("mr-gran-mxr-toggle");
    const mxrPanel = document.getElementById("mr-gran-mxr");
    const mxrGrid = document.getElementById("mr-gran-mxr-grid");
    const mxrCount = document.getElementById("mr-gran-mxr-count");
    const sumEq = document.getElementById("mr-gran-sum-eq");
    const prodEq = document.getElementById("mr-gran-prod-eq");
    const bounds = [...document.querySelectorAll("#mr-gran-bounds .mr-gran-bound")];
    const workers = [...document.querySelectorAll("[data-gran-worker]")];
    if (!mInput || !rInput || workers.length === 0) {
      return;
    }

    function showMxR() {
      return Boolean(mxrToggle?.checked);
    }

    function renderWorkers(m) {
      const n = workers.length;
      const per = Math.floor(m / n);
      const rem = m % n;
      workers.forEach((worker, idx) => {
        const slots = worker.querySelector("[data-slots]");
        const count = per + (idx < rem ? 1 : 0);
        slots.innerHTML = Array.from(
          { length: count },
          () => '<span class="mr-gran-slot" title="one map task"></span>'
        ).join("");
      });
    }

    function renderRStrip(r) {
      if (!rSlots) {
        return;
      }
      rSlots.innerHTML = Array.from(
        { length: r },
        (_, i) => `<span class="mr-gran-r-slot">R${i}</span>`
      ).join("");
    }

    function renderMxR(m, r) {
      if (!mxrGrid) {
        return;
      }
      const header = `<div class="mr-gran-mxr-row is-head"><span class="mr-gran-mxr-label">map</span>${Array.from(
        { length: r },
        (_, i) => `<span class="mr-gran-mxr-cell is-head">R${i}</span>`
      ).join("")}</div>`;
      const rows = Array.from({ length: m }, (_, mapIdx) => {
        const cells = Array.from({ length: r }, (_, part) => {
          // Deterministic “emptiness”: sparse when R grows relative to a tiny key set.
          const empty = (mapIdx * 3 + part * 5) % Math.max(2, Math.ceil(r / 2) + 1) === 0 && r > 2;
          return `<span class="mr-gran-mxr-cell${empty ? " is-empty" : ""}" title="map ${mapIdx} → partition ${part}"></span>`;
        }).join("");
        return `<div class="mr-gran-mxr-row"><span class="mr-gran-mxr-label">m${mapIdx}</span>${cells}</div>`;
      }).join("");
      mxrGrid.innerHTML = header + rows;
      mxrGrid.style.setProperty("--mr-gran-r", String(r));
      if (mxrCount) {
        mxrCount.textContent = `${m} × ${r} = ${m * r}`;
      }
    }

    function render() {
      const m = Number(mInput.value);
      const r = Number(rInput.value);
      const n = workers.length;
      const mxr = showMxR();
      const sum = m + r;
      const prod = m * r;

      mOut.textContent = String(m);
      rOut.textContent = String(r);
      if (sumEq) {
        sumEq.textContent = `${m} + ${r} = ${sum}`;
      }
      if (prodEq) {
        prodEq.textContent = `${m} × ${r} = ${prod}`;
      }
      bounds.forEach((bound) => {
        const isProd = bound.dataset.bound === "prod";
        bound.classList.toggle("is-active", mxr ? isProd : !isProd);
      });
      status.textContent = mxr ? `O(M · R) = ${prod}` : `O(M + R) = ${sum}`;

      if (workersEl) {
        workersEl.classList.toggle("is-hidden", mxr);
      }
      if (rRow) {
        rRow.classList.toggle("is-hidden", mxr);
      }
      if (mxrPanel) {
        mxrPanel.classList.toggle("is-hidden", !mxr);
      }

      renderWorkers(m);
      renderRStrip(r);
      const loadBalanceFrame =
        "Prefer M, R ≫ workers: each worker runs many tasks, which improves dynamic load balancing and speeds recovery when a worker fails. Its finished map tasks can be spread across the other machines. <strong>O(M · R)</strong> still holds because every map writes R intermediate files (often empty); <strong>O(M + R)</strong> is the scheduling bound.";

      if (mxr) {
        renderMxR(m, r);
        caption.textContent = `M · R = ${prod}: each of ${m} maps writes ${r} intermediate files (one per partition). Empty files still count.`;
        if (framing) {
          framing.innerHTML = loadBalanceFrame;
        }
      } else {
        caption.textContent = `Why M · R: each of ${m} map tasks writes ${r} intermediate files (one per reduce partition). Many of those files can be empty.`;
        if (framing) {
          framing.innerHTML = loadBalanceFrame;
        }
      }
    }

    mInput.addEventListener("input", render);
    rInput.addEventListener("input", render);
    mxrToggle?.addEventListener("change", render);
    render();
  })();

  // --- Backup tasks ---
  (() => {
    const btn = document.getElementById("mr-backup-btn");
    const status = document.getElementById("mr-backup-status");
    const framing = document.getElementById("mr-backup-framing");
    const primaryTask = document.getElementById("mr-backup-primary");
    const slow = document.getElementById("mr-backup-w-slow");
    const fast = document.getElementById("mr-backup-w-fast");
    const barSlow = document.getElementById("mr-backup-bar-slow");
    const barFast = document.getElementById("mr-backup-bar-fast");
    if (!btn || !slow || !fast) {
      return;
    }

    let bag = [];
    let token = 0;
    let running = false;
    let timers = [];

    function clearTimers() {
      timers.splice(0).forEach((id) => clearInterval(id));
    }

    function reset() {
      clearBag(bag);
      clearTimers();
      primaryTask.className = "mr-backup-task is-straggle";
      primaryTask.textContent = "map 4 · slow";
      slow.className = "mr-backup-worker is-straggle";
      fast.className = "mr-backup-worker is-idle";
      barSlow.style.width = "18%";
      barFast.style.width = "0%";
      status.textContent = "ready";
      framing.innerHTML =
        "Mechanism: near the end, run a second copy; first finish wins. Evidence: (b) keeps a long straggler tail that (a) cuts short (~44% longer without backups).";
      btn.disabled = false;
      btn.textContent = "Run backup";
    }

    function animateBar(el, from, to, ms) {
      return new Promise((resolve) => {
        const start = performance.now();
        const id = setInterval(() => {
          const t = Math.min(1, (performance.now() - start) / ms);
          const v = from + (to - from) * t;
          el.style.width = `${v}%`;
          if (t >= 1) {
            clearInterval(id);
            timers = timers.filter((x) => x !== id);
            resolve();
          }
        }, 32);
        timers.push(id);
      });
    }

    async function run() {
      if (running) {
        return;
      }
      running = true;
      const t = ++token;
      reset();
      btn.disabled = true;
      btn.textContent = "Racing…";
      status.textContent = "straggler dragging the phase";
      await animateBar(barSlow, 18, 35, 900);
      if (t !== token) {
        return;
      }

      status.textContent = "launch backup copy";
      fast.classList.remove("is-idle");
      fast.classList.add("is-racing");
      primaryTask.classList.add("is-backup");
      primaryTask.textContent = "map 4 · primary + backup";
      framing.textContent =
        "Master schedules a second execution of the remaining in-progress task. First completion wins.";

      await Promise.race([
        animateBar(barSlow, 35, 70, 2400).then(() => "slow"),
        animateBar(barFast, 0, 100, 1100).then(() => "fast"),
      ]);
      if (t !== token) {
        return;
      }

      clearTimers();
      barFast.style.width = "100%";
      fast.classList.remove("is-racing");
      fast.classList.add("is-winner");
      primaryTask.className = "mr-backup-task is-won";
      primaryTask.textContent = "map 4 · done (backup)";
      status.textContent = "backup finished first";
      framing.innerHTML =
        "Primary can be ignored. Paper Fig. 3 (a) vs (b): without backups the output tail drags Done out (~<strong>44%</strong> longer on this sort).";
      btn.disabled = false;
      btn.textContent = "Run backup";
      running = false;
      await wait(1000, bag);
      if (t === token) {
        status.textContent = "ready";
      }
    }

    btn.addEventListener("click", run);
    reset();
  })();

  // --- Time complexity ---
  (() => {
    const btn = document.getElementById("mr-time-btn");
    const status = document.getElementById("mr-time-status");
    const framing = document.getElementById("mr-time-framing");
    const phases = [...document.querySelectorAll("[data-time-phase]")];
    if (!btn || phases.length === 0) {
      return;
    }

    const steps = [
      {
        phase: "map",
        status: "map · ~Θ(n) / P",
        frame:
          "Map work is about linear in input size n. With P workers, wall-clock is roughly that work over P.",
      },
      {
        phase: "shuffle",
        status: "shuffle · ~ intermediate",
        frame:
          "Shuffle scales with intermediate bytes. For word count that is often ~Θ(n). Network-bound, so it does not neatly divide by P.",
      },
      {
        phase: "reduce",
        status: "reduce · sort is n log n",
        frame:
          "Sort is technically ~n_part log n_part. For typical workloads that log factor is mild, so reduce still feels closer to ~Θ(n) total work, then /P′.",
      },
      {
        phase: null,
        status: "roughly linear in n",
        frame:
          "Θ(n) is an average picture for our workloads, not a formal proof. Wall-clock is still not simply n/machines because of shuffle and stragglers.",
      },
    ];

    const defaultFrame =
      "Θ(n) here means “usually about linear for this class of jobs,” with reduce’s sort as an n log n detail that rarely dominates the story we tell.";

    let bag = [];
    let token = 0;
    let running = false;

    function reset() {
      clearBag(bag);
      phases.forEach((phase) => phase.classList.remove("is-active", "is-dim"));
      status.textContent = "ready";
      framing.textContent = defaultFrame;
      btn.disabled = false;
      btn.textContent = "Walk phases";
    }

    async function run() {
      if (running) {
        return;
      }
      running = true;
      const t = ++token;
      reset();
      btn.disabled = true;
      btn.textContent = "Walking…";

      for (const step of steps) {
        if (t !== token) {
          return;
        }
        phases.forEach((phase) => {
          const match = step.phase != null && phase.dataset.timePhase === step.phase;
          phase.classList.toggle("is-active", match);
          phase.classList.toggle("is-dim", step.phase != null && !match);
        });
        status.textContent = step.status;
        framing.textContent = step.frame;
        await wait(1200, bag);
      }

      if (t !== token) {
        return;
      }
      phases.forEach((phase) => phase.classList.remove("is-dim"));
      phases.forEach((phase) => phase.classList.add("is-active"));
      btn.disabled = false;
      btn.textContent = "Walk phases";
      running = false;
      await wait(900, bag);
      if (t === token) {
        status.textContent = "ready";
      }
    }

    btn.addEventListener("click", run);
    reset();
  })();

  // --- Correctness ---
  (() => {
    const status = document.getElementById("mr-correct-status");
    const framing = document.getElementById("mr-correct-framing");
    const steps = [...document.querySelectorAll("#mr-correct-viz .mr-correct-step")];
    const panels = [...document.querySelectorAll("[data-correct-panel]")];
    if (steps.length === 0 || panels.length === 0) {
      return;
    }

    const frames = [
      "Stable <code>hash(k) mod R</code> sends every apple to one reduce task so the values can meet.",
      "<strong>Reduce starts only after every map finishes</strong>, so each reduce call gets the full value list.",
      "Timeout → mark failed → re-exec lost maps; finished reduce outputs in GFS are kept.",
      "Atomic rename: first finished task commits; a duplicate in-flight write is ignored.",
    ];

    function select(index) {
      const i = Math.max(0, Math.min(steps.length - 1, Number(index)));
      steps.forEach((step, idx) => {
        const on = idx === i;
        step.classList.toggle("is-active", on);
        step.setAttribute("aria-selected", on ? "true" : "false");
      });
      panels.forEach((panel) => {
        panel.classList.toggle("is-active", Number(panel.dataset.correctPanel) === i);
      });
      if (status) {
        status.textContent = `claim ${i + 1}`;
      }
      if (framing) {
        framing.innerHTML = frames[i];
      }
    }

    steps.forEach((step) => {
      step.addEventListener("click", () => select(step.dataset.correct));
    });
    select(0);
  })();

  // --- Paper figure click-to-zoom ---
  (() => {
    const figures = [...document.querySelectorAll(".mr-paper-fig img")];
    if (figures.length === 0) {
      return;
    }

    const overlay = document.createElement("div");
    overlay.className = "mr-fig-lightbox";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = `
      <div class="mr-fig-lightbox-inner">
        <button type="button" class="mr-fig-lightbox-close" aria-label="Close zoomed figure">×</button>
        <img alt="" />
        <p class="mr-fig-lightbox-caption"></p>
      </div>
      <p class="mr-fig-lightbox-hint">Click outside · Esc to close</p>
    `;
    document.body.appendChild(overlay);

    const zoomImg = overlay.querySelector("img");
    const captionEl = overlay.querySelector(".mr-fig-lightbox-caption");
    const closeBtn = overlay.querySelector(".mr-fig-lightbox-close");
    const inner = overlay.querySelector(".mr-fig-lightbox-inner");
    let lastFocus = null;

    function open(img) {
      lastFocus = document.activeElement;
      zoomImg.src = img.currentSrc || img.src;
      zoomImg.alt = img.alt || "";
      const fig = img.closest("figure");
      const cap = fig ? fig.querySelector("figcaption") : null;
      captionEl.textContent = cap ? cap.textContent.trim() : "";
      overlay.classList.add("is-open");
      overlay.setAttribute("aria-hidden", "false");
      document.documentElement.style.overflow = "hidden";
      closeBtn.focus();
    }

    function close() {
      if (!overlay.classList.contains("is-open")) {
        return;
      }
      overlay.classList.remove("is-open");
      overlay.setAttribute("aria-hidden", "true");
      zoomImg.removeAttribute("src");
      document.documentElement.style.overflow = "";
      if (lastFocus && typeof lastFocus.focus === "function") {
        lastFocus.focus();
      }
    }

    figures.forEach((img) => {
      img.setAttribute("tabindex", "0");
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", `${img.alt || "Paper figure"}. Click to enlarge.`);
      img.title = "Click to enlarge";
      img.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        open(img);
      });
      img.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          event.stopPropagation();
          open(img);
        }
      });
    });

    closeBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      close();
    });
    overlay.addEventListener("click", close);
    inner.addEventListener("click", (event) => event.stopPropagation());

    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape" && overlay.classList.contains("is-open")) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      },
      true
    );
  })();
})();
