// SPDX-License-Identifier: Apache-2.0
"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
const A = require("../meter.js");
const { L, HEADER } = A;
const read = (name) => fs.readFileSync(path.join(__dirname, "..", "data", name), "utf8");
const csv = (name) => {
  const [head, ...rows] = read(name)
    .trim()
    .split("\n")
    .map((line) => line.split(","));
  return rows.map((row) => Object.fromEntries(head.map((k, i) => [k, row[i]])));
};
const groups = {};
for (const k of csv("requests.csv"))
  (groups[k.shift] ??= []).push([+k.release_ms, +k.finish_ms, +k.ok, +k.operation_ms]);

test("Two endpoints, all shifts, all 30 rates, full agreement with the two replays", () => {
  const review = JSON.parse(read("review.json")).starts;
  for (const final of ["job", "operation"]) {
    const meters = [];
    for (const s of csv("shifts-" + final + ".csv")) {
      const series = groups[s.shift].map(([a, t, v, b]) => [a, final === "job" ? t : b, v]);
      const x = A.measure(A.parse(A.csv(series), 8), 8);
      meters.push(x);
      assert.equal(x.min, +s.min_rolling);
      assert.equal(x.grid, +s.min_rolling_grid);
      assert.equal(x.at, +s.worst_from_ms);
      assert.equal(x.minFixed, +s.min_fixed);
      assert.equal(x.day.count, +s.delivered);
      assert.equal(x.day.left, +s.unfinished);
      assert.equal(x.day.failed, +s.failed);
      assert.equal(
        x.fixed.reduce((n, w) => n + w.count, 0),
        x.day.count,
      );
      for (const k of csv("hours-" + final + ".csv").filter((k) => k.shift === s.shift)) {
        const r = x.windowAt(+k.start_ms);
        assert.deepEqual(
          [r.stock, r.arrivals, r.available, r.count, r.failed, r.left],
          [k.open_in, k.releases, k.available, k.successes, k.failures, k.open_out].map(Number),
        );
      }
      if (final === "job") {
        const h = review[s.shift];
        assert.equal(x.target(12).low, h.under_ms);
        const hist = {};
        for (const r of x.spans)
          if (r.to > r.from) hist[r.count] = (hist[r.count] || 0) + r.to - r.from;
        assert.deepEqual(hist, h.hist);
      }
    }
    assert.equal(meters.length, 9);
    for (const k of csv("targets-" + final + ".csv")) {
      const passes = meters.map((p) => p.target(+k.q));
      for (const [src, key] of [
        ["mean", "mean_pass"],
        ["blocks", "fixed_pass"],
        ["rolling", "rolling_pass"],
        ["misses", "fixed_under"],
        ["underfed", "fixed_supply_insufficient"],
        ["short", "missing"],
        ["bound", "supply_bound"],
      ]) {
        assert.equal(
          passes.reduce((n, x) => n + Number(x[src]), 0),
          +k[key],
        );
      }
    }
  }
});
test("One checklist per minute misses the 5.64 second band", () => {
  const r = A.measure(groups["2026_07_30_morning"], 8);
  assert.equal(r.min, 0);
  assert.equal(r.grid, 1);
  assert.equal(r.target(1).low, 5640);
  assert.equal(r.at, 819170);
  for (const [t, v] of [
    [780000, 1],
    [819169, 1],
    [819170, 0],
    [824809, 0],
    [824810, 1],
    [840000, 1],
  ])
    assert.equal(r.windowAt(t).count, v);
  assert.deepEqual(r.windowAt(819170), {
    s: 819170,
    e: 4419170,
    stock: 0,
    arrivals: 14,
    available: 14,
    count: 0,
    failed: 1,
    left: 13,
  });
});
test("No capacity claim when a shift had too few releases", () => {
  const r = A.measure(
    [
      [-200, 2, 1],
      [0, 4, 1],
      [1, 7, 0],
      [100, null, null],
      [200, 2 * L + 33, 1],
    ],
    2,
  );
  assert.equal(r.day.count, 2);
  assert.equal(r.day.failed, 1);
  assert.equal(r.day.left, 2);
  assert.equal(r.day.stock, 2);
  assert.equal(r.target(6).bound, 1 + 4);
  assert.equal(r.target(6).short, 10);
  assert.equal(r.target(6).underfed, 2);
  assert.equal(r.open, 1);
  assert.equal(r.later, 1);
  assert.deepEqual(
    r.fixed.map((w) => w.available),
    [5, 2],
  );
});
test("Final singleton belongs to the decision even with zero time share", () => {
  const x = A.measure([[0, L, 1]], 2);
  assert.equal(x.gridAt, L);
  assert.equal(x.min, 0);
  assert.equal(x.target(1).low, 0);
  assert.equal(x.target(1).rolling, false);
  assert.equal(x.target(1).first, L);
  const y = A.measure([[0, L, 1]], 1);
  assert.equal(y.day.count, 1);
  assert.equal(y.min, 1);
  assert.equal(y.target(1).duration, 0);
});
test("Left edge excluded, right edge included, ties and pending jobs conserved", () => {
  const list = [
    [-500, L, 1],
    [0, L, 1],
    [200, L, 0],
    [L, L, 1],
    [L, 2 * L, 1],
    [L, 2 * L + 1, 1],
    [L, null, null],
  ];
  const p = A.measure(list, 2);
  assert.deepEqual(p.fixed[0], {
    s: 0,
    e: L,
    stock: 2,
    arrivals: 5,
    available: 7,
    count: 3,
    failed: 1,
    left: 3,
  });
  assert.deepEqual(p.fixed[1], {
    s: L,
    e: 2 * L,
    stock: 3,
    arrivals: 0,
    available: 3,
    count: 1,
    failed: 0,
    left: 2,
  });
  assert.equal(p.min, 1);
  assert.equal(p.at, L);
  for (const t of [0, 1, 10, L - 1, L]) {
    const r = p.windowAt(t);
    assert.equal(r.available, r.count + r.failed + r.left);
  }
});
test("Brute force every millisecond, including the endpoint", () => {
  const list = [
    [0, 32463, 1],
    [100, 2000000, 1],
    [500, 3632477, 1],
    [3000000, 6655666, 1],
    [3, 7123000, 1],
  ];
  const x = A.measure(list, 2);
  let lowest = Infinity,
    at = 0,
    miss = 0;
  for (let s = 0; s <= L; s++) {
    let n = 0;
    for (const row of list) if (s < row[1] && row[1] <= s + L) n++;
    if (n < lowest) {
      lowest = n;
      at = s;
    }
    if (s < L && n < 2) miss++;
  }
  assert.deepEqual([x.min, x.at, x.target(2).low], [lowest, at, miss]);
});
test("100 generated shifts against an exhaustive count on the timestamps' native grid", () => {
  let seed = 202612;
  function u(n) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed % n;
  }
  for (let i = 0; i < 100; i++) {
    const list = [];
    for (let n = 2 + u(30); n > 0; n--) {
      const a = u(7201) - 300,
        b = Math.max(a + u(1801), 1);
      list.push(u(13) === 2 ? [a * 1000, null, null] : [a * 1000, b * 1000, u(5) ? 1 : 0]);
    }
    const r = A.measure(list, 2);
    let low = Infinity,
      at = 0,
      ms = 0;
    const q = u(6) + 1;
    for (let s = 0; s <= L; s += 1000) {
      let yes = 0,
        no = 0,
        carry = 0,
        left = 0,
        incoming = 0;
      for (const [a, t, v] of list) {
        if (a <= s && (t === null || t > s)) carry++;
        if (a > s && a <= s + L) incoming++;
        if (t !== null && t > s && t <= s + L) v ? yes++ : no++;
        if (a <= s + L && (t === null || t > s + L)) left++;
      }
      if (yes < low) {
        low = yes;
        at = s;
      }
      if (yes < q && s !== L) ms += 1000;
      const w = r.windowAt(s);
      if (
        w.count !== yes ||
        w.failed !== no ||
        w.stock !== carry ||
        w.left !== left ||
        w.arrivals !== incoming
      )
        assert.fail("count");
    }
    assert.deepEqual([low, at, ms], [r.min, r.at, r.target(q).low]);
  }
});
test("Seconds CSV, unknowns fail closed, explicit carry and open allowed", () => {
  const list = [
    [-125000, null, null],
    [99, L, 0],
    [34, 857, 1],
    [0, 1, 1],
  ];
  assert.deepEqual(A.parse("\uFEFF" + A.csv(list).replace(/\n/g, "\r\n"), 1), list);
  for (const raw of [
    "",
    "1,2,02",
    "0,,1",
    "0,0,1",
    "10,9.9,1",
    "0,100,",
    "0,10,open",
    "0,10,1,2",
    "0,,unknown",
    "0.0005,12,1",
    "12,+2,1",
    "=2,2,1",
    "3e1,70,1",
    "0,01,1",
    "NaN,3,1",
    "2,10, 1",
    "\\n",
    "9000,10000,1",
    "-604801,1,1",
    "5,608401,1",
    "'name',6,1",
  ]) {
    assert.throws(() => A.parse(HEADER + "\n" + raw, 1));
  }
  assert.throws(() => A.parse(HEADER + "\n" + "1,2,1\n".repeat(A.MAX + 1), 8));
  assert.throws(() => A.parse("name," + A.csv(list), 1));
  for (const q of [Infinity, NaN, -1, 0, 1.1, A.MAX + 1])
    assert.throws(() => A.measure(list, 1).target(q));
});
test("50,000 rows fit the stated limit", () => {
  const a = Array.from({ length: A.MAX }, (_, j) => [0, 1 + j * 1300, 1]);
  const r = A.measure(A.parse(A.csv(a), 24), 24);
  assert.equal(r.day.count, A.MAX);
  assert.equal(r.target(2).rolling, false);
});
