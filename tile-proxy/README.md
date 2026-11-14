# OSM 矢量瓦片代理

这个目录提供一个固定上游的代理示例。它只转发 VersaTiles 的 OSM TileJSON、Z0–14 瓦片及指定图标和字体资源，不接受任意 URL，因此不会变成开放代理。代理应部署在国内可访问的域名，并配置 HTTPS。三个运行入口共用 `upstream.mjs` 的路径校验；上游错误使用 `no-store`，只对成功响应设置长期缓存。

## Node 部署

```powershell
$env:TILE_ALLOWED_ORIGIN = 'https://你的站点域名'
node tile-proxy/server.mjs
```

默认监听 `127.0.0.1:8787`，可用反向代理（Nginx、Caddy 或云负载均衡）绑定域名。代理缓存应开启，避免每次都回源。`TILE_UPSTREAM_ORIGIN` 只能填写 HTTPS 的固定源，默认是 `https://tiles.versatiles.org`。

## EdgeOne Pages（当前项目最适合）

仓库根目录的 `edge-functions/tiles/[[default]].js` 已按 EdgeOne Pages 官方 Edge Functions 路由格式提供入口。将当前仓库按根目录部署到 EdgeOne Pages 后，它会把以下地址映射到代理：

```text
https://你的站点域名/tiles/osm/tiles.json
https://你的站点域名/tiles/osm/{z}/{x}/{y}
https://你的站点域名/tiles/osm-vector/{z}/{x}/{y}
https://你的站点域名/tiles/assets/sprites/base[@2x].{json,png}
https://你的站点域名/tiles/assets/glyphs/{fontstack}/{range}.pbf
```

`[@2x]` 表示可选的高分辨率后缀；字体范围为 0–65535 内的 256 字符区间。`/tiles/assets/` 映射到固定上游的 `/assets/`，复用现有 `/tiles/` 边缘函数路由。

此时构建网站时把代理 origin 设置为网站自身即可：

```powershell
$env:PUBLIC_TILE_PROXY_BASE = 'https://你的站点域名'
npm --prefix shenzhen run build
```

EdgeOne 文档：[Edge Functions](https://pages.edgeone.ai/zh/document/edge-functions)。首次发布后应实际请求 TileJSON，并将其 `tiles` 模板代入具体坐标测试；不能仅凭 TileJSON 返回 200 判断地图可用。当前上游模板是 `/tiles/osm-vector/{z}/{x}/{y}`，原先只允许 `/tiles/osm/` 会导致瓦片 404。还应检查图标 JSON／PNG 和字体 PBF 的状态码、`Content-Type` 与缓存头，并在浏览器中确认地图、缩放和搜索正常。发布时须同时包含仓库中的边缘函数与 `tile-proxy/upstream.mjs`，不能只上传静态 `dist`。

## 其他 Edge Runtime

`worker.mjs` 使用标准 Fetch API，可按所用边缘函数平台的入口约定部署。它不读取请求中的目标地址，平台只需要把请求转发到该入口。

## 前端配置

构建网站时设置 `PUBLIC_TILE_PROXY_BASE` 为代理的 origin，例如：

```powershell
$env:PUBLIC_TILE_PROXY_BASE = 'https://tiles.example.cn'
npm --prefix shenzhen run build
```

配置后，浏览器通过同一代理访问 TileJSON、对应瓦片、图标与字体，页面不会直接请求 `tiles.versatiles.org`。未设置该变量时仍使用原始公开地址，方便本地开发。七城只提供在线地图，历史静态矢量背景不再进入页面；地图初始化失败后，点击重置视野按钮重试加载。

运行 `node shenzhen/scripts/validate-tile-proxy.mjs` 检查新旧瓦片路径、图标／字体映射、非法路径、GET／HEAD 和上游失败处理。

OpenStreetMap、ESA WorldCover 和 VersaTiles 的署名继续由页面保留；部署时需遵守各数据源和瓦片服务的使用条款及流量限制。
