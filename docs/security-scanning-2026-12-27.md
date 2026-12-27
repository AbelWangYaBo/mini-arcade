# GitHub secret scanning 告警处理记录（2026-12-27）

## 告警清单

GitHub secret scanning 当时有 **2 条开放告警**，类型均为 **Tencent WeChat API App ID**：

| # | 文件 | 性质 |
|---|---|---|
| 1 | `src/games/meta.js`（并见 `docs/research.md`、`README.md`） | 「应用宝 · 原始超进化」公开详情页链接中的第三方小游戏 AppID |
| 2 | `docs/research-2026-12-25.md` | 「应用宝 · 水排序倒水」公开详情页链接中的第三方小游戏 AppID |

## 定性

- 两个值都是**公开应用商店详情页 URL 里的第三方小游戏 AppID**，不是本项目的 AppID，也没有配套 AppSecret。
- 全仓与 git 历史检索：未发现 AppSecret、GitHub token、私钥、部署密钥或内网 token；没有 `*.pem` / `*.key` / `.env*` 文件。
- 结论：**误报（false positive）**，不涉及凭证轮换。

## 已做动作

- 4 个当前文件中的 `sj.qq.com/appdetail/wx…` 链接全部替换为**应用宝搜索入口**（`https://sj.qq.com/search?q=…`，不含 AppID）：
  - `src/games/meta.js`、`docs/research.md`、`README.md`（原始超进化）；
  - `docs/research-2026-12-25.md`（水排序倒水）。
- 重新构建并部署；构建产物与线上主包不再含 AppID 形态串。
- 在 GitHub 将 2 条告警标记为 **False positive**（说明：公开参考链接里的第三方 AppID，非仓库凭证；已改搜索入口）。
- 未改写 git 历史：旧 commit 中仅有同一条公开应用商店参考链接，不含凭证；无需 force-push。
- 服务：2026-12-27 配置阶段按用户明确指令未重启；2026-12-28 02:53 用户要求继续后已恢复 previews、Agent Mail 与 A2A watchers。

## 防复发

- 仓库 `secret_scanning` 与 `secret_scanning_push_protection` 均已 **enabled**（处理时核对）。
- 后续调研来源链接使用搜索入口或不含 AppID 的页面；不把任何 AppID/AppSecret/Token 写进源码、文档或构建产物。
- 用户侧：**无需操作**（不需要在微信开放平台重置，也不需要手动 dismiss）。

## 外部核对

- BlueLake 已核对线上主包 `index-CY9i67Xe.js`：`wx` 形态串 0、`appdetail` 0、`sj.qq.com/search` 1，与处理结论一致，并已转告用户。
- WorkBuddy 独立复核通过：线上 `index-CY9i67Xe.js` + 21 个 hashed 资源 + sw/manifest/404/index 全量扫描，`wx` 形态串 0、appdetail 0、ghp_/github_pat_/私钥/AKIA/sk-/appsecret 均 0；SW 缓存 47 条、断网重载通过；仅 1 个非阻塞观察（当时 LAN 5180 未起）。随后已把 previews 改绑 `0.0.0.0`，`127.0.0.1` 与 `192.168.1.184` 的 5178/5180 均 200；WorkBuddy 复测 LAN 5180 通道通过：新包 `index-Bauk9u8-.js` 的 21 个资源全扫仍 0 AppID / 0 appdetail / 0 凭证，首屏 0 console error，A2A 18766 正常。
