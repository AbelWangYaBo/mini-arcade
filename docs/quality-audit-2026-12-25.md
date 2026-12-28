# mini-arcade 质量审计（2026-12-25）

> 背景：用户指出上一轮参考来源价值低、验收只看“能运行/清单通过”，没有回答“游戏本身是否好玩”。这份文档不再用“功能齐全/无报错”当通过标准，改为按体验维度自评，并只把 2–3 款当旗舰继续投入。

## 参考标杆（换掉商店列表/SEO 文）

- **Peggle**（PopCap）：Metacritic 85；GameFAQs 用户评分 8–10。弹珠反弹、清橙色目标、特殊球、连击与“最后一颗”的爽感，是弹珠花园最直接的对标。  
  https://gamefaqs.gamespot.com/iphone/948548-peggle/reviews
- **Suika Game**（Aladdin X）：2023 年 Switch 销量突破 200 万份，靠“空间约束 + 同阶合并 + 连锁”单机制出圈；对应原始超进化的空间合成方向。  
  http://game.zol.com.cn/840/8400532.html
- **Water Sort Puzzle**（IEC Global）：水排序品类头部；核心是玻璃管、连续液柱、倒水动作和“不会卡死”的松弛感。  
  https://www.taptap.cn/app/205107/all-info
- **OpenCritic 历史最佳解谜游戏榜**：用于校准“高口碑解谜”的完成度/打磨基线，而不是应用商店下载量。  
  https://opencritic.com/browse/oculus/all-time/score/puzzle

## 体验评分（1–5，自评，不是最终验收）

权重：钩子 25% / 决策深度 25% / 手感与反馈 25% / UI 可读性 15% / 重玩与变化 10%。

| 游戏 | 钩子 | 决策 | 手感/反馈 | UI | 重玩 | 加权 | 判断 |
|---|---:|---:|---:|---:|---:|---:|---|
| 弹珠花园 | 5 | 4 | 4 | 4 | 5 | **4.35** | 旗舰候选：一球多橙连击、反弹路线、远征工具 |
| 原始超进化 | 4 | 4 | 4 | 4 | 4 | 4.00 | 旗舰候选：相邻自动合并/连锁，重做后待手感实测 |
| 机器人棋阵 | 4 | 4 | 4 | 4 | 4 | 4.00 | 策略补充：3 档 bot + 随机过载 |
| 水排序花园 | 4 | 3 | 4 | 4 | 3 | 3.60 | 旗舰候选：液态视觉已重做，核心仍是成熟品类 |
| 数独庭院 | 4 | 4 | 3 | 4 | 3 | 3.65 | 类型成熟，靠笔记/无猜/专家待补 |
| 扫雷花园 | 4 | 4 | 3 | 4 | 3 | 3.65 | 类型成熟，无猜是差异点 |
| 挪车逃生 | 4 | 3 | 4 | 4 | 3 | 3.60 | 自动驶离/新车辆已补，仍是成熟品类 |
| 一键挪车 | 4 | 3 | 4 | 4 | 3 | 3.60 | 新季补充，规则轻 |
| 四色车位 | 4 | 3 | 4 | 4 | 3 | 3.60 | 新季补充，三消 + 等待位有组合感 |
| 方块庭院 | 4 | 4 | 3 | 3 | 4 | 3.60 | 类型成熟，UI/反馈可再打磨 |
| 跳跳云 | 3 | 3 | 4 | 4 | 3 | 3.35 | 教学已修，单键深度有限 |
| 推箱子 | 3 | 4 | 3 | 3 | 3 | 3.25 | 关卡感强但节奏慢 |
| 一箭清空 | 3 | 3 | 3 | 3 | 3 | 3.00 | 更像小游戏，钩子不够强 |
| 字字成章 | 3 | 3 | 3 | 3 | 3 | 3.00 | 词库/关卡量决定上限 |
| 2048 花圃 | 3 | 3 | 3 | 3 | 3 | 3.00 | 类型成熟但同质 |
| 小人大作战 | 3 | 3 | 3 | 3 | 2 | 2.85 | 旧款，核心吸引力弱 |
| 进化小兵 | 3 | 3 | 3 | 3 | 2 | 2.85 | 旧款，核心吸引力弱 |
| 无敌消除 | 3 | 2 | 3 | 3 | 2 | 2.60 | 旧款，缺少独特钩子 |
| 火眼金睛 | 3 | 2 | 3 | 3 | 2 | 2.60 | 观察类，重玩弱 |

> 说明：这不是“官方评级”，只是把“愿不愿意主动再开一局”拆开看；真正结论要靠用户/真人试玩。上一轮 WorkBuddy / BlueLake 的“通过”属于回归验证，不是这张表。

## 本轮质量动作

- **暂停新增游戏/成就**；不再以 19 款 / 95 成就作为成果宣传。
- 先做 **弹珠花园** 的一层技巧深度：一球连撞多颗橙色 → 连击加分（×2 +40、×3 +80…），并有浮动文字/音效反馈；鼓励找反弹路线而不是随手打一颗。
- 下一步候选：原始超进化、水排序；其他游戏保留但不平均投入。
- 封面：mmx 适合氛围/材质，不适合精确玩法结构（四色车位画成 4×2 编号位、机器人棋盘画成 5×5）。等用户提供 Blender/其他模型/插画方案后再替换；不继续用不准确的封面误导。

## v21.4 连击实机验证（独立 Chrome，5180 / index-JLDFNF9Q.js）

- 4 橙一发：浮字 `连击 ×2 +40`、`×3 +80`、`×4 +120`（合 240），Δscore 830；5 橙 Δ1010；3 橙 Δ430；单橙 Δ100、单橙+绿 Δ150、纯蓝 Δ10，无连击误触。
- chain 音效：4 橙发射产生 3 对 660→880 triangle；单橙只有 shoot 音。
- 第 1 关连击后进入第 2 关，第一球单橙 Δ100、无连击浮字；同关第 2 球 2 橙只出 ×2 +40 —— 计数正确重置。
- 0 console exception / 0 error log / 0 失败请求。证据：`.artifacts/v214-marble/`。
- 备注：弹珠物理用真实帧 dt，同一 seed/同一角度多次重开命中数会有波动；不是关卡种子不稳定。

## v21.5：最后一颗高光

- 清掉最后一颗橙色花苞：慢镜头约 1.1s（0.42 倍速）+ 额外 150 分 +「最后一颗！+150」浮字；普通清场仍保留原有过关奖励。
- 纯逻辑测试 `marbleLastHitBonus` 覆盖；231 项全量测试通过。

### v21.6 修正

- 独立 QA 发现 `leftBefore` 在 `stepMarbleBall` 标记命中后才取 → 普通路径 Fever 永不触发；改为 `targetsAfterHit + 本次橙色命中数` 还原命中前数量，并补 `marbleTargetsBeforeHit` 回归测试。

### v21.6 实机复测（独立 Chrome，5180 / index-D5k-YJOD.js）

- 剩 1 橙 → 最后一击：score 1080→1330（+100 橙 +150 最后一颗）；浮字「最后一颗！+150」；feverMs 峰值 ~1084ms；慢镜头速度 ~0.40–0.42×；hint 切换正确。
- 普通清场（debugClearTargets）不误触发 Fever；连击 5 橙 Δ1050 正常；下一关 feverMs=0、无残留。
- 0 console error / 0 error log / 0 失败请求；证据 `.artifacts/v216-marble/`。
- 结论：v21.6 修复有效，①–④ 全过。

## v21.7：水排序 999 关曲线

- 之前 999 关颜色数固定，后半程只是重复；现在每 100 关增加一种颜色：轻松 5→6→7，挑战 7→8→9，空管仍 2 根。
- `createWaterSortLevel` 用 `waterSortLevelConfig`；新增高关测试（easy 100/200、standard 200/999），并加 `debugGo(index)` 供 QA 检查 9 色/11 管布局。

### v21.7 实机复测（独立 Chrome，5180 / index-DcnF0W2h.js）

- 曲线按实现：`extraColors = min(2, floor(index/100))`，`debugGo` 为 0-based（显示关卡 = index+1）。轻松：5→6 色在 index100（关卡101），→7 色在 index200（关卡201）；挑战：7→8 色在 index100，→9 色在 index200。空管恒 2。
- 挑战 index200（关卡201）9 色 11 管：1440 与 390 宽均无横向溢出、不裁切、11 管中心全部可命中；真实点击倒水成功。1440 行 6+5，390 行 6+5（tube 40×160）。
- 9 色关 `debugSolve()` 返回 true（390 视口 18 步/2554 分；1440 25 步/5052 分），结算/下一盘正常；轻松 7 色亦正常。
- 0 console error / 0 error log / 0 失败请求；证据 `.artifacts/v217-watersort/`。
- 备注：QA 脚本里的 199/200 期望值混用了轻松与挑战两个模式，实现/README/测试一致，非 bug。

## v21.8：首页编辑精选

- 首页最前新增「编辑精选」条，只推三款旗舰：弹珠花园（一球连击/最后一颗慢镜头）、原始超进化（相邻自动连锁）、水排序（液态倒水/999 关曲线）。
- 主导航加「编辑精选」，hero 次 CTA 改为「先玩编辑精选」；第五季新作仍保留在后续条。

