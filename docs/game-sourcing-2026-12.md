# 候选小游戏调研（2026-12-24）

目标：给四两游乐场补充“能玩很久”的小游戏，而不是单纯把数量从 13 加到 30。

## 结论先行

1. **第一批优先做“每日谜题五件套”**：数独、扫雷、水排序、数织、点灯。它们都有随机/可验证生成、规则一眼懂、单局 3–10 分钟、适合每日挑战和连续打卡，是补足 2 小时可玩性的最低成本方式。
2. **第二批补“无尽街机”**：贪吃蛇、打砖块、Dino Run、Merge Drop、Bubble Shooter、Stack Tower、Cross Road。它们天然支持分数追逐、难度递增和每日种子。
3. **大型候选单独评估**：魔塔（长线 RPG）、羊了个羊式消除、五子棋/四子棋 AI 对战。内容量大，适合作为“旗舰”，不要和普通小游戏同一批铺开。
4. **不要直接整包 iframe 搬运**。只复用 MIT 逻辑/机制或重新实现，UI 统一成现有暖奶油 + 苔绿/陶土橙风格；保留版权声明，第三方图片/音频/字体先核对许可证。

## 已核实的来源

| 来源 | 规模 / 特点 | 许可证 | 适合用途 |
| --- | --- | --- | --- |
| [mashukui/web-games](https://github.com/mashukui/web-games) | 48 款零依赖单文件 HTML5；8 语言；PC/手机适配；含数独、扫雷、水排序、数织、点灯、贪吃蛇、打砖块、Dino Run、Merge Drop、Bubble Shooter 等 | **MIT**（已核对 LICENSE） | 快速看机制、取可移植逻辑；单文件质量需逐款验收 |
| [yanjingtu/games](https://gitee.com/yanjingtu/games) | 74 款纯 HTML5 单文件；动作 17 / 音乐 3 / 益智 28 / 棋牌 11 / 休闲 15；含魔塔、羊了个羊、五子棋 AI、华容道、数织、点灯、猜词、连连看、记忆翻牌等 | **MIT**（已核对 LICENSE） | 大量候选池；优先挑经典益智和棋牌 |
| [yanjingzhan/browser-puzzle-engines](https://github.com/yanjingzhan/browser-puzzle-engines) | 纯 ES module、零依赖：唯一解数独（easy/medium/hard + 每日 UTC）、2048（每日种子）、5 字母 Wordle（每日答案）、Spades 计分；自带 Node 测试 | **MIT**（已核对 LICENSE） | 直接作为“每日挑战”逻辑层，UI 重做 |
| [MkThingsHQ/mkgame-sudoku](https://github.com/MkThingsHQ/mkgame-sudoku) | 猫咪主题数独：80 个手工关、每日谜题、自动标记/提示/撤销/续玩、本地完成历史与排行、中英界面 | **MIT**（代码）；第三方素材见仓库 THIRD_PARTY_NOTICES | 数独产品化参考；TanStack/React/Cloudflare，不建议整包搬 |
| [MkThingsHQ/mkgame-poly](https://github.com/MkThingsHQ/mkgame-poly) | 8×8 积木拼图，**1,010 个关卡** | **MIT** | “关卡包 + 关卡选择/进度”参考 |
| [MkThingsHQ/mkgame-blocks](https://github.com/MkThingsHQ/mkgame-blocks) | 方块消除：经典 + 无尽 + 每日挑战 | **MIT** | 每日挑战与无尽模式参考 |
| [open-era/OpenGames](https://github.com/open-era/OpenGames) | MIT 的 2D WebGL2 / Three.js 浏览器游戏工程框架（不是现成游戏） | **MIT** | 以后做更重 2D/3D 玩法时的工程底座参考 |

> 许可证核对日期：2026-12-24。MIT 复用需要在仓库保留原版权与许可文本；不要复制未授权的封面、角色、音乐、字体或关卡素材。

## 候选清单

### P0：每日谜题 / 可验证生成（最优先）

| 候选 | 为什么适合 | 现有来源 | 集成难度 | 2 小时循环 |
| --- | --- | --- | --- | --- |
| **数独** | 经典规则、难度分层、唯一解可验证；每日题天然适合打卡 | web-games、browser-puzzle-engines、Mkgame-sudoku | 中 | 每日题 + 连续天数 + 难度/专家段位 + 完成时间榜 + 成就 |
| **扫雷** | 首点安全、三档难度、计时/旗帜；随机局无限重开 | web-games、yanjingtu/games | 小–中 | 每日种子 + 三档最佳时间 + 连胜 + 无猜测/速通徽章 |
| **水排序** | 每副牌验证可解；随机生成；一局 2–5 分钟 | web-games、yanjingtu/games | 小 | 每日牌局 + 步数最少挑战 + 连续通关 + 多管数难度 |
| **数织 Nonogram** | 逻辑推理深度高，容易做 10×10/15×15 关卡包 | web-games、yanjingtu/games | 中 | 每日 3 题（小/中/大）+ 关卡包 + 完成图鉴 |
| **点灯 Lights Out** | 每局可解；规则 10 秒学会；随机棋盘容易无限 | web-games、yanjingtu/games | 小 | 每日随机盘 + 最少步数 + 多尺寸难度 + 无尽随机关 |

### P1：无尽街机 / 分数追逐

| 候选 | 来源 | 许可证 | 备注 |
| --- | --- | --- | --- |
| 贪吃蛇 Snake | web-games / yanjingtu | MIT | 无尽 + 速度递增 + 每日种子；经典但需重做美术 |
| 打砖块 Breakout | web-games | MIT | 无尽关卡 + 道具 + Boss；适合分数追逐 |
| Dino Run | web-games | MIT | 无尽跑酷 + 速度递增；移动端适配要检查 |
| Merge Drop（合成大西瓜） | web-games | MIT | 物理合成 + 无尽分数；视觉可统一成花圃风格 |
| Bubble Shooter（泡泡龙） | web-games | MIT | 关卡/无尽 + 连锁；有成熟循环 |
| Stack Tower | web-games | MIT | 单指无尽 + 高度榜；适合碎片时间 |
| Cross Road | web-games | MIT | 过马路 + 过河；节奏类无尽 |
| Slingshot | web-games | MIT | 弹弓物理 + 精准度；可做每日靶场 |
| 记忆翻牌 Memory Match | web-games | MIT | 三档难度 + 每日牌局；短局高频 |
| 五子棋 / 四子棋 AI | yanjingtu / web-games | MIT | 人机对战；可加每日残局/段位 |

### P2：大型候选 / 旗舰潜力

| 候选 | 来源 | 为什么值得单独评估 | 风险 |
| --- | --- | --- | --- |
| **魔塔 Magic Tower** | yanjingtu/games | 有数值成长、钥匙、装备、楼层；单款可能天然 1–2 小时+ | 内容/平衡/美术量大；需要关卡编辑器或数据表 |
| **羊了个羊式堆叠消除** | yanjingtu/games | 消除 + 堆叠 + 道具；传播性强 | 版权/玩法借鉴边界、难度曲线、广告依赖要避免 |
| 中国象棋 / 黑白棋 / 西洋跳棋 | yanjingtu/games | 棋类可长期玩；AI 可分级 | AI 强度、规则正确性、移动端棋盘交互 |
| 华容道 / 数字华容道 | yanjingtu/games | 随机可解滑块；每日题 | 需要保证生成可解；与现有推箱子有重叠 |
| 猜词 Wordle（中文/英文） | browser-puzzle-engines / yanjingtu | 每日一词 + 分享 + 连胜 | 中文词库需自建；避免照搬 NYT 素材 |
| 连连看 / 消消乐 Match3 | yanjingtu/games | 易上手、可做关卡包/每日 | 美术量大、同质化；要找到差异化 |

## 推荐路线

### 第一批（下一个迭代）

**数独 + 扫雷 + 水排序**，并做一个统一的“今日挑战”入口：

- 每天一个日期种子（`YYYY-MM-DD`），同一天所有设备同一题；
- 每款记录：今日是否完成、最佳用时/步数、连续天数、历史最佳；
- 首页显示“今日 0/3”，完成后给一个小徽章；
- 提供“继续普通模式”入口，不强迫每日。

为什么是这三款：生成逻辑可验证、规则成本低、重开率高、和现有 13 款不重复；能最快把“单款 2 小时”变成“每天 5–10 分钟回来一次”的长期循环。

### 第二批

贪吃蛇、Dino Run、打砖块、Merge Drop、Bubble Shooter；每款先做“无尽 + 最佳分数 + 每日种子”，不做重剧情。

### 第三批

如果要做旗舰：从 **魔塔** 或 **塔防/合成进化** 中选一款做深（关卡包、构筑、成就、图鉴），不要同时铺 13 款。

## 接入检查清单

- [ ] 逻辑层与渲染层分离，放 `src/logic/` 并补 `tests/*.test.mjs`
- [ ] 统一 `meta.js` 文案、封面、难度、时长、标签
- [ ] 手机触控 / 键盘 / 减少动效 / 色弱对比检查
- [ ] 接入现有存档、最佳成绩、导出/导入
- [ ] 有 `?qa=1` 只读调试接口（非倒计时可加速；倒计时保持真实）
- [ ] 保留 MIT 版权与许可，新增 `THIRD_PARTY_NOTICES.md` 记录来源
- [ ] 不直接复制第三方图片/音频/字体；用现有程序化绘制或自有封面
- [ ] 真实有头 Chrome 回归，不用 headless 作为验收依据

## 参考链接

- [mashukui/web-games](https://github.com/mashukui/web-games)
- [yanjingtu/games](https://gitee.com/yanjingtu/games)
- [browser-puzzle-engines](https://github.com/yanjingzhan/browser-puzzle-engines)
- [MimoDoku](https://github.com/MkThingsHQ/mkgame-sudoku)
- [mkgame-poly](https://github.com/MkThingsHQ/mkgame-poly)
- [mkgame-blocks](https://github.com/MkThingsHQ/mkgame-blocks)
- [OpenGames](https://github.com/open-era/OpenGames)

