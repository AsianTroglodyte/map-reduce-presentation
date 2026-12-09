(() => {
  // Snapshot from mit-6.5840-mapreduce .../bench-out/scale-20261209-161704/report.html
  const scalePayload = {
    meta: {
      stamp: "20261209-161704",
      base_bytes: "3301104",
      scales: "1 4 16 32",
      workers: "1 2 4 8",
      runs: "2",
      host: "fedora",
    },
    charts: {
      scaling: {
        labels: ["3.1 MB", "12.6 MB", "50.4 MB", "100.7 MB"],
        sequential_best: [0.3174, 1.0358, 4.693, 8.487],
        distributed_best: [2.7944, 4.7633, 13.7829, 29.8093],
        distributed_workers: [4, 8, 8, 8],
      },
    },
  };

  // Snapshot from mit-6.5840-mapreduce .../bench-out/demo-20261209-172512/report.html
  const demoPayload = {
    meta: {
      stamp: "20261209-172512",
      mode: "both",
      scale: "8",
      host: "fedora",
    },
    cases: [
      {
        id: "tiny",
        plugin: "wc.so",
        workers: 2,
        input_label: "3.1 MB",
        sequential_s: 0.286,
        distributed_s: 2.724,
        sequential_mbs: 11.01,
        distributed_mbs: 1.16,
        speedup: 0.1,
      },
      {
        id: "win",
        plugin: "wc_cpu.so",
        workers: 8,
        input_label: "25.2 MB",
        sequential_s: 44.404,
        distributed_s: 17.76,
        sequential_mbs: 0.57,
        distributed_mbs: 1.42,
        speedup: 2.5,
      },
    ],
  };

  const muted = "#6b6b66";
  const accent = "#2f5bea";
  const teal = "#0f7a62";
  const line = "#d6d3ca";

  let scaleChart = null;
  let demoTimeChart = null;
  let demoTpChart = null;
  let scaleBuilt = false;
  let demoBuilt = false;

  function el(id) {
    return document.getElementById(id);
  }

  function ensureChartJs() {
    return typeof Chart !== "undefined";
  }

  function fillChips(root, chips) {
    if (!root || root.dataset.ready === "1") {
      return;
    }
    root.replaceChildren(
      ...chips.map((text) => {
        const span = document.createElement("span");
        span.className = "mr-bench-chip";
        span.textContent = text;
        return span;
      })
    );
    root.dataset.ready = "1";
  }

  function buildScaleMeta() {
    const meta = scalePayload.meta;
    const baseMb = (Number(meta.base_bytes) / 1048576).toFixed(1);
    fillChips(el("mr-bench-meta"), [
      `plain wc · localhost`,
      `${baseMb} MB base`,
      `scales ${meta.scales}`,
      `workers ${meta.workers}`,
      `${meta.runs} runs`,
      meta.stamp,
    ]);
  }

  function buildDemoMeta() {
    const meta = demoPayload.meta;
    fillChips(el("mr-demo-meta"), [
      `demo-seq-vs-dist`,
      `mode ${meta.mode}`,
      `win scale ×${meta.scale}`,
      meta.host,
      meta.stamp,
    ]);
  }

  function buildDemoTable() {
    const root = el("mr-demo-table");
    if (!root || root.dataset.ready === "1") {
      return;
    }
    let html =
      "<table><thead><tr><th>Case</th><th>Plugin</th><th>Input</th><th>Workers</th><th>Seq (s)</th><th>Dist (s)</th><th>Speedup</th><th>Winner</th></tr></thead><tbody>";
    for (const c of demoPayload.cases) {
      const distWins = c.distributed_s < c.sequential_s;
      html += `<tr>
        <td>${c.id}</td>
        <td><code>${c.plugin}</code></td>
        <td>${c.input_label}</td>
        <td>${c.workers}</td>
        <td class="${distWins ? "" : "is-best"}">${c.sequential_s.toFixed(3)}</td>
        <td class="${distWins ? "is-best" : ""}">${c.distributed_s.toFixed(3)}</td>
        <td>${c.speedup.toFixed(2)}×</td>
        <td class="${distWins ? "is-best" : ""}">${distWins ? "distributed" : "sequential"}</td>
      </tr>`;
    }
    html += "</tbody></table>";
    root.innerHTML = html;
    root.dataset.ready = "1";
  }

  function applyChartDefaults() {
    Chart.defaults.color = muted;
    Chart.defaults.borderColor = line;
    Chart.defaults.font.family = '"Inter", system-ui, sans-serif';
    Chart.defaults.font.size = 11;
  }

  function buildScaleCharts() {
    if (!ensureChartJs() || scaleBuilt) {
      return;
    }
    applyChartDefaults();
    const sc = scalePayload.charts.scaling;
    const scaleCanvas = el("mr-bench-scale-chart");
    if (scaleCanvas) {
      scaleChart = new Chart(scaleCanvas, {
        type: "line",
        data: {
          labels: sc.labels,
          datasets: [
            {
              label: "Sequential best (s)",
              data: sc.sequential_best,
              borderColor: accent,
              backgroundColor: "rgba(47,91,234,0.12)",
              tension: 0.25,
              fill: false,
              pointRadius: 4,
              pointHoverRadius: 5,
            },
            {
              label: "Distributed best (s)",
              data: sc.distributed_best,
              borderColor: teal,
              backgroundColor: "rgba(15,122,98,0.12)",
              tension: 0.25,
              fill: false,
              pointRadius: 4,
              pointHoverRadius: 5,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: {
            legend: { position: "bottom", labels: { boxWidth: 12, padding: 12 } },
            tooltip: {
              callbacks: {
                afterLabel(ctx) {
                  if (ctx.datasetIndex !== 1) {
                    return "";
                  }
                  const w = sc.distributed_workers[ctx.dataIndex];
                  return w != null ? `workers used: ${w}` : "";
                },
              },
            },
          },
          scales: {
            y: {
              title: { display: true, text: "seconds", color: muted },
              beginAtZero: true,
              grid: { color: "rgba(214,211,202,0.7)" },
              ticks: { color: muted },
            },
            x: {
              title: { display: true, text: "input size", color: muted },
              grid: { display: false },
              ticks: { color: muted },
            },
          },
        },
      });
    }
    scaleBuilt = true;
  }

  function buildDemoCharts() {
    if (!ensureChartJs() || demoBuilt) {
      return;
    }
    applyChartDefaults();
    const cases = demoPayload.cases;
    const labels = cases.map((c) => c.id);

    const timeCanvas = el("mr-demo-time-chart");
    if (timeCanvas) {
      demoTimeChart = new Chart(timeCanvas, {
        type: "bar",
        data: {
          labels,
          datasets: [
            {
              label: "Sequential (s)",
              data: cases.map((c) => c.sequential_s),
              backgroundColor: "rgba(47,91,234,0.78)",
            },
            {
              label: "Distributed (s)",
              data: cases.map((c) => c.distributed_s),
              backgroundColor: "rgba(15,122,98,0.78)",
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: {
            legend: { position: "bottom", labels: { boxWidth: 12, padding: 12 } },
          },
          scales: {
            y: {
              title: { display: true, text: "seconds", color: muted },
              beginAtZero: true,
              grid: { color: "rgba(214,211,202,0.7)" },
              ticks: { color: muted },
            },
            x: { grid: { display: false }, ticks: { color: muted } },
          },
        },
      });
    }

    const tpCanvas = el("mr-demo-tp-chart");
    if (tpCanvas) {
      demoTpChart = new Chart(tpCanvas, {
        type: "bar",
        data: {
          labels,
          datasets: [
            {
              label: "Sequential MB/s",
              data: cases.map((c) => c.sequential_mbs),
              backgroundColor: "rgba(47,91,234,0.78)",
            },
            {
              label: "Distributed MB/s",
              data: cases.map((c) => c.distributed_mbs),
              backgroundColor: "rgba(15,122,98,0.78)",
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: {
            legend: { position: "bottom", labels: { boxWidth: 12, padding: 12 } },
          },
          scales: {
            y: {
              title: { display: true, text: "MB/s", color: muted },
              beginAtZero: true,
              grid: { color: "rgba(214,211,202,0.7)" },
              ticks: { color: muted },
            },
            x: { grid: { display: false }, ticks: { color: muted } },
          },
        },
      });
    }

    demoBuilt = true;
  }

  function resizeCharts() {
    [scaleChart, demoTimeChart, demoTpChart].forEach((chart) => {
      if (chart) {
        chart.resize();
      }
    });
  }

  function onSlide(slide) {
    if (!slide) {
      return;
    }
    const id = slide.id || "";
    if (id === "mr-bench-scale-slide") {
      buildScaleMeta();
      buildScaleCharts();
      requestAnimationFrame(resizeCharts);
    }
    if (id === "mr-bench-workers-slide") {
      buildDemoMeta();
      buildDemoTable();
      buildDemoCharts();
      requestAnimationFrame(resizeCharts);
    }
  }

  function boot() {
    if (typeof Reveal === "undefined") {
      return;
    }
    Reveal.on("ready", (event) => onSlide(event.currentSlide));
    Reveal.on("slidechanged", (event) => onSlide(event.currentSlide));
    if (Reveal.isReady()) {
      onSlide(Reveal.getCurrentSlide());
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