### v21.8 / v21.8.1 实机复测（独立 Chrome，5180 / index-Bjp1wXK2.js）

- 首页「编辑精选」位于 profile/quest 之后、new 之前；3 个 chip 封面加载并分别进入 marble/primal/watersort；导航第一项与 hero 次 CTA 都能滚到 #flagship；1440/390 均 19 卡、无横向溢出、0 console error。
- 390 既有孤儿修复：第五季标题在 390 为 27.3px / 360 为 25.2px，均 2 行（末行 12 字），1440 仍 44px 2 行；无溢出。
- 证据 `.artifacts/v218-home/`、`.artifacts/v2181-home/`。

## v21.9：Blender 真实结构封面

- 新增 `scripts/blender/render_covers.py`（Blender 5.3.1 + Eevee），输出 `.artifacts/blender-covers/{matchpark,robot,parking}.png`，再用 cwebp 转 WebP 替换三张旧 mmx 封面。
- matchpark：真实 6×6 单格箭头车布局（standard level 0 / seed 7，15 车）+ 顶部 7 个等待位（3 个薄荷车示三连）+ 4 色；robot：真实 7 列×6 行棋盘 + 红/绿棋子 + 黏土机器人；parking：真实 6×6 布局（standard level 20 / seed 11，8 辆 2–3 格箭头车）+ 右侧出口。
- 修复首轮：matchpark 单格车箭头加长变窄（可辨认方向）；parking 去掉被裁切的盆栽；robot 首轮即通过。

### v21.9 实机验证（独立 Chrome，5180 / index-Bjp1wXK2.js / commit 625acff）

- 首页第五季 3 个 chip + 游戏库 3 张新封面均 `complete=true`、1536×1024；浏览器取回的 sha256 与本地新 `public/assets/covers/*.webp` 一致（parking `7804b12c…`、matchpark `c2897463…`、robot `a43dcc0d…`）。
- 96×64 灰度 MAE：new-vs-Blender = 0.40 / 0.39 / 0.39；old-vs-Blender = 97.95 / 48.24 / 44.50 → 展示的确实是 Blender 新图。
- 游戏内不引用 cover；复制成绩卡是纯文本；1440/390 两宽度 35 张图全部加载、broken 0、无 4xx、0 console error。
- 证据 `.artifacts/v219-covers/`（season5 / library-last3 / flagship 截图 + covers.json）。

## v21.10 / v21.11：字字成章公开数据扩容与清洗

- 数据：chinese-xinhua 31k 成语按 jieba 词频取 1,200 条；唐诗三百首转简体、5/7 字句、按诗句签名去重并去掉误署名，生成 285 首；与手写 189 成语 / 35 诗合并后 **1,315 成语 / 313 诗**。数据管线 `scripts/data/build_idiom_data.mjs`，来源/许可 `docs/data-sources.md`。
- QA v21.10 发现源数据脏字符 `◇×‖[]` 与 14 组重复诗；v21.11 清洗并补回归测试：释义脏字符 0、诗句方括号 0、诗签名重复 0；234 项测试。
- 实机（独立 Chrome，5180 / index-D-DeTgEY.js）：真实玩 10 题（6 诗 4 成语）无脏字符、无重复诗；关山月 `[戍]` 已清洗；390 长释义/长诗展开无横向溢出；0 console error / 0 失败请求。证据 `.artifacts/v2111-idiom/`。

## v21.12 / v21.13：字字成章 · 汉兜模式

- 新增 `src/logic/handle.js` + `src/games/handle.js` + `src/styles/handle-v2.css`：4 字成语 Wordle，挑战 6 次 / 轻松 8 次；字与拼音（声母/韵母/声调整体）都按绿/黄/灰反馈；输入校验（长度/词库/重复）；胜负 overlay、得分、再来一局、换回限时拼字。
- 路由支持 `#/play/idiom?mode=handle`；`idiom` 页加「玩汉兜」入口。
- QA 首轮发现拼音状态算对但未渲染；v21.13 加独立拼音胶囊（绿/黄/灰，任意字色可读）、hint 分字/拼音计数、局号递增。
- 实机（独立 Chrome，5180 / index-tQZXsu2C.js）：`焕然一新` vs `忠心耿耿` 的 xīn 黄胶囊、vs `深入人心` 的 xīn 绿胶囊，DOM 与 debug/离线复算一致；hint 计数正确；局号 1→2→3→4；390 胶囊都在 tile 内、无溢出；0 console error / 0 失败请求。241 项测试。证据 `.artifacts/v2113-handle/`。

### v21.14：汉兜提示与每日汉兜（独立 Chrome，5180 / index-CYO7JKxb.js）

- 「提示一个字」每局一次：显示第 N 位字 + 拼音，不消耗猜测次数；已猜出的绿色位会被避开；按钮禁用、下一局/重开恢复、同局重复点击无效。
- 「每日汉兜」链接 `#/play/idiom?mode=handle&daily=2026-12-25` → 答案脚踏实地（与 dailySeed 推算一致）；同 URL 重载 2 次一致；换日期答案变本加厉；非每日答案随机且不同。
- 0 console error / 0 失败请求；证据 `.artifacts/v2114-handle/`。

## v21.15：字字成章 · 飞花令（连字成诗）

- 新增 `src/logic/feihua.js` + `src/games/feihua.js` + `src/styles/feihua-v2.css`：关键字（月/花/风/山…）+ 5×5 字阵；按 8 方向相邻格连出五言诗；连对展开整首诗；5 句结算；提示下一步/清空重连/重新开局/每日飞花令。路由 `#/play/idiom?mode=feihua`。
- 实机（独立 Chrome，5180 / index-CQPhcNOB.js）：真实点 `debug().path` 连对《望月怀远》并展开；5 句结算 455 分（500−3×15 提示）；提示/回退/非相邻/连错清空均正确；390 5×5 字阵 60×60 无溢出；每日同种子一致；0 console error / 0 失败请求。247 项测试。证据 `.artifacts/v2115-feihua/`。

### v21.16：汉兜战绩分享 + 多设备复测

- 汉兜胜负 overlay 加「复制战绩」：`handleShareText` 生成 `四两游乐场 · 汉兜 N/M [· 每日]` + 字/拼音两列 emoji（🟩🟨⬜）；真实剪贴板逐字节一致；toast「已复制汉兜战绩，去分享吧」；0 console error。证据 `.artifacts/v2116-share/`。
- WorkBuddy 第二十三轮（v21.13 旧包 index-CoRozusw）：汉兜 / 题库 / 弹珠连击 / 水排序 999 / 首页精选 / 19 款回归全项通过；指出旧包 `POEMS` 320 条有 7 组重复内容。当前源码 `POEMS` **313 条且按 `lines.join('|')` 唯一 313**（base + generated 都按内容签名过滤），旧包问题已在 v21.11 后清理；已回告。
- BlueLake v21.13：汉兜、编辑精选、Blender 新封面、题库文案通过；未逐项测弹珠/水排序（robot-dev 已覆盖）。

### v21.17：首页「FRESH MODES · 字字成章」新玩法条

- 首页编辑精选下新增 `#fresh-modes`：两枚入口卡「汉兜 / 飞花令」，分别直达 `#/play/idiom?mode=handle` / `?mode=feihua`。
- 独立 Chrome（5180 / index-B8ttSvx4.js）：1440 两列（chip 324×72），390 纵向堆叠（341×72），h2 2 行、无溢出/无越界；与相邻 strip 间距 1440=78 / 390=42 一致；两枚真实点击均进入对应模式；0 console error / 0 失败请求。证据 `.artifacts/v2117-fresh/`。

### v21.18：汉兜复制战绩 LAN http 回退

- WorkBuddy 发现 LAN http 非安全上下文 `navigator.clipboard` 不存在时复制失败；v21.18 `copyText` 增加 textarea + `execCommand('copy')` 回退（clipboard 不存在/被拒都回退）。
- robot-dev 真机 `http://192.168.1.184:5180`（isSecureContext=false、clipboard undefined）：toast 成功、execCommand 1 次 result=true、pbpaste 文本逐字节正确；localhost clipboard undefined / writeText 抛 NotAllowedError 两种回退成功；正常 localhost 仍只走 writeText（execCommand 0 次）；0 console error。证据 `.artifacts/v2118-copy/`。
- WorkBuddy 第二十四轮（v21.16）：首屏、313/313 去重、汉兜提示/战绩/每日、飞花令 5 句、回归、控制台全项通过。

### v21.19：字字成章顶部三段式玩法导航

- 新增 `src/games/idiom-modes.js` + `src/styles/idiom-modes.css`：限时拼字 / 汉兜 / 飞花令 三 tab，当前项 `is-active` + `aria-current="page"`；quiz/handle/feihua 三页共用，daily 路由 active 仍正确。
- 独立 Chrome（5180 / index-VDU1uyFn.js）：6 连真实点击切换全成功；1440 nav 单行、390 三 tab 各 107×33 等分无换行无溢出、命中；quiz/handle/feihua 原有流程回归通过；0 console error / 0 失败请求。证据 `.artifacts/v2119-modes/`。

## v21.20 / v21.21：原始超进化 · 相邻同阶合并预览

