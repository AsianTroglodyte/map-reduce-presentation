(() => {
  const SLOT_COUNT = 3;
  const FLIGHT_MS = 560;
  const STAGGER_MS = 70;

  const KEYS = [
    { id: "apple", label: "apple", cls: "key-apple", count: 3 },
    { id: "is", label: "is", cls: "key-is", count: 2 },
    { id: "red", label: "red", cls: "key-red", count: 2 },
  ];

  const HASH_SETS = {
    distinct: { apple: 17, is: 16, red: 15 },
    collision: { apple: 17, is: 16, red: 14 },
  };

  const slide = document.getElementById("mr-shuffle-slide");
  const noteEl = document.getElementById("mr-shuffle-note");
  const formulaEl = document.getElementById("mr-shuffle-formula");
  const modHeadEl = document.getElementById("mr-shuffle-mod-head");
  const tbodyEl = document.getElementById("mr-shuffle-tbody");
  const reducersEl = document.getElementById("mr-shuffle-reducers");
  const mapsEl = document.getElementById("mr-shuffle-maps");
  const diagramEl = document.querySelector(".mr-shuffle");
  const rInput = document.getElementById("mr-shuffle-r");
  const rOut = document.getElementById("mr-shuffle-r-out");
  const button = document.getElementById("mr-shuffle-btn");
  const status = document.getElementById("mr-shuffle-status");
  const hashInputs = document.querySelectorAll('input[name="mr-shuffle-hash"]');
  const tableRows = tbodyEl ? [...tbodyEl.querySelectorAll("tr")] : [];
  const reducerSlots = reducersEl
    ? [...reducersEl.querySelectorAll("[data-reducer]")].sort(
        (a, b) => Number(a.dataset.reducer) - Number(b.dataset.reducer)
      )
    : [];

  if (!slide || !tbodyEl || !reducersEl || !rInput || tableRows.length !== KEYS.length) {
    return;
  }

  let timeoutIds = [];
  let running = false;
  let runToken = 0;
  let filled = true;

  function currentHashSet() {
    const picked = document.querySelector('input[name="mr-shuffle-hash"]:checked');
    return HASH_SETS[picked?.value === "collision" ? "collision" : "distinct"];
  }

  function hashMode() {
    return document.querySelector('input[name="mr-shuffle-hash"]:checked')?.value || "distinct";
  }

  function noteFor(r, mode) {
    if (r === 1) {
      return "R = 1: every key shares one reduce task. Reduce still runs once per key.";
    }
    if (mode === "collision" && r === 3) {
      return "One collision: apple and red both land in R2. Still separate reduce calls.";
    }
    if (r === 2) {
      return "R = 2: fewer reducers, so some different keys share a task.";
    }
    return "Happy path: each key lands alone in its own reduce task.";
  }

  function partitionsFor(r) {
    const hashes = currentHashSet();
    return KEYS.map((key) => {
      const hash = hashes[key.id];
      return { ...key, hash, part: hash % r };
    });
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

  function paintTable(partitions, r) {
    rOut.textContent = String(r);
    if (formulaEl) {
      formulaEl.innerHTML = `<code>hash(k) mod ${r}</code>`;
    }
    if (modHeadEl) {
      modHeadEl.textContent = `mod ${r}`;
    }
    if (noteEl) {
      noteEl.textContent = noteFor(r, hashMode());
    }

    partitions.forEach((row, index) => {
      const cells = tableRows[index].querySelectorAll("td");
      cells[0].textContent = row.label;
      cells[1].textContent = String(row.hash);
      cells[2].textContent = String(row.part);
      cells[3].textContent = `R${row.part}`;
      tableRows[index].className = row.cls;
    });

    if (diagramEl) {
      const summary = partitions.map((row) => `${row.label}→R${row.part}`).join(", ");
      diagramEl.setAttribute(
        "aria-label",
        `Map workers emit intermediate pairs. With R=${r}, partitions are ${summary}.`
      );
    }
  }

  function bucketsFrom(partitions) {
    const buckets = Array.from({ length: SLOT_COUNT }, () => []);
    for (const row of partitions) {
      for (let i = 0; i < row.count; i += 1) {
        buckets[row.part].push(row);
      }
    }
    return buckets;
  }

  function paintReducers(partitions, r, { empty = false } = {}) {
    const buckets = bucketsFrom(partitions);

    reducerSlots.forEach((slot, idx) => {
      const active = idx < r;
      const out = slot.querySelector("[data-bucket]");
      slot.classList.toggle("is-unused", !active);
      slot.classList.remove("is-target");

      if (!out) {
        return;
      }

      if (!active) {
        out.innerHTML = `<span class="mr-shuffle-empty">unused</span>`;
        return;
      }

      if (empty) {
        out.innerHTML = `<span class="mr-shuffle-empty">waiting</span>`;
        return;
      }

      const items = buckets[idx];
      if (items.length === 0) {
        out.innerHTML = `<span class="mr-shuffle-empty">empty</span>`;
        return;
      }

      out.innerHTML = items
        .map((item) => `<span class="kv ${item.cls}">${item.label}: 1</span>`)
        .join("");
    });
  }

  function render({ emptyBuckets = !filled } = {}) {
    const r = Number(rInput.value);
    const partitions = partitionsFor(r);
    paintTable(partitions, r);
    paintReducers(partitions, r, { empty: emptyBuckets });
  }

  function clearFlyers() {
    document.querySelectorAll(".mr-shuffle-flyer").forEach((el) => el.remove());
    if (mapsEl) {
      mapsEl.querySelectorAll(".kv.is-flying").forEach((el) => el.classList.remove("is-flying"));
    }
  }

  function flyPair(fromEl, toEl) {
    return new Promise((resolve) => {
      const from = fromEl.getBoundingClientRect();
      const to = toEl.getBoundingClientRect();
      const flyer = document.createElement("span");
      flyer.className = `mr-shuffle-flyer ${fromEl.className}`;
      flyer.textContent = fromEl.textContent;
      flyer.style.left = `${from.left}px`;
      flyer.style.top = `${from.top}px`;
      document.body.appendChild(flyer);
      fromEl.classList.add("is-flying");

      flyer.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      flyer.style.transform = `translate(${dx}px, ${dy}px)`;
      flyer.style.opacity = "0.95";

      const fadeId = setTimeout(() => {
        flyer.style.opacity = "0";
        const doneId = setTimeout(() => {
          flyer.remove();
          fromEl.classList.remove("is-flying");
          resolve();
        }, 120);
        timeoutIds.push(doneId);
      }, FLIGHT_MS);
      timeoutIds.push(fadeId);
    });
  }

  async function runShuffle() {
    if (running) {
      return;
    }
    running = true;
    const token = ++runToken;
    button.disabled = true;
    button.textContent = "Shuffling…";
    status.textContent = "RPC pull";

    const r = Number(rInput.value);
    const partitions = partitionsFor(r);
    const partByKey = Object.fromEntries(partitions.map((row) => [row.id, row.part]));

    clearFlyers();
    filled = false;
    paintTable(partitions, r);
    paintReducers(partitions, r, { empty: true });

    const sources = mapsEl ? [...mapsEl.querySelectorAll(".kv[data-key]")] : [];
    await Promise.all(
      sources.map(async (source, index) => {
        await wait(index * STAGGER_MS);
        if (token !== runToken) {
          return;
        }
        const key = source.dataset.key;
        const part = partByKey[key];
        const target = reducerSlots[part];
        if (!target) {
          return;
        }
        target.classList.add("is-target");
        const bucket = target.querySelector("[data-bucket]");
        await flyPair(source, bucket || target);
      })
    );

    if (token !== runToken) {
      return;
    }

    filled = true;
    paintReducers(partitions, r, { empty: false });
    reducerSlots.forEach((slot) => slot.classList.remove("is-target"));
    status.textContent = "sorted";
    button.disabled = false;
    button.textContent = "Shuffle";
    running = false;
    await wait(700);
    if (token === runToken) {
      status.textContent = "ready";
    }
  }

  function onConfigChange() {
    clearTimeouts();
    clearFlyers();
    runToken += 1;
    running = false;
    filled = true;
    if (button) {
      button.disabled = false;
      button.textContent = "Shuffle";
    }
    if (status) {
      status.textContent = "ready";
    }
    render({ emptyBuckets: false });
  }

  rInput.addEventListener("input", onConfigChange);
  hashInputs.forEach((input) => input.addEventListener("change", onConfigChange));
  if (button) {
    button.addEventListener("click", () => {
      runShuffle();
    });
  }

  render({ emptyBuckets: false });
})();
