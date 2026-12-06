(function () {
  "use strict";

  const TOTAL_CHUNKS = 4;
  const RECORDS_PER_CHUNK = 20;
  const RECORD_MS = 40;
  const HOLD_MS = 800;
  const MACHINE_COUNTS = [1, 2, 4];
  const CHUNK_META = [
    { label: "File 1 · Chunk 1", className: "chunk chunk-a", color: "#d9789a" },
    { label: "File 1 · Chunk 2", className: "chunk chunk-b", color: "#3f9e72" },
    { label: "File 1 · Chunk 3", className: "chunk chunk-c", color: "#7c5cbf" },
    { label: "File 1 · Chunk 4", className: "chunk chunk-d", color: "#d4a017" },
  ];
  const GRAPH = { width: 400, height: 220, left: 46, right: 14, top: 18, bottom: 40 };
  const SVG_NS = "http://www.w3.org/2000/svg";

  const slide = document.getElementById("chunk-throughput-slide");
  if (!slide) {
    return;
  }

  const serversRoot = document.getElementById("chunk-servers");
  const slider = document.getElementById("reader-slider");
  const readerCountElement = document.getElementById("reader-count");
  const readerSummaryElement = document.getElementById("reader-summary");
  const throughputElement = document.getElementById("throughput-mult");
  const graph = document.getElementById("throughput-graph");
  const serverElements = [...serversRoot.querySelectorAll(".throughput-server")];

  let nodeCount = 1;
  let activeServers = [];
  let startedAt = null;
  let frameId = null;
  let marker = null;

  function nodeCountFromSlider(value) {
    return MACHINE_COUNTS[Number(value)] || 1;
  }

  function assignChunks(count) {
    return Array.from({ length: count }, (_, nodeIndex) =>
      Array.from({ length: TOTAL_CHUNKS }, (_, chunkIndex) => chunkIndex).filter(
        (chunkIndex) => chunkIndex % count === nodeIndex
      )
    );
  }

  function animationMs() {
    const recordsPerNode = (TOTAL_CHUNKS / nodeCount) * RECORDS_PER_CHUNK;
    return recordsPerNode * RECORD_MS;
  }

  function configureServers() {
    const assignments = assignChunks(nodeCount);

    activeServers = serverElements.map((element, index) => {
      const chunkIndexes = assignments[index] || [];
      const isVisible = index < nodeCount;
      const chunksHost = element.querySelector(".store-chunks");
      const rail = element.querySelector(".record-rail");

      element.hidden = !isVisible;
      element.classList.toggle("is-visible", isVisible);
      element.classList.remove("is-reading", "is-done", "is-waiting");

      chunksHost.replaceChildren();
      chunkIndexes.forEach((chunkIndex) => {
        const chunk = document.createElement("span");
        chunk.className = CHUNK_META[chunkIndex].className;
        chunk.textContent = CHUNK_META[chunkIndex].label;
        chunksHost.appendChild(chunk);
      });

      const cells = [];
      rail.replaceChildren();
      chunkIndexes.forEach((chunkIndex) => {
        for (let record = 0; record < RECORDS_PER_CHUNK; record += 1) {
          const cell = document.createElement("span");
          cell.className = "record-cell";
          cell.style.setProperty("--cell-color", CHUNK_META[chunkIndex].color);
          rail.appendChild(cell);
          cells.push(cell);
        }
      });

      return {
        element,
        cells,
        processed: 0,
        visible: isVisible,
      };
    }).filter((server) => server.visible);
  }

  function resetProgress() {
    activeServers.forEach((server) => {
      server.processed = 0;
      server.cells.forEach((cell) => {
        cell.className = "record-cell";
      });
      if (server.cells.length > 0) {
        server.cells[0].className = "record-cell active";
      }
      server.element.classList.add("is-reading");
      server.element.classList.remove("is-done", "is-waiting");
    });
  }

  function paintServer(server, processed) {
    const next = Math.max(0, Math.min(server.cells.length, processed));
    if (next === server.processed) {
      return;
    }

    for (let index = server.processed; index < next; index += 1) {
      server.cells[index].className = "record-cell done";
    }
    if (next < server.cells.length) {
      server.cells[next].className = "record-cell active";
    } else {
      server.element.classList.remove("is-reading");
      server.element.classList.add("is-done");
    }
    server.processed = next;
  }

  function updateReadout() {
    readerCountElement.textContent = String(nodeCount);
    throughputElement.textContent = String(nodeCount);
    if (nodeCount === 1) {
      readerSummaryElement.textContent =
        "1 DFS node holds and reads the whole file";
    } else if (nodeCount === 2) {
      readerSummaryElement.textContent =
        "2 DFS nodes · chunks split across two computers";
    } else {
      readerSummaryElement.textContent =
        "4 DFS nodes · each chunk on its own computer";
    }
  }

  function drawGraph() {
    graph.replaceChildren();

    const plotWidth = GRAPH.width - GRAPH.left - GRAPH.right;
    const plotHeight = GRAPH.height - GRAPH.top - GRAPH.bottom;
    const maxY = 4;

    const title = document.createElementNS(SVG_NS, "text");
    title.setAttribute("class", "graph-title");
    title.setAttribute("x", String(GRAPH.left));
    title.setAttribute("y", "12");
    title.textContent = "Relative throughput";
    graph.appendChild(title);

    for (let tick = 0; tick <= maxY; tick += 1) {
      const y = GRAPH.top + plotHeight - (tick / maxY) * plotHeight;
      const grid = document.createElementNS(SVG_NS, "line");
      grid.setAttribute("class", "graph-grid");
      grid.setAttribute("x1", String(GRAPH.left));
      grid.setAttribute("x2", String(GRAPH.width - GRAPH.right));
      grid.setAttribute("y1", String(y));
      grid.setAttribute("y2", String(y));
      graph.appendChild(grid);

      const label = document.createElementNS(SVG_NS, "text");
      label.setAttribute("x", String(GRAPH.left - 8));
      label.setAttribute("y", String(y + 3));
      label.setAttribute("text-anchor", "end");
      label.textContent = `${tick}×`;
      graph.appendChild(label);
    }

    const points = MACHINE_COUNTS.map((count, index) => {
      const x = GRAPH.left + (index / (MACHINE_COUNTS.length - 1)) * plotWidth;
      const y = GRAPH.top + plotHeight - (count / maxY) * plotHeight;

      const xLabel = document.createElementNS(SVG_NS, "text");
      xLabel.setAttribute("x", String(x));
      xLabel.setAttribute("y", String(GRAPH.height - 12));
      xLabel.setAttribute("text-anchor", "middle");
      xLabel.textContent = String(count);
      graph.appendChild(xLabel);

      return `${x},${y}`;
    });

    const axisLabel = document.createElementNS(SVG_NS, "text");
    axisLabel.setAttribute("class", "graph-title");
    axisLabel.setAttribute(
      "x",
      String((GRAPH.left + GRAPH.width - GRAPH.right) / 2)
    );
    axisLabel.setAttribute("y", String(GRAPH.height - 1));
    axisLabel.setAttribute("text-anchor", "middle");
    axisLabel.textContent = "DFS nodes";
    graph.appendChild(axisLabel);

    const line = document.createElementNS(SVG_NS, "polyline");
    line.setAttribute("class", "graph-line");
    line.setAttribute("points", points.join(" "));
    graph.appendChild(line);

    points.forEach((point) => {
      const [x, y] = point.split(",");
      const dot = document.createElementNS(SVG_NS, "circle");
      dot.setAttribute("class", "graph-point");
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
      dot.setAttribute("r", "3.5");
      graph.appendChild(dot);
    });

    marker = document.createElementNS(SVG_NS, "line");
    marker.setAttribute("class", "graph-guide");
    marker.setAttribute("y1", String(GRAPH.top));
    marker.setAttribute("y2", String(GRAPH.top + plotHeight));
    graph.appendChild(marker);
    updateMarker();
  }

  function updateMarker() {
    if (!marker) {
      return;
    }
    const plotWidth = GRAPH.width - GRAPH.left - GRAPH.right;
    const index = MACHINE_COUNTS.indexOf(nodeCount);
    const x = GRAPH.left + (index / (MACHINE_COUNTS.length - 1)) * plotWidth;
    marker.setAttribute("x1", String(x));
    marker.setAttribute("x2", String(x));
  }

  function frame(now) {
    if (startedAt === null) {
      startedAt = now;
    }

    const elapsed = now - startedAt;
    const totalMs = animationMs();
    const processedRecords = Math.floor(elapsed / RECORD_MS);

    activeServers.forEach((server) => {
      paintServer(server, Math.min(server.cells.length, processedRecords));
    });

    if (elapsed >= totalMs + HOLD_MS) {
      resetProgress();
      startedAt = now;
    }

    frameId = requestAnimationFrame(frame);
  }

  function restart() {
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      frameId = null;
    }
    startedAt = null;
    configureServers();
    resetProgress();
    updateReadout();
    updateMarker();
    frameId = requestAnimationFrame(frame);
  }

  slider.addEventListener("input", () => {
    nodeCount = nodeCountFromSlider(slider.value);
    restart();
  });

  drawGraph();
  nodeCount = nodeCountFromSlider(slider.value);

  if (window.Reveal) {
    Reveal.on("ready", restart);
    Reveal.on("slidechanged", (event) => {
      if (event.currentSlide && event.currentSlide.id === "chunk-throughput-slide") {
        restart();
      }
    });
    if (Reveal.isReady()) {
      restart();
    }
  } else {
    restart();
  }
})();

(function () {
  "use strict";

  const slide = document.getElementById("chunk-hotspot-slide");
  if (!slide) {
    return;
  }

  slide.querySelectorAll(".replica-dots").forEach((host) => {
    const count = Number(host.dataset.replicas || 0);
    host.replaceChildren();
    for (let i = 0; i < count; i += 1) {
      const dot = document.createElement("span");
      dot.className = "dot";
      host.appendChild(dot);
    }
  });
})();