- 选中一只神兽后，相邻同阶（会自动合体）的格子加 `.is-merge-preview` + 绿色高亮 + 右上「可合体」标签；aria-label 追加说明。
- QA v21.20 发现 390 下标签遮住神兽名字（overlapName 116px²）；v21.21 挪到右上、移动端 8px 字；复测 overlapName=0 / overlapBadge=0 / 不遮邻格、不裁切；1440 不回归；点预览格/取消/滑入后预览清除，滑动/连锁/提示原逻辑通过；0 console error。证据 `.artifacts/v2121-primal/`。

### v21.22：PWA 快捷方式 + 19 张封面全量离线缓存

- `manifest.webmanifest` 加 3 个 shortcuts：汉兜 / 飞花令 / 弹珠花园；`sw.js` CACHE_NAME v4，APP_SHELL 补到 19/19 张封面（之前漏 6 张）。
- 独立 Chrome（5180 / commit 0dddf4f）：manifest 3 shortcuts URL 可达并真实进入 handle/feihua/marble；SW activated；caches 只有 v4，31 条含 19 封面；造 v3/v2 假 cache 后重新激活已清；真断网（SW fetch reject + 页面 offline）重载首页 35 图全加载，离线汉兜/飞花令/弹珠均可挂载并玩；0 console error / 0 失败请求。证据 `.artifacts/v2122-pwa/`。

### v21.23–v21.25：汉兜结算释义 + 桌面/移动结果卡遮挡修复

- 汉兜胜负 overlay 在答案/拼音下加「释义」（从 IDIOMS 查答案；base/generated 均显示，长释义 51 字与数据逐字一致）。
- QA 发现 1440 长释义把卡撑高 50px，`focus()` 自动滚动后卡顶被 sticky 顶栏遮 46px；改 `.handle-result-overlay` 桌面也 fixed 全屏 + `padding-top:84px`，复测 scrollY=0、card top=84（顶栏底 69）、奖杯完整、按钮在视口。
- 又发现 390 顶栏 z=90 > overlay z=10 遮住卡顶 29px；overlay z-index 提到 220。复测 card top=32 / icon top=54 完整、elementFromPoint 命中卡、按钮可点、375=375；1440 保持已修；复制战绩/再来一局不回归；0 console error / warning / 4xx。证据 `.artifacts/v2123-handle/`、`.artifacts/v2124-handle/`、`.artifacts/v2125-handle/`。

## v21.26 / v21.27：字字成章 · 成语接龙（第 4 模式）

- 新增 `src/logic/jielong.js` + `src/games/jielong.js` + `src/styles/jielong-v2.css` + `tests/jielong.test.mjs`：当前成语末字 → 4 选 1 以它开头的成语；6 棒 / 挑战 60s / 轻松 70s；首下开始计时；对 +100、连对每棒 +20；错 -5s 清连对；时间到/6 棒结算。入口：`#/play/idiom?mode=jielong`、顶部第 4 tab、首页第 3 卡。
- QA v21.26 发现生成器高发自环（8 个首尾同字成语：为所欲为/日复一日… 52.8% 局中招）与 0.06% 空局；v21.27 修复：answer 禁止 === 当前词/已用词，无候选返回 null；起手只选有出边词 + 随机回溯 DFS 保证 6 棒不重复；连对计分改累计（接错不倒扣已得分）。
- 复测：旧种子 v2126-1 / v2126x-13 均 6 棒、无自环/重复/空局；5000 局模拟 self=0/empty=0/dup=0/坏选项=0；2 对 220 → 错后仍 220 → 再对 320；6 连对 900；超时/再来一局/390（4 tab 等宽、overlay z220）均通过；0 console error。253 项测试。证据 `.artifacts/v2126-jielong/`、`.artifacts/v2127-jielong/`。

### v21.28：接龙文案对齐 / PWA 第 4 shortcut / 多设备复测

- 接龙 HUD/说明改为「挑战 60 秒 / 轻松 70 秒」与 `seconds` 一致；`fresh-modes` 文案改「限时内」；manifest 加第 4 个 shortcut「成语接龙」；requirements 记录 mmx CLI 1.0.31 无 music 子命令（音频暂缓）。
- WorkBuddy 第二十五轮（v21.27 / 实际包 index-DO-DwXO6.js）：成语接龙真实试玩（首下计时、对 +100、错 -5s 清连对、800 分 / 6/6 / 错 1）、40 局生成器批量校验 self=0/empty=0/dup=0/坏链=0、4 tab/3 卡 390 无溢出、汉兜 LAN 回退、飞花令、合并预览、PWA 4 shortcuts、首页回归全项通过；0 console error。2 条观察仅为通知包名/捷径数滞后，实际最新包已对齐。

### v21.29 / v21.30：原始超进化 · 提示一步

- 新增「提示一步」按钮：`findPrimalMergeMove` 建议起点/落点；`.is-hint-from`（起点）+ `.is-hint-to`（落点）双高亮 + 标签 + aria；`debug().hintMove`；无候选时文案提示重来。
- QA v21.29 发现落点永远不亮（空单元格分支提前 return，未算 isHintTo）；v21.30 空分支补 `.is-hint-to` + aria；390 起点标签 top -8 避开 Lv 徽章。
- 复测：H1 摆盘 hintMove {4→5}，from/to 双 class/双标签/aria 正确；点起点选中后提示清；滑入/连锁/发现/重来清提示；1440/390 标签不压徽章/名字/不裁切；0 console error / warning / 4xx。证据 `.artifacts/v2129-primal/`、`.artifacts/v2130-primal/`。

### v21.31–v21.34：窄屏（360 / 320）结算卡与 4 模式回归

- 360×800：首页 3 卡、4 tab、接龙/汉兜/飞花令布局与按钮全部通过；320×568：首页 4 tab/3 卡/接龙选项/飞花令 5×5 无出界，但结算卡顶部被居中 flex 裁切。
- v21.32：移动端 `.handle-result-overlay` / `.jielong-result-overlay` 改 `align-items:flex-start; padding:16px`；v21.33：结果按钮 focus 加 `preventScroll:true`（320 汉兜打开瞬间 scrollTop=0、card top=16、icon/title 可见）；v21.34：`.feihua-result-overlay` 同样顶对齐（320 card top=16）。
- 复测：320 汉兜 lose/win、接龙、飞花令结算卡顶部/icon/标题可见、滚到底按钮可点、再来一局正常；390/1440 不回归；0 console error / warning / 4xx。253 tests。证据 `.artifacts/v2131-narrow/`–`.artifacts/v2134-feihua/`。
- manifest description 更新为 19 款 + 字字成章 4 玩法。

### v21.35–v21.37：320 既有结算卡（弹珠 / 水排序 / 限时拼字）

- v21.35 320 检查：限时拼字 OK；弹珠结算卡 top -26（icon 切 4px）；水排序 overlay 被 `.watersort-board-wrap{isolation:isolate}` 困住，顶栏 z90 盖住卡顶 61px。
- v21.36：`.marble-game .result-overlay` ≤780 顶对齐 + 16；水排序 `#watersort-overlay` 移出 board-wrap（舞台内），解除 stacking context；320 弹珠 card top 16、水排序 card 21–547 且 overlay 盖过顶栏；390/1440 不回归（水排序桌面卡 +3px，正常）。
- v21.37：marble 结果/工具/园丁/重试 focus 加 `preventScroll:true`；320 弹珠打开瞬间 scrollTop=0、card top=16、icon 38–94；390/1440 不回归。0 console error / warning / 4xx。253 tests。证据 `.artifacts/v2135-existing/`、`.artifacts/v2136-marble-ws/`、`.artifacts/v2137-marble/`。

### v21.38 / v21.39：320 全游戏结算卡扫雷（16 款）

- 扫雷发现 4 款：robot 顶栏压在 overlay 上（`.robot-stage{isolation:isolate}`）；jump card top -5、parking -4、primal 失败卡 -13（居中溢出）。
- v21.39：robot 去掉 stage isolation（overlay z220 盖过顶栏；棋盘/操作不回归）；≤780 给 `.jump-stage` / `.parking-stage` / `.primal-stage` 的 `.result-overlay` 顶对齐 + 16px。
- 复测：320 robot topbarHit 0、icon 46–102 完整、点第 4 列落子正常；jump/parking/primal-fail card top 16、滚到底按钮可点；primal complete 16–520；390/1440 不回归；0 console error。253 tests。证据 `.artifacts/v2138-sweep/`、`.artifacts/v2139-fix/`。

### v21.40：原始超进化 HUD 目标进度

- HUD 目标胶囊改为「目标：<desc> · 当前/目标」；与侧栏 `（x / y）`、`primalTrialProgress` 三方一致；初始/合成/连锁/试炼切换/天穹王座均验证。
- 1440/390 最长文案「同时拥有 2 只天穹兽 · 0/2」不裁切、不挤 HUD；390 pill 行数变化由得分数字变宽造成（与本次无关）；0 console error。253 tests。证据 `.artifacts/v2140-primal-chip/`。

### v21.41：320 顶栏紧凑（WorkBuddy 反馈）

