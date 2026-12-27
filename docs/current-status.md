# mini-arcade · 持续运行状态（2026-12-28 03:50）

> 给后续自动续作/接手的人看：先读这页，再读 `docs/quality-audit-2026-12-25.md` 的最新条目。

## 当前版本

- 仓库：`/Volumes/APFS_2/abel/ov-go/mini-arcade`，分支 `main`，工作区应干净。
- 最新代码 commit：`109916a`（v21.76 + Song ci guard test）；docs 最新 `7bb7509`。
- 2026-12-28 今日诗签：关城树色催寒近 /《送魏万之京》/ 李颀（8 行）。
- 主包：`index-BWVoWZCR.js`；**263 tests pass**；19 款 / 95 成就；SW v6；`pnpm build` 带 precache 自检。
- 线上：https://abelwangyabo.github.io/mini-arcade/ （Pages 已同步）。
- 本地 preview：`http://127.0.0.1:5178/`、`http://127.0.0.1:5180/`；LAN `http://192.168.1.184:5178/`、`:5180/`（2026-12-28 02:53 已恢复并绑 `0.0.0.0`，服务 `dist`）。
- A2A watcher 在跑（`.a2a-tmp/mini-arcade-watch.py`、`mini-arcade-remote-watch.py`，2026-12-28 02:53 已恢复）；Agent Mail 已恢复。
- 定时自动续作：已按用户 2026-12-27 指令删除，不再重建小时级 schedule。
- 持续 goal：`goal-483aadfc-73ad-42ae-a890-a360ea3d60a1`，active、armed、maxGoalRounds=1000、roundsStarted=21。

## 字字成章（当前旗舰候选）

- 题库：**1,315 成语 / 339 首古诗词（285 唐诗 + 26 宋词 + 手写经典）**（MIT 公开数据 + 手写；`docs/data-sources.md`；清洗 `◇×‖[]`、按诗句签名去重）。
- 4 个模式（顶部 4 tab）：
  1. **限时拼字**：`#/play/idiom`（原玩法，看释义拼四字成语 / 挑战含诗词）
  2. **汉兜**：`#/play/idiom?mode=handle`（Wordle；6/8 次；字+拼音绿黄灰；提示一个字；每日；结算释义；复制战绩含 LAN http 回退）
  3. **飞花令**：`#/play/idiom?mode=feihua`（5×5 字阵连五言诗；5 句；提示下一步；每日）
  4. **成语接龙**：`#/play/idiom?mode=jielong`（4 选 1 首尾相接；6 棒；挑战 60s/轻松 70s；累计连对分；每日）
- 首页：编辑精选（marble/primal/watersort）→ FRESH MODES 3 卡（汉兜/飞花令/接龙）→ 今日诗签（31 条日签）→ 后续区块。
- PWA：4 个 shortcuts（汉兜/飞花令/成语接龙/弹珠花园）；**SW v6**；19 张封面 + 全部 hashed JS/CSS chunk（构建 manifest 21 项）预缓存；冷缓存首次只开首页 → 断网可玩全部 4 模式，19 款全游戏离线挂载 19/19 通过（v21.72 最新包复测 19/19、SW 47 条）；`ignoreVary:true` 解决 `Vary: Origin` 失配。

## 最近质量修复（320 窄屏）

- 移动端结果 overlay 顶对齐（handle/jielong/feihua/marble）；结果按钮 `focus({preventScroll:true})`。
- 水排序 `#watersort-overlay` 移出 `board-wrap` 的 `isolation:isolate` stacking context，避免顶栏盖住结算卡。
- 320 汉兜/接龙/飞花令/弹珠/水排序/限时拼字均已 robot-dev 复测；390/1440 不回归。

## 2026-12-27 安全处理

- GitHub secret scanning 2 条开放告警（Tencent WeChat API App ID）：均为应用宝公开详情页链接里的第三方小游戏 AppID，非本仓库凭证；已把 4 个当前文件改为搜索入口，部署 `index-CY9i67Xe.js`；2 条告警已 resolved / false_positive，open=0；push protection enabled；新增 `tests/no-wechat-appid.test.mjs` 防复发。BlueLake 已核对线上主包 wx 形态串 0 / appdetail 0 / sj.qq.com/search 1，结论已转告用户；WorkBuddy 独立复核通过（21 资源全扫 0 凭证、SW 47 条、断网重载通过），LAN 5180 已恢复。详见 `docs/security-scanning-2026-12-27.md`。

## 2026-12-26 新增

- **今日诗签**：首页 `#daily-poem`，31 条日签按日期稳定选句；可「展开全诗」「复制诗签」「朗读诗签」（浏览器 speechSynthesis，离页自动停）、「收藏诗签」、「换一签 / 回到今日」；档案区「我的诗签」可回看/朗读/取消收藏（本机 key `arcade-poem-favs`）；`scripts/data/build_daily_poem.mjs` 生成；255→257 tests。
- **朗读**：今日诗签 / 飞花令 reveal / 限时拼字诗词弹层 / 汉兜结算（成语+释义）/ 接龙结算（成语链），共享 `src/lib/speech.js`；再点停、离页/继续/重开自动 cancel；5 处均已独立验收。
- **共享剪贴板**：`src/lib/clipboard.js` 统一汉兜/飞花令/接龙/诗签/分享成绩卡，LAN http 回退。
- **复制战绩**：飞花令/接龙（与汉兜共享 `src/lib/clipboard.js`）；接龙结算显示已接成语链条。
- **320 收尾**：顶栏紧凑（v21.41）、每日完成后 heading 仅长文案换行（v21.48）、全游戏结算卡扫雷。

## 其他已做

- 弹珠：一球多橙连击、最后一颗慢镜头 +150。
- 水排序：999 关颜色曲线、9 色 11 管。
- 原始超进化：相邻同阶自动合并/连锁；合并预览（v21.20/21）；提示一步（v21.29/30）。
- 三张 Blender 新封面（matchpark/robot/parking）；编辑精选；首页 3 卡。

## 待做 / 可继续

- **320 全游戏结算卡扫雷**：已完成（16 款 + 先前 modes）；修了 robot/jump/parking/primal-fail；见 v21.38/39；320 顶栏、首页顶栏、首页 3 卡/4 tab 也已通过（v21.41/43）。当前无已知阻塞项。
- 原始超进化：连锁反馈/目标进度还可再打磨。
- 音频：`mmx` 1.0.31 CLI 无 `music` 子命令，BGM 暂缓；现有 WebAudio SFX 保留（见 `docs/requirements.md`）。
- 旧弱项游戏：无敌消除/进化小兵/小人大作战/火眼金睛等，按质量优先不平均投入。
- 每次改完：`pnpm test` → `pnpm build` → commit/push → `gh run watch` → curl 确认新 bundle → robot-dev 独立 Chrome QA → 记录 `docs/quality-audit-2026-12-25.md`。
