# 部署与多端接入

本项目是纯静态 H5 / PWA：`pnpm build` 后把 `dist/` 交给任意静态服务器即可。没有后端、数据库、外部字体或 CDN 依赖。

## 本地与构建

```bash
cd mini-arcade
pnpm install
pnpm dev        # http://127.0.0.1:5178/
pnpm test       # 93 项纯逻辑 / 存储测试
pnpm build      # 生成 dist/
pnpm preview    # http://127.0.0.1:5179/
```

Node 要求：`^20.19.0 || >=22.12.0`。

## 部署到网页

把 `dist/` 上传到任意 HTTPS 静态托管即可：

- **GitHub Pages**：仓库已配置 `.github/workflows/pages.yml`，推送到 `main` 会自动运行测试、构建并部署到 <https://abelwangyabo.github.io/mini-arcade/>。
- Cloudflare Pages / Vercel / Netlify：构建命令 `pnpm build`，输出目录 `dist`。
- Nginx / 对象存储 / OSS / COS：把 `dist` 作为静态站点目录。
- 路由使用 hash（`#/play/jump`），不需要服务器做 SPA 回退；`vite.config.js` 里 `base: './'`，放在子路径也能工作。

### Docker

仓库带有 `Dockerfile` 与 `nginx.conf`：

```bash
docker build -t four-ounces-playroom .
docker run --rm -p 8080:80 four-ounces-playroom
# 打开 http://127.0.0.1:8080/
```

> 本次本机 Docker daemon 未启动，因此没有实际构建镜像；`Dockerfile` 与 `nginx.conf` 是标准静态站写法，使用前请先在目标机器上构建一次。

### PWA 与离线

- `public/manifest.webmanifest` 声明应用名、图标、`standalone` 显示模式和主题色。
- `public/sw.js`（v6）会在生产构建里注册：导航请求网络优先，静态资源缓存优先；`index.html`、19 张封面和图标会预缓存。构建时 `vite.config.js` 的 `precache-manifest` 插件生成 `dist/precache-manifest.json`，列出全部 21 个 hashed JS/CSS；SW 安装时一并预缓存，所以**首次只打开首页**后断网也能玩全部十九款游戏。
- 浏览器需要 HTTPS（或 localhost）才允许 Service Worker；安装到桌面 / 主屏幕后可以像单机应用一样打开。
- 首页「存档与导入」里有一个安装按钮；如果浏览器没有弹出安装提示，可以在浏览器菜单里选择“安装应用 / 添加到主屏幕”。
- 当前 Service Worker 的缓存名为 `four-ounces-v6`。发布新版本后请改这个版本号，旧的缓存会被清掉；资产匹配用 `caches.match(..., { ignoreVary: true })`，避免 `Vary: Origin` 导致离线 chunk 失配。

## 存档

所有存档访问都集中在 [src/lib/storage.js](../src/lib/storage.js)：

- 默认使用浏览器 `localStorage`。
- 如果宿主提供了 `wx.getStorageSync / wx.setStorageSync`，自动改用微信存储。
- 如果宿主提供了 `tt.getStorageSync / tt.setStorageSync`，自动改用抖音存储。
- 如果宿主注入了 `globalThis.__arcadePlatformStorage`，优先使用它（可提供 `getItem`、`setItem`、`removeItem`、`keys`）。
- 全部键名以 `arcade-` 开头；首页的“存档与导入”可以导出 / 导入 JSON 文本或文件，换设备时不需要账号。

当前存档包含最佳成绩、游玩次数、难度、静音、原始超进化图鉴等。没有账号、没有服务端、没有上传行为。

### 跨设备云存档

当前版本提供的是“平台同步存储 + 手动导出导入”，没有默认开通微信 / 抖音云开发。要做真正的跨设备自动云存档，需要：

1. 在目标平台开通云开发并取得 env ID。
2. 用 `wx.cloud` / `tt.cloud` 或自己的后端实现异步的 `load / save`。
3. 在 `__arcadePlatformStorage` 里接入这层异步逻辑，或把 `storage.js` 扩成带云端合并策略的版本。

这一步依赖平台账号与网络服务，本次没有假装已经上线。

## 微信 / 抖音小程序

### 路线 A：WebView 小程序（最快）

把已部署的 HTTPS 地址放进小程序页面：

```xml
<!-- 微信小程序 pages/index/index.wxml -->
<web-view src="https://your-domain.example/"></web-view>
```

```xml
<!-- 抖音小程序 pages/index/index.ttml -->
<web-view src="https://your-domain.example/"></web-view>
```

需要：

- 小程序 AppID、主体认证和平台要求的备案 / 隐私声明；
- 在平台后台配置业务域名白名单、HTTPS 证书和域名校验文件；
- 平台的 WebView 可能不直接暴露 `wx / tt` 全局对象。此时页面会使用 WebView 自己的 `localStorage`，并用“存档与导入”迁移；如果要求平台云存档，需要额外做 JSSDK / postMessage 桥接。

### 路线 B：原生小游戏

微信小游戏 / 抖音小游戏的运行环境不是普通 WebView，不提供完整 DOM。当前十三款游戏里有 DOM 棋盘和 Canvas 2D 两种实现，要发成原生小游戏，需要把 DOM 棋盘迁移到 Canvas / WebGL，或使用支持多端的引擎重新渲染；逻辑模块（`src/logic/`）和存储适配器可以继续复用。本次没有宣称已经完成原生小游戏移植。

## 发布前检查清单

- `pnpm test` 全绿。
- `pnpm build` 成功。
- 用 `pnpm preview` 打开首页，检查十三款游戏和存档弹层。
- 手机 390×844、桌面 1440×1000 没有横向滚动。
- 正式域名使用 HTTPS，`manifest.webmanifest` 和 `sw.js` 可访问。
- 如果要发微信 / 抖音，准备好 AppID、主体资料、隐私政策与业务域名。