- WorkBuddy v21.39 sanity：全项通过；唯一观察 320 下音效按钮 right=328 溢出 8px（doc scrollWidth 328）。
- v21.41：≤360px `.game-topbar` 紧凑（inner gap 8 / actions gap 6 / icon 38 / pill 8×11 / 返回 12px）。
- 复测 19 款 320：maxRight=320、docSW=320≤320；sound 38×38@185–223、help right 302≤305；真实点击 sound/help/back 18/19 通过（hero 初始 ready overlay 属既有设计，点开始后顶栏可点）；360/390 不回归；0 console error。253 tests。证据 `.artifacts/v2141-topbar/`。

### v21.42：原始超进化提示 · 空位点击也清除

- v21.30 可选观察：提示显示时直接点空位（未选中神兽）无反应、hint 仍留；v21.42 `onPointerDown` 空位且 selected=null 时清 hintMove + renderAll。
- 复测：H1 提示后点空位 1 或落点 5 → hintMove null、class/aria 清除、hint 恢复；再点提示一步恢复 {4,5} 双高亮；点起点/其它神兽/滑入不回归；320/1440 一致；0 console error。253 tests。证据 `.artifacts/v2142-primal-hint/`。

### v21.43：320 首页顶栏/导航检查

- 320×568：header brand 18–134、保存 36×36@173–209、CTA 218–302（≤305 clientWidth）；`.site-nav` ≤780 隐藏；无元素 >320；docSW 320=innerW；保存弹窗 274×490 可开可关；滚动/CTA/3 卡/4 tab 全通过；0 console error。证据 `.artifacts/v2143-home320/`。

### v21.44：首页「今日诗签」

- 新增 `scripts/data/build_daily_poem.mjs` → `src/logic/daily-poem-data.js`（31 条日签，来自 313 首诗词库）+ `src/logic/daily-poem.js`（日期 hash 稳定选签）+ `tests/daily-poem.test.mjs`；首页 `#daily-poem` 条显示 line/《title》/author +「去飞花令连诗」链接。
- 复测（index-CV-E9knx.js）：2026-12-26 = 江静潮初落 / 题大庾岭北驿 / 宋之问；Date override 12-25 / 2027-02-04 一致；1440/390/320 的 5 字/7 字/最长标题均不溢出、按钮可点、间距一致；真实点击进入飞花令；0 console error。255 tests。证据 `.artifacts/v2144-daily-poem/`。

### v21.45：接龙结算 · 已接成语链条

- 接龙结算 overlay 新增「已接」链条（trail 的词 + →；0 棒不渲染）；赢 6/6 / 输 3/6 / 0 棒三种结算与 `debug().trail` 逐项一致。
- 1440/390/320：chain 在卡内、不溢出、不挤按钮；320 赢卡 698/568 可滚，滚到底 3 按钮 hit self；0 console error。255 tests。证据 `.artifacts/v2145-jielong-chain/`。

### v21.46–v21.48：飞花令/接龙复制战绩 + 320 每日完成后 heading 修复

- v21.46：抽出 `src/lib/clipboard.js`（LAN http 回退），汉兜改走共享 copyText；飞花令/接龙结算新增「复制战绩」按钮。飞花令 5/5（含每日/提示）、接龙 6/6/3/6（含每日/接错）剪贴板文本与纯函数 exact 一致；320 4 按钮可滚到底可点；汉兜复制回归；0 console error。257 tests。
- v21.47/48：QA 发现 320 每日完成后「今日已完成 · 重玩」变长使 restart 溢出 6px；改 `.game-heading__controls.is-daily-done` 仅在长文案时换行（≤360）；320 fresh 恢复单行（284×58 与修复前一致）、daily done 2 行 docSW 320、restart 可点；390/1440 不回归。证据 `.artifacts/v2146-share/`、`.artifacts/v2147-heading-wrap/`、`.artifacts/v2148-heading-done/`。

### v21.49：WorkBuddy 第二十七轮（v21.48）轻量 sanity

- 强刷 `?v=round27&qa=1`，包名一致 index-DYac-IFl.js；0 console error / 0 加载失败。
- 今日诗签文案与 FNV-1a 日期 hash 一致；飞花令 5/5 复制（LAN http clipboard undefined → textarea 回退，无残留）；接龙 6 棒 900 分 + 已接链条 + 复制（同回退）；320 顶栏/首页 scrollWidth=320、无 overflow。
- 结论：全通过，可以交付，无观察。BlueLake 也已确认收到。

### v21.50：今日诗签「展开全诗」

- `daily-poem-data.js` 31 条日签补全 `lines`；首页诗签条内原生 `<details>`「展开全诗」。
- 复测 12-26 8 行与 `dailyPoemFor(...).lines` 逐项一致；1440/390/320 展开后不溢出、不压按钮/相邻区块、可收起；320 压力 10 行诗 / 7 字 8 行均通过；「去飞花令连诗」仍可点；0 console error。257 tests。证据 `.artifacts/v2150-poem-details/`。

### v21.51：今日诗签「复制诗签」

- 首页诗签新增「复制诗签」按钮：clipboard 文本 `「line」——《title》author\n四两游乐场 · 今日诗签\nhttps://abelwangyabo.github.io/mini-arcade/`；点按钮中心或 svg 图标一致；toast 正常，不误触飞花令链接。
- 320/390/1440 按钮 105×36、不重叠不溢出；展开/收起后仍可点；0 console error。257 tests。证据 `.artifacts/v2151-poem-copy/`。

### v21.52：首页分享成绩卡统一共享 clipboard

- `copyShareCard` 改用 `copyText`（-24 行重复回退）；1440/390/320 点击 → clipboard === `buildShareCardText` 6 行；非零档案复核通过；LAN http 回退 execCommand 成功、textarea 残留 0；toast 正常；0 console error。257 tests。证据 `.artifacts/v2152-sharecard/`。

### v21.53：WorkBuddy 第二十八轮（v21.52）轻量 sanity

- 强刷 `?v=round28&qa=1`，包名一致 index-SjZGH0Sa.js；0 console error / 0 加载失败。
- 今日诗签展开 8 句与选句/标题一致；复制诗签 LAN http 回退实际文本正确、无 textarea 残留；分享成绩卡 6 行文本正确；320 每日完成 heading 修复确认；飞花令复制回归正常。
- 结论：全通过，可以交付，无观察。

### v21.53–v21.55：PWA 冷缓存离线阻塞修复

- v21.53 离线回归发现：冷缓存（首次只开首页）断网后，游戏 lazy chunk 不在 SW 预缓存，4 个 idiom 模式全部「这一局没有加载起来」；暖缓存（访问过游戏）正常。
- v21.54：`vite.config.js` 增加 `precache-manifest` 插件，构建生成 `dist/precache-manifest.json`（21 个 hashed JS/CSS）；`public/sw.js` v5 安装时预缓存全部 chunk。复测：cache 47 条、manifest assets 全在；但 5180 `Vary: Origin` 导致 `caches.match` 失配，仍阻塞。
- v21.55：SW v6，导航两处 + 资产分支 `caches.match(..., { ignoreVary: true })`。
- 复测（全新 profile，5180）：v6 cache 47 条、v5/v4 假 cache 被清；断网重载首页 19 卡/35 图 broken 0/诗签全诗+复制正常；4 tab 各启动一局（飞花令/限时拼字/汉兜/接龙）均挂载；离线重载 jielong URL；320 离线首页+飞花令；离线阶段 0 console error / 0 4xx / 0 netFailures，49 请求 fromSW。证据 `.artifacts/v2153-pwa-offline/`、`.artifacts/v2154-pwa-cold/`、`.artifacts/v2155-pwa-v6/`。

### v21.56：WorkBuddy 第二十九轮（v21.55）PWA 冷缓存离线

- Windows Chrome：为 LAN 非安全上下文起只读转发代理（127.0.0.1:5180 → 192.168.1.184:5180），透传 `vary: Origin`；全新 profile，unregister + 删 cache，仅加载首页 → SW ready。
- 缓存 four-ounces-v6 47 条（21 hashed + 26 shell）；断网 reload 首页完整（19 卡/诗签/复制成绩卡）；4 tab 各启动一局（限时拼字/汉兜/飞花令/接龙）通过；断网 robot 也正常；在线无回归；0 console error。
- 结论：严格冷启动断网复现全通过，可以交付，无观察。

### v21.57：PWA 冷缓存离线 19 款全游戏挂载

- 全新 profile → 首次只开首页 → SW v6 ready（cache 47 条、21 assets 全在）→ offline → 逐张真点 19 张 `.game-card` 再返回：19/19 `.game-view[data-game]` 挂载、#game-title 正确、无 .game-error/加载失败。
- 离线阶段 0 console error / 0 4xx / 0 netFailures；62 请求 fromSW；20 个 JS chunk（index + 19 游戏）全部 fromSW。证据 `.artifacts/v2156-pwa-19games/`。

### v21.58：precache 构建期自检

- 新增 `scripts/check_precache.mjs`，`pnpm build` 变为 `vite build && node scripts/check_precache.mjs`：校验 `dist/precache-manifest.json` 覆盖 dist/assets 全部 JS/CSS、文件存在、`sw.js` 消费 manifest 且带 `four-ounces-v*` 版本。
- 实测：`precache OK: 21 assets (21 JS/CSS), sw.js v6`；257 tests；部署成功，线上仍 index-SjZGH0Sa.js。

