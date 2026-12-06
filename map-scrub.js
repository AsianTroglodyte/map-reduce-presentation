(function () {
  "use strict";

  const NUMBERS = [1, 2, 3, 4, 5];
  const STEP_LABELS = ["start", "item 1 of 5", "item 2 of 5", "item 3 of 5", "item 4 of 5", "item 5 of 5", "done"];

  const slider = document.getElementById("map-step-slider");
  const output = document.getElementById("map-step-output");
  const caption = document.getElementById("map-caption");
  const inputsElement = document.getElementById("map-inputs");
  const outputsElement = document.getElementById("map-outputs");
  if (!slider || !inputsElement || !outputsElement) {
    return;
  }

  const inputSlots = NUMBERS.map((value) => {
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

  const outputSlots = NUMBERS.map(() => {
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
    if (step <= NUMBERS.length) {
      const value = NUMBERS[step - 1];
      return `x = ${value} → square(${value}) = ${value * value}`;
    }
    return `Done: squared = [${NUMBERS.map((value) => value * value).join(", ")}]`;
  }

  // Step 0 is the start, steps 1-5 walk the items, step 6 is the summary.
  function render(step) {
    const activeIndex = step >= 1 && step <= NUMBERS.length ? step - 1 : -1;
    const doneCount = Math.min(step, NUMBERS.length);

    inputSlots.forEach((slot, index) => {
      slot.classList.toggle("is-active", index === activeIndex);
    });

    outputSlots.forEach((slot, index) => {
      const isDone = index < doneCount;
      slot.hidden = !isDone;
      slot.firstElementChild.textContent = String(NUMBERS[index] * NUMBERS[index]);
    });

    caption.textContent = captionFor(step);
    output.textContent = STEP_LABELS[step];
  }

  slider.addEventListener("input", () => render(Number(slider.value)));

  // Keep arrow keys on the slider so they scrub the steps instead of changing slides.
  slider.addEventListener("keydown", (event) => event.stopPropagation());

  render(Number(slider.value));
})();
