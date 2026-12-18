/* Apache-2.0. Synthetic cart arrangements. Slot outcomes never move. */
"use strict";
const Bench = (() => {
  const sizes = Object.freeze(
    Array.from({ length: 15 }, (_, i) => (i < 12 ? 15 : 14)),
  );
  const fixed = Object.freeze([6, 0, 0, 8, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0]);
  const start = Object.freeze([1, 2, 1, 1, 2, 1, 1, 2, 2, 2, 1, 1, 1, 2, 1]);
  const packed = Object.freeze([3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0]);
  const min = (i) => (fixed[i] ? 1 : 0);
  const canGive = (s, i) => i >= 0 && i < 15 && s[i] > min(i);
  const canTake = (s, i, j) =>
    i !== j && canGive(s, i) && s[j] < 3 && j >= 0 && j < 15;
  function transfer(s, i, j) {
    if (!canTake(s, i, j)) throw new RangeError("Move");
    const next = s.slice();
    next[i]--;
    next[j]++;
    return next;
  }
  function layout(s, i) {
    const slots = sizes[i];
    const order = Array.from(
      { length: slots },
      (_, j) => (((i + 1) * 3 + j * 11 + 1) % slots) + 1,
    );
    if (fixed[i]) order.unshift(order.splice(order.indexOf(fixed[i]), 1)[0]);
    const marked = order.slice(0, s[i]);
    return Array.from({ length: slots }, (_, j) =>
      fixed[i] === j + 1 ? "fail" : marked.includes(j + 1) ? "flag" : "pass",
    );
  }
  function toCSV(s) {
    let plan = "cart,slot\n",
      result = "cart,slot,ok,flag\n";
    for (let i = 0; i < sizes.length; i++) {
      layout(s, i).forEach((v, j) => {
        const key = "C" + String(i + 1).padStart(2, "0") + "," + (j + 1);
        plan += key + "\n";
        result +=
          key +
          "," +
          (v === "fail" ? 0 : 1) +
          "," +
          (v === "pass" ? 0 : 1) +
          "\n";
      });
    }
    return { plan, result };
  }
  function parse(fragment) {
    const hit = /^#c=([0-3]{15})$/.exec(fragment);
    if (!hit) return null;
    const counts = Array.from(hit[1], Number);
    return counts.reduce((s, v) => s + v, 0) === 21 &&
      counts.every((v, i) => v >= min(i))
      ? counts
      : null;
  }
  return {
    parse,
    sizes,
    fixed,
    start,
    packed,
    min,
    canGive,
    canTake,
    transfer,
    layout,
    toCSV,
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Bench;
