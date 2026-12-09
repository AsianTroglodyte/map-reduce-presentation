(function () {
  "use strict";

  const STEP_PAUSE_MS = 320;
  const FLIGHT_MS = 640;

  const slide = document.getElementById("mr-span-slide");
  if (!slide) {
    return;
  }

  const button = document.getElementById("mr-span-btn");
  const status = document.getElementById("mr-span-status");
  const callout = document.getElementById("mr-span-callout");
  const localNode = document.getElementById("mr-span-local");
  const remoteNode = document.getElementById("mr-span-remote");
  const remotePiece = document.getElementById("mr-span-remote-piece");
  const localPiece = document.getElementById("mr-span-local-piece");
  const landed = document.getElementById("mr-span-remote-landed");
  const arrow = document.getElementById("mr-span-arrow");
  const task = document.getElementById("mr-span-task");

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

  function resetScene() {
    localNode.classList.remove("is-active");
    remoteNode.classList.remove("is-active");
    remotePiece.classList.remove("is-source");
    localPiece.classList.remove("is-source");
    task.classList.remove("is-active");
    arrow.classList.remove("is-live");
    landed.classList.add("is-slot-pending");
    landed.classList.remove("is-slot-filled");
    callout.classList.add("is-hidden");
    status.textContent = "ready";
    document.querySelectorAll(".mr-span-flyer").forEach((el) => el.remove());
    button.disabled = false;
    button.textContent = "Fetch remote tail";
  }

  function flyTail(fromEl, toEl) {
    return new Promise((resolve) => {
      const from = fromEl.getBoundingClientRect();
      const to = toEl.getBoundingClientRect();
      const flyer = document.createElement("span");
      flyer.className = "mr-span-flyer mr-chunk-block mr-svc-split";
      flyer.textContent = "s1 · 6";
      const startW = Math.max(from.width, 48);
      const startH = Math.max(from.height, 28);
      flyer.style.left = `${from.left + (from.width - startW) / 2}px`;
      flyer.style.top = `${from.top + (from.height - startH) / 2}px`;
      flyer.style.width = `${startW}px`;
      flyer.style.height = `${startH}px`;
      document.body.appendChild(flyer);

      flyer.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      flyer.style.transform = `translate(${dx}px, ${dy}px) scale(1.05)`;
      flyer.style.opacity = "0.95";

      const fadeId = setTimeout(() => {
        flyer.style.opacity = "0";
        const doneId = setTimeout(() => {
          flyer.remove();
          resolve();
        }, 140);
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
    button.textContent = "Fetching…";
    resetScene();
    button.disabled = true;
    button.textContent = "Fetching…";
    await wait(120);
    if (token !== runToken) {
      return;
    }

    localNode.classList.add("is-active");
    task.classList.add("is-active");
    localPiece.classList.add("is-source");
    status.textContent = "task 35 MB · only 29 MB in C1";
    await wait(STEP_PAUSE_MS + 80);
    if (token !== runToken) {
      return;
    }

    remoteNode.classList.add("is-active");
    remotePiece.classList.add("is-source");
    arrow.classList.add("is-live");
    status.textContent = "pull s1 · 6 MB from C2";
    await wait(STEP_PAUSE_MS);
    if (token !== runToken) {
      return;
    }

    await flyTail(remotePiece, landed);
    if (token !== runToken) {
      return;
    }

    landed.classList.remove("is-slot-pending");
    landed.classList.add("is-slot-filled");
    remotePiece.classList.remove("is-source");
    localPiece.classList.remove("is-source");
    callout.classList.remove("is-hidden");
    status.textContent = "paid network for 6 MB";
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