### v21.59：今日诗签「朗读诗签」

- 首页诗签条新增「朗读诗签」按钮（浏览器 speechSynthesis，文本 `《title》，author。line1，line2…。`；lang zh-CN、rate 0.86、优先 zh-CN voice）；不支持 API 时 toast fallback。
- 复测：320/390/1440 与「复制诗签」并排 105×36、不挤不溢出；真点 `cancel → speak`，utterance 文本 === `poemSpeechText(dailyPoemFor('2026-12-26'))`、zh-CN voice；speaking 时再点 cancel +「已停止朗读」；mock pending 同样；不支持 API fallback；0 console error。限制：CDP 无法录真实声音，实际听感未验证。258 tests。证据 `.artifacts/v2159-poem-speak/`。

### v21.60：离开首页自动停止朗读

- 新增 `hashchange → speechSynthesis.cancel()`；复测：朗读中真点「去飞花令连诗」/游戏卡「一箭清空」→ 新路由挂载、speaking=false、cancel 被调；回首页再点朗读仍正常、再点一次停止；320/390 布局无变化；0 console error。258 tests。证据 `.artifacts/v2160-speak-stop/`。

### v21.61：WorkBuddy 第三十轮（v21.60）朗读诗签 sanity

- Windows Chrome 强刷 `?v=round30&qa=1`，包名一致 index-CEunBUfE.js；0 console error / 0 exception / 0 加载失败。
- 跨日自动切到「归卧南山陲」/《送别》/王维；朗读按钮 320/1280 与复制并排不溢出；Windows 中文语音 22 条、选中 Microsoft Huihui；utterance 全诗 6 句、lang zh-CN、rate 0.86；再点/切路由 cancel；API fallback；复制诗签无回归。
- 结论：全通过，可以交付，无观察。

### v21.61：v21.60 主包冷缓存离线 quick

- 全新 profile：cache 47 条（26 shell + 21 assets），断网重载首页 19 卡；12-27 诗签「归卧南山陲」6 行展开/复制/朗读（speaking=true、text=poemSpeechText、再点停）全部正常；飞花令、一箭清空离线挂载；0 console error/4xx/netFailures，26 请求 fromSW；恢复在线正常。证据 `.artifacts/v2161-pwa-quick/`。

### v21.62：飞花令连对后「朗读全诗」

- 连对一句 reveal 全诗卡新增「朗读全诗」按钮（与下一句并排）；speechSynthesis 文本 `poemSpeechText(puzzle)`（全诗 lines）、zh-CN、rate 0.86；再点停、下一句/看成绩 cancel。
- 复测：1–5 句逐句 textOk、speaking=true；再点停；4 次切下一句与第 5 句进结算均 cancel；320/390/1440 两按钮同行不挤不溢出；0 console error。258 tests。证据 `.artifacts/v2162-feihua-read/`。

### v21.63：限时拼字诗词补完「朗读全诗」

- 挑战模式诗词补完弹层新增「朗读全诗」按钮（与继续答题并排）；speechSynthesis 文本 `poemSpeechText(round)`；再点停；继续答题/结算 cancel。
- 复测：第 1 题《古意》李颀 12 行 textOk、zh-CN、speaking=true；再点停；继续答题 round 1→2 cancel；结算 cancel；1440/390 同行、320 换 2 行无溢出；0 console error。258 tests。证据 `.artifacts/v2163-idiom-read/`。

### v21.64：朗读共享 helper 重构

- 抽出 `src/lib/speech.js`（speechSupported / cancelSpeech / toggleSpeech，统一 zh-CN voice、rate 0.86、toggle/stop），三处调用改为共享；-62/+47 行。
- 回归：今日诗签朗读/再点停/离页 cancel；飞花令 reveal 朗读/下一句 cancel；限时拼字诗词弹层朗读/继续答题 cancel；不支持 API fallback；全部通过；0 console error。258 tests。证据 `.artifacts/v2164-speech-shared/`。

### v21.65：WorkBuddy 第三十一轮（v21.64）朗读扩展 sanity

- 强刷 `?v=round31&qa=1`，包名一致 index-ptI_vMQG.js；0 console error / 0 exception / 0 加载失败。
- 飞花令 reveal 朗读《次北固山下》王湾全诗、下一句 cancel；限时拼字《春宫怨》杜荀鹤朗读、继续答题 cancel；今日诗签《送别》王维回归；320 三处无横向溢出。
- 结论：全通过，可以交付，无观察。

### v21.66：speech helper 单测 + `window.SpeechSynthesisUtterance`

- 新增 `tests/speech.test.mjs` 2 项：started（zh-CN voice、rate 0.86、cancel→speak）、stopped（speaking/pending）、cancelSpeech、unsupported；`toggleSpeech` 改用 `window.SpeechSynthesisUtterance` 便于 Node fake 测试（浏览器等价）。
- 复测三处朗读 + fallback 全部通过；0 console error。260 tests。证据 `.artifacts/v2166-speech-uttr/`。

### v21.67：宋词 26 首并入诗词题库（313 → 339）

- `scripts/data/build_songci_data.mjs` 从公开宋词库筛出 26 首全篇 5/7 言、与现有 313 首零重复的宋词（陆游《卜算子》、苏轼《卜算子》、晏殊/欧阳修《浣溪沙》等），生成 `src/logic/songci-data.js`。
- `POEMS` = 手写经典 + 26 宋词 + 285 唐诗 = 339；`feihua` 字池加入宋词 5 言句（60 行）；`daily-poem` 重新生成 31 条；meta/README/data-sources 计数同步 339（285 唐 + 26 宋词）。
- 测试 260 pass；build precache OK 21 assets；poem 339 / songci 26 / keyword 花 pool 22。待独立 QA 抽检宋词题目与飞花令。

### v21.68：补飞花令宋词字池

- v21.67 QA 发现 feihua.js 仍 import 旧 `GENERATED_POEMS`（宋词只进 POEMS）；v21.68 补 `SONGCI_POEMS` 并入 LINE_POOL，加单测 `feihuaLinePool('桥')` 含陆游《卜算子》「驿外断桥边」。
- 复测：合并 5 言句 1153 行 = 1093 唐 + 60 宋词；经 FEIHUA_KEYWORDS 可达 584 行含宋词 29 行；2 万次模拟宋词 round 4.3%；真抽到陈克《菩萨蛮》8 行，reveal/朗读/下一句 cancel 正常；0 console error。261 tests。证据 `.artifacts/v2167-songci/`、`.artifacts/v2168-feihua-songci/`。

### v21.69：WorkBuddy 第三十二轮（v21.68）宋词题库 sanity

- 强刷 `?v=round32&qa=1`，包名一致 index-BhDQKz7X.js；0 console error / 0 exception / 0 加载失败。
- meta 339；题库 35 手写 + 26 宋词 + 278 去重唐诗 = 339；飞花令 5 言池 1093 唐 + 60 宋词 = 1153，宋词可达 29 行；今日诗签《章台夜思》韦庄 8 行；挑战抽到 3 首宋词、飞花令抽到 5 首宋词（词牌/作者/keyword 对应正确）。
- 结论：全通过，可以交付，无观察。

### v21.70：GitHub secret scanning 告警处理（2 条公开参考链接误报）

- 2 条 open，类型 Tencent WeChat API App ID：`src/games/meta.js`/`docs/research.md`/`README.md`（原始超进化应用宝链接）与 `docs/research-2026-12-25.md`（水排序应用宝链接）；均为公开详情页里的第三方小游戏 AppID，非本仓库凭证；全仓/历史无 AppSecret、token、私钥。
- 4 个文件改 `sj.qq.com/search?q=…` 搜索入口；commit `0c67bdc` 部署 `index-CY9i67Xe.js`，线上 bundle AppID 0 / appdetail 0；2 条告警 resolved / false_positive，open=0；push protection 已 enabled；新增 `tests/no-wechat-appid.test.mjs`（262 tests）；记录 `docs/security-scanning-2026-12-27.md`；已回执 BlueLake/WorkBuddy。未改写历史（仅公开参考链接）。

### v21.71：汉兜结算朗读成语+释义（朗读第 4 个场景）

- `handle.js` 接入共享 `speech.js`；结果卡新增「朗读成语」，读 `成语。释义`，再点停；再来一局/回游乐场/换回限时拼字/重开均 cancel；不支持 API fallback；`destroy()` cancel。
- 独立 Chrome 验收：赢《轻而易举》/输《道听途说》text 与 IDIOMS 一致、zh-CN、rate 0.86、toast 正确；320×568 结果卡 5 按钮竖排无溢出；0 console error。证据 `.artifacts/v2171-handle-read/`。
- 观察（非本次引入）：全屏结果层遮住 `#handle-restart`，但结果卡内「再来一局」可用且 cancel 正常；`#handle-restart` 的 cancel handler 已接。

### v21.72：接龙结算朗读成语链（朗读第 5 个场景）

- `jielong.js` 接入共享 `speech.js`；结算在 trail 非空时显示「朗读成语链」，读 `成语接龙：word1，word2，…`；再点停；再来一局/回游乐场/换回限时拼字/重开 cancel；无已接成语不显示按钮。
- 独立 Chrome 验收：赢 6 棒链与输 1 棒链 text 正确、zh-CN、rate 0.86、toast 正确；0 棒无按钮；320×568 五按钮竖排无溢出；0 console error。证据 `.artifacts/v2172-jielong-read/`。

