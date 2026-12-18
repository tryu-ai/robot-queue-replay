"use strict";
(() => {
  const Z = document.documentElement.lang === "zh-CN";
  const L = (en, zh) => (Z ? zh : en);
  const el = (id) => document.getElementById(id);
  function text(id, t) {
    el(id).textContent = t;
  }
  function node(tag, content) {
    const result = document.createElement(tag);
    if (content !== undefined) result.textContent = content;
    return result;
  }
  const code = (i) => "C" + String(i + 1).padStart(2, "0");
  const desc = Object.freeze({
    clear: L("Clean", "全程顺利"),
    bad: L("Review", "需复查"),
    unknown: L("Unknown", "信息不足"),
  });
  // All shapes are calculated from the finite demonstration state.
  // CSV values are handled separately, as text nodes only.
  function drawing(s, i) {
    const items = Bench.layout(s, i);
    const clean = s[i] === 0;
    const ink = clean ? "#104f43" : "#163948";
    const parts = items
      .map((mark, j) => {
        const x = 13 + j * 9 + (15 - items.length) * 4.5;
        const height = [0, 3, 1, 4, 2][(i + j * 3) % 5];
        let shape =
          '<path d="M1.1 2 L2.3 0 H6.4 L7.5 3 V39 H1.1 Z" fill="#52849b" stroke="#153b4b" stroke-width=".9"/>' +
          '<path d="M2.6 2v34M3.1 4h2.6" stroke="#cbe3e9" stroke-width="1.1" fill="none"/>' +
          '<path d="M6 6v29" stroke="#2c5b72" stroke-width="1.3"/>';
        if (mark === "flag") {
          shape =
            '<path d="M0 -5 L2 -8 H8 V39 H0 Z" fill="#ff9f26" stroke="#813500" stroke-width="1.1"/>' +
            '<path d="M2 -4V32M3 1h3" fill="none" stroke="#ffe5a4" stroke-width="1.8"/>' +
            '<path d="M5.8 8v28" stroke="#ce5500" stroke-width="1.8"/>' +
            '<circle cx="4" cy="-4.5" r="1.1" fill="#683800"/>';
        } else if (mark === "fail") {
          shape =
            '<rect x="0" y="1" width="8" height="38" fill="#8e2731" rx="1"/>' +
            '<path stroke="#fcf3df" stroke-width="1.2" d="M2 4l4 5m-4 3 4 5m-4 3 4 5m-4 3 4 5"/>';
        }
        return (
          '<g transform="translate(' +
          x +
          " " +
          (22 - height) +
          ')">' +
          shape +
          "</g>"
        );
      })
      .join("");
    const px = 13 + (Bench.fixed[i] - 1) * 9 + (15 - items.length) * 4.5 + 4;
    const cross = Bench.fixed[i]
      ? '<g transform="translate(' +
        px +
        ' 14)"><rect x="-9" y="-9" width="18" height="18" rx="3" fill="#ad1e2a" stroke="#621c2b"/><path d="M-4 -4l8 8M4 -4l-8 8" stroke="white" stroke-width="2.5" stroke-linecap="round"/></g>'
      : "";
    const id = code(i);
    const label = clean
      ? '<path d="M93 69l5.5 5 10-11" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<rect x="86" y="60" width="28" height="18" rx="2" fill="' +
        (Bench.fixed[i] ? "#ffe2d3" : "#ffe5b7") +
        '"/><text x="100" y="75" fill="#693710" text-anchor="middle">' +
        s[i] +
        "</text>";
    return (
      '<svg viewBox="0 0 162 100" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' +
      '<ellipse cx="81" cy="92" rx="72" ry="4.2" fill="#88a0a9" opacity=".37"/>' +
      '<path d="M9 52h144v8H9z" fill="#b3d2d6"/>' +
      '<path d="M11 60V31H4v-8h6M151 60V34h5" fill="none" stroke="' +
      ink +
      '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M3 21h8v4H3z" fill="#456979"/>' +
      parts +
      cross +
      '<path fill="' +
      ink +
      '" d="M7 55h148v25H7zM14 77h15v10H14zM132 77h14v10h-14z"/>' +
      '<path fill="#98c0ca" d="M7 55h148v3H7z"/>' +
      '<path fill="#244e59" d="M14 78h134v4H14z"/>' +
      '<circle cx="22" cy="87" r="7.1" fill="#103340"/><circle cx="22" cy="87" r="3.2" fill="#b9cfd1"/>' +
      '<circle cx="139" cy="87" r="7.1" fill="#103340"/><circle cx="139" cy="87" r="3.2" fill="#b9cfd1"/>' +
      '<g fill="#edf9f9" opacity=".72"><circle cx="14" cy="68" r="2"/><circle cx="148" cy="68" r="2"/>' +
      '<path stroke="#d4ebeb" stroke-width="2" d="M122 74l6-10m1 10 6-10m1 10 6-10"/></g>' +
      '<g font-family="Menlo, Consolas, monospace" font-size="18" font-weight="700"><text x="30" y="75" fill="white">' +
      id +
      "</text>" +
      label +
      "</g></svg>"
    );
  }
  let state = Bench.start,
    source = -1;
  const prior = [];
  const carts = [];
  const tutorial = el("guide").textContent;
  const challenge = el("challenge").textContent;
  const cleanCount = () => state.filter((v) => !v).length;
  function guide(msg) {
    text("guide", msg || tutorial);
    const win = cleanCount() === 8;
    text(
      "challenge",
      win
        ? L("You reached the limit of eight.", "21 个标记刚好占七车。")
        : source >= 0
          ? ""
          : challenge,
    );
  }
  const layoutFragment = () => "#c=" + state.join("");
  function linkToView() {
    const section =
      location.hash === "#files"
        ? "#files"
        : location.hash === "#source"
          ? "#source"
          : layoutFragment();
    el("language").setAttribute(
      "href",
      (Z ? "../" : "zh/") + "index.html" + section,
    );
    const destination =
      "https://tryu-ai.github.io/robot-queue-replay/carts/" +
      (Z ? "zh/" : "") +
      layoutFragment();
    el("address").value = destination;
  }
  el("link").onclick = () => {
    el("share").hidden = !el("share").hidden;
    el("link").setAttribute("aria-expanded", String(!el("share").hidden));
    if (!el("share").hidden) {
      linkToView();
      el("address").focus();
      el("address").select();
    }
  };
  el("address").onclick = () => el("address").select();
  function render(msg = "") {
    linkToView();
    const k = cleanCount();
    text("n", k);
    el("score").setAttribute(
      "aria-label",
      L(
        k + (k === 1 ? " clean cart" : " clean carts") + " out of 15",
        "全程顺利 " + k + " 车，共 15 车",
      ),
    );
    el("undo").disabled = !prior.length;
    text(
      "moveLabel",
      k === 8 ? L("Spread flags", "分开放") : L("Group flags", "尽量集中"),
    );
    text(
      "interpret",
      L(
        "12 carts have every slot correct. " +
          (k === 0
            ? "All 15 have at least one flag."
            : 12 - k + " of those 12 have flags."),
        "12 车每件都放对了，" +
          (k === 0
            ? "15 车都有异常。"
            : "这 12 车里有 " + (12 - k) + " 车曾报过异常。"),
      ),
    );
    for (const [i, b] of carts.entries()) {
      const count = state[i];
      if (b.dataset.num !== String(count)) {
        b.dataset.num = count;
        b.innerHTML = drawing(state, i);
      }
      const selected = source === i;
      const free = Bench.canGive(state, i);
      const dest = source !== -1 && Bench.canTake(state, source, i);
      b.classList.toggle("picking", selected);
      b.classList.toggle("can", dest);
      b.classList.toggle("blocked", source >= 0 && !selected && !dest);
      b.setAttribute("aria-pressed", String(selected));
      const r = Bench.fixed[i];
      const meaning =
        code(i) +
        L(
          ", " +
            Bench.sizes[i] +
            " slots, " +
            count +
            " flagged" +
            (r ? ", missed slot " + r : ""),
          "，共 " +
            Bench.sizes[i] +
            " 格，" +
            count +
            " 个标记" +
            (r ? "，第 " + r + " 格没放对" : ""),
        );
      const hint = selected
        ? L("Cancel", "取消选择")
        : dest
          ? L("Move here", "移到这里")
          : source >= 0
            ? L("Full", "标记已满")
            : free
              ? L("Move a tag", "移走橙签")
              : L("No removable tags", "没有可移动的橙签");
      b.setAttribute("aria-label", meaning + L(". ", "。") + hint);
      b.title = b.getAttribute("aria-label");
      el("dots").children[i].classList.toggle("on", count === 0);
    }
    guide(msg);
  }
  function choose(i) {
    if (source === i) {
      source = -1;
      render();
      return;
    }
    if (source < 0) {
      if (!Bench.canGive(state, i)) {
        guide(
          Bench.fixed[i]
            ? L(
                "The red mark stays. Pick a cart with an orange tag.",
                "红叉不能移动。请选有橙签的车。",
              )
            : L(
                "No orange tags here. Pick a different cart.",
                "这车没有橙签，换一辆试试。",
              ),
        );
        return;
      }
      source = i;
      render(
        L(
          "From " +
            code(i) +
            ". Pick a cart with room, or tap " +
            code(i) +
            " to cancel.",
          "已选 " +
            code(i) +
            "。点虚线框里的车接收橙签，再点 " +
            code(i) +
            " 可取消。",
        ),
      );
      return;
    }
    if (!Bench.canTake(state, source, i)) {
      guide(
        L(
          "Already three flags here. Pick another cart or tap " +
            code(source) +
            " to cancel.",
          "这车已有三个标记，换一辆。点 " + code(source) + " 可取消。",
        ),
      );
      return;
    }
    const old = source;
    change(
      Bench.transfer(state, old, i),
      L(
        code(old) +
          " → " +
          code(i) +
          ". One tag moved. Pick two more carts to move another.",
        code(old) + " → " + code(i) + "，移了一个橙签。再点两车可继续。",
      ),
    );
  }
  function change(next, msg) {
    prior.push(state);
    if (prior.length > 80) prior.shift();
    state = next;
    source = -1;
    render(msg);
  }
  for (let i = 0; i < 15; i++) {
    const b = node("button");
    b.className = "cart";
    b.type = "button";
    b.addEventListener("click", () => choose(i));
    el("board").append(b);
    carts.push(b);
    el("dots").append(node("span"));
  }
  el("other").onclick = () =>
    cleanCount() === 8
      ? change(Bench.start, tutorial)
      : change(
          Bench.packed,
          L(
            "Seven carts now carry all the flags. The same three slots still missed.",
            "没放对的还是原来三格。八辆车全程顺利，已经是上限。",
          ),
        );
  el("undo").onclick = () => {
    if (!prior.length) return;
    state = prior.pop();
    source = -1;
    render();
  };
  el("restart").onclick = () => {
    state = Bench.start;
    source = -1;
    prior.length = 0;
    render();
  };
  el("print").onclick = () => window.print();
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && source >= 0) {
      source = -1;
      render();
    }
  });
  render();
  let report = null,
    cycle = 0;
  const modes = [...document.querySelectorAll("button[data-mode]")];
  const planFile = el("plan"),
    resultFile = el("actual");
  function forget(resetInputs = true) {
    cycle++;
    report = null;
    el("report").hidden = true;
    el("count").replaceChildren();
    for (const name of ["issues", "msg", "detail1", "detail2", "kind"])
      text(name, "");
    document.querySelector("#record tbody").replaceChildren();
    modes.forEach((b) => {
      b.classList.remove("chosen");
      b.setAttribute("aria-pressed", "false");
    });
    if (resetInputs) {
      planFile.value = "";
      resultFile.value = "";
    }
  }
  function reportText(report, label) {
    const { n, total: r, tally: g, byCart } = report;
    text("kind", label);
    const target = el("count");
    for (const key of ["clear", "bad", "unknown"]) {
      const box = node("div");
      box.append(node("strong", g[key]), node("span", desc[key]));
      target.append(box);
    }
    text(
      "msg",
      L(
        "Carts checked: " +
          n +
          ". Results received: " +
          r.seen +
          " / " +
          r.slots +
          " planned positions.",
        "共核对 " +
          n +
          " 车，计划 " +
          r.slots +
          " 格，收到 " +
          r.seen +
          " 行结果。",
      ),
    );
    text(
      "detail1",
      L(
        "Carts with every slot correct: " +
          g.allPassed +
          " (" +
          g.passedWithFlags +
          " flagged). Misses: " +
          r.failed +
          ". Flagged slots: " +
          r.flagged +
          ". A slot can be both.",
        "共 " +
          g.allPassed +
          " 车每件都确认放对，其中 " +
          g.passedWithFlags +
          " 车有异常。没放对的有 " +
          r.failed +
          " 格，报过异常的有 " +
          r.flagged +
          " 格，两者可重叠。",
      ),
    );
    text(
      "detail2",
      L(
        "Incomplete slots: " +
          r.uncertain +
          ". Missing rows: " +
          r.absent +
          ". Carts affected: " +
          g.incomplete +
          ". A known problem takes priority over a gap.",
        g.incomplete +
          " 车共有 " +
          r.uncertain +
          " 格记录不全，含 " +
          r.absent +
          " 格整行没收到。已有明确问题的车优先算需复查。",
      ),
    );
    const tbody = document.querySelector("#record tbody");
    for (const r of byCart.slice(0, 30)) {
      const line = node("tr");
      line.dataset.status = r.status;
      for (const v of [
        r.cart,
        desc[r.status],
        r.passed + " / " + r.slots,
        r.flagged,
        r.absent,
        r.uncertain,
      ])
        line.append(node("td", v));
      tbody.append(line);
    }
    el("report").hidden = false;
  }
  function sample(name) {
    forget();
    const entry = modes.find((b) => b.dataset.mode === name);
    const { plan, result } = Bench.toCSV(
      name === "board" ? state : Bench.packed,
    );
    const results =
      name === "gap"
        ? result.trimEnd().split("\n").slice(0, -1).join("\n") + "\n"
        : result;
    report = Manifest.audit(plan, results);
    entry.classList.add("chosen");
    entry.setAttribute("aria-pressed", "true");
    reportText(report, L("Example · ", "示例 · ") + entry.textContent);
  }
  modes.forEach((b) => {
    b.addEventListener("click", () => {
      sample(b.dataset.mode);
      el("reportTitle").focus({ preventScroll: true });
      el("msg").scrollIntoView({ block: "nearest" });
      if (el("count").getBoundingClientRect().bottom > innerHeight - 5)
        el("msg").scrollIntoView({ block: "start" });
    });
  });
  function explain(e) {
    const t = {
      size: L(
        "Limit 8 MiB and 100,000 rows per file.",
        "每份上限 8 MiB 和十万行。",
      ),
      id: L(
        "Check the codes. Preserve leading zeros and remove any surrounding spaces.",
        "核对编号，保留开头的 0，不加空格。",
      ),
      noPlan: L(
        "Provide at least one planned position.",
        "请至少列出一个计划位置。",
      ),
      duplicate: L(
        "This pair occurs twice. Keep one final record per position.",
        "同一车次、位置重复。每个位置只留一行。",
      ),
      outside: L(
        "This position is absent from the plan. Check both codes.",
        "计划中没有这个位置。请核对车次和格号。",
      ),
      header: L("Use the exact headers shown above.", "请按上方示例填写表头。"),
      width: L(
        "Check the number of columns, row length and commas. Remove any empty rows.",
        "请查列数、行长和英文逗号，并去掉空行。",
      ),
      encoding: L("Save as UTF-8 CSV.", "请存为 UTF-8 CSV 文件。"),
      value: L(
        "Use 1, 0, ? or blank for both status fields.",
        "状态栏只用 1、0、? 或留空。",
      ),
    };
    if (!e?.isSheetError)
      return L(
        "Could not read the selection. Choose the files again.",
        "读取失败，请重新选取文件。",
      );
    return (
      (e.file === "plan" ? L("Plan", "计划表") : L("Results", "结果表")) +
      (e.line ? L(", line " + e.line, "第 " + e.line + " 行") : "") +
      L(". ", "。") +
      t[e.code]
    );
  }
  async function input() {
    forget(false);
    const run = cycle;
    const p = planFile.files[0],
      r = resultFile.files[0];
    if (!p || !r) {
      if (p || r)
        text(
          "msg",
          p
            ? L("Select the results file.", "还需要选择结果表。")
            : L("Select the plan.", "还需要选择计划表。"),
        );
      return;
    }
    try {
      if (p.size > Manifest.LIMIT) Manifest.problem("plan", "size");
      if (r.size > Manifest.LIMIT) Manifest.problem("results", "size");
      text("msg", L("Reading on this device…", "正在本机读取…"));
      const [a, b] = await Promise.all([p.arrayBuffer(), r.arrayBuffer()]);
      if (cycle !== run) return;
      report = Manifest.audit(
        Manifest.decode(a, "plan"),
        Manifest.decode(b, "results"),
      );
      reportText(report, L("Local files", "本机文件"));
    } catch (e) {
      if (cycle !== run) return;
      text("msg", "");
      text("issues", explain(e));
    }
  }
  for (const b of [planFile, resultFile]) b.addEventListener("change", input);
  el("clear").onclick = () => forget();
  function save(name, csv) {
    const a = node("a");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    a.href = url;
    a.download = name;
    a.hidden = true;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  el("samplePlan").onclick = () =>
    save("example-plan.csv", Bench.toCSV(Bench.packed).plan);
  el("sampleResults").onclick = () =>
    save("example-results.csv", Bench.toCSV(Bench.packed).result);
  el("totals").onclick = () => {
    if (report) save("carts-summary.csv", Manifest.cartCSV(report));
  };
  el("rows").onclick = () => {
    if (report) save("slots-review.csv", Manifest.attentionCSV(report));
  };
  let use = false;
  el("useBoard").onclick = () => {
    use = true;
    location.hash = "files";
  };
  function route(initial = false) {
    const files = location.hash === "#files";
    el("play").hidden = files;
    el("files").hidden = !files;
    text(
      "switch",
      files
        ? L("Try the puzzle", "摆一摆")
        : L("Check a manifest", "核对装车单"),
    );
    el("switch").setAttribute("href", files ? "#play" : "#files");
    const fromLink = Bench.parse(location.hash);
    if (fromLink) {
      source = -1;
      prior.length = 0;
      state = fromLink;
      render();
    }
    linkToView();
    if (!files) forget();
    if (files && use) sample("board");
    use = false;
    if (location.hash === "#source") {
      el("source").scrollIntoView({ block: "start" });
      return;
    }
    if (!initial)
      el(files ? "filetitle" : "title").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", () => route(false));
  window.addEventListener("pagehide", () => forget());
  forget();
  route(true);
})();
