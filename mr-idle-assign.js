(() => {
  const FLIGHT_MS = 560;
  const STEP_PAUSE_MS = 220;
  const STAGGER_MS = 80;

  const slide = document.getElementById("mr-idle-slide");
  if (!slide) {
    return;
  }

  const master = document.getElementById("mr-idle-master");
  const button = document.getElementById("mr-idle-btn");
  const status = document.getElementById("mr-idle-status");
  const taskEls = [...slide.querySelectorAll("#mr-idle-queue [data-task]")];
  const workerEls = [...slide.querySelectorAll("#mr-idle-cluster [data-worker]")].sort(
    (a, b) => Number(a.dataset.worker) - Number(b.dataset.worker)
  );

  let timeoutIds = [];
  let running = false;
  let runToken = 0;

  function clearTimeouts() {
    timeoutIds.forEach((id) => clearTimeout(id));
    timeoutIds = [];
  }

  function wait(ms) {
    return new Promise((resolve) => {
      const id = setTimeout(resolve, ms);
      timeoutIds.push(id);
    });
  }

  function clearFlyers() {
    document.querySelectorAll(".mr-idle-flyer").forEach((el) => el.remove());
  }

  function resetScene() {
    clearTimeouts();
    clearFlyers();
    master.classList.remove("is-active");
    taskEls.forEach((task) => {
      task.classList.remove("is-source", "is-assigned");
    });
    workerEls.forEach((worker) => {
      worker.classList.remove("is-target");
      const role = worker.dataset.role;
      const state = worker.querySelector(".mr-idle-state");
      const job = worker.querySelector(".mr-idle-job");
      if (role === "busy") {
        worker.classList.add("is-busy");
        worker.classList.remove("is-idle", "is-running");
        if (state) {
          state.textContent = "busy";
        }
        if (job) {
          job.textContent = "other job";
          job.classList.remove("is-empty");
        }
        return;
      }
      worker.classList.add("is-idle");
      worker.classList.remove("is-busy", "is-running");
      if (state) {
        state.textContent = "idle";
      }
      if (job) {
        job.textContent = "none";
        job.classList.add("is-empty");
      }
    });
    if (status) {
      status.textContent = "ready";
    }
    if (button) {
      button.disabled = false;
      button.textContent = "Assign";
    }
  }

  function flyTask(fromEl, toEl, label) {
    return new Promise((resolve) => {
      const from = fromEl.getBoundingClientRect();
      const to = toEl.getBoundingClientRect();
      const flyer = document.createElement("span");
      flyer.className = "mr-idle-flyer";
      flyer.textContent = label;
      const startW = Math.max(from.width * 0.85, 72);
      const startH = Math.max(from.height * 0.75, 28);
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
        }, 120);
        timeoutIds.push(doneId);
      }, FLIGHT_MS);
      timeoutIds.push(fadeId);
    });
  }

  async function runOnce() {
    if (running) {
      return;
    }
    running = true;
    const token = ++runToken;
    resetScene();
    button.disabled = true;
    button.textContent = "Assigning…";
    status.textContent = "poll idle workers";
    await wait(140);
    if (token !== runToken) {
      return;
    }

    master.classList.add("is-active");
    const idleWorkers = workerEls.filter((worker) => worker.dataset.role === "idle");
    const assignments = taskEls.map((task, index) => ({
      task,
      worker: idleWorkers[index] || null,
    }));

    for (let i = 0; i < assignments.length; i += 1) {
      const { task, worker } = assignments[i];
      if (!worker) {
        break;
      }
      if (token !== runToken) {
        return;
      }

      task.classList.add("is-source");
      worker.classList.add("is-target");
      const label = worker.querySelector(".mr-idle-node-core")?.textContent || "worker";
      status.textContent = `assign ${task.textContent.trim()} → ${label}`;
      await wait(STEP_PAUSE_MS);
      if (token !== runToken) {
        return;
      }

      await flyTask(master, worker.querySelector(".mr-idle-node-core") || worker, "task");
      if (token !== runToken) {
        return;
      }

      task.classList.remove("is-source");
      task.classList.add("is-assigned");
      worker.classList.remove("is-target", "is-idle");
      worker.classList.add("is-running");
      const state = worker.querySelector(".mr-idle-state");
      const job = worker.querySelector(".mr-idle-job");
      if (state) {
        state.textContent = "running";
      }
      if (job) {
        job.textContent = task.textContent.trim();
        job.classList.remove("is-empty");
      }
      await wait(STAGGER_MS);
    }

    if (token !== runToken) {
      return;
    }

    const leftover = idleWorkers.slice(taskEls.length);
    status.textContent =
      leftover.length > 0
        ? `queue empty · ${leftover.length} idle left`
        : "all tasks assigned";
    master.classList.remove("is-active");
    button.disabled = false;
    button.textContent = "Assign";
    running = false;
    await wait(900);
    if (token === runToken) {
      status.textContent = "ready";
    }
  }

  button.addEventListener("click", () => {
    runOnce();
  });

  resetScene();
})();
