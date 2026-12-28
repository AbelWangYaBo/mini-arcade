# mini-arcade · 持续运行状态（2026-12-31 14:25）

> 给后续自动续作/接手的人看：先读这页，再读 `docs/quality-audit-2026-12-25.md` 的最新条目。

## 当前版本

- 仓库：`/Volumes/APFS_2/abel/ov-go/mini-arcade`，分支 `main`，工作区应干净。
- 最新代码 commit：`c6cc3a1`（v21.88 水排序 冰封管 / 迷雾管 / 检查站 / 1–3 星集星）；docs 最新见 git log。
- 2026-12-28 今日诗签：关城树色催寒近 /《送魏万之京》/ 李颀（8 行）。
- 主包：`index-CezMJMNr.js`（`watersort-FEchso_C.js`）；**263 tests pass**；19 款 / 95 成就；SW v10；`pnpm build` 带 precache 自检。
- 线上：https://abelwangyabo.github.io/mini-arcade/ （Pages 已同步）。
- 本地 preview：`http://127.0.0.1:5178/`、`http://127.0.0.1:5180/`；LAN `http://192.168.1.184:5178/`、`:5180/`（2026-12-28 02:53 已恢复并绑 `0.0.0.0`，服务 `dist`）。
- A2A watcher 在跑（`.a2a-tmp/mini-arcade-watch.py`、`mini-arcade-remote-watch.py`）；2026-12-28 10:16 修复：fastmcp/mcp SDK 与 mcp-agent-mail 4.2.4 的 initialize 不兼容（MCPError -32603），watcher 改用 `.a2a-tmp/a2a_rpc.py` raw JSON-RPC 并重启，本地/远程 state 均 `status=ok`；远程已向 BlueLake 发新版通知（#455），本地向 Windows-Worker 发送被 server 的角色名校验拒绝（旧房间名 `Windows-Worker` 不符合新命名规则），暂只能等对方主动拉取/经 BlueLake 转达。
- 定时自动续作：已按用户 2026-12-27 指令删除，不再重建小时级 schedule。
- 持续 goal：`goal-483aadfc-73ad-42ae-a890-a360ea3d60a1`，active、armed、maxGoalRounds=100000、roundsStarted=1000（2026-12-28 09:12 对齐 CLI 执行后的 blocked 状态后调高上限并 resume）。

## 字字成章（当前旗舰候选）

- 题库：**1,315 成语 / 339 首古诗词（285 唐诗 + 26 宋词 + 手写经典）**（MIT 公开数据 + 手写；`docs/data-sources.md`；清洗 `◇×‖[]`、按诗句签名去重）。
- 4 个模式（顶部 4 tab）：
  1. **限时拼字**：`#/play/idiom`（原玩法，看释义拼四字成语 / 挑战含诗词）
  2. **汉兜**：`#/play/idiom?mode=handle`（Wordle；6/8 次；字+拼音绿黄灰；提示一个字；每日；结算释义；复制战绩含 LAN http 回退）
  3. **飞花令**：`#/play/idiom?mode=feihua`（5×5 字阵连五言诗；5 句；提示下一步；每日）
  4. **成语接龙**：`#/play/idiom?mode=jielong`（4 选 1 首尾相接；6 棒；挑战 60s/轻松 70s；累计连对分；每日）
- 首页：编辑精选（marble/primal/watersort）→ FRESH MODES 3 卡（汉兜/飞花令/接龙）→ 今日诗签（31 条日签）→ 后续区块。
- PWA：4 个 shortcuts（汉兜/飞花令/成语接龙/弹珠花园）；**SW v10**；19 张封面 + 12 张一键挪车司机/章节图 + 12 张原始超进化神兽图 + 全部 hashed JS/CSS chunk（构建 manifest 21 项）预缓存；冷缓存首次只开首页 → 断网可玩全部 4 模式，19 款全游戏离线挂载 19/19 通过（v21.86 复测 19/19、SW v8 缓存 71 条，神兽图/挪车图离线全部加载；v21.87 换封面升 SW v9；v21.88 水排序升 SW v10）；`ignoreVary:true` 解决 `Vary: Origin` 失配。

## 最近质量修复（320 窄屏）

- 移动端结果 overlay 顶对齐（handle/jielong/feihua/marble）；结果按钮 `focus({preventScroll:true})`。
- 水排序 `#watersort-overlay` 移出 `board-wrap` 的 `isolation:isolate` stacking context，避免顶栏盖住结算卡。
- 320 汉兜/接龙/飞花令/弹珠/水排序/限时拼字均已 robot-dev 复测；390/1440 不回归。