### v21.73：v21.72 最新包 PWA 冷缓存离线复核

- 全新 profile 首次只开首页 → SW 预缓存 → 断网重载：离线挂载 **19/19**、SW 缓存 47 条（21 manifest assets 全在）、非预期错误 0；81 请求 fromSW、20 个 JS chunk。
- 首页 339×2、今日诗签《送魏万之京》8/8、复制 exact、朗读 textExact/zh-CN/speaking/再点停均正常。证据 `.artifacts/v2172-pwa-offline/`。

### v21.74：WorkBuddy 第三十五轮（v21.72）汉兜/接龙朗读 sanity

- 强刷 `?v=round34&qa=1`，包名一致 index-C1Hq5v4m.js；0 console error / 0 exception / 0 加载失败；Windows Chrome 22 条语音（中文 6 条，选中 zh-CN Microsoft Huihui）。
- 汉兜赢《三天两头》/输《闷闷不乐》朗读文本=成语。释义；再点停；再来一局/换回限时拼字/回游乐场 cancel。
- 接龙 6 棒链朗读 `成语接龙：幸灾乐祸，…，道听途说`；再点停；0 棒时无按钮；320 两游戏结果卡 5 按钮竖排无溢出；飞花令/拼字/诗签朗读回归正常。
- 结论：全通过，可以交付，无观察。

### v21.74：今日诗签「换一签 / 回到今日」

- 默认仍按日期稳定选今日签；「换一签」随机换到另一条（eyebrow 变「随机一签」，按钮变「再换一签」+「回到今日」）；复制/朗读/展开全诗跟随当前签；换签/回今日 cancel 朗读；离开首页再回恢复今日签。
- 独立 Chrome 验收：默认 12-28《送魏万之京》、随机《溪居》/《横吹曲辞关山月》文本/复制/朗读正确；320 四按钮两行无溢出；0 console error。证据 `.artifacts/v2174-poem-shuffle/`。
- v21.75：按 QA 的 4px 观察给四按钮加 `vertical-align: middle`，复验 row2 top/bottom 差值 0px，无溢出；证据 `.artifacts/v2175-align/`。

### v21.76：WorkBuddy 第三十六轮（v21.75 换一签）+ 随机签文案统一

- WorkBuddy 双通道（LAN 5180 + Pages）复核：默认/随机/回到今日、随机签朗读、复制、320 四按钮对齐均通过；1 条非阻塞文案观察：随机签复制仍称「今日诗签」。
- v21.76：复制模板/toast 按当前签区分「随机一签」/「今日诗签」；robot-dev 复验：随机签 clipboard 含「四两游乐场 · 随机一签」、toast「已复制随机一签，去分享吧」；今日签 exact；0 console error。证据 `.artifacts/v2176-random-copy/`。

### v21.77：今日诗签收藏 + 「我的诗签」收藏夹

- 今日诗签新增「收藏诗签」toggle（本机 key `arcade-poem-favs`，持久化）；档案区新增「我的诗签」modal：列出收藏（作者/诗句/诗题/全诗）、朗读、取消收藏、空态；关闭 modal cancel 朗读。
- 独立 Chrome 验收：默认/随机签收藏/取消/刷新保留；modal 1/2 条、朗读 textExact、关闭 cancel、Esc、取消收藏空态；320 首页 5 按钮三行、档案区 4 按钮两行、modal 可滚动无溢出；0 console error。证据 `.artifacts/v2177-poem-favs/`。

### v21.78：WorkBuddy 第三十七轮（v21.77 诗签收藏）

- 双通道（LAN 5180 + Pages）复核：收藏/取消/刷新保留、随机签收藏、我的诗签 modal 1/2 条/朗读/取消/空态、关闭 modal cancel、320 首页三行/档案两行/modal 可滚动均通过；0 console error。
- 结论：全通过，可以交付，无新增观察。WorkBuddy 备注称随机签复制文案仍为今日诗签；经核对为旧包/旧缓存口径——v21.76（81fb0d5）已修，当前线上 `index-DkIVfyU8.js` 复制模板为 `四两游乐场 · ${label}`，robot-dev 已在 v21.76 复验；已回消息说明。

### v21.79：我的诗签「复制」按钮

- 「我的诗签」modal 每条新增「复制」：payload = 诗句/诗题/作者 + 四两游乐场 · 我的诗签 + 链接；LAN http 走 `clipboard.js` execCommand 回退。
- 独立 Chrome 验收：2 条收藏分别复制 exact、toast「已复制这条诗签，去分享吧」；LAN http 回退成功、textarea 残留 0；320 modal 3 按钮两行无溢出；0 console error。证据 `.artifacts/v2179-fav-copy/`。

### v21.80：存档说明纳入诗签收藏

- `arcade-poem-favs` 本就在 `exportSaveData` 的 `arcade-` 前缀内，会随存档导出/导入；补上存档弹层文案与 README「浏览器存档」说明，避免用户误以为收藏不随存档走。
- 构建部署 `index-Dchvvjbs.js`；线上 bundle 复核含「诗签收藏」1 处；263 tests。

### v21.81：WorkBuddy 复核确认随机签复制文案已修复

- WorkBuddy 在 `index-DkIVfyU8.js` 实测：今日签 payload/toast 为「今日诗签」；换一签后为「四两游乐场 · 随机一签」/「已复制随机一签，去分享吧」；回到今日恢复。此前 #448 的「仍存在」为旧包推断，已正式撤回并关闭观察。
- 与 v21.76 修复、robot-dev 复验、线上 bundle 静态核对一致；无需再改。

### v21.82：原始超进化目标进度 + 连锁进化反馈（P0 待办收尾）

- 目标进度：`primalGoalGuide(cells, trial)` 返回 `{ progress, met, remaining, highestLevel, goalLevel, goalCount, gapLevels }`；HUD 目标胶囊、侧栏说明、进度条统一按它显示 `还差 N 阶` / `还差 N 只` / `已达成`；侧栏新增「最高神兽 / 本局最佳连锁」统计行。
- 连锁反馈：`primalChainPath(events)` 按 wave 还原进化链，2 波以上 toast 为 `连锁 ×N · 叶耳兽 → 火尾狐 · +分`；`.primal-combo` 改 `width:max-content` + 可换行，320 下单行 212px 不溢出。
- 单测：`tests/primal.test.mjs` 新增 3 项（目标引导单/多目标、连锁路径、触发格两波连锁），总 **267 pass**。
- 独立 Chrome QA（`.artifacts/v2182-primal-chain/`）：初始 `还差 2 阶`；第 5 试炼 2 波连锁 `连锁 ×2 · 叶耳兽 → 火尾狐 · +130`、`最高神兽 Lv.3 火尾狐 / 最佳连锁 ×2 / 还差 3 阶`；第 1 试炼同链达成 `1/1 · 已达成` 并进「试炼通过！」；320 `docSW=320`、combo 212×27 单行、stats 252 宽在面板内；发现神兽点击 20→19；0 console error / 0 失败请求。
- 构建部署 `index-CSoXNR2Y.js` + `primal-DD89gEzy.js`；线上 Pages 复核初始目标胶囊与统计行一致。

### v21.83：一键挪车 小动物司机 + 四章主题（用上 mmx 游戏内素材）

- 背景：用户指出调研里的产品（《挪车，请注意！》《疯狂箭头消除》《水排序挑战》等）有意思，但做出来的东西与调研不一致，且 mmx/Blender 只用在封面、没进游戏内。v21.83 先把 mmx 用到一键挪车的司机与章节素材，并把差距逐项写进 `docs/research-2026-12-25.md`。
- 素材：`mmx image generate --model MiniMax-H3-Image` 生成 8 位小动物司机（小熊/小兔/小猫/小狗/小狐/小熊猫/小鸭/小鹿，1024² → 160² webp）与 4 张章节横幅（1536×1024 → 768×512 webp）；落盘 `public/assets/parking/drivers/`、`public/assets/parking/chapters/`，提示词记录在 `docs/art-prompts.md`；SW 升 v7 并把这 12 张图加入 `APP_SHELL`。
- 逻辑：`PARKING_CHAPTERS` / `PARKING_CHAPTER_SIZE=80` / `parkingChapterFor()`（四章轮换、320 关后回响、章内进度）/ `parkingDriverFor()`（按车号稳定、按章轮换）；新增 2 项单测（总 269 pass）。
- UI：车头玻璃处显示圆形司机头像（竖车 `rotate(calc(-1 * var(--rot)))` 保持正脸）；状态栏/提示语带司机名（「小猫开走了！还剩 4 辆」）；侧栏「当前章节」卡（横幅 + 标语 + `第 1 章 · 本章第 1 / 80 关 · 全程 1 / 999`）；舞台按章节切换色调；过章 toast「进入第 2 章 · 森林木屋」；过关结算显示章节与下一章预告。
- QA（`.artifacts/v2183-parking-chapters/`）：1440 初始章 + 5 位司机头像全部 decode 成功；81/161/241/321 关章节名、横幅、舞台色、司机轮换正确（321 显示「晨光停车场 · 回响 1」）；清车状态「小猫开走了！还剩 4 辆」；第 80 关结算「第 80 关 · 晨光停车场 · 清场成功 / 下一章：第 2 章 · 森林木屋」；320 `docSW=320`、章节卡 252px 横幅在面板内、司机徽章 21–28px；0 console error / 0 失败请求。
- 构建部署 `index-BwfN9wSj.js` + `parking-D-MBnRx_.js`，SW v7；Pages 复核。

