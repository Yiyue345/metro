# 南宁地铁足迹

按提供的 2026 年 1 月运营版制作：1–5 号线，95 个运营站、11 个换乘站。五象火车站保留灰色未开通标记，不计入运营站数。初始已去过站点为 0。

## 使用

从 `../shenzhen/` 启动网站，访问 `/nanning/`，或通过左上角城市列表切换。四城只提供在线地图，搜索、线路筛选及站点详情复用深圳组件；南宁数据和资源保留在本目录中，不显示邻城预览。

## 配置

### 周边景点

在 `shenzhen` 下运行 `npm run dev`，从开发服务器打开 `/nanning/?place=青秀山` 或 `/nanning/?place=农院路夜市`。静态构建也包含南宁景点。搜索景点名或放大过 Z13（`zoom >= 13.2`）后点彩色图标，详情中的站名可跳转到站点。筛选线路时隐藏景点。详情不加载照片。附近站前的竖线取自车站线路颜色。已到访景点保留分类色圆底，白线变为站点到访金色。

- [14 处景点及来源复核](../docs/cities/nanning-places.md)，名单与近站在 `data/places.ts`。同一景点直接以中文名称作为 ID，完整景区和各个入口不重复计数。
- `data/visited-places.json`：已去过景点的中文名称数组（与 `visited-stations.json` 用法一致），例如 `["青秀山", "南湖公园"]`，初始为空。网页只读，已去过仅更改图标线条颜色。不会根据站点记录推断，也不影响车站进度。
- `data/place-boundaries.json` 按景点中文名称存储经纬度外环数组。轮廓数据署名集中在城市菜单的「关于」页，逐项来源见景点复核。缺少可靠范围的夜市只展示参考点。

### 地铁站与地图

- `data/visited-stations.json`：已去过站点的中文 id 数组，例如 `["朝阳广场", "金湖广场"]`，仅允许不重复的运营站。
- `data/station-notes.json`：以站点 id 为键的纯文本说明，例如 `{"朝阳广场":"可在此换乘。"}`。支持换行，每条最多 5000 字符，也可为已收录的未开通站添加说明。
- `data/basemap.json`：公开瓦片地址、署名与缩放上限。南宁最大为 Z15（Z12 起显示站名，过 Z13 后自动显示周边景点标记），搜索定位遵守上限。
- `data/stations.ts`、`route-paths.json`、`station-symbols.json`、`station-labels.json`：线路、站点、图标和标签几何数据。

保存配置后开发服务器自动更新；静态网站需重新构建部署。重建几何数据不会覆盖已有到访记录、说明和底图配置。

## 数据来源与比例

参考图统一裁剪至 2060×1360，线路与站点使用同一坐标系。95 个运营站的地理坐标来自高德公开地铁数据，由 GCJ-02 转换为 WGS84。地理显示只对整张 SVG 等比缩放和平移，保持参考图比例，因此与真实道路可能存在位置偏差。五象火车站无已核实经纬度，仅展示示意位置。

道路、水域和绿地底图来自 VersaTiles 的在线 OSM 矢量瓦片，需要网络连接。地图初始化失败后，点击重置视野按钮重试加载。历史静态背景 `data/vector-basemap.json` 及其生成脚本仍保留，页面不再加载。完整来源及历史重建流程见 [数据来源](scripts/source-notes.md)。

## 急弯几何重建与复核

2026.01 版独立复核记录了 4 项 P2，实际涉及 5 个急弯。半分辨率追踪与全线平滑会在急弯叠加内偏，原先距站点 19 px 内停用的居中步骤也会漏掉短弯。下表是独立复核在裁剪后 2060×1360 参考图上的估算值。

| 线路 | 复核区间 | 原报告最大偏心 |
| --- | --- | ---: |
| 3 | 滨湖路—金湖广场，滨湖路出站后第一个急弯 | 约 3.8 px |
| 1 | 埌东客运站—百花岭，东端转向弯 | 约 3.5 px |
| 1 | 白苍岭—火车站，白苍岭出站短弯 | 约 2.9 px |
| 1 | 朝阳广场—新民路，朝阳广场出站短弯 | 约 3.3 px |
| 3 | 埌西—青竹立交，青竹立交前弧顶 | 约 2.9 px |

