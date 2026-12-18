# 一个人能照看六台机器人吗？

**[直接体验 ↗](https://tryu-ai.github.io/robot-queue-replay/#zh)** · [English](README.md) · [离线单文件](index.html) · [研究与复算](STUDY.md)

把真实的接管片段放进六条**模拟**作业线。平均人工控制时间占 11.4%，六条线的名义平均需求约为 0.685 人。但同一时刻有人同时请求接管，平均数就答不出要等多久。

[![六条模拟作业线的人手比较](preview.png)](https://tryu-ai.github.io/robot-queue-replay/#zh)

**[219 件放对了。哪几车全程顺利？](https://tryu-ai.github.io/robot-queue-replay/carts/zh/)** 从 C03 摘下一张橙签，挂到 C01 上。还是十二车每件都放对了，复查台却少来一车。[拿自己的两张表查](https://tryu-ai.github.io/robot-queue-replay/carts/zh/#files) · [数字从哪来](carts/README.zh.md)

**[每分钟查一次，怎么还会漏掉一小时？](https://tryu-ai.github.io/robot-queue-replay/hour/zh/)** 一台实验室机器人的记录里，421 次整分钟检查都能看到成功结单。起点挪到两次检查之间，却有整整一小时零成功。用三列 CSV 离线对照整班平均、分小时和任意一小时的结果。[数据与复算](hour/README.zh.md)

**[还没开工，就已超期？→](https://tryu-ai.github.io/robot-queue-replay/deadline/#zh)** 另一份实验室记录里，一台移动机器人执行 1,038 个套件请求，成功率 99.2%，按程序生成的期限算，准时成功率只有 80.9%。试着把每单执行时间减半，再把验收终点从整单完成切到装配工位。[方法与出处](deadline/STUDY.md) · [离线试算](deadline/index.html)

**[如果前面的任务也能提前完成？](https://tryu-ai.github.io/robot-queue-replay/deadline/sequence/#zh)** 在 4,815 步中保留原始顺序。假设成功配送的每步时间都缩短 20%，固定每单起点能多准时 12 单。允许后面的配送也提前则多准时 24 单。两种情景都采用实验室记录，不能预测现场收益。

**[多加四台车，能多做几单？](https://tryu-ai.github.io/robot-queue-replay/fleet/#zh)** 同一批订单，12 台和 16 台并排回放。先到先行时，16 台第一批领先，64 批里却有 46 批落后。可以换规则、改截止时间或试试空车等候位。[4,608 次模拟和本地方案对比](fleet/README.zh.md)

## 一分钟试三件事

1. 保持默认值。第 1 次重排时，1 人处理，有 1,772 / 6,408 次请求等了 5 秒以上（严格大于）。2 人处理，同一批工作为 95 / 6,408。页首 27.3% 和 1.4% 是 100 次重排的中位数，下方是可复算的某一次。
2. 把每次交接改成 2 秒，或只比较某个任务。打开完整对比和回本测算。累计少等一个小时，整批完工可能只提前几分钟。两项收益不要重复计算。
3. 打开“请求扎堆”。7 次虚构请求，每次 6 秒。第一条和最后一条相隔 60 秒。只改它们的疏密，就能看见排队变化。也能在“本地 CSV”试自己的两列数字。

源数据特意收录大量有干预的情况。各组片段没有统一时钟，实验不能说明现实车队每隔多久需要接管、几台设备配一人或怎样保证安全。适合做交付前的假设检查。完整工况要另行验证。

## 如何使用自己的输入

从 GitHub 下载 [index.html](index.html)，断网也可以打开。页面不加载远端脚本，不上传文件，不放统计代码。在线托管会收到通常的网页访问请求。只用允许使用的匿名数字。不要提交原始日志、真实时间戳、账号、项目名、订单、图片或设备编号。

```csv
arrival_s,service_s
0,8.2
1,4
5.5,6
```

到达秒数从共同起点开始，处理秒数不含等待和页面里另外指定的交接时间。表头固定，两列数字，最多三位小数。相对到达不超过 31 天，单次处理大于零且最多 24 小时。文件上限 2 MB，最多 5 万行。超出精确计算范围时分时段复查。

请求按时间排序，同时到达按输入顺序，首条平移到零秒。这里固定每条请求的到达时刻。机器人情景则假设一条作业线遇到请求时会暂停，之后的工作顺延。两个模型适用的业务不同。导出只含 A、B 两行汇总，不含原记录、文件名或成本假设。清除、重置或切换数据模式可清空输入。

## 复算和反馈

[实验方案](plan.md) · [逐次计数](data/primary.csv) · [全部场景摘要](data/results.json) · [复跑命令](README.md#reproduce)

欢迎提交**公开或虚构**的反例，注明设置和重排编号。请勿发送私人资料。项目为独立研究，使用 AI 辅助开发、分析与写作。原创软件采用 [Apache 2.0](LICENSE)。区间改编自 [BodenAI 的 RW-RL-HIL](https://huggingface.co/datasets/BodenAI/RW-RL-HIL-Dataset) 和 [RW-RL 母集](https://huggingface.co/datasets/MINT-SJTU/RW-RL-Dataset)，改编数据和衍生结果采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。[完整署名与改动](NOTICE)。
