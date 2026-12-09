(function () {
  "use strict";

  const ASSIGNMENTS = [
    { split: "0", worker: "0" },
    { split: "1", worker: "1" },
    { split: "2", worker: "2" },
  ];
  const STEP_PAUSE_MS = 280;
  const FLIGHT_MS = 560;
  const MAP_PROCESS_MS = 420;
  const STAGGER_MS = 90;

  const slide = document.getElementById("mr-assign-slide");
  if (!slide) {
    return;
  }

  const master = document.getElementById("mr-assign-master");
  const status = document.getElementById("mr-assign-status");
  const button = document.getElementById("mr-assign-btn");
  const parallelNote = document.getElementById("mr-assign-parallel");
  const asideNote = document.getElementById("mr-assign-aside");
  const splitElements = [...slide.querySelectorAll("#mr-assign-splits .mr-split")];
  const workerElements = [...slide.querySelectorAll("#mr-assign-workers .mr-worker-blob")];

  let timeoutIds = [];
  let running = false;
  let runToken = 0;

  function splitById(id) {
    return splitElements.find((el) => el.dataset.split === id);
  }

  function workerById(id) {
    return workerElements.find((el) => el.dataset.worker === id);
  }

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

  function clearHighlights() {
    master.classList.remove("is-active");
    splitElements.forEach((el) => el.classList.remove("is-source"));
    workerElements.forEach((el) => {
      el.classList.remove("is-target");
      const local = el.querySelector(".mr-local-data");
      if (local) {
        local.classList.remove("is-staying");
      }
    });
  }

  function resetScene() {
    clearHighlights();
    status.textContent = "ready";
    splitElements.forEach((el) => {
      el.classList.remove("is-assigned");
    });
    workerElements.forEach((worker) => {
      const out = worker.querySelector(".mr-assign-slot .mr-mapped-out");
      const map = worker.querySelector(".locality-map");
      if (out) {
        out.classList.add("is-slot-pending");
        out.classList.remove("is-slot-filled");
      }
      map.classList.add("is-dim");
      map.classList.remove("is-live");
    });
    document.querySelectorAll(".mr-assign-flyer").forEach((el) => el.remove());
    if (parallelNote) {
      parallelNote.classList.add("is-hidden");
    }
    if (asideNote) {
      asideNote.classList.add("is-hidden");
    }
    button.disabled = false;
    button.textContent = "Assign";
  }

  function flyTask(fromEl, toEl) {
    return new Promise((resolve) => {
      const from = fromEl.getBoundingClientRect();
      const to = toEl.getBoundingClientRect();
      const flyer = document.createElement("span");
      flyer.className = "mr-assign-flyer mr-assign-task-flyer";
      flyer.textContent = "task";
      const startW = Math.max(from.width * 0.72, 52);
      const startH = Math.max(from.height * 0.7, 28);
      flyer.style.left = `${from.left + (from.width - startW) / 2}px`;
      flyer.style.top = `${from.top + (from.height - startH) / 2}px`;
      flyer.style.width = `${startW}px`;
      flyer.style.height = `${startH}px`;
      document.body.appendChild(flyer);

      flyer.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      flyer.style.transform = `translate(${dx}px, ${dy}px) scale(0.9)`;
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
    button.disabled = true;
    button.textContent = "Assigning…";
    resetScene();
    button.disabled = true;
    button.textContent = "Assigning…";
    await wait(140);
    if (token !== runToken) {
      return;
    }

    const steps = ASSIGNMENTS.map((step) => ({
      step,
      splitEl: splitById(step.split),
      workerEl: workerById(step.worker),
    })).filter((row) => row.splitEl && row.workerEl);

    master.classList.add("is-active");
    steps.forEach(({ splitEl, workerEl }) => {
      splitEl.classList.add("is-source");
      workerEl.classList.add("is-target");
      const local = workerEl.querySelector(".mr-local-data");
      if (local) {
        local.classList.add("is-staying");
      }
    });
    status.textContent = "assign map tasks";
    await wait(STEP_PAUSE_MS);
    if (token !== runToken) {
      return;
    }

    await Promise.all(
      steps.map(async ({ workerEl }, index) => {
        await wait(index * STAGGER_MS);
        if (token !== runToken) {
          return;
        }
        const map = workerEl.querySelector(".locality-map");
        await flyTask(master, map);
      }),
    );
    if (token !== runToken) {
      return;
    }

    steps.forEach(({ splitEl, workerEl }) => {
      splitEl.classList.add("is-assigned");
      splitEl.classList.remove("is-source");
      const map = workerEl.querySelector(".locality-map");
      map.classList.remove("is-dim");
      map.classList.add("is-live");
    });
    status.textContent = "maps running in parallel";
    if (parallelNote) {
      parallelNote.classList.remove("is-hidden");
    }
    await wait(MAP_PROCESS_MS);
    if (token !== runToken) {
      return;
    }

    steps.forEach(({ workerEl }) => {
      const out = workerEl.querySelector(".mr-assign-slot .mr-mapped-out");
      if (out) {
        out.classList.remove("is-slot-pending");
        out.classList.add("is-slot-filled");
      }
      const local = workerEl.querySelector(".mr-local-data");
      if (local) {
        local.classList.remove("is-staying");
      }
      workerEl.classList.remove("is-target");
    });
    master.classList.remove("is-active");
    if (asideNote) {
      asideNote.classList.remove("is-hidden");
    }
    status.textContent = "mapped · locality honored";
    button.disabled = false;
    button.textContent = "Replay";
    running = false;
  }

  function stop() {
    running = false;
    runToken += 1;
    clearTimeouts();
    resetScene();
  }

  button.addEventListener("click", () => {
    runOnce();
  });

  if (window.Reveal) {
    Reveal.on("slidechanged", (event) => {
      if (event.currentSlide !== slide) {
        stop();
      } else {
        resetScene();
      }
    });
    Reveal.on("ready", () => {
      if (Reveal.getCurrentSlide() === slide) {
        resetScene();
      }
    });
  } else {
    resetScene();
  }
})();
