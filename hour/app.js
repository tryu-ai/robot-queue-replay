// SPDX-License-Identifier: Apache-2.0
"use strict";
const z = document.documentElement.lang.startsWith("zh");
const t = (a, b) => (z ? a : b);
const $ = (id) => document.getElementById(id);
const set = (id, s) => ($(id).textContent = s);
const el = (tag, text, cls = "") => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const action = (name, fn, cls = "link") => {
  const b = el("button", name, cls);
  b.type = "button";
  b.onclick = fn;
  return b;
};
const pad = (n) => String(n).padStart(2, "0");
const time = (n) =>
  pad(Math.floor(n / 3600000)) +
  ":" +
  pad(Math.floor(n / 60000) % 60) +
  ":" +
  pad(Math.floor(n / 1000) % 60) +
  "." +
  String(n % 1000).padStart(3, "0");
const interval = (r) => time(r.s) + " → " + time(r.e);
const fmt = (n) => String(Math.round(n * 1000) / 1000);
const A = HourMeter;
const home = "https://tryu-ai.github.io/robot-queue-replay/hour/";
const url = home + (z ? "zh/" : "");
function save(file, bytes, mime = "text/csv;charset=utf-8") {
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([bytes], { type: mime }));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
const stamp = (k) =>
  k.slice(5, 10).replace("_", "/") + " " + (k.endsWith("morning") ? t("早班", "AM") : t("晚班", "PM"));
const lab = Object.fromEntries(Object.entries(LAB).map(([k, v]) => [k, A.measure(v, 8)]));
const july = "2026_07_30_morning";
const list = Object.keys(lab).sort(
  (a, b) => a.slice(0, 10).localeCompare(b.slice(0, 10)) || b.localeCompare(a),
);
let active = july;
function paintStory() {
  const v = $("sec").valueAsNumber,
    s = 780000 + v,
    r = lab[july].windowAt(s);
  set("chosen", interval(r));
  set("n", r.count);
  $("sec").setAttribute(
    "aria-valuetext",
    interval(r) + t("，成功 " + r.count + " 次", ", " + r.count + " successful"),
  );
  $("rail").style.setProperty("--p", v / 600 + "%");
  document.querySelector(".hero").classList.toggle("hit", r.count > 0);
  for (const b of document.querySelectorAll("[data-start]"))
    b.setAttribute("aria-pressed", String(+b.dataset.start === v));
  const cells = [
    [t("新请求", "Arrivals"), r.arrivals],
    [t("失败", "Failed"), r.failed],
    [t("终点未结", "Open at end"), r.left],
  ];
  $("flow").replaceChildren(
    ...cells.map(([name, value]) => {
      const n = el("div");
      n.append(el("span", name), el("b", value));
      return n;
    }),
  );
  const first = 819170 - s,
    second = 4424810 - r.e;
  const status = (id, diff, before) => {
    const inside = before ? diff > 0 : diff <= 0;
    $(id).classList.toggle("on", inside);
    const seconds = fmt(Math.abs(diff) / 1000);
    let msg;
    if (before)
      msg =
        diff === 0
          ? t("与起点重合", "At the left edge")
          : diff > 0
            ? t("起点后 " + seconds + " 秒", seconds + " s after start")
            : t("起点前 " + seconds + " 秒", seconds + " s before start");
    else
      msg =
        diff === 0
          ? t("与终点重合", "At the right edge")
          : diff > 0
            ? t("终点后 " + seconds + " 秒", seconds + " s after end")
            : t("终点前 " + seconds + " 秒", seconds + " s before end");
    set(id, (inside ? t("计入", "Included") : t("不计", "Excluded")) + " · " + msg);
  };
  status("before", first, true);
  status("after", second, false);
}
$("sec").oninput = paintStory;
for (const b of document.querySelectorAll("[data-start]"))
  b.onclick = () => {
    $("sec").value = b.dataset.start;
    paintStory();
  };
