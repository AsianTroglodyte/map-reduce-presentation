(function () {
  "use strict";

  const slide = document.querySelector(".gfs-arch-slide");
  if (!slide) {
    return;
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  const COLORS = {
    "1:1": "#d9789a",
    "1:2": "#3f9e72",
    "2:1": "#7c5cbf",
    "2:2": "#d4a017",
  };

  const legendFiles = [...slide.querySelectorAll(".gfs-legend-file[data-file]")];
  const storeChunks = [...slide.querySelectorAll(".gfs-store .chunk[data-file]")];
  const legendChunks = [...slide.querySelectorAll(".gfs-chunk-strip .chunk[data-file]")];

  slide.style.position = "relative";

  const overlay = document.createElementNS(SVG_NS, "svg");
  overlay.setAttribute("class", "gfs-trace-overlay");
  overlay.setAttribute("aria-hidden", "true");
  slide.appendChild(overlay);

  const defs = document.createElementNS(SVG_NS, "defs");
  overlay.appendChild(defs);

  Object.entries(COLORS).forEach(([key, color]) => {
    const marker = document.createElementNS(SVG_NS, "marker");
    marker.setAttribute("id", `gfs-arrow-${key.replace(":", "-")}`);
    marker.setAttribute("markerWidth", "7");
    marker.setAttribute("markerHeight", "7");
    marker.setAttribute("refX", "6");
    marker.setAttribute("refY", "3.5");
    marker.setAttribute("orient", "auto");
    marker.setAttribute("markerUnits", "userSpaceOnUse");

    const head = document.createElementNS(SVG_NS, "path");
    head.setAttribute("d", "M0,0 L7,3.5 L0,7 z");
    head.setAttribute("fill", color);
    marker.appendChild(head);
    defs.appendChild(marker);
  });

  function colorKey(fileId, chunkId) {
    return `${fileId}:${chunkId}`;
  }

  function clearTrace() {
    slide.classList.remove("is-tracing", "is-tracing-chunk");
    slide.querySelectorAll(".chunk.is-lit, .chunk.is-source").forEach((chunk) => {
      chunk.classList.remove("is-lit", "is-source");
    });
    legendFiles.forEach((file) => file.classList.remove("is-active"));
    overlay.querySelectorAll("path.gfs-trace-path").forEach((path) => path.remove());
  }

  function pointOn(element, slideRect, edge, outset = 0) {
    const rect = element.getBoundingClientRect();
    const x =
      edge === "left"
        ? rect.left - slideRect.left - outset
        : edge === "right"
          ? rect.right - slideRect.left + outset
          : rect.left + rect.width / 2 - slideRect.left;
    const y = rect.top + rect.height / 2 - slideRect.top;
    return { x, y };
  }

  function drawCurve(from, to, color, markerId) {
    // Approach the chunk from its left so the tip lands cleanly on the right edge.
    const approach = { x: to.x - 28, y: to.y };
    const c1x = from.x + (approach.x - from.x) * 0.35;
    const c2x = approach.x - (approach.x - from.x) * 0.1;
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("class", "gfs-trace-path");
    path.setAttribute(
      "d",
      `M${from.x} ${from.y} C${c1x} ${from.y}, ${c2x} ${approach.y}, ${to.x} ${to.y}`
    );
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", color);
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-opacity", "0.85");
    path.setAttribute("marker-end", `url(#${markerId})`);
    overlay.appendChild(path);
  }

  function drawReplicaLinks(targets, color, markerId, slideRect) {
    if (targets.length < 2) {
      return;
    }

    for (let i = 0; i < targets.length - 1; i += 1) {
      const a = pointOn(targets[i], slideRect, "center");
      const b = pointOn(targets[i + 1], slideRect, "center");
      const midX = (a.x + b.x) / 2 + 18;
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("class", "gfs-trace-path gfs-trace-path-soft");
      path.setAttribute(
        "d",
        `M${a.x} ${a.y} C${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`
      );
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", color);
      path.setAttribute("stroke-width", "1.5");
      path.setAttribute("stroke-opacity", "0.55");
      path.setAttribute("stroke-dasharray", "4 4");
      path.setAttribute("marker-end", `url(#${markerId})`);
      overlay.appendChild(path);
    }
  }

  function trace({ fileId, chunkId }) {
    clearTrace();
    slide.classList.add("is-tracing");
    if (chunkId) {
      slide.classList.add("is-tracing-chunk");
    }

    legendFiles.forEach((file) => {
      file.classList.toggle("is-active", file.dataset.file === fileId);
    });

    const matchingLegend = legendChunks.filter((chunk) => {
      if (chunk.dataset.file !== fileId) {
        return false;
      }
      return chunkId ? chunk.dataset.chunk === chunkId : true;
    });

    const matchingStore = storeChunks.filter((chunk) => {
      if (chunk.dataset.file !== fileId) {
        return false;
      }
      return chunkId ? chunk.dataset.chunk === chunkId : true;
    });

    matchingLegend.forEach((chunk) => chunk.classList.add("is-lit", "is-source"));
    matchingStore.forEach((chunk) => chunk.classList.add("is-lit"));

    const slideRect = slide.getBoundingClientRect();

    matchingLegend.forEach((source) => {
      const sourceChunkId = source.dataset.chunk;
      const color = COLORS[colorKey(fileId, sourceChunkId)];
      const markerId = `gfs-arrow-${fileId}-${sourceChunkId}`;
      // Legend sits to the right of stores; leave from its left so C1/C2 stay clear.
      const from = pointOn(source, slideRect, "left", 10);
      const targets = matchingStore.filter(
        (chunk) => chunk.dataset.chunk === sourceChunkId
      );

      targets.forEach((target) => {
        const to = pointOn(target, slideRect, "right");
        drawCurve(from, to, color, markerId);
      });

      drawReplicaLinks(targets, color, markerId, slideRect);
    });
  }

  legendFiles.forEach((file) => {
    const fileId = file.dataset.file;
    file.addEventListener("mouseenter", () => trace({ fileId }));
    file.addEventListener("focus", () => trace({ fileId }));
    file.addEventListener("mouseleave", (event) => {
      if (!file.contains(event.relatedTarget)) {
        clearTrace();
      }
    });
    file.addEventListener("blur", clearTrace);
  });

  legendChunks.forEach((chunk) => {
    chunk.addEventListener("mouseenter", (event) => {
      event.stopPropagation();
      trace({
        fileId: chunk.dataset.file,
        chunkId: chunk.dataset.chunk,
      });
    });
    chunk.addEventListener("mouseleave", (event) => {
      event.stopPropagation();
      const parentFile = chunk.closest(".gfs-legend-file");
      if (parentFile && parentFile.contains(event.relatedTarget)) {
        trace({ fileId: chunk.dataset.file });
        return;
      }
      clearTrace();
    });
  });

  storeChunks.forEach((chunk) => {
    chunk.addEventListener("mouseenter", () => {
      trace({
        fileId: chunk.dataset.file,
        chunkId: chunk.dataset.chunk,
      });
    });
    chunk.addEventListener("mouseleave", clearTrace);
  });

  window.addEventListener("resize", clearTrace);
  if (window.Reveal) {
    Reveal.on("slidechanged", clearTrace);
  }
})();
