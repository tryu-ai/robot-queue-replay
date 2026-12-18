#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const {
  audit,
  cartCSV,
  attentionCSV,
  decode,
  problem,
  LIMIT,
} = require("./manifest.js");
function read(path, role) {
  const s = fs.statSync(path);
  if (!s.isFile()) problem(role, "regular-file-only");
  if (s.size > LIMIT) problem(role, "size");
  return decode(fs.readFileSync(path), role);
}
function main(args) {
  const [plan, results, mode = "--summary"] = args;
  if (
    args.length < 2 ||
    args.length > 3 ||
    !["--summary", "--carts", "--review"].includes(mode)
  ) {
    console.error(
      "node check.cjs PLAN.csv RESULTS.csv [--summary | --carts | --review]",
    );
    return 2;
  }
  const report = audit(read(plan, "plan"), read(results, "results"));
  if (mode === "--carts") process.stdout.write(cartCSV(report));
  if (mode === "--review") process.stdout.write(attentionCSV(report));
  if (mode === "--summary") {
    const { n, tally, total } = report;
    console.log(
      JSON.stringify({ carts: n, groups: tally, slots: total }, null, 2),
    );
  }
  return report.n === report.tally.clear ? 0 : 1;
}
try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(e.isSheetError ? e.message : "Cannot read input files.");
  process.exitCode = 2;
}