function labCSV(k) {
  save("moroop-" + k + ".csv", A.csv(LAB[k]));
}
$("exampleCsv").onclick = () => labCSV(july);
const namedRules = () => [
  t("整班平均", "Shift mean"),
  t("每个整点小时", "Every fixed hour"),
  t("任意连续一小时", "Any rolling hour"),
];
function votes(r, q) {
  return [r.day.count >= r.hours * q, r.minFixed >= q, r.min >= q];
}
function exposure(a) {
  const { duration, low, rolling } = a;
  if (!duration) return t("只有一个合法起点。", "Only one legal start.");
  if (rolling) return t("所有合法起点都达标。", "Every legal start meets the target.");
  if (!low)
    return t(
      "只有最后一个合法起点未达标，持续长度为零。",
      "Only the final start misses. It has zero duration.",
    );
  const pct = (100 * low) / duration;
  const share = pct < 0.01 ? "<0.01%" : pct > 99.99 && pct < 100 ? ">99.99%" : fmt(pct) + "%";
  return t(
    "看所有可选起点，未达标区间共 " +
      fmt(low / 1000) +
      " 秒，占起点范围的 " +
      share +
      "。这不是停机时长。",
    "Starts below target span " +
      fmt(low / 1000) +
      " s, " +
      share +
      " of the possible start-time range. This is not downtime.",
  );
}
function assess(block, w, q, rolling) {
  const shortage = Math.max(0, q - w.count),
    impossible = Math.max(0, q - w.available);
  block.replaceChildren();
  const head = el(
    "strong",
    rolling
      ? t("最少的一小时 · 首次出现", "First slowest hour")
      : t("第 " + (1 + w.s / A.L) + " 小时", "Hour " + (1 + w.s / A.L)),
  );
  block.append(head, el("span", interval(w), "mono"));
  block.append(
    el(
      "p",
      t(
        "期初有 " +
          w.stock +
          " 单，加新到 " +
          w.arrivals +
          " 单，共 " +
          w.available +
          " 单。成功 " +
          w.count +
          "，失败 " +
          w.failed +
          "，终点还有 " +
          w.left +
          " 单未结。",
        w.stock +
          " open at start + " +
          w.arrivals +
          " arrivals = " +
          w.available +
          " available. " +
          w.count +
          " succeeded, " +
          w.failed +
          " failed and " +
          w.left +
          " remained open.",
      ),
    ),
  );
  const finding = !shortage
    ? t("达到 " + q + " 单门槛。", "Meets the target of " + q + ".")
    : impossible
      ? t(
          "少 " +
            shortage +
            " 单。按起点在手量和实际到达量，即便全部成功也至少少 " +
            impossible +
            " 单。",
          "Short by " +
            shortage +
            ". Even instant completion of all available requests leaves a gap of " +
            impossible +
            ".",
        )
      : t(
          "少 " + shortage + " 单。可用请求数量足够，尚不能判断是否来得及完成或应由谁负责。",
          "Short by " +
            shortage +
            ". The count of available requests does not tell us if they could finish in time or who was responsible.",
        );
  block.append(el("p", finding));
}
function summary(node, r, q, key) {
  const labMode = !!key,
    stats = r.target(q);
  node.replaceChildren();
  const heading = el("div", undefined, "smallrow");
  const title = labMode ? stamp(key) : t("本机结果", "Local results");
  heading.append(el("h3", title));
  if (labMode) heading.append(action(t("本班 CSV ↓", "Shift CSV ↓"), () => labCSV(key)));
  else heading.append(action(t("导出复核表 ↓", "Export review ↓"), () => exportSummary(r, q)));
  node.append(heading);
  if (!labMode) {
    const labels = namedRules(),
      out = votes(r, q);
    node.append(
      el(
        "p",
        labels.map((s, i) => s + " " + (out[i] ? t("通过", "pass") : t("未过", "miss"))).join(" · "),
      ),
    );
  }
  const detail = t(
    "平均 " +
      fmt(r.day.count / r.hours) +
      " 单，整点最低 " +
      r.minFixed +
      "，滑动最低 " +
      r.min +
      "。每分钟查一次得到的最低数是 " +
      r.grid +
      "。",
    "Mean " +
      fmt(r.day.count / r.hours) +
      " per hour. Fixed low " +
      r.minFixed +
      ", rolling low " +
      r.min +
      ". Checking every minute gives a low of " +
      r.grid +
      ".",
  );
  node.append(
    el("p", detail),
    el("p", t("逐小时成功数 · 选一格检查", "Successful closes by hour · select a cell"), "note"),
  );
  const strip = el("div", undefined, "bars"),
    box = el("div", undefined, "focusbox");
  const live = el("div");
  live.setAttribute("aria-live", "polite");
  const worst = action(t("回到最少的一小时", "Show the slowest hour"), () => pick(-1));
  const pick = (idx) => {
    const restore = idx === -1 && document.activeElement === worst;
    for (const [i, b] of [...strip.children].entries())
      b.setAttribute("aria-pressed", String(idx === i));
    worst.hidden = idx === -1;
    assess(live, idx === -1 ? r.windowAt(r.at) : r.fixed[idx], q, idx === -1);
    if (restore) live.focus();
  };
  for (const [i, w] of r.fixed.entries()) {
    const b = action(undefined, () => pick(i), w.count < q ? "miss" : "");
    b.append(
      el("small", pad(i) + t(" 时", " h")),
      el("span", String(w.count)),
      el(
        "span",
        w.count >= q
          ? t(" 单，达标", " successful, meets target")
          : t(" 单，未达标", " successful, below target"),
        "sr",
      ),
    );
    strip.append(b);
  }
  live.tabIndex = -1;
  box.append(live, worst);
  node.append(strip, box);
  pick(-1);
  node.append(el("p", exposure(stats), "note"));
  const spans = el("details", undefined, "ranges");
  spans.append(
    el("summary", t("具体哪些起点低于门槛？", "Which start times miss?")),
    el(
      "p",
      stats.first === null
        ? t("没有低于门槛的起点。", "No start misses this target.")
        : t("第一个未达标窗口为 ", "The first miss is ") +
            interval(r.windowAt(stats.first)) +
            t(
              "，成功 " + r.windowAt(stats.first).count + " 单。",
              " with " + r.windowAt(stats.first).count + " successful.",
            ),
      "note",
    ),
    el(
      "p",
      t(
        "下表按成功数不变的起点区间分行。左端均计入，仅最后一行计入右端。重叠窗口的缺口不能相加。",
        "In the CSV, each row spans starts with the same number of successes. Left endpoints count. Only the final row includes its right endpoint. Gaps in overlapping windows cannot be summed.",
      ),
      "note",
    ),
    action(t("导出全部起点区间 ↓", "Export start ranges ↓"), () =>
      exportRanges(r, q, labMode ? key : null),
    ),
  );
  node.append(spans);
  const tail = t(
    "班内成功 " + r.day.count + "，失败 " + r.day.failed + "，班末未结 " + r.day.left + "。",
    "The shift had " +
      r.day.count +
      " successful, " +
      r.day.failed +
      " failed and " +
      r.day.left +
      " open at end.",
  );
  node.append(el("p", tail, "note"));
  if (!labMode)
    node.append(
      el(
        "p",
        t(
          "导出文件包含计数、相对时间和门槛，请妥善保管。",
          "The export contains counts, relative times and the target. Keep it private.",
        ),
        "note",
      ),
    );
}
function redraw() {
  const q = +$("rate").value;
  const ns = [0, 0, 0];
  const labels = namedRules();
  const info = [
    t("总成功数 ÷ 8", "Successful closes ÷ 8"),
    t("按班次起点切成 8 段", "Eight hours on the shift clock"),
    t("检查所有能放下的窗口", "Check every possible start"),
  ];
  const rows = [];
  let misses = 0,
    shortJobs = 0;
  for (const k of list) {
    const r = lab[k],
      v = votes(r, q),
      x = r.target(q);
    misses += x.misses;
    shortJobs += x.underfed;
    const row = el("tr"),
      col = el("td");
    const b = action(
      stamp(k),
      () => {
        active = k;
        for (const tr of $("cases").children) {
          const btn = tr.querySelector("button");
          tr.classList.toggle("active", btn === b);
          btn.setAttribute("aria-pressed", String(btn === b));
        }
        summary($("labDetail"), r, q, k);
        if (matchMedia("(max-width:820px)").matches) $("labDetail").scrollIntoView({ block: "start" });
      },
      "",
    );
    b.setAttribute("aria-pressed", String(k === active));
    b.setAttribute("aria-controls", "labDetail");
    col.append(b);
    row.append(col);
    row.classList.toggle("active", k === active);
    for (const [i, num] of [r.day.count / r.hours, r.minFixed, r.min].entries()) {
      if (v[i]) ns[i]++;
      const td = el("td", fmt(num), v[i] ? "" : "low");
      if (!v[i]) td.append(el("span", t(" 未过", " miss"), "sr"));
      row.append(td);
    }
    rows.push(row);
  }
  $("cases").replaceChildren(...rows);
  $("verdicts").replaceChildren(
    ...ns.map((n, i) => {
      const d = el("div");
      d.append(el("span", labels[i]), el("b", n + " / 9"), el("small", info[i]));
      return d;
    }),
  );
  const gridPass = Object.values(lab).filter((r) => r.grid >= q).length;
  set(
    "minuteVerdict",
    t(
      "门槛为 " +
        q +
        " 时，按整分钟滑动有 " +
        gridPass +
        " 班通过，检查全部起点有 " +
        ns[2] +
        " 班通过。" +
        (gridPass === ns[2] ? "开头的遗漏不改变此门槛的通过数。" : "7 月 30 日早班的判定发生了变化。"),
      "At " +
        q +
        " per hour, " +
        gridPass +
        " shifts pass on a one-minute grid and " +
        ns[2] +
        " pass at every start. " +
        (gridPass === ns[2]
          ? "The opening example does not change this decision."
          : "The July 30 AM decision changes."),
    ),
  );
  set("switchRate", q === 1 ? t("对比门槛 12", "Compare at 12") : t("对比门槛 1", "Compare at 1"));
  set(
    "diff",
    t(
      "整点小时共 72 个，" +
        misses +
        " 个未达标。其中 " +
        shortJobs +
        " 个即使把在手和新来的请求都做完，数量也不够。上方反例固定为 7 月 30 日早班。",
      "Of 72 fixed hours, " +
        misses +
        " missed. In " +
        shortJobs +
        " of these, even completing every available request would have been insufficient. The opening example always uses July 30 AM.",
    ),
  );
  summary($("labDetail"), lab[active], q, active);
}
$("rate").onchange = redraw;
$("switchRate").onclick = () => {
  $("rate").value = $("rate").value === "1" ? "12" : "1";
  redraw();
};
function exportRanges(r, q, example) {
  const out = ["start_from_s,start_to_s,right_inclusive,duration_s,successes_in_60min,target,below"];
  for (const [i, x] of r.spans.entries())
    out.push(
      [
        A.sec(x.from),
        A.sec(x.to),
        +(i === r.spans.length - 1),
        A.sec(x.to - x.from),
        x.count,
        q,
        +(x.count < q),
      ].join(","),
    );
  save((example ? "moroop-" + example : "local") + "-ranges.csv", out.join("\n") + "\n");
}
function exportSummary(r, q) {
  const a = r.target(q);
  const fixed = r.fixed.map((w, i) => ["fixed", i + 1, w]);
  const rows = [
    ["shift", 0, r.day],
    ...fixed,
    ["first_slowest", 0, r.windowAt(r.at)],
    ["minute_check_low", 0, r.windowAt(r.gridAt)],
  ];
  const header =
    "kind,hour,start_exclusive_s,end_inclusive_s,opening,arrivals,available,successes,failures,closing,target,shortfall,quantity_bound,starts_under_target_s,range_s";
  const buf =
    [
      header,
      ...rows.map(([type, i, w]) => {
        const goal = type === "shift" ? q * r.hours : q;
        return [
          type,
          i,
          A.sec(w.s),
          A.sec(w.e),
          w.stock,
          w.arrivals,
          w.available,
          w.count,
          w.failed,
          w.left,
          goal,
          Math.max(0, goal - w.count),
          Math.max(0, goal - w.available),
          type === "first_slowest" ? A.sec(a.low) : "",
          type === "first_slowest" ? A.sec(a.duration) : "",
        ].join(",");
      }),
    ].join("\n") + "\n";
  save("shift-review.csv", buf);
}
const invented = [
  [-13000, 12000, 1],
  [900000, 1920000, 1],
  [2420000, 3240000, 1],
  [3150000, 3940000, 0],
  [3480000, 4200000, 1],
  [4900000, 4910000, 1],
  [5600000, 6500000, 1],
  [6900000, null, null],
];
const demo = A.csv(invented),
  empty = $("local").firstElementChild.textContent;
