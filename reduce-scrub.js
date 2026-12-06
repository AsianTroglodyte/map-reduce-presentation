(function () {
  "use strict";

  const ITEMS = [1, 4, 9, 16, 25];
  const STEP_LABELS = ["start", "item 1 of 5", "item 2 of 5", "item 3 of 5", "item 4 of 5", "item 5 of 5", "done"];

  const slider = document.getElementById("reduce-step-slider");
  const output = document.getElementById("reduce-step-output");
  const caption = document.getElementById("reduce-caption");
  const inputsElement = document.getElementById("reduce-inputs");
  const outputsElement = document.getElementById("reduce-outputs");
  if (!slider || !inputsElement || !outputsElement) {
    return;
  }

  // Running totals after each item: [1, 5, 14, 30, 55].
  const runningTotals = [];
  ITEMS.reduce((total, value) => {
    const next = total + value;
    runningTotals.push(next);
    return next;
  }, 0);

  const inputSlots = ITEMS.map((value) => {
    const slot = document.createElement("div");
    slot.className = "cell-slot";

    const box = document.createElement("div");
    box.className = "box";
    box.textContent = String(value);

    const cursor = document.createElement("span");
    cursor.className = "cursor";

    slot.append(box, cursor);
    inputsElement.appendChild(slot);
    return slot;
  });

  const outputSlots = ITEMS.map(() => {
    const slot = document.createElement("div");
    slot.className = "cell-slot";
    slot.hidden = true;

    const box = document.createElement("div");
    box.className = "box box-result";

    slot.appendChild(box);
    outputsElement.appendChild(slot);
    return slot;
  });

  function captionFor(step) {
    if (step === 0) {
      return "Start";
    }
    if (step === 1) {
      return `acc = ${ITEMS[0]} (start with the first item)`;
    }
    if (step <= ITEMS.length) {
      return `acc = ${runningTotals[step - 2]} + ${ITEMS[step - 1]} = ${runningTotals[step - 1]}`;
    }
    return `Done: total = ${runningTotals[runningTotals.length - 1]}`;
  }

  // Step 0 is the start, steps 1-5 fold in each item, step 6 is the summary.
  function render(step) {
    const activeIndex = step >= 1 && step <= ITEMS.length ? step - 1 : -1;
    const doneCount = Math.min(step, ITEMS.length);

    inputSlots.forEach((slot, index) => {
      slot.classList.toggle("is-active", index === activeIndex);
    });

    outputSlots.forEach((slot, index) => {
      slot.hidden = index >= doneCount;
      slot.firstElementChild.textContent = String(runningTotals[index]);
    });

    caption.textContent = captionFor(step);
    output.textContent = STEP_LABELS[step];
  }

  slider.addEventListener("input", () => render(Number(slider.value)));

  // Keep arrow keys on the slider so they scrub the steps instead of changing slides.
  slider.addEventListener("keydown", (event) => event.stopPropagation());

  render(Number(slider.value));
})();
