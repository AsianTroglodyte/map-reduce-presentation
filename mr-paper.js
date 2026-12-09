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

    function reset() {
      clearBag(bag);
      master.classList.remove("is-active");
      pings.forEach((ping) => ping.classList.remove("is-live", "is-miss"));
      workers.forEach((worker) => {
        worker.classList.remove("is-dead", "is-target", "is-running", "is-idle", "is-done");
        const id = worker.dataset.failWorker;
        const task = worker.querySelector(".mr-fail-task");
        const note = worker.querySelector(".mr-fail-note");
        if (id === "0") {
          worker.classList.add("is-running");
          task.className = "mr-fail-task mr-split-f1";
          task.textContent = "map · split 0";
          note.textContent = "local output";
        } else if (id === "1") {
          worker.classList.add("is-idle");
          task.className = "mr-fail-task is-empty";
          task.textContent = "idle";
          note.textContent = "standby";
        } else {
          worker.classList.add("is-done");
          task.className = "mr-fail-task mr-split-f2";
          task.textContent = "reduce · R0";
          note.textContent = "in GFS";
        }
      });
      status.textContent = "ready";
      framing.innerHTML =
        "In-progress work resets to idle. Completed <strong>maps</strong> re-execute (output was on the dead disk). Completed <strong>reduces</strong> usually stay (output already in GFS).";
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

      for (let round = 0; round < 2; round += 1) {
        if (t !== token) {
          return;
        }
        pings.forEach((ping) => {
          ping.classList.add("is-live");
          ping.classList.remove("is-miss");
        });
        await wait(280, bag);
        pings.forEach((ping) => ping.classList.remove("is-live"));
        await wait(180, bag);
      }

      if (t !== token) {
        return;
      }
      status.textContent = "W0 missed pings";
      pings[0].classList.add("is-miss");
      await wait(500, bag);

      const failed = workers.find((w) => w.dataset.failWorker === "0");
      const standby = workers.find((w) => w.dataset.failWorker === "1");
      failed.classList.remove("is-running");
      failed.classList.add("is-dead");
      failed.querySelector(".mr-fail-task").textContent = "unreachable";
      failed.querySelector(".mr-fail-note").textContent = "tasks → idle";
      framing.textContent =
        "Paper: completed maps on the failed machine are re-executed because intermediate output lived on its local disks.";
      status.textContent = "reassign map · split 0";
      await wait(700, bag);

      if (t !== token) {
        return;
      }
      standby.classList.remove("is-idle");
      standby.classList.add("is-target", "is-running");
      const task = standby.querySelector(".mr-fail-task");
      task.className = "mr-fail-task mr-split-f1";
      task.textContent = "map · split 0";
      standby.querySelector(".mr-fail-note").textContent = "re-execution";
      await wait(900, bag);
      standby.classList.remove("is-target");

      status.textContent = "reduce output kept";
      framing.innerHTML =
        "W2’s finished reduce stays: its output is already in GFS. Fault tolerance here is <strong>re-execution</strong> of tasks.";
      master.classList.remove("is-active");
      btn.disabled = false;
      btn.textContent = "Fail a worker";
      running = false;
      await wait(900, bag);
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
    const node = document.getElementById("mr-master-fail-node");
    const ckpt = document.getElementById("mr-master-fail-ckpt");
    const outcome = document.getElementById("mr-master-fail-outcome");
    const state = document.getElementById("mr-master-fail-state");
    if (!btn || !node) {
      return;
    }

    let bag = [];
    let token = 0;
    let running = false;

    function reset() {
      clearBag(bag);
      node.classList.remove("is-dead", "is-active");
      ckpt.classList.remove("is-saved");
      outcome.classList.remove("is-shown");
      if (state) {
        state.style.opacity = "1";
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
      await wait(700, bag);
      outcome.classList.add("is-shown");
      status.textContent = "abort (paper default)";
      btn.disabled = false;
      btn.textContent = "Kill master";
      running = false;
      await wait(1000, bag);
      if (t === token) {
        status.textContent = "ready";
      }
    }

    btn.addEventListener("click", run);
    reset();
  })();

  // --- Task granularity ---
  (() => {
    const input = document.getElementById("mr-gran-m");
    const out = document.getElementById("mr-gran-m-out");
    const status = document.getElementById("mr-gran-status");
    const caption = document.getElementById("mr-gran-caption");
    const workers = [...document.querySelectorAll("[data-gran-worker]")];
    if (!input || workers.length === 0) {
      return;
    }

    function render() {
      const m = Number(input.value);
      const n = workers.length;
      out.textContent = String(m);
      const per = Math.floor(m / n);
      const rem = m % n;
      status.textContent = m >= n * 3 ? "M ≫ workers" : "M closer to workers";
      workers.forEach((worker, idx) => {
        const slots = worker.querySelector("[data-slots]");
        const count = per + (idx < rem ? 1 : 0);
        slots.innerHTML = Array.from({ length: count }, () => '<span class="mr-gran-slot"></span>').join("");
      });
      caption.textContent = `${m} maps · ${n} workers · ~${(m / n).toFixed(1)} tasks each. More tasks: better balance + cheaper recovery.`;
    }

    input.addEventListener("input", render);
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
        "Task completes when <strong>either</strong> primary or backup finishes. Paper: sort took 44% longer with backup tasks disabled.";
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
        "Primary can be ignored. Paper reports large jobs finish much faster with this mechanism (sort: <strong>44%</strong> slower without it).";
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
})();