let version = 0,
  loading = false,
  source = "empty";
const messages = {
  limit: t("最多 4 MiB、50,000 行。", "Limit of 4 MiB and 50,000 rows."),
  hours: t("班次时长须为 1 到 24 个整小时。", "Shift length must be 1 to 24 whole hours."),
  target: t("每小时门槛须为 1 至 50,000 的整数。", "Enter a whole target from 1 to 50,000."),
  time: t(
    "时间填秒数，最多三位小数，去掉多余的前导零和空格。",
    "Use seconds with up to 3 decimals, no padding or spaces.",
  ),
  result: t("结果填 1、0 或 open。", "Use 1, 0 or open."),
  open: t("open 的第二列必须为空。", "Leave the close time empty for open."),
  order: t(
    "结单时间须大于零、不早于请求且不超出七天范围。",
    "Close after zero, on or after release and within the seven-day extension.",
  ),
  release: t(
    "请求不能晚于班末或早于班前七天。",
    "Release must be no more than seven days before the shift and no later than shift end.",
  ),
  columns: t("每行应有三个字段，不能有空行。", "Exactly three fields per row, with no blank lines."),
  header: t("首行必须是 ", "First line must be ") + A.HEADER,
  empty: t("还没有数据行。", "No data rows."),
  read: t(
    "无法读入。请检查 UTF-8 编码和文件。",
    "Could not read the file. Check UTF-8 encoding and file format.",
  ),
};
function invalidate() {
  version++;
  loading = false;
  $("run").disabled = false;
  $("local").replaceChildren(el("div", empty, "empty"));
  $("error").hidden = true;
  set("error", "");
  set("hint", t("修改后请重新复核。", "Recheck after editing."));
}
function errorView(e) {
  invalidate();
  $("error").hidden = false;
  set(
    "error",
    (e.line ? t("第 " + e.line + " 行 · ", "Line " + e.line + " · ") : "") +
      (messages[e.code] || messages.read),
  );
  set("hint", t("没有生成报告。", "No report generated."));
}
function evaluateShift() {
  if (loading) return;
  invalidate();
  try {
    const h = $("hours").valueAsNumber,
      q = $("goal").valueAsNumber;
    const raw = $("raw").value;
    if (new TextEncoder().encode(raw).length > 4 * 1024 * 1024) throw { code: "limit" };
    const records = A.parse(raw, h),
      r = A.measure(records, h);
    r.target(q);
    summary($("local"), r, q, null);
    set(
      "hint",
      (source === "example" ? t("虚构示例", "Fictional example") : t("本机输入", "Local input")) +
        " · " +
        records.length +
        t(
          " 个请求。已按输入计算，未检查漏单或重复。",
          " total. Missing or duplicate requests cannot be detected.",
        ),
    );
  } catch (e) {
    errorView(e);
  }
}
$("try").onclick = () => {
  invalidate();
  $("hours").value = 2;
  $("goal").value = 3;
  $("raw").value = demo;
  source = "example";
  evaluateShift();
};
$("model").onclick = () => save("example-2h-3-per-hour.csv", demo);
$("load").onclick = () => $("file").click();
$("run").onclick = evaluateShift;
$("clear").onclick = () => {
  invalidate();
  $("raw").value = "";
  $("file").value = "";
  $("hours").value = 8;
  $("goal").value = 12;
  source = "empty";
  set("hint", t("已清空本页输入和结果。", "Inputs and results cleared."));
  $("raw").focus();
};
for (const id of ["raw", "hours", "goal"])
  $(id).oninput = () => {
    if (id === "raw") source = "text";
    invalidate();
  };
$("file").onchange = async () => {
  const f = $("file").files[0];
  $("file").value = "";
  if (!f) return;
  invalidate();
  source = "local";
  $("raw").value = "";
  loading = true;
  set("hint", t("正在本机读取…", "Reading locally…"));
  $("run").disabled = true;
  const job = version;
  try {
    if (f.size > 4 * 1024 * 1024) throw { code: "limit" };
    const buf = await f.arrayBuffer();
    if (job !== version) return;
    const s = new TextDecoder("utf-8", { fatal: true }).decode(buf);
    const records = A.parse(s, $("hours").valueAsNumber);
    $("raw").value = A.csv(records);
    loading = false;
    evaluateShift();
  } catch (e) {
    if (job === version) errorView(e);
  }
};
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());
if (location.protocol === "file:") {
  $("offline").hidden = true;
  $("other").href = z ? home : home + "zh/";
  $("other").append(" ↗");
}
paintStory();
redraw();