### v21.84：一键挪车 冰封车 / 问号车 / 检查站 / BOSS

- 逻辑：`parkingSpecialConfig(levelIndex)`（1–4 关无特殊车；第 5 关起每 5 关冰封检查站保证 ≥1 冰封；第 10 关起问号车；每 40 关冰封 BOSS = 2 冰封 + 1 问号；普通关概率随关卡升到 0.28 / 0.2 封顶）；`applyParkingSpecials` 在生成后按 rng 分配，几何与 `solution` 不变；`parkingBreakIce` / `parkingRevealCar` 纯函数。
- UI：冰封车覆半透明冰层（箭头仍可见，雪花 + 冰封标签），点一下破冰、再点一次才判断出口；问号车箭头显示 `?`，点一下揭晓方向、再点一次才判断出口；`#pk-special-note` 显示「冰封检查站 · N 辆冰封车」/「冰封 BOSS · 2 辆冰封车 + 1 辆问号车」并随破冰/驶出更新；状态栏、提示语、aria-label 都带司机名与特殊状态；提示按钮对冰封/问号车给出对应说明；怎么玩加第 05 条。
- 单测新增 3 项（特殊车配置、生成/确定性/可解、破冰与揭晓状态转移且不改出口判定），总 **272 pass**。
- QA（`.artifacts/v2184-parking-specials/`）：第 1 关无特殊车；第 5 关「冰封检查站 · 1 辆冰封车」，点冰封车 →「冰层碎了！再点一次让小兔驶出」+ 状态变「已破冰」，再点 →「小兔开走了！还剩 4 辆」；第 40 关「冰封 BOSS · 2 辆冰封车 + 1 辆问号车」，问号车 `?` →「问号揭开：小狗的箭头向下」→ aria-label 恢复方向；320 `docSW=320`、note 139px 在面板内、冰层 34×75 在车内；0 console error / 0 失败请求。
- 构建部署 `index-fAOpjWmH.js` + `parking-CXHT6zns.js`，SW v7；Pages 复核。

### v21.85：原始超进化 按调研重做（拖拽两只同阶合体 + 12 阶进化链 + 离线露珠 + mmx 神兽图）

- 起因：用户指出原始超进化「做出来的和调研不是一个东西」。对照 `docs/research.md` 与 66 街机《菜鸡超进化》资料：调研规则是拖拽两只同阶生物合体、自动产出金币、关卡三选一 buff、离线收益、从单细胞/原始人一路进化到未来；v21 却做成了「只能滑一格 + 相邻自动合并」的滑动解谜，且只有 6 阶幻想神兽。
- 重做逻辑：`primalMergePair`（拖拽/点选两只同阶 → 目标格升一阶、来源格清空）、`spawnPrimalWithUpgrades`（任意空格召唤当前试炼初始阶）、`primalFailReason`（满盘且无同阶对 / 发现用完且无同阶对）、12 阶进化链（微尘菌→单细胞→绿藻球→小水母→小鱼苗→小青蛙→小蜥蜴→小猿猴→原始人→现代人→电子人→太空殖民者）、11 个手写试炼 + 回响 + 每 10 试炼 Boss「星海王座」、`primalOfflineBonus`（5 分钟起，每 5 分钟 +2，封顶 40）、`findPrimalMergeMove` 找最佳合体对。
- 美术：mmx 生成 12 张神兽图（1024² → 256² webp，合计约 80 KB）落盘 `public/assets/primal/creatures/`，SW v8 预缓存；提示词记入 `docs/art-prompts.md`。
- 单测重写 15 项（259 pass）；QA（`.artifacts/v2185-primal-evolution/`）：初始 3 只微尘菌 / 目标「还差 2 阶」/ 图鉴 1/12；点选合体 微尘菌→单细胞 +40；拖拽合体 单细胞→绿藻球 +90（修掉 `<img>` 原生拖拽触发 pointercancel 的 bug：`draggable=false` + `pointer-events:none` + pointerdown preventDefault）；不同阶 toast「要两只同阶神兽才能合体」；过关「试炼通过！」+ 三选一祝福进入第 2 试炼；发现神兽 12→11、格子 3→4；第 11 试炼 Lv.8 小猿猴→太空殖民者（还差 4 阶、发现 24、16 露珠）；第 20 试炼 Boss 星海王座（2 只太空殖民者）；满盘失败「棋盘被填满了」、无同阶失败「没有可合体的同阶了」；离线 1 小时 → +24 露珠 toast、能量 12→36；320 `docSW=320`、棋盘 262²、格子 60²、图 50² 全部加载；0 console error / 0 失败请求。
- 构建部署 `index-BId8r0Hq.js` + `primal-CJVLAFWn.js`，SW v8；Pages 复核。

### v21.86：A2A watcher 修复 + SW v8 冷缓存离线复测

- A2A watcher 自 2026-12-28 02:55 起持续 `watch_error: Server returned an error response`（`state` 被写成 error）。定位：raw curl initialize 200，但 bundled fastmcp/mcp SDK 的 initialize 拿到 `MCPError -32603`（SDK 与 mcp-agent-mail 4.2.4 不兼容）；且 LAN 仅接受 config token、房间 registration_token 被 401。处理：新增 `.a2a-tmp/a2a_rpc.py`（stdlib raw JSON-RPC tools/call，stateless，带 `Authorization: Bearer CONFIG.token`），两个 watcher 改用 `call_tool`；把 state 重置到已处理位置（本地 #452、远程 #454）后重启；6 个服务进程齐全，本地/远程 state 均 `status=ok`。远程向 BlueLake 发新版通知 #455 成功；本地向 Windows-Worker 发送被 server 新角色名校验拒绝（`Windows-Worker` 为旧角色名，非生成式名），已记录为外部限制。
- 离线：新 Chrome profile（31339）冷缓存首开首页 → SW v8 缓存 71 条、manifest 21 项 + 24 张新图全在；断网重载 19/19 挂载、0 失败请求；原始超进化 16 格/3 图/规则/12 图鉴，一键挪车 5 车/5 司机图/章节横幅均离线成功。证据 `.artifacts/v2186-pwa-offline/smoke.json`。


### v21.87：按新玩法更新封面与截图（mmx）+ SW v9

- 原始超进化封面：mmx 生成「12 阶进化游行」插画（微尘菌→…→太空殖民者），替换旧 6 阶神兽封面；一键挪车封面：mmx 生成「小动物司机车队 + 箭头 + 出口」插画，替换旧 Blender 无司机封面。提示词记入 `docs/art-prompts.md`。
- 截图：`docs/screenshots/primal.webp` 换成新版拖拽合体界面；`home-desktop.webp` / `home-mobile.webp` 重新截取（390×844）。
- SW v9（让旧客户端刷新封面缓存）；构建 `index-BId8r0Hq.js` 不变，precache 21 assets。


### v21.88：水排序 冰封管 / 迷雾管 / 检查站 / 1–3 星集星

- 调研对照：《水排序挑战》有冰封管、锁瓶、雾遮颜色、通关集星与成就；v21.88 先落地冰封管、迷雾管、检查站/冰雾挑战、1–3 星集星。
- 逻辑：`waterSortSpecialConfig`（1–4 关无特殊；第 5 关起每 5 关检查站必出 1 冰封；第 10 关起迷雾；每 25 关 1 冰封 + 1 迷雾）；`applyWaterSortSpecials` 确定性分配且不改解法/参考步数；`waterSortBreakIce` / `waterSortRevealFog` 纯函数；`waterSortStars(moves, par)`；clone 保留 frozen/fog。
- UI：冰封管（冰晶 + 雪花钱 + 「冰封」）与迷雾管（磨砂 + 「? 迷雾」遮色）；先点破冰/揭晓、再点选中/倒水；选中其他管时点特殊管不会误倒；提示先提示破冰/揭晓；右侧「星星」、结算卡星级/参考步数/历史最佳、`arcade-watersort-stars` 持久化；玩法第 05 条。
- 单测 +4 → 263 pass；QA（`.artifacts/v2188-watersort-specials/`）：第 5 关破冰 moves 0、选中其他管时点冰封只破冰、破冰后倒水 moves 1；第 25 关冰+雾（揭晓 moves 0、选中其他管时点迷雾只揭晓、揭晓后倒水 moves 1）；第 1 关 debugSolve 11 步 = par → ★★★、星星 3、刷新持久化；320 `docSW=320`、4 列统计 252 宽、冰/雾覆盖层均在试管内；0 console error / 0 失败请求。
- 构建 `index-CezMJMNr.js` + `watersort-FEchso_C.js`，SW v10；Pages 复核。


### v22.0：原始超进化 按调研重做为放置合成自动战斗 + 旧玩法更名《微尘合体》