`scripts/bend_centering.py` 记录五段的拼接位置。在既有连续三次 Bézier 上，以纯白底参考图同色条带两侧边缘的中点拟合局部位移，跨过站圈和色带不完整的截面时保留平滑约束。拼接处的位置和切线固定，火车站、朝阳广场和金湖广场的分线锚点仍由原提取逻辑按各线颜色确定。历史命令里的 `prepare-tracing.py` 现在检查南宁脚本是否完整，以保留本地拟合逻辑。

从项目根目录使用现有纯白底参考图、名册和站点符号重建。几何验收需要生成五张局部叠图；每张从左到右依次为原图、修复前（洋红）、修复后（青色）。

```powershell
$nanningPython = 'C:/Users/MR/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
$nanningBendAudit = Join-Path ([System.IO.Path]::GetTempPath()) ('nanning-bend-audit-' + [guid]::NewGuid())
& $nanningPython -X utf8 nanning/scripts/prepare-tracing.py
if ($LASTEXITCODE -ne 0) { throw 'Nanning tracing scripts are incomplete.' }
& $nanningPython -X utf8 nanning/scripts/extract-route-paths.py --bend-audit-dir $nanningBendAudit
if ($LASTEXITCODE -ne 0) { throw 'Nanning route extraction failed.' }
node nanning/scripts/validate-map.mjs
if ($LASTEXITCODE -ne 0) { throw 'Nanning map validation failed.' }
(Get-Content -LiteralPath nanning/scripts/route-tracing-report.json -Raw -Encoding UTF8 | ConvertFrom-Json).curveStats.bendCentering | Format-Table
Get-ChildItem -LiteralPath $nanningBendAudit
```

提取器按实际 SVG 的两位小数控制点复测同一组有效横截面。`curveStats.bendCentering` 保存前后偏心的 p95 和最大值，验收目标为每处 p95 不超过 1.5 px、最大值不超过 2 px；`maxSvgJoinAngleDeg` 记录 1、3 号线的最大接缝切线角差。既有 4.5 px 追踪走廊和站点覆盖校验继续生效。叠图逐一检查弯顶、过渡和换乘进出线，以确认连续居中。代码交付后的重建数值与叠图目检待外部验收。

## 验证与历史底图

在 `shenzhen/` 下运行：

```powershell
node ../nanning/scripts/validate-map.mjs
npm run check
npm run build
```

以下命令仅维护历史静态背景，不影响当前页面：

```powershell
node scripts/validate-vector-basemap.mjs --city=nanning
node scripts/build-vector-basemap.mjs --city=nanning --check
```

首次获取缺少的历史底图缓存使用 `node scripts/build-vector-basemap.mjs --city=nanning --download`；显式更新瓦片快照使用 `--refresh`。不带下载参数可使用本地缓存重建。

## 站圈居中复核（2026-12-14）

95 个运营站及五象火车站，共 107 次分线接触。85 个独立圆中修正 76 个，含未开通站。最大偏差由金象的 1.578 px 降至全城小于 0.000057 px。11 个换乘胶囊保留分线接点，各线穿过对应轮廓。纯白底原图抽查金象、邕宾立交，放大对照金象修正前后的线路与圆圈。未改动之前复核的急弯。

从原始锚点重建时，先按原顺序生成站符和线路。`extract-route-paths.py` 产出最终曲线后，在仓库根目录执行 `python shenzhen/scripts/align-route-circles.py nanning --write`（Python 3.10+、NumPy），去掉 `--write` 可只读复查。按站序和所属线路在局部三次曲线上求最近点，单圆站同步示意坐标，不改真实经纬度。逐部件前后坐标、到曲线距离及接点可按需使用 `--audit <路径>` 导出 CSV，单位为图面像素，非屏幕像素。
