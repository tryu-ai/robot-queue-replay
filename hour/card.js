// SPDX-License-Identifier: Apache-2.0
// Fixed public case only. Never draw local submissions or the current input.
function drawCard(square) {
  const canvas = el("canvas"),
    w = (canvas.width = 1200),
    h = (canvas.height = square ? 1440 : 630);
  const g = canvas.getContext("2d");
  const dark = "#0e302d",
    white = "#fffef9",
    mint = "#a7ebcb",
    coral = "#ff9867",
    pale = "#c0d9d0";
  const sans = "'Helvetica Neue',Arial,'PingFang SC','Microsoft YaHei',sans-serif";
  const mono = "'SF Mono',Menlo,Consolas,monospace";
  const rect = (x, y, a, b, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, a, b);
  };
  const text = (s, x, y, max, sz, color = white, weight = 650, align = "left", fam = sans) => {
    g.font = weight + " " + sz + "px " + fam;
    const width = g.measureText(s).width;
    if (width > max) g.font = weight + " " + (sz * max) / width + "px " + fam;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(s, x, y, max);
  };
  function code(x, y, pix) {
    const bits = BARCODE;
    for (let a = 0; a < bits.length; a++)
      for (let b = 0; b < bits.length; b++)
        rect(x + pix * b, y + pix * a, pix, pix, bits[a][b] === "1" ? dark : "#fff");
  }
  rect(0, 0, w, h, dark);
  rect(62, 55, 9, 24, coral);
  rect(77, 43, 9, 36, mint);
  rect(92, 51, 9, 28, mint);
  text("Robot Queue Replay", 118, 78, 440, 35, white);
  text(
    t("7 月 30 日早班   /   单台实验室机器人", "JUL 30 AM   /   ONE LAB ROBOT"),
    1138,
    74,
    560,
    24,
    mint,
    650,
    "right",
  );
  if (square) {
    text(t("每分钟查一次，", "Check every minute."), 60, 216, 1080, 91);
    text(t("还会漏掉整整一小时？", "Still miss a full hour?"), 60, 325, 1080, 89);
    text(
      t(
        "从班次起点开始，每个整分钟都向后看 60 分钟。",
        "At each whole minute, look forward 60 minutes.",
      ),
      63,
      407,
      1070,
      38,
      pale,
      510,
    );
    text(
      t("421 次检查，每次都至少有一单成功。", "All 421 checks see at least one successful close."),
      63,
      463,
      1070,
      38,
      pale,
      510,
    );
    rect(62, 522, 1076, 2, "#38655c");
    text(
      t("起点只挪几十秒   /   三个等长窗口", "Three equal windows. Only the start moves."),
      63,
      598,
      1070,
      32,
      mint,
      600,
    );
  } else {
    text(
      t("每分钟查一次，怎么还会漏掉一小时？", "How can a check every minute miss a whole hour?"),
      60,
      180,
      1080,
      66,
    );
    text(
      t(
        "421 次整分钟检查，每次向后看 60 分钟，都能看到成功结单。",
        "All 421 hour-long checks made on the minute see a successful close.",
      ),
      62,
      244,
      1070,
      33,
      pale,
      530,
    );
  }
  const ypos = square ? 658 : 296;
  const cases = [
    ["00:13:00.000", "01:13:00.000", 1],
    ["00:13:39.170", "01:13:39.170", 0],
    ["00:14:00.000", "01:14:00.000", 1],
  ];
  for (const [i, [a, b, count]] of cases.entries()) {
    const mid = i === 1,
      y = ypos + i * (square ? 99 : 67),
      tone = mid ? coral : mint;
    if (mid) rect(61, y - 9, 1077, square ? 88 : 62, "#254741");
    text(a, 84, y + (square ? 48 : 34), 355, square ? 38 : 33, white, 600, "left", mono);
    text("→", 429, y + (square ? 48 : 35), 86, 38, pale);
    text(b, 521, y + (square ? 48 : 34), 349, square ? 38 : 33, white, 600, "left", mono);
    text(
      count + t(" 次成功", count ? " success" : " successes"),
      1100,
      y + (square ? 50 : 35),
      220,
      square ? 43 : 37,
      tone,
      720,
      "right",
    );
  }
  if (square) {
    rect(62, 964, 1076, 2, "#38655c");
    text(t("相邻两次成功结单相隔", "Time between the two successes"), 63, 1046, 790, 36, pale, 530);
    text(t("60 分 05.640 秒", "60 min 05.640 s"), 59, 1152, 817, 92, coral);
    text(
      t("没有成功结单，不能据此认定停机。", "Zero successes alone cannot establish downtime."),
      63,
      1229,
      818,
      34,
      white,
      520,
    );
    code(1138 - 5 * BARCODE.length, 1034, 5);
    text(t("扫码拖动时间窗", "Try the timeline"), 1138, 1283, 270, 24, mint, 600, "right");
    text(
      t(
        "左开右闭 · 实验室导航，程序生成请求。起点按班次相对时间表示。",
        "Start excluded, end included. Generated requests, measured lab navigation.",
      ),
      62,
      1333,
      1072,
      26,
      pale,
      500,
    );
    text(
      "Jan-Felix Klein · MoRoOp 1.0.1 · doi.org/10.71775/kth.vx0cq-w7h93 · CC BY 4.0",
      62,
      1382,
      1070,
      24,
      pale,
      550,
    );
  } else {
    text(
      t(
        "相邻两次成功结单相隔 60 分 05.640 秒 · 左开右闭",
        "60 min 05.640 s between successes · Start excluded, end included",
      ),
      63,
      553,
      1074,
      33,
      coral,
    );
    text(
      "Jan-Felix Klein · MoRoOp 1.0.1 · doi.org/10.71775/kth.vx0cq-w7h93 · CC BY 4.0",
      63,
      600,
      1072,
      22,
      pale,
      550,
    );
  }
  return canvas;
}
$("card").onclick = () => {
  drawCard(true).toBlob((blob) => {
    if (!blob) {
      set("notice", t("图片创建失败。", "Could not create the image."));
      return;
    }
    save("one-hour-" + (z ? "zh" : "en") + ".png", blob, "image/png");
  }, "image/png");
};