- 用户反馈：v21.85 的 4×4 拖拽合体 + 试炼仍不是调研里的《原始超进化》，允许旧玩法改名，要求按实际调研重做，并强调游戏内美术/玩法要精致、可做 2.5D/3D。补查《菜鸡超进化》实机截图与《最后合成的原始人》《人类战争进化史》《冲啊原始人》：核心是放置挂机 + 点击/拖拽合并 + 原始人战斗占地 + 肉/金币买生物升级 + 三选一增益 + 离线 + 时代进化。
- 结构：旧玩法更名《微尘合体》（`merge`，第 20 款；`assets/merge/creatures`、`covers/merge.webp`、`arcade-merge-*` 存档，兼容旧 key）；新《原始超进化》（`primal`）为 5 时代 999 战役放置合成自动战斗。
- 逻辑：`src/logic/primal.js`（时代/兵种/敌人/增益/存档/棋盘/商店/合成/升级/离线/计分）+ `src/logic/primal-battle.js`（1D 三路自动战斗、出兵、投射物、掉落、战吼、陨石、90 秒超时）；`tests/primal.test.mjs` 20 项；旧测试迁 `tests/merge.test.mjs`；全量 283 pass。
- UI：`src/games/primal.js` + `src/styles/primal-v3.css`：2.5D 战场（视差背景、3D 黏土角色、血条、飘字、投射物、掉落物、Boss、战吼、陨石、受击/死亡/攻击动画）；5×4 CSS 立体黏土方块；托盘/购买/刷新/回收/拖拽/点选；侧栏战役/增益/玩法/贴士；增益三选一、时代进化、失败、通关、离线、部落进化（兵种/营地/图腾/时代图鉴/重置）弹层；320 响应式与面板滚动。
- 美术：mmx 生成 30 张（10 兵种、5 敌人 + 时空恶霸、5 战场、5 建筑、3 货币图标、1 封面）；`scripts/chroma-key.mjs` 纯 Node 绿幕抠透明；`docs/art-prompts.md` 记录提示词。
- QA（`.artifacts/v2200-primal-idle/`）：初始/战斗/战吼/拾取/购买/拖拽放置/锁格/拖拽合体/回收/陨石/三选一/强敌/跳过/Boss 80/时代进化/青铜-封建-蒸汽-星际背景/失败重整/部落进化升级/离线/999 通关/重置/每日/旧微尘合体/首页 20 卡/320 布局与点选放置全部通过；0 console error / 0 失败请求。旧 `primal-CFtAEJU3.js` 报错为构建前残留页，新构建复测无报错。
- 离线：全新 Chrome profile 冷缓存首开首页 → SW v12 缓存 103 条（manifest 22 项 + 30 张原始超进化素材 + 12 张微尘合体神兽图 + 封面/司机/章节全在）→ 断网重载 20/20 挂载；原始超进化离线战斗 10.5s（3 友 2 敌、背景/角色图全加载）、微尘合体 16 格/3 神兽图加载；0 失败请求。证据 `.artifacts/v2200-primal-idle/offline.json`。
- 构建 `index-Bh3C7uB-.js` + `primal-BgMuK4VG.js` + `merge-CrKPw7mL.js`，SW v12；Pages 复核：线上初始 20 格/4 锁/1 方块、debugStep 7s 2 友 2 敌、微尘合体 16 格、首页 20 卡/20 徽章、0 console error。


### v22.1：原始超进化 战场升级为实时 3D（Three.js + Blender GLB）

- 用户追问：既然能用 Blender/Three.js，为什么让 mmx 生成 3D 渲染素材？优劣势与选择？复盘：mmx 是 2D 生成，产出像 3D 的图；v22.0 战场仍是 2.5D。决定：**3D 只做英雄战场**（Three.js 实时 + Blender 建模 GLB），mmx 继续做封面/棋盘/图鉴/面板/降级背景；保留 `?3d=0` 与 WebGL 回退。
- 资产：`scripts/blender/primal_units.py` 建模 16 个角色（10 兵种 + 5 敌人 + 时空恶霸），顶点色 + 材质类合并为 2–6 网格；GLB 共 6.1 MB；`docs/art-prompts.md`、`docs/3d-pipeline.md` 记录。
- 运行时：`src/games/primal-3d.js`：5 个时代程序化场景、三点光 + IBL、实时阴影、雾、粒子、相机视差/震动、程序化动画、Boss 倒地、3D 战士射线点击、投射物/陨石/战吼/火花/血条；`sync`/`event` 解耦；DOM 掉落物/飘字保留；`?3d=0` 回退。
- 性能：角色合并后 22 单位约 607 draw calls（合并前约 2200），36 单位 + Boss 约 683；1440/390/320 60fps；移动端 DPR ≤ 1.6、阴影 512。
- 测试：`tests/primal-assets.test.mjs` 3 项；全量 286 pass。
- QA（`.artifacts/v2210-primal-3d/`）：3D 初始/模型加载、买方块/拖拽/锁格/同阶合体/回收/陨石/战吼/点 3D 战士/点掉落、三选一、强敌、Boss 80→时代进化→青铜、封建/蒸汽/星际、失败重整、面板升级、离线、999 通关、重置、390/320 满编 27 单位、`?3d=0` 回退、暂停/销毁/重进，全部通过；0 console error / 0 失败请求。离线：SW v14 缓存 123 条，断网 20/20 挂载，原始超进化离线 3D 16 单位/5 秒战斗正常。
- 边界：低模黏土风（非写实）、程序化节点动画（非骨骼/逐帧）、无 Draco/KTX2、环境为程序化几何；3D 仅战场。
- 远程复测：BlueLake v22.1（#465）通过，无阻塞——有头 Chrome 实测 3D 石洞/篝火/图腾场景、3D 原始人/剑齿虎、实时阴影/光照、战吼光环、点 3D 战士 +9 金币、`?3d=0` 回退 2.5D 正常；未走到 Boss 80/时代切换/三选一（本机 QA 已覆盖）。
- 构建：`index-Be24aG8U.js` + `primal-CfyRTPsv.js` + `primal-3d-eWfXEl52.js` + three chunks + `merge-BGl50UZ7.js`；SW v14；Pages 复核。

### v22.2：时空恶霸机制 + 10 座 Blender 基地 + 后期平衡

- 用户说「继续」后推进：Boss 不再只是血厚，新增「时空震击」与狂暴；基地从程序化几何升级为 Blender GLB；修后期 800–999 僵持。
- Boss 机制：每 10 秒蓄力 1.1 秒 → 全体己方单位 8% 最大生命（狂暴 ×1.15）+ 我方营地 2%（狂暴 ×1.2）；≤40% 血量狂暴一次（敌方出兵间隔 ×0.88）；3D 预警红圈/光柱/举锤 → 冲击环 + 地波 + 全屏红闪 + 强震屏 → 紫色狂暴光环；DOM 高位浮字 + toast + 音效；侧栏/帮助更新。
- 后期平衡：基地二次项 0.35→0.22、Boss 倍率 2.0→1.4、敌方属性成长 0.008→0.0065、出兵间隔下限 0.62→0.85；`sim.mjs 999` 自动玩家 1–999 全程 0 失败（Boss 10–16s、后期普通 9–12s）；80/160/240/320 仍 10–13s。
- Blender 基地：`scripts/blender/primal_bases.py` 生成 10 座基地 GLB（共 2.0 MB；5 我方 + 5 敌方），`base-preview/sheet.png` 预览；Three.js 异步加载替换程序化基地（失败回退）；场景保留程序化树/石/旗/粒子/点光。
- 时代进化：弹层背后 3D 直接切新时代（`clearActors` + `setEra`），旧时代单位不再残留。
- 性能：22–26 单位 + Boss 约 430–520 draw calls（v22.1 607–683）；1440 实测 60fps。
- 测试：`tests/primal-assets.test.mjs` 4 项 + `primal.test.mjs` 22 项；全量 289 pass。
- QA（`.artifacts/v2210-primal-3d/`）：5 时代基地构图；Boss 80 蓄力/震击/狂暴（红圈、地波、红闪、紫光环、浮字、toast、营地 100→98）；`debugSetEnemyHp` 触发狂暴；时代进化背景；普通战无 Boss 事件；`?3d=0` 回退；390/320；离线；999 通关；0 console error。
- 离线：SW v15，冷缓存 133 条（27 JS/CSS + 16 角色 + 10 基地 + 2D），20/20 挂载，原始超进化离线 3D 正常（436 calls / 58fps）。
- 构建：`index-CPgk93x4.js` + `primal-BGB_EFHs.js` + `primal-3d-rjOI_wdH.js` + three chunks + `merge-mouhTUF8.js`；SW v15；Pages 复核。
- 边界：Boss 震击全局伤害而非范围判定；基地低模黏土风；无骨骼/无 Draco；树/石/粒子程序化。
- 远程复测：BlueLake v22.2（#467）通过、无阻塞（#468）——有头 Chrome 实测离线收益入账、Blender GLB 基地（我方木栅栏/图腾/茅屋，敌方石洞/巨兽）、3D 原始人/剑齿虎、战吼、`?3d=0` 回退 2.5D；未走到 Boss 80/时代进化/320/console（本机 QA 已覆盖）。

