(function () {
  "use strict";

  const slide = document.querySelector(".wordcount-slide");
  if (!slide) {
    return;
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  const KEY_COLORS = {
    apple: "#2f5bea",
    is: "#0f9d7a",
    red: "#d9485f",
  };

  const overlay = document.createElementNS(SVG_NS, "svg");
  overlay.setAttribute("class", "key-flow");
  overlay.setAttribute("aria-hidden", "true");

  const defs = document.createElementNS(SVG_NS, "defs");
  overlay.appendChild(defs);
  slide.appendChild(overlay);

  Object.entries(KEY_COLORS).forEach(([key, color]) => {
    const marker = document.createElementNS(SVG_NS, "marker");
    marker.setAttribute("id", `key-arrow-${key}`);
    marker.setAttribute("markerWidth", "6");
    marker.setAttribute("markerHeight", "6");
    marker.setAttribute("refX", "5");
    marker.setAttribute("refY", "3");
    marker.setAttribute("orient", "auto");
    marker.setAttribute("markerUnits", "userSpaceOnUse");

    const head = document.createElementNS(SVG_NS, "path");
    head.setAttribute("d", "M0,0 L6,3 L0,6 z");
    head.setAttribute("fill", color);
    head.setAttribute("opacity", "0.5");

    marker.appendChild(head);
    defs.appendChild(marker);
  });

  function keyOf(element) {
    const match = [...element.classList].find((name) => name.startsWith("key-"));
    return match ? match.slice("key-".length) : null;
  }

  function centerY(rect, slideRect) {
    return rect.top + rect.height / 2 - slideRect.top;
  }

  function draw() {
    const slideRect = slide.getBoundingClientRect();

    overlay.querySelectorAll("path").forEach((path) => path.remove());

    const targetsByKey = {};
    slide.querySelectorAll(".pair:not(.pair-header)").forEach((pair) => {
      const partition = pair.querySelector(".kv-box:not(.reduce-box)");
      if (!partition) {
        return;
      }

      partition.querySelectorAll(".kv").forEach((entry) => {
        const key = keyOf(entry);
        if (!key) {
          return;
        }
        if (!targetsByKey[key]) {
          targetsByKey[key] = [];
        }
        targetsByKey[key].push({ partition, entry });
      });
    });

    const nextIndexByKey = {};

    slide.querySelectorAll(".worker-box .kv").forEach((entry) => {
      const key = keyOf(entry);
      const targets = key && targetsByKey[key];
      if (!key || !targets || targets.length === 0) {
        return;
      }

      const index = nextIndexByKey[key] || 0;
      nextIndexByKey[key] = index + 1;
      const target = targets[Math.min(index, targets.length - 1)];

      const workerRect = entry.closest(".worker-box").getBoundingClientRect();
      const entryRect = entry.getBoundingClientRect();
      const partitionRect = target.partition.getBoundingClientRect();
      const targetRect = target.entry.getBoundingClientRect();

      const startX = workerRect.right - slideRect.left;
      const startY = centerY(entryRect, slideRect);
      const endX = partitionRect.left - slideRect.left;
      const endY = centerY(targetRect, slideRect);
      const curve = Math.max((endX - startX) / 2, 12);

      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute(
        "d",
        `M${startX} ${startY} C${startX + curve} ${startY}, ${endX - curve} ${endY}, ${endX} ${endY}`
      );
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", KEY_COLORS[key]);
      path.setAttribute("stroke-width", "1.25");
      path.setAttribute("stroke-opacity", "0.45");
      path.setAttribute("marker-end", `url(#key-arrow-${key})`);
      overlay.appendChild(path);
    });
  }

  window.addEventListener("resize", draw);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(draw);
  }
  if (window.Reveal) {
    Reveal.on("ready", draw);
    Reveal.on("slidechanged", draw);
    if (Reveal.isReady()) {
      draw();
    }
  } else {
    draw();
  }
})();
