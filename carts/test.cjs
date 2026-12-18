"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const M = require("./manifest.js"),
  B = require("./bench.js");
const example = (n) =>
  readFileSync(path.join(__dirname, "examples", n + ".csv"), "utf8");
const pl = "cart,slot\n",
  rs = "cart,slot,ok,flag\n";
const pair = pl + "A,1\nA,2\nB,1\n";
const fixture = rs + "A,1,1,0\nB,1,1,0\n";
function refuses(p, r, code, loc) {
  assert.throws(
    () => M.audit(p, r),
    (e) => e.isSheetError && e.code === code && (!loc || e.line === loc),
  );
}
test("Two reference arrangements use the same keys, sizes and misses", () => {
  for (const [caseName, state, k] of [
    ["spread", B.start, 0],
    ["together", B.packed, 8],
  ]) {
    const { plan, result } = B.toCSV(state);
    assert.equal(plan, example("plan"));
    assert.equal(result, example(caseName));
    const report = M.audit(plan, result);
    const g = report.tally,
      r = report.total;
    assert.deepEqual(
      [r.passed, r.failed, r.flagged, r.flaggedPass, r.clear, r.slots],
      [219, 3, 21, 18, 201, 222],
    );
    assert.deepEqual(
      [g.allPassed, g.clear, g.bad, g.unknown, g.passedWithFlags],
      [12, k, 15 - k, 0, 12 - k],
    );
  }
});
test("Same score, a missing line changes the answer", () => {
  const r = M.audit(example("plan"), example("gap"));
  assert.deepEqual([r.tally.clear, r.tally.bad, r.tally.unknown], [7, 7, 1]);
  assert.equal(r.exceptions.at(-1).cart, "C15");
  assert.equal(r.exceptions.at(-1).slot, "14");
  assert.equal(r.exceptions.at(-1).recorded, false);
  assert.ok(M.attentionCSV(r).includes("C15,14,?,?,false,unknown"));
  assert.ok(M.cartCSV(r).includes("C15,14,13,0,0,0,1,1,13,0,1,unknown"));
});
test("Entire carts may be missing from results", () => {
  const r = M.audit(pair, rs + "A,2,1,0\nA,1,1,0\n");
  assert.deepEqual(
    r.byCart.map((v) => v.status),
    ["clear", "unknown"],
  );
  assert.equal(M.audit(pair, rs).total.absent, 3);
});
test("An explicit failure dominates other unknown rows", () => {
  const r = M.audit(pair, rs + "A,1,0,\nB,1,?,1\n");
  assert.deepEqual(
    [r.tally.bad, r.tally.unknown, r.tally.incomplete],
    [2, 0, 2],
  );
  assert.deepEqual(
    [r.total.unknown, r.total.uncertain, r.total.absent],
    [1, 3, 1],
  );
});
test("All binary and missing combinations", () => {
  for (const a of ["1", "0", "?", ""])
    for (const b of ["1", "0", "?", ""]) {
      const r = M.audit(pl + "X,1", rs + "X,1," + a + "," + b);
      const tag =
        a === "0" || b === "1"
          ? "bad"
          : a === "1" && b === "0"
            ? "clear"
            : "unknown";
      assert.equal(r.tally[tag], 1);
      assert.equal(r.total.seen, 1);
      assert.equal(r.total.absent, 0);
      assert.equal(
        r.total.uncertain,
        +((a !== "0" && a !== "1") || (b !== "0" && b !== "1")),
      );
    }
});
test("Quoted UTF-8 IDs, leading zeroes, LF, CRLF, CR, BOM and order", () => {
  const p = '\ufeff"cart","slot"\r"蓝","01"\r蓝,1\rA_01,01';
  const r = M.audit(
    p,
    'cart,slot,ok,flag\r\n蓝,1,1,0\r\nA_01,01,0,1\r\n"蓝",01,"1","0"\r\n',
  );
  assert.equal(r.n, 2);
  assert.equal(r.total.passed, 2);
  assert.equal(r.byCart[0].status, "clear");
});
test("Reject ambiguous rows, case-sensitive keys and missing flags", () => {
  refuses(pair + "A,2\n", fixture, "duplicate", 5);
  refuses(pair, fixture + "A,1,1,0", "duplicate", 4);
  refuses(pair, fixture + "a,1,1,0", "outside", 4);
  refuses(pair, fixture + "A,01,1,0", "outside", 4);
  refuses(pair, fixture + "A,2,1", "width", 4);
  refuses(pair, fixture + "A,2,yes,0", "value", 4);
  refuses(pair, fixture + "A,2,1,false", "value", 4);
  refuses(pair, fixture + "A,2,1, 0", "value", 4);
  refuses(pair, "cart,slot,flag,ok\nA,2,0,1", "header", 1);
  refuses(pl, rs, "noPlan");
  refuses("", rs, "header");
  refuses(pair + "A,B\n\n", fixture, "width", 6);
});
test("Keep identifiers and downloads literal", () => {
  for (const s of [
    "+23",
    "@foo",
    "-90",
    "=1",
    'B"',
    "<x>",
    "　",
    "а b",
    "1\t+1",
    "B\u0000",
    "Å".repeat(65),
    "A ",
    " A",
    "＝1",
  ]) {
    refuses(pl + s + ",1", rs, "id", 2);
    refuses(pl + "A," + s, rs, "id", 2);
  }
  const proto = M.audit(
    pl + "constructor,prototype\n",
    rs + "constructor,prototype,1,0",
  );
  assert.equal(proto.tally.clear, 1);
  assert.throws(() => M.cartCSV({ byCart: [{ cart: "=1" }] }));
});
test("Reject malformed encoding and bound the input", () => {
  assert.throws(
    () => M.decode(new Uint8Array([0xff]), "plan"),
    (e) => e.code === "encoding",
  );
  assert.throws(
    () => M.decode(new Uint8Array(1 + M.LIMIT), "results"),
    (e) => e.code === "size",
  );
  refuses(pl + "a,1\n".repeat(100001), rs, "size");
  refuses(pl + "蓝".repeat(3000000), rs, "size");
});
test("At the row limit, all planned items count", () => {
  const p = Array.from({ length: 100000 }, (_, i) => "a," + i).join("\n");
  assert.equal(M.audit(pl + p + "\n", rs).total.unknown, 100000);
});
test("Pinned cells cannot be moved. Cap, conservation and deterministic fallback", () => {
  let s = B.start;
  assert.throws(() => B.transfer(s, 0, 1));
  assert.throws(() => B.transfer(s, 1, 1));
  assert.throws(() => B.transfer(B.packed, 0, 1));
  assert.throws(() => B.transfer(s, 8, 16));
  s = B.transfer(s, 2, 0);
  assert.equal(s.filter((x) => x === 0).length, 1);
  let seed = 711;
  function step() {
    seed = (seed * 16807) % 2147483647;
    return seed % 15;
  }
  for (let t = 0; t < 2000; t++) {
    const i = step(),
      j = step();
    if (B.canTake(s, i, j)) s = B.transfer(s, i, j);
    assert.equal(
      s.reduce((a, b) => a + b),
      21,
    );
    assert.ok(s.every((n, i) => n <= 3 && n >= B.min(i)));
    if (t % 11 === 0) {
      const { plan, result } = B.toCSV(s);
      const r = M.audit(plan, result);
      assert.equal(r.total.passed, 219);
      assert.equal(r.total.flagged, 21);
      assert.equal(r.tally.clear, s.filter((x) => !x).length);
      assert.equal(r.tally.allPassed, 12);
    }
  }
});
test("Whole-session counterexample for the conditional prior period", () => {
  const r = M.audit(example("previous-plan"), example("previous"));
  assert.deepEqual(
    [r.n, r.total.slots, r.total.passed, r.total.flagged, r.tally.clear],
    [14, 191, 178, 38, 1],
  );
});
test("CLI defaults to aggregates and distinguishes validation from an unclean cart", () => {
  const run = (...args) =>
    spawnSync(process.execPath, ["check.cjs", ...args], {
      cwd: __dirname,
      encoding: "utf-8",
    });
  const p = "examples/plan.csv",
    r = "examples/gap.csv";
  const a = run(p, r);
  assert.equal(a.status, 1);
  assert.equal(JSON.parse(a.stdout).groups.unknown, 1);
  assert.ok(!a.stdout.includes("C15"));
  assert.equal(run(r, p).status, 2);
  assert.equal(run().status, 2);
  assert.equal(
    run(p, r, "--review").stdout,
    M.attentionCSV(M.audit(example("plan"), example("gap"))),
  );
  assert.equal(
    run(p, r, "--carts").stdout,
    M.cartCSV(M.audit(example("plan"), example("gap"))),
  );
  assert.equal(run(p, r, "--bogus").status, 2);
});
test("Only validated toy counts can be shared", () => {
  assert.deepEqual(B.parse("#c=" + B.start.join("")), B.start);
  assert.deepEqual(B.parse("#c=" + B.packed.join("")), B.packed);
  for (const s of [
    "#c=123",
    "?plan=000",
    "#c=3333333000000000",
    "#c=033333330000000",
    "#c=333333200000000",
    "#c=433333200000000",
    "#c=333333300000000&share=abc",
  ]) {
    assert.equal(B.parse(s), null);
  }
});