## 2026-12-27 安全处理

- GitHub secret scanning 2 条开放告警（Tencent WeChat API App ID）：均为应用宝公开详情页链接里的第三方小游戏 AppID，非本仓库凭证；已把 4 个当前文件改为搜索入口，部署 `index-CY9i67Xe.js`；2 条告警已 resolved / false_positive，open=0；push protection enabled；新增 `tests/no-wechat-appid.test.mjs` 防复发。BlueLake 已核对线上主包 wx 形态串 0 / appdetail 0 / sj.qq.com/search 1，结论已转告用户；WorkBuddy 独立复核通过（21 资源全扫 0 凭证、SW 47 条、断网重载通过），LAN 5180 已恢复。详见 `docs/security-scanning-2026-12-27.md`。

## 2026-12-28 新增（v21.82–v21.83）

- **原始超进化目标进度**：`primalGoalGuide` 统一算出 `progress / remaining / highestLevel / gapLevels`；HUD 目标胶囊显示 `还差 N 阶` / `还差 N 只` / `已达成`，侧栏目标说明与进度条同步；新增「最高神兽 / 本局最佳连锁」统计行。
- **原始超进化连锁反馈**：`primalChainPath` 按合体波次还原进化链，2 波以上显示 `连锁 ×N · 叶耳兽 → 火尾狐 · +分`；toast 支持窄屏换行，320 不再溢出。3 项新单测（`tests/primal.test.mjs`，总 267）。
- 独立 Chrome QA：1440/320 目标引导、连锁 toast、过关结算、发现神兽按钮均通过，0 console error；证据 `.artifacts/v2182-primal-chain/`；Pages 线上 `primal-DD89gEzy.js` 已复核。

### v21.83：一键挪车 小动物司机 + 四章主题（补调研落地）

- **mmx 生成游戏内素材**（此前只用于封面）：8 位小动物司机头像（160×160 webp）+ 4 张章节横幅（768×512 webp），落在 `public/assets/parking/`，并写入 SW 预缓存。
- **司机**：`parkingDriverFor(car, levelIndex)` 按车号稳定分配、按章节轮换；车上显示圆形头像（竖车自动反向旋转保持正脸），aria-label / 状态栏 / 提示语都带司机名（「小熊开走了！还剩 4 辆」）。
- **章节**：`parkingChapterFor(levelIndex)` 每 80 关一章，四章「晨光停车场 / 森林木屋 / 海边小镇 / 夜市灯火」轮换，320 关后进入回响（第 5 章起 `回响 1/2/3`）；侧栏新增章节卡（横幅 + 标语 + 章内/全程进度），舞台随章节切换色调，过章 toast，过关结算显示章节与「下一章」预告。
- 单测新增 2 项（章节映射/回响、司机确定性），总 **269 pass**；独立 Chrome QA 1440/320 全通过，0 console error；证据 `.artifacts/v2183-parking-chapters/`。
- 同时把与调研的差距逐项写进 `docs/research-2026-12-25.md`「落地对照（2026-12-28 复核，诚实版）」。

### v21.84：一键挪车 冰封车 / 问号车 / 检查站 / BOSS

- `parkingSpecialConfig(levelIndex)`：1–4 关纯基础车；第 5 关起每 5 关「冰封检查站」（保证 ≥1 辆冰封车）；第 10 关起出现问号车；每 40 关「冰封 BOSS」（2 冰封 + 1 问号）；普通关冰封/问号概率随关卡上升并封顶（0.28 / 0.2）。
- 冰封车：车面覆冰（半透明冰层，箭头仍可辨认），点一下破冰（不驶出），再点一次才按原规则判断出口；问号车：箭头显示 `?`，点一下揭晓方向，再点一次才判断出口；`parkingBreakIce` / `parkingRevealCar` 纯函数，不改变几何与解顺序。
- UI：`#pk-special-note` 显示「冰封检查站 · 1 辆冰封车」/「冰封 BOSS · 2 辆冰封车 + 1 辆问号车」并随破冰/驶出更新剩余；状态栏/提示/aria-label 带司机名与特殊状态；提示按钮高亮冰封/问号车时给出对应说明；320 无溢出。
- 单测新增 3 项（特殊车配置、生成与确定性、破冰/揭晓状态转移），总 **272 pass**；Chrome 1440/320 QA 0 console error；证据 `.artifacts/v2184-parking-specials/`。
- 仍缺：隧道、红绿灯、倒计时警报与独立无尽模式入口。

### v21.85：原始超进化 按调研重做（拖拽合体 + 12 阶进化链 + 离线露珠）

