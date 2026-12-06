(function () {
  "use strict";

  const TOTAL_ITEMS = 120;
  const MAX_WORKERS = 12;
  const ITEM_MS = 40;
  const HOLD_MS = 900;
  // Animation speed stays the same; the displayed runtime is scaled to big-data times.
  const SINGLE_WORKER_HOURS = 6;
  const HOURS_PER_ITEM = SINGLE_WORKER_HOURS / TOTAL_ITEMS;
  const GRAPH = { width: 400, height: 220, left: 46, right: 14, top: 12, bottom: 40, maxHours: SINGLE_WORKER_HOURS };
  const SVG_NS = "http://www.w3.org/2000/svg";

  const slide = document.getElementById("parallel-slide");
  if (!slide) {
    return;
  }

  const lanesElement = document.getElementById("lanes");
  const slider = document.getElementById("worker-slider");
  const workerCountElement = document.getElementById("worker-count");
  const laneSummaryElement = document.getElementById("lane-summary");
  const elapsedElement = document.getElementById("elapsed");
  const totalRuntimeElement = document.getElementById("total-runtime");
  const graph = document.getElementById("runtime-graph");

  let workers = 1;
  let lanes = [];
  let startedAt = null;
  let frameId = null;
  let marker = null;

  function chunkSizes(workerCount) {
    const base = Math.floor(TOTAL_ITEMS / workerCount);
    const extra = TOTAL_ITEMS % workerCount;
    return Array.from({ length: workerCount }, (_, index) => base + (index < extra ? 1 : 0));
  }

  function animationMs(workerCount) {
    return Math.ceil(TOTAL_ITEMS / workerCount) * ITEM_MS;
  }

  function runtimeHours(workerCount) {
    return Math.ceil(TOTAL_ITEMS / workerCount) * HOURS_PER_ITEM;
  }

  function renderLanes() {
    lanesElement.replaceChildren();
    lanes = chunkSizes(workers).map((size, index) => {
      const lane = document.createElement("div");
      lane.className = "lane";

      const cellsElement = document.createElement("div");
      cellsElement.className = "lane-cells";
      const cells = Array.from({ length: size }, () => {
        const cell = document.createElement("span");
        cell.className = "cell";
        cellsElement.appendChild(cell);
        return cell;
      });

      const label = document.createElement("span");
      label.className = "lane-label";
      label.textContent = String(index + 1);

      lane.append(cellsElement, label);
      lanesElement.appendChild(lane);
      return { cells, size, processed: 0 };
    });
  }

  function resetProgress() {
    lanes.forEach((lane) => {
      lane.processed = 0;
      lane.cells.forEach((cell) => {
        cell.className = "cell";
      });
      if (lane.size > 0) {
        lane.cells[0].className = "cell active";
      }
    });
    elapsedElement.textContent = "0.00";
  }

  function paintLane(lane, processed) {
    if (processed === lane.processed) {
      return;
    }
    for (let index = lane.processed; index < processed; index += 1) {
      lane.cells[index].className = "cell done";
    }
    if (processed < lane.size) {
      lane.cells[processed].className = "cell active";
    }
    lane.processed = processed;
  }

  function frame(now) {
    if (startedAt === null) {
      startedAt = now;
    }

    const elapsed = now - startedAt;
    const totalMs = animationMs(workers);
    const processedItems = Math.floor(elapsed / ITEM_MS);

    lanes.forEach((lane) => paintLane(lane, Math.min(lane.size, processedItems)));
    const progress = Math.min(elapsed, totalMs) / totalMs;
    elapsedElement.textContent = (progress * runtimeHours(workers)).toFixed(2);

    if (elapsed >= totalMs + HOLD_MS) {
      resetProgress();
      startedAt = now;
    }

    frameId = requestAnimationFrame(frame);
  }

  function graphX(workerCount) {
    const plotWidth = GRAPH.width - GRAPH.left - GRAPH.right;
    return GRAPH.left + ((workerCount - 1) / (MAX_WORKERS - 1)) * plotWidth;
  }

  function graphY(hours) {
    const plotHeight = GRAPH.height - GRAPH.top - GRAPH.bottom;
    return GRAPH.top + plotHeight - (hours / GRAPH.maxHours) * plotHeight;
  }

  function svgElement(name, attributes, text) {
    const element = document.createElementNS(SVG_NS, name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    if (text !== undefined) {
      element.textContent = text;
    }
    return element;
  }

  function drawGraph() {
    const bottomY = graphY(0);

    for (let hours = 0; hours <= GRAPH.maxHours; hours += 1) {
      graph.appendChild(svgElement("line", { class: "graph-grid", x1: GRAPH.left, x2: GRAPH.width - GRAPH.right, y1: graphY(hours), y2: graphY(hours) }));
      graph.appendChild(svgElement("text", { x: GRAPH.left - 8, y: graphY(hours) + 4, "text-anchor": "end" }, String(hours)));
    }

    for (let count = 1; count <= MAX_WORKERS; count += 1) {
      graph.appendChild(svgElement("text", { x: graphX(count), y: bottomY + 16, "text-anchor": "middle" }, String(count)));
    }

    graph.appendChild(svgElement("text", { class: "graph-title", x: (GRAPH.left + GRAPH.width - GRAPH.right) / 2, y: GRAPH.height - 6, "text-anchor": "middle" }, "workers"));
    graph.appendChild(svgElement("text", { class: "graph-title", x: 12, y: (GRAPH.top + bottomY) / 2, "text-anchor": "middle", transform: `rotate(-90 12 ${(GRAPH.top + bottomY) / 2})` }, "runtime (hours)"));

    const points = Array.from({ length: MAX_WORKERS }, (_, index) => index + 1);
    const path = points.map((count, index) => `${index === 0 ? "M" : "L"}${graphX(count)} ${graphY(runtimeHours(count))}`).join(" ");
    graph.appendChild(svgElement("path", { class: "graph-line", d: path }));
    points.forEach((count) => {
      graph.appendChild(svgElement("circle", { class: "graph-point", cx: graphX(count), cy: graphY(runtimeHours(count)), r: 2.5 }));
    });

    marker = {
      vertical: svgElement("line", { class: "graph-guide", y2: bottomY }),
      horizontal: svgElement("line", { class: "graph-guide", x1: GRAPH.left }),
      dot: svgElement("circle", { class: "graph-marker", r: 6 }),
    };
    graph.append(marker.vertical, marker.horizontal, marker.dot);
  }

  function updateMarker() {
    const x = graphX(workers);
    const y = graphY(runtimeHours(workers));
    marker.vertical.setAttribute("x1", x);
    marker.vertical.setAttribute("x2", x);
    marker.vertical.setAttribute("y1", y);
    marker.horizontal.setAttribute("x2", x);
    marker.horizontal.setAttribute("y1", y);
    marker.horizontal.setAttribute("y2", y);
    marker.dot.setAttribute("cx", x);
    marker.dot.setAttribute("cy", y);
  }

  function setWorkers(value) {
    workers = value;
    workerCountElement.textContent = String(workers);
    laneSummaryElement.textContent = workers === 1 ? "1 worker" : `${workers} workers`;
    totalRuntimeElement.textContent = runtimeHours(workers).toFixed(2);
    updateMarker();
    renderLanes();
    resetProgress();
    startedAt = null;
  }

  function syncWithCurrentSlide() {
    const isVisible = Reveal.getCurrentSlide() === slide;
    if (isVisible && frameId === null) {
      resetProgress();
      startedAt = null;
      frameId = requestAnimationFrame(frame);
    } else if (!isVisible && frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  }

  drawGraph();
  slider.addEventListener("input", () => setWorkers(Number(slider.value)));
  setWorkers(Number(slider.value));

  Reveal.on("ready", syncWithCurrentSlide);
  Reveal.on("slidechanged", syncWithCurrentSlide);
  if (Reveal.isReady()) {
    syncWithCurrentSlide();
  }
})();
