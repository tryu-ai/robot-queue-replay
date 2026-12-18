# A kettle and a tissue box · 倒茶和换纸巾

A human controlled 7.97% of the retained frames in the tea task and 8.71% in the tissue task. Looking at attempts, someone took over in **177 of 177** tea attempts and **350 of 509** tissue attempts.

The [dataset authors](https://huggingface.co/datasets/BodenAI/RW-RL-HIL-Dataset/blob/9290f5a96dc91ea58256e81d9ce2dd9621890b51/README.md) already report the task rates and counts without intervention. We revisited the grouping for all pairs of activities and checked a plan against actual intervals. These records are from the RW-RL-HIL human intervention subset on R1Lite. **Every outcome is unknown.** The records describe who controlled the robot. They cannot tell us how often the robot would finish alone in a fresh deployment.

|Activity|Attempts|Any human control|Frames under human control|Human time per attempt|
|---|---:|---:|---:|---:|
|Wipe table · 擦桌面|384|372|18.01%|17.24 s|
|Fold clothes · 叠衣物|321|321|9.96%|11.43 s|
|Hang clothes · 晾衣物|291|291|14.74%|19.15 s|
|Fit spray head · 装喷头|424|424|9.80%|8.85 s|
|Line a bin · 套垃圾袋|461|450|15.41%|12.33 s|
|Plug in charger · 插充电头|275|275|14.73%|7.96 s|
|Pour tea · 倒茶|177|177|7.97%|16.31 s|
|Replace tissues · 换纸巾|509|350|8.71%|3.71 s|
|Scoop litter · 清理猫砂|505|408|4.16%|3.02 s|

Compare each of the 36 activity pairs twice. Which activity has a lower share of retained frames under human control? Which has a lower share of attempts with any recorded control? Thirteen pairs agree, 13 reverse and 10 tie on at least one measure. All comparisons use exact fractions.

Tea vs tissues has the largest gap in the share of attempts among the reversals, 31.24 percentage points. Tea episodes are much longer, 204.79 versus 42.57 seconds on average. Frame share weights long attempts more. If each attempt gets the same weight, the mean controlled fractions are **8.162%** and **8.146%**. The apparent advantage of tea disappears. Comparing seconds under human control per attempt instead of frame share produces nine reversals across all pairs. Counting control intervals per attempt gives three. These are descriptions of a selected sample. Activities share data across comparisons.

## Reproduce with the same CSV reader

From this folder in the repository, with Python 3.10+ and Node.js 20+.

```sh
python3 recount.py --manifest control-demo
node check.cjs control-demo/plan.csv control-demo/results.csv
```

The [compact input](https://github.com/tryu-ai/robot-queue-replay/blob/main/data/tapes.json) lists the number of frames per recorded attempt followed by zero or more start, count pairs. See the [source conversion](https://github.com/tryu-ai/robot-queue-replay/blob/main/src/prepare.py) and [input checksums](https://github.com/tryu-ai/robot-queue-replay/blob/main/data/input-sha256.json). Each retained frame represents 1/15 second. For this demonstration we split an attempt into runs of constant control. One attempt is a cart, one run is a slot, the flag marks human control, and `ok` stays unknown. The plan is generated from the observed runs. This tests the grouping and handling of unknown outcomes, so it can’t detect events absent from the recording itself.

The 4,440,155 frames give 16,049 constant-control intervals. Of these, 6,408 are human-controlled. The checker should report 3,068 attempts for review and 279 unknown. Zero are confirmed clean. The command exits 1.

## 中文

数据来自 [BodenAI 人机接管子集](https://huggingface.co/datasets/BodenAI/RW-RL-HIL-Dataset)。原作者已经列过各任务人控时长占比和无接管次数。这里重新按尝试分组，另算九种任务之间所有组合的先后。倒茶时人控帧占比只比换纸巾低约 0.75 个百分点，出现过人控的尝试占比却高了约 31.24 个百分点。三十六对中，按这两项来排有十三对次序相反，十三对相同，十对有平手。

一段倒茶记录平均约 205 秒，换纸巾约 43 秒。如果先在每段内算人控时间占比，再把每段当成一票，倒茶约 8.162%，换纸巾约 8.146%，倒茶原本更低的占比就反过来了。选指标要先想清楚，手里是要接下一百份任务，还是要看一小时录像。

把同一套程序用在这组数据上，每次尝试当成一车，操作者每次切换就另起一格。人的控制区间记成有标记。所有尝试都缺成败结果，3,068 次出现人控，另 279 次没记到人控，仍然无法确认完成。这里的计划表也是从录像标注推的，所以只能检验如何分组和处理未知，没法发现原始录像就漏掉的事。它和 Atlas 工厂试验没有数据往来。

[Data credit and changes](NOTICE) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