- 起因：用户指出「原始超进化」做出来的和调研不是一回事。复核 `docs/research.md` / `docs/research-2026-12-25.md` 与 66 街机《菜鸡超进化》资料后确认：调研的规则是「拖拽两只同阶生物合体、自动产出金币、关卡三选一 buff、离线收益、从单细胞/原始人一路进化到未来形态」，而 v21 的实现是「只能滑一格 + 相邻自动合并」的滑动解谜，且只有 6 阶幻想神兽。
- 重做：`primalMergePair` 拖拽/点选两只同阶合体（目标格升一阶、来源格清空）；`spawnPrimalWithUpgrades` 在任意空格召唤当前试炼初始阶神兽；`primalFailReason` 改为「棋盘满且无同阶对 / 发现用完且无同阶对」；12 阶进化链（微尘菌→单细胞→绿藻球→小水母→小鱼苗→小青蛙→小蜥蜴→小猿猴→原始人→现代人→电子人→太空殖民者）；11 个手写试炼 + 回响 + 每 10 试炼 Boss「星海王座」；`primalOfflineBonus` 离线露珠（5 分钟起，每 5 分钟 +2，封顶 40）；`findPrimalMergeMove` 提示改找最佳合体对。
- 美术：`mmx image generate --model MiniMax-H3-Image` 生成 12 张神兽图（1024² → 256² webp），落盘 `public/assets/primal/creatures/`，提示词见 `docs/art-prompts.md`；SW v8 预缓存。
- 单测重写为 15 项（259 pass 总量）；独立 Chrome QA 1440/320：点选合体、拖拽合体（修掉 `<img>` 原生拖拽导致 pointercancel 的 bug）、不同阶 toast、过关三选一、发现神兽、第 11/20 试炼、满盘失败、无同阶失败、离线 +24 露珠 toast、320 无溢出，0 console error；证据 `.artifacts/v2185-primal-evolution/`。

### v21.86：A2A watcher 修复 + SW v8 冷缓存离线复测

- A2A：本地/远程 watcher 自 02:55 起一直报 `Server returned an error response`；定位为 bundled fastmcp/mcp SDK 的 initialize 与 mcp-agent-mail 4.2.4 不兼容（raw curl initialize 200，SDK 拿到 -32603）。新增 `.a2a-tmp/a2a_rpc.py`（stdlib raw JSON-RPC，走 server 的 stateless tools/call），两个 watcher 改用它并重置 state 到 #452/#454 后重启；`status=ok`、6 进程齐全。远程向 BlueLake 发新版通知 #455；本地向 Windows-Worker 发送被 server 角色名校验拒绝（`Windows-Worker` 是旧角色名），已记录。
- 离线：新开 Chrome profile 冷缓存首开首页 → SW v8 预缓存 71 条（含 12 张神兽图、12 张挪车司机/章节图）→ 断网重载 19/19 挂载；原始超进化 16 格/3 张神兽图/规则/12 图鉴、一键挪车 5 车/5 司机图/章节横幅均离线加载成功；0 非预期错误。证据 `.artifacts/v2186-pwa-offline/`。

### v21.87：按新玩法更新两张封面 + 截图 + SW v9

- 原始超进化封面改为「12 阶进化游行」mmx 插画（微尘菌→单细胞→绿藻球→小水母→鱼苗→青蛙→蜥蜴→猿猴→原始人→现代人→电子人→太空殖民者）；一键挪车封面改为「小动物司机车队 + 箭头 + 出口」mmx 插画（替代旧 Blender 无司机封面）。
- 同步更新 `docs/screenshots/primal.webp`（新版拖拽合体界面）、`home-desktop.webp`、`home-mobile.webp`；SW 升 v9 让旧客户端刷新封面缓存。
- 构建 `index-BId8r0Hq.js` 不变（仅静态图与 SW 变更）；`precache OK 21 assets, sw.js v9`。

### v21.88：水排序 冰封管 / 迷雾管 / 检查站 / 1–3 星集星

