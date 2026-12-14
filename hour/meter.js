// SPDX-License-Identifier: Apache-2.0
// Use integer milliseconds. A completion on the left edge belongs to the
// preceding interval, and a completion on the right edge counts in this one.
"use strict";
const HourMeter = (() => {
  const L = 3600000,
    M = 60000,
    MAX = 50000;
  const HEADER = "release_s,close_s,result";
  function invalid(code, line = 0) {
    throw Object.assign(new Error(code), { code, line });
  }
  const bounded = (x, a, b) => Number.isSafeInteger(x) && x >= a && x <= b;
  function millis(s, line) {
    if (!/^-?(?:0|[1-9]\d{0,6})(?:\.\d{1,3})?$/.test(s)) invalid("time", line);
    const [whole, part = ""] = s.replace(/^-/, "").split(".");
    return (s.startsWith("-") ? -1 : 1) * (Number(whole) * 1000 + Number(part.padEnd(3, "0")));
  }
  function parse(text, hours) {
    if (!bounded(hours, 1, 24)) invalid("hours");
    if (typeof text !== "string" || text.length > 4 * 1024 * 1024) invalid("limit");
    const parts = text
      .replace(/^\uFEFF/, "")
      .replace(/\r\n/g, "\n")
      .split("\n");
    if (parts.at(-1) === "") parts.pop();
    if (parts.length > MAX + 1) invalid("limit");
    if (parts[0] !== HEADER) invalid("header");
    if (parts.length < 2) invalid("empty");
    return parts.slice(1).map((row, i) => {
      const k = i + 2;
      const fields = row.split(",");
      if (fields.length !== 3) invalid("columns", k);
      const [a, b, v] = fields;
      if (!["0", "1", "open"].includes(v)) invalid("result", k);
      const release = millis(a, k);
      if (!bounded(release, -7 * 24 * L, hours * L)) invalid("release", k);
      if (v === "open") {
        if (b !== "") invalid("open", k);
        return [release, null, null];
      }
      const close = millis(b, k);
      if (!bounded(close, 1, hours * L + 7 * 24 * L) || close < release) invalid("order", k);
      return [release, close, Number(v)];
    });
  }
  function sec(ms) {
    return (ms < 0 ? "-" : "") + (Math.abs(ms) / 1000).toFixed(3);
  }
  function csv(rows) {
    return (
      [
        HEADER,
        ...rows.map(([r, t, v]) =>
          [sec(r), t === null ? "" : sec(t), t === null ? "open" : v].join(","),
        ),
      ].join("\n") + "\n"
    );
  }
  const ascending = (a, b) => a - b;
  function through(a, t) {
    let lo = 0,
      hi = a.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (a[mid] <= t) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  function measure(rows, hours) {
    if (!bounded(hours, 1, 24)) invalid("hours");
    if (!Array.isArray(rows) || !rows.length || rows.length > MAX) invalid("count");
    const horizon = hours * L,
      last = horizon - L;
    const starts = [],
      ends = [],
      success = [];
    let later = 0,
      open = 0;
    for (const [a, b, v] of rows) {
      if (!bounded(a, -7 * 24 * L, horizon)) invalid("release");
      starts.push(a);
      if (b === null && v === null) {
        open++;
        continue;
      }
      if (!bounded(b, 1, horizon + 7 * 24 * L) || b < a || ![0, 1].includes(v)) invalid("order");
      if (b > horizon) later++;
      ends.push(b);
      if (v === 1) success.push(b);
    }
    for (const series of [starts, ends, success]) series.sort(ascending);
    function windowAt(s, e = s + L) {
      if (!bounded(s, 0, last) || !bounded(e, s + 1, horizon)) invalid("window");
      const in0 = through(starts, s),
        in1 = through(starts, e);
      const out0 = through(ends, s),
        out1 = through(ends, e);
      const count = through(success, e) - through(success, s);
      return {
        s,
        e,
        stock: in0 - out0,
        arrivals: in1 - in0,
        available: in1 - out0,
        count,
        failed: out1 - out0 - count,
        left: in1 - out1,
      };
    }
    const fixed = Array.from({ length: hours }, (_, i) => windowAt(i * L));
    const day = windowAt(0, horizon);
    const minFixed = Math.min(...fixed.map((v) => v.count));
    let grid = Infinity,
      gridAt = 0;
    for (let p = 0; p <= last; p += M) {
      const n = windowAt(p).count;
      if (n < grid) {
        grid = n;
        gridAt = p;
      }
    }
    // A job that succeeds at t appears for start times in [t - L, t).
    // The final legal start is a point. It can set the minimum while adding
    // zero duration to the histogram. Keep it in the pass/fail calculation.
    const edges = new Set([0, last]);
    for (const t of success) {
      if (t <= last) edges.add(t);
      if (t >= L && t <= horizon) edges.add(t - L);
    }
    const sorted = Array.from(edges).sort(ascending);
    const spans = [];
    let min = Infinity,
      at = 0;
    for (let i = 0; i < sorted.length; i++) {
      const s = sorted[i],
        e = sorted[i + 1] ?? last;
      const count = through(success, s + L) - through(success, s);
      if (count < min) {
        min = count;
        at = s;
      }
      const before = spans.at(-1);
      if (before && before.count === count) before.to = e;
      else spans.push({ from: s, to: e, count });
    }
    function target(q) {
      if (!bounded(q, 1, MAX)) invalid("target");
      const mean = day.count >= hours * q,
        blocks = minFixed >= q,
        rolling = min >= q;
      const misses = fixed.filter((r) => r.count < q);
      let low = 0,
        first = null;
      for (const r of spans)
        if (r.count < q) {
          if (first === null) first = r.from;
          low += r.to - r.from;
        }
      return {
        q,
        mean,
        blocks,
        rolling,
        first,
        low,
        duration: last,
        misses: misses.length,
        short: misses.reduce((n, r) => n + q - r.count, 0),
        bound: misses.reduce((n, r) => n + Math.max(0, q - r.available), 0),
        underfed: misses.filter((r) => r.available < q).length,
      };
    }
    return {
      hours,
      horizon,
      last,
      day,
      minFixed,
      fixed,
      spans,
      min,
      at,
      grid,
      gridAt,
      later,
      open,
      windowAt,
      target,
    };
  }
  return { parse, measure, csv, sec, L, M, HEADER, MAX };
})();
if (typeof module !== "undefined" && module.exports) module.exports = HourMeter;
