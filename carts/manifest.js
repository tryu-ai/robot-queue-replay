/* Apache-2.0. All inputs are strings. Shared by the offline page and the CLI. */
"use strict";
const Manifest = (() => {
  const LIMIT = 8 * 1024 * 1024;
  const ROW_LIMIT = 100000;
  const id = /^[\p{L}0-9][\p{L}0-9._:-]{0,63}$/u;
  const valid = new Set(["0", "1", "?", ""]);
  function problem(file, code, line = 0) {
    const e = new Error([file, code, line || ""].join(" ").trim());
    e.file = file;
    e.code = code;
    e.line = line;
    e.isSheetError = true;
    throw e;
  }
  function decode(bytes, kind) {
    if (bytes.byteLength > LIMIT) problem(kind, "size");
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      problem(kind, "encoding");
    }
  }
  function records(text, kind, header, onRow) {
    if (typeof text !== "string") problem(kind, "encoding");
    if (
      text.length > LIMIT ||
      new TextEncoder().encode(text).byteLength > LIMIT
    )
      problem(kind, "size");
    const lines = text.replace(/^\uFEFF/, "").split(/\r\n?|\n/, ROW_LIMIT + 3);
    if (lines.at(-1) === "") lines.pop();
    if (lines.length > ROW_LIMIT + 1) problem(kind, "size");
    const labels = header.split(",");
    // Restricted CSV: no embedded delimiters, multi-line values, or escapes.
    // Never trim or translate identifiers. Only a complete pair of enclosing
    // quotes around a single field is accepted.
    function cols(line, n) {
      if (line.length > 180) problem(kind, "width", n);
      const cells = line.split(",");
      if (cells.length !== labels.length) problem(kind, "width", n);
      return cells.map((v) =>
        v.length >= 2 && v.startsWith('"') && v.endsWith('"')
          ? v.slice(1, -1)
          : v,
      );
    }
    if (!lines[0] || cols(lines[0], 1).join(",") !== header)
      problem(kind, "header", 1);
    for (let i = 1; i < lines.length; i++) {
      const t = cols(lines[i], i + 1);
      if (!id.test(t[0]) || !id.test(t[1])) problem(kind, "id", i + 1);
      onRow(t, i + 1);
    }
  }
  function fresh() {
    return {
      slots: 0,
      seen: 0,
      passed: 0,
      failed: 0,
      flagged: 0,
      flaggedPass: 0,
      unflagged: 0,
      clear: 0,
      bad: 0,
      unknown: 0,
      absent: 0,
      uncertain: 0,
    };
  }
  function audit(plan, outcomes) {
    const carts = new Map();
    records(plan, "plan", "cart,slot", ([cart, slot], row) => {
      if (!carts.has(cart)) carts.set(cart, new Map());
      const part = carts.get(cart);
      if (part.has(slot)) problem("plan", "duplicate", row);
      part.set(slot, null);
    });
    if (!carts.size) problem("plan", "noPlan");
    records(
      outcomes,
      "results",
      "cart,slot,ok,flag",
      ([cart, slot, ok, flag], row) => {
        if (!valid.has(ok) || !valid.has(flag))
          problem("results", "value", row);
        const items = carts.get(cart);
        if (!items?.has(slot)) problem("results", "outside", row);
        if (items.get(slot) !== null) problem("results", "duplicate", row);
        items.set(slot, [ok, flag]);
      },
    );
    const total = fresh();
    const byCart = [];
    const tally = {
      clear: 0,
      bad: 0,
      unknown: 0,
      allPassed: 0,
      anyFlag: 0,
      anyFail: 0,
      passedWithFlags: 0,
      incomplete: 0,
    };
    const exceptions = [];
    for (const [cart, slots] of carts) {
      const row = fresh();
      for (const [slot, obs] of slots) {
        row.slots++;
        const [ok, flag] = obs || ["?", "?"];
        if (obs) row.seen++;
        else row.absent++;
        if (ok === "1") row.passed++;
        if (ok === "0") row.failed++;
        if (flag === "1") row.flagged++;
        if (flag === "0") row.unflagged++;
        if (ok === "1" && flag === "1") row.flaggedPass++;
        if (!["0", "1"].includes(ok) || !["0", "1"].includes(flag))
          row.uncertain++;
        const status =
          ok === "1" && flag === "0"
            ? "clear"
            : ok === "0" || flag === "1"
              ? "bad"
              : "unknown";
        row[status]++;
        if (status !== "clear")
          exceptions.push({
            cart,
            slot,
            ok: ok || "?",
            flag: flag || "?",
            recorded: !!obs,
            status,
          });
      }
      for (const k of Object.keys(total)) total[k] += row[k];
      const status = row.bad ? "bad" : row.unknown ? "unknown" : "clear";
      tally[status]++;
      if (row.flagged) tally.anyFlag++;
      if (row.failed) tally.anyFail++;
      if (row.uncertain) tally.incomplete++;
      if (row.passed === row.slots) {
        tally.allPassed++;
        if (row.flagged) tally.passedWithFlags++;
      }
      byCart.push({ cart, ...row, status });
    }
    return { n: carts.size, tally, total, byCart, exceptions };
  }
  function csv(rows, columns) {
    // Only export the validated fields emitted by audit(), never free text.
    const data = [columns.join(",")];
    for (const r of rows) {
      const items = columns.map((k) => String(r[k]));
      if (items.some((v) => !id.test(v) && v !== "?")) problem("results", "id");
      data.push(items.join(","));
    }
    return data.join("\n") + "\n";
  }
  function cartCSV(r) {
    return csv(r.byCart, [
      "cart",
      "slots",
      "passed",
      "failed",
      "flagged",
      "flaggedPass",
      "absent",
      "uncertain",
      "clear",
      "bad",
      "unknown",
      "status",
    ]);
  }
  function attentionCSV(r) {
    return csv(r.exceptions, [
      "cart",
      "slot",
      "ok",
      "flag",
      "recorded",
      "status",
    ]);
  }
  return { audit, cartCSV, attentionCSV, decode, problem, LIMIT, ROW_LIMIT };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Manifest;