- 逻辑：`waterSortSpecialConfig`（第 1–4 关纯基础盘；第 5 关起每 5 关检查站保证 1 根冰封管；第 10 关起迷雾管；每 25 关冰雾挑战 = 1 冰封 + 1 迷雾）；`applyWaterSortSpecials` 在生成后按确定性 rng 分配，不改变解法与参考步数；`waterSortBreakIce` / `waterSortRevealFog` 纯函数；`waterSortStars(moves, par)`（≤ 参考步数 3 星、≤ 1.5 倍 2 星、否则 1 星）；`cloneWaterSortState` 保留 frozen/fog。
- UI：冰封管显示冰晶 + 雪花钱 + 「冰封」标签，迷雾管显示磨砂 + 「? 迷雾」遮住颜色；先点一下破冰 / 揭晓（不移动液体、不计步），再点才选中/倒水；选中别的管时点到冰封/迷雾管也只会破冰/揭晓而不会倒水；提示会先提示破冰/揭晓；右侧新增「星星」统计，结算卡显示本盘 1–3 星、参考步数、历史最佳，并按 mode:level 存 `arcade-watersort-stars`；玩法步骤补第 05 条。
- 单测 +4（263 pass）；独立 Chrome QA（`.artifacts/v2188-watersort-specials/`）：第 5 关冰封管破冰（moves 0）/ 选中其他管时点冰封只破冰 / 破冰后选中倒水 moves 1；第 25 关冰封 + 迷雾（破冰 + 揭晓 / 选中其他管时点迷雾只揭晓 / 揭晓后倒水 moves 1）；debugSolve 第 1 关 11 步 = par → ★★★、星星 3、刷新后仍 3；320 docSW=320、右侧 4 列统计 252 宽、冰/雾覆盖层都在试管边界内；0 console error / 0 失败请求。
- 构建 `index-CezMJMNr.js` + `watersort-FEchso_C.js`，SW v10。

## 2026-12-26 新增

- **今日诗签**：首页 `#daily-poem`，31 条日签按日期稳定选句；可「展开全诗」「复制诗签」「朗读诗签」（浏览器 speechSynthesis，离页自动停）、「收藏诗签」、「换一签 / 回到今日」；档案区「我的诗签」可回看/朗读/复制/取消收藏（本机 key `arcade-poem-favs`）；`scripts/data/build_daily_poem.mjs` 生成；255→257 tests。
- **朗读**：今日诗签 / 飞花令 reveal / 限时拼字诗词弹层 / 汉兜结算（成语+释义）/ 接龙结算（成语链），共享 `src/lib/speech.js`；再点停、离页/继续/重开自动 cancel；5 处均已独立验收。
- **共享剪贴板**：`src/lib/clipboard.js` 统一汉兜/飞花令/接龙/诗签/分享成绩卡，LAN http 回退。
- **复制战绩**：飞花令/接龙（与汉兜共享 `src/lib/clipboard.js`）；接龙结算显示已接成语链条。
- **320 收尾**：顶栏紧凑（v21.41）、每日完成后 heading 仅长文案换行（v21.48）、全游戏结算卡扫雷。

## 其他已做

- 弹珠：一球多橙连击、最后一颗慢镜头 +150。
- 水排序：999 关颜色曲线、9 色 11 管；v21.88 冰封管 / 迷雾管 / 检查站 / 冰雾挑战 + 1–3 星集星。
- 原始超进化：v21.85 按调研重做——拖拽/点选两只同阶合体、12 阶进化链（微尘菌→太空殖民者）、自动露珠 + 发现神兽、999 试炼 + 三选一祝福 + 每 10 试炼 Boss、离线露珠、12 张 mmx 神兽图。
- 三张 Blender 新封面（matchpark/robot/parking）；编辑精选；首页 3 卡。

## 待做 / 可继续

- **320 全游戏结算卡扫雷**：已完成（16 款 + 先前 modes）；修了 robot/jump/parking/primal-fail；见 v21.38/39；320 顶栏、首页顶栏、首页 3 卡/4 tab 也已通过（v21.41/43）。当前无已知阻塞项。
- 原始超进化：v21.85 已按调研重做；后续可补点击生物掉金币/购买新生物/战斗占地的放置挂机层，以及按 12 阶新神兽更新封面。
- 一键挪车：司机、章节（v21.83）、冰封车/问号车/检查站/BOSS（v21.84）已补；隧道、红绿灯、倒计时警报、独立无尽模式仍缺。
- 水排序：v21.88 已补冰封管、迷雾管、检查站、冰雾挑战与 1–3 星集星；锁瓶（按条件解锁试管）与独立成就仍缺。
- BGM：`mmx` 1.0.31 实测无 `music` 子命令；需换 music 通道或正版素材库。
- 音频：`mmx` 1.0.31 CLI 无 `music` 子命令，BGM 暂缓；现有 WebAudio SFX 保留（见 `docs/requirements.md`）。
- 旧弱项游戏：无敌消除/进化小兵/小人大作战/火眼金睛等，按质量优先不平均投入。
- 每次改完：`pnpm test` → `pnpm build` → commit/push → `gh run watch` → curl 确认新 bundle → robot-dev 独立 Chrome QA → 记录 `docs/quality-audit-2026-12-25.md`。
