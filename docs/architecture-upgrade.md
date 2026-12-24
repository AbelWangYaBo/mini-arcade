# 架构升级：单入口 SPA → 可按游戏拆分的 SPA / MPA

日期：2026-12-24

## 现状（先澄清）

四两游乐场**不是单文件 HTML**，而是 Vite 构建的 SPA：

- 单一 `index.html` 入口；
- `src/main.js` 管理首页、游戏页、hash 路由（`#/`、`#/play/<id>`）、存档、音效、帮助弹窗；
- 13 款游戏在 `src/games/*.js`，规则在 `src/logic/*.js`；
- 原来 13 个 mount 函数都在 `main.js` 顶部静态 import，所有游戏打成一个约 325 KB 的 JS 主包；
- 已有 PWA manifest、Service Worker、本地存档、导入导出。

所以“升级为 SPA”实际上已经是 SPA；“升级方向”更准确是：**按游戏拆分入口、按需加载、干净 URL、独立分享页**。

## 已完成的第一步（v8d）

- `src/main.js` 的 13 个静态 import 改为动态 `import()`；
- `mountGameRoot()` 变成异步，加入请求序号防并发切换；
- 首页主包从约 325 KB 降到 **57.6 KB**；每款游戏生成独立 chunk（例如 `marble-*.js`、`squad-*.js`）；
- 路由、存档、QA、玩法行为不变；108 项测试通过。

这是零风险的 SPA 优化，不改变部署方式。

## 三条后续路线

### A. 保持 SPA + hash 路由（当前）

优点：改动最小、PWA 体验连贯、GitHub Pages 直接可用。

缺点：分享链接带 `#`，SEO/预览卡片弱；所有游戏仍共享一个 HTML 文档。

适合：现在先继续做玩法和内容。

### B. SPA + History API 干净 URL

- 路由从 `#/play/marble` 改为 `/play/marble`；
- 需要静态托管 rewrite 到 `index.html`；GitHub Pages 可用 `404.html` 兜底；
- Vite preview 需要确认 fallback；
- 好处：分享链接更干净，可与未来 MPA 的 URL 对齐。

适合：上线前做一次；改动集中在 `main.js` 路由和部署配置。

### C. MPA：每款游戏一个独立入口

目标目录（示意）：

```text
index.html                  # 首页
play/marble/index.html      # 弹珠花园
play/sudoku/index.html      # 未来：数独
play/.../index.html
```

- 每个页面有独立 `<title>`、description、OG 图，可被搜索引擎/社交卡片单独收录；
- 每页只加载该游戏 chunk，首屏更轻；
- 首页仍是总览；游戏页共用一套 shell 与返回/难度/存档逻辑；
- Vite 用 `build.rollupOptions.input` 配置多入口，或写一个小插件从 `meta.js` 自动生成 13 个入口；
- 需要把当前 `main.js` 的“游戏页 shell + context”抽成共享模块，新增 `src/play-page.js`；
- 需要更新 Service Worker 预缓存、404 fallback、站内链接和分享链接。

适合：当游戏数继续增长（20+）、需要 SEO/分享卡片时做；工作量约 1–2 个工作日，不是现在最优先。

### D. 迁移到 Vue/React 框架

不建议为了“升级”而迁移。当前 DOM 渲染 + 纯逻辑层已经可维护、测试充分；只有未来做复杂每日挑战/成就/个人主页时，才值得引入组件框架。

## 推荐顺序

1. **保持 A**（已完成按需加载），先把 999 关/每日挑战/成就等内容做起来；
2. 下一次架构迭代做 **B**（干净 URL）；
3. 游戏数超过 20 或需要强 SEO 时做 **C**（MPA），并让 `play/<id>` 与现有 `#/play/<id>` 并存/重定向；
4. 内容增长优先于框架迁移。

## 未来 2 小时可玩性需要的公共层

- 每日挑战：`YYYY-MM-DD` 日期种子；同一天同题；本地保存完成状态与连续天数；
- 成就/徽章：本地 JSON，可导出；按游戏记录里程碑；
- 个人主页/统计：总游玩时长、最高分、完成关卡、每日连胜；
- 关卡包/难度段位：随机生成 + 手选关卡混合；
- 分享卡片：完成后生成文本/图片，不依赖后端；
- 公共 UI：统一“今日挑战 / 成就 / 继续游戏”入口。

这些公共层与 MPA/SPA 选择无关，应该优先于页面架构迁移。

