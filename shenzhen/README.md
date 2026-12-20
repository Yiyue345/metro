# 深圳地铁足迹

用 Astro 构建的深圳地铁足迹地图，覆盖官方名录中的 351 个运营站点、17 条线路（含 6 号线支线），并以灰色单独标注未开通的西丽高铁站。支持地图浏览、站名搜索、线路站点高亮、站点详情和「去过」标记。

线路、站点和中英文站名使用同一 SVG 图层，沿用户提供的 2026.09 参考图还原线路走向，并等比叠加到在线底图。地上段和地下段统一为单条色带，直线区段保持笔直，仅转角使用切向连续的三次曲线连接。普通站为线路色白圈，换乘站为加粗黑边渐变胶囊或双圆，部分站点保留多个节点及连接线。选择线路后，其他线路、站名和节点会淡化；深圳 2／8 号线、昆明 1／2 号线互为贯通线路，选中其一时另一条保留 55% 不透明度，选中线路保持全亮。贯通关系由城市数据中的 `throughServices` 配置。

七城页面只提供在线地图。点击左上角图标打开按拼音排序的城市侧边栏，可在成都（`/chengdu/`）、东莞（`/dongguan/`）、杭州（`/hangzhou/`）、昆明（`/kunming/`）、南宁（`/nanning/`）、绍兴（`/shaoxing/`）、深圳（`/`）之间切换；点击当前城市、关闭按钮、侧栏外遮罩或按 Esc 可关闭，保留当前地图视野。参考图仅作为项目数据来源保留，不再提供原图浏览模式。深圳运营名录未纳入城际和香港线路。英文名采用参考图标注，支持中英文搜索，英文查询不区分大小写。

侧栏按拼音首字母显示 C、D、H、K、N、S 分组，城市条目保留至少56px点击高度；短屏只滚动城市列表，底部“关于”入口保持可见。新增城市时在 `CityMenu.astro` 的城市记录中同时填写 `initial`。关于页地址为 `/about/`，正文编辑 `src/content/about.md`，支持 Markdown 标题、正文、链接、列表与图片；静态部署后修改正文需要重新构建。关于页不加载地图，城市入口使用普通页面导航。

七座城市共用 `src/components/MetroPage.astro`、`MetroMap.astro` 与 `map.ts`，统一从本目录启动、检查和构建。深圳数据与资源仍位于 `src/data/` 和 `public/`；成都、东莞、杭州、昆明、南宁、绍兴按相同结构独立维护在同级城市目录的 `data/`、`scripts/` 和 `public/`。深圳适配器为 `src/data/metro-city.ts`，其余为 `chengdu-city.ts`、`dongguan-city.ts`、`hangzhou-city.ts`、`kunming-city.ts`、`nanning-city.ts` 和 `shaoxing-city.ts`。`astro.config.mjs` 在开发时提供城市资源，并在构建后复制到 `dist/<城市>/`，保留该路径生成的页面；成都、杭州、昆明、绍兴的本地参考图不复制到构建产物。完整 `dist/` 包含七城地图与关于页，共八个页面，不需要分别构建应用。东莞仅收录 2026.08 运营版地铁 1、2 号线，不包含城际；昆明仅收录 2026.07 运营版。杭州、绍兴依据 2026.05 运营版，杭州另含杭海城际；新城市已去过站点配置初始化为空。详见 [成都说明](../chengdu/README.md)、[东莞说明](../dongguan/README.md)、[杭州说明](../hangzhou/README.md)、[昆明说明](../kunming/README.md)、[南宁说明](../nanning/README.md) 和 [绍兴说明](../shaoxing/README.md)。各城的去过站点、说明分别修改其 `data/visited-stations.json` 与 `station-notes.json`。

成都依据 2026.08 参考图，收录17条线路、384个运营站和6个暂停运营站，共390个真实 WGS84 坐标。2号线大面铺至龙泉驿按本版暂停处理；1号线分支、7号线闭环、蓉2分支和18／19号线共线关系完整保留。地铁坐标由高德 GCJ-02 反算，蓉2的35个站名使用 OSM 站台来源；图层保持参考图统一等比配准。

```powershell
npm install
npm run dev
```

打开终端显示的本地地址。使用滚轮或右下角按钮缩放，拖动平移；触屏支持双指缩放。搜索站名可定位并查看所属线路。站点悬停、聚焦和选中时均有缩放动画。地图从 Z12 起显示站名，低于 Z12 隐藏；站名沿用 SVG 图层的字号、位置和间距，与线路及站点整体等比缩放。Z13 起可直接点击站点，搜索仍可在低缩放级别定位并放大。

去过的站点由 `src/data/visited-stations.json` 配置，使用 `stations.ts` 中的中文 `id`，例如：

```json
["罗湖", "车公庙"]
```

右上角根据该配置自动显示已去过数量、运营站总数和百分比（保留一位小数），换乘站只计一次，未开通站不计入总数。网页仅显示黄色标记和「已去过」状态，不再提供修改按钮，也不读取浏览器的旧记录。保存配置后开发服务器会自动更新；静态部署需要重新构建。未知 id、重复 id、非字符串和未开通站点会在构建时被拒绝。

站点说明填写在 `src/data/station-notes.json`，以中文站点 id 为键，支持运营站和已收录的未开通站。文件默认留空，按需添加，例如：

```json
{
  "车公庙": "这里填写你的站点说明。\n这里是第二行。"
}
```

说明以纯文本显示在站点详情中，支持换行，不解析 HTML 或 Markdown。空白内容隐藏；未知站名、非字符串和超过 5000 字符的说明会在构建时被拒绝。静态部署后修改配置需要重新构建。

地图最大缩放由 `src/data/basemap.json` 的 `maxZoom` 控制，当前为 **Z15**，搜索定位同样遵循此上限。缩放下限随屏幕大小计算，初始及重置视野仍以深圳线网为准。线路、站点、换乘通道和双语标签来自同一隐藏 SVG 模板，只对整体等比缩放和平移；保留所有内部几何比例，不再单独计算文字偏移或缩放。

深圳与南宁共用 `src/components/CityPlaces.astro` 景点图层。深圳首批收录 38 处地铁沿线景点（覆盖海滨、山林、生态湿地、文博展馆、古城古墟、主题乐园与文创夜游 7 类配色图标），数据位于 `src/data/places.ts` 与 `src/data/place-boundaries.json`，来源复核见 [深圳景点复核](../docs/cities/shenzhen-places.md)。景点默认在 `Z13.2` 之后自动显示，避免在中低缩放下干扰线路与站名；支持搜索中文名及常用简称。已去过的景点在 `src/data/visited-places.json` 中直接填写中文景点名称数组（例如 `["莲花山公园", "南头古城"]`），修改后重新构建即可生效。

在线地图使用 MapLibre GL JS 与 VersaTiles 的公开 OSM 矢量瓦片，页面首次打开即加载地图库和底图，需要网络连接。底图采用白底、蓝色水域和绿色公园，保留浅灰道路与建筑（建筑从 Z14 起显示），隐藏额外的 OSM 轨道、道路标签和公交站，突出彩色地铁线路。样式由 `@versatiles/style` 的 `osm()` 生成，并通过 `inlineSources()` 解析 TileJSON 的相对瓦片地址。底图资源根地址、瓦片源、主题、署名和最大缩放级别配置在 `src/data/basemap.json`。瓦片源自[VersaTiles 公开服务](https://docs.versatiles.org/guides/use_tiles_versatiles_org.html)；页面保留 OpenStreetMap、ESA WorldCover 和 VersaTiles 的署名，高流量部署应使用适用的瓦片服务或自托管。

国内网络部署可将 `PUBLIC_TILE_PROXY_BASE` 设置为 `tile-proxy/` 部署后的代理 origin，再运行构建命令；这样浏览器只访问代理域名，不直接访问公开瓦片源。代理的固定路径、缓存和安全约束见仓库根目录的 [tile-proxy/README.md](../tile-proxy/README.md)。

在线地图保留最近区域的瓦片缓存，缩放时允许低级别瓦片继续加载。当前视野加载完成后，最多以两个并发请求预取周边一圈瓦片到浏览器 HTTP 缓存：宽屏每次最多 16 块，窄屏最多 8 块，省流量模式停用预取。该策略不增加 SVG 底图或第二个地图实例；新区域首次访问仍需网络请求。单块瓦片的临时失败不再显示持续的“底图加载失败”提示，地图库初始化和城市页面加载失败仍有提示。地图初始化失败后，点击重置视野按钮重试加载。运行 `node scripts/validate-tile-prefetch.mjs` 校验预取范围和数量限制。

经纬度来自 `src/data/station-coordinates.json` 的 WGS84 数据，现覆盖全部 351 个运营站；7 站来自 OSM，343 站来自 OpenMetro 的 GCJ-02 坐标转换，坪山广场由高德地铁站 POI 补充。未开通的西丽高铁站保留在整个 SVG 叠加层中，仍标记为未开通，其显示位置不是实测站位。在线地图使用 `src/data/map-registration.mjs` 根据已有站点坐标拟合全图统一的缩放和平移，不单独拉伸线路、不重新计算图标宽高。优先保持原有示意图比例，因此线网与真实道路、建筑可能有位置偏差。运行 `node scripts/build-clean-routes.mjs` 更新线路路径后，在线图层及邻城预览自动使用同一份 SVG 几何。旧的 `geographic-routes.json` 和生成脚本仅保留为历史数据，页面不再加载。深圳的拖动范围仍为东经 113.70–114.47°、北纬 22.40–22.86°，东莞也继续使用自己的原有地理范围；邻城线网只在本城边界附近露出，无法直接拖入邻城。邻城线网以低透明度显示，不参与本城搜索、线路筛选或到访统计；靠近邻城站点所在区域时，从对应边缘浮出城市入口，点击后在同一页面内复用地图实例、平滑移向邻城，不刷新整页；切换期间锁定地图操作，结束后立即应用目标城市原有边界。杭州与绍兴同样支持邻城预览和切换；两图共用 `diagramRegistration` 整体比例与平移，确保姑娘桥位置衔接，维护时运行 `node hangzhou/scripts/build-region-registration.mjs` 同步两份裁切的配准参数。昆明与南宁不显示邻城预览。邻接关系维护于 `src/data/neighbor-cities.ts`。重置尽量展示线网；窄屏或极宽屏优先保持地理范围，部分边缘线路需平移查看；缩放级别 13 以下暂停直接选站，搜索可定位并放大。逐站来源与转换方法见 `scripts/station-coordinates-report.json`，采集说明见 [DATA_NOTES.md](./DATA_NOTES.md)。

按 `/` 聚焦搜索、`Esc` 关闭详情。地图获得键盘焦点后，可用方向键移动、`+` / `-` 缩放、`0` 复位；放大后可通过 Tab 和 Enter 访问站点。

手机双指缩放由地图区域接管，加载地图和城市切换动画期间也不会交给浏览器缩放整页；详情等滚动面板保留单指滚动。

```powershell
npm run check
node scripts/validate-map.mjs
node scripts/validate-route-geometry.mjs
node scripts/validate-map-registration.mjs
node scripts/validate-visited.mjs
npm run build
npm run preview
```

地图数据位于 `src/data/`：`stations.ts` 为运营名录，`planned-stations.json` 为未开通站点，`station-coordinates.json` 为真实经纬度，`visited-stations.json` 为去过的站点，`station-symbols.json` 为站点符号，`route-paths.json` 为线路路径，`station-labels.json` 为站名位置。历史静态背景 `vector-basemap.json`、提取轮廓 `map-geography.json` 及其生成脚本仍保留，页面不再加载。参考图位于 `public/maps/shenzhen-reference.jpg`。来源、提取方法和覆盖范围见 [DATA_NOTES.md](./DATA_NOTES.md)。

## 2026.09 参考图局部色带复核

独立复核发现 10 号线岗厦北（#7）胶囊南北两侧各偏心约 2–3 px，13 号线深大（#11）胶囊北侧偏心约 2–3 px，2 号线后海（#1）进出胶囊附近有小段偏心约 2 px。三个位置均使用追踪报告中的分线接点定位局部窗口。

`scripts/center-route-bands.py` 从仓库内的 5950 × 4250 原图读取可见色带的两条边缘，取其中点作为约束。全网先按追踪方向的法线采样，避开站圈与渐变色。对 41 px 以内的遮挡用两侧线芯插值，较长缺口保留追踪线形，再以 1.25 px 容差简化。岗厦北的两侧样点在简化和圆角化之后参与拟合，深大用北侧橙色色带补足偏心样点，后海从交叠区两侧的棕色色带重新取样。窗口之间及色带被胶囊遮挡处由曲线平滑衔接。修正量及其导数在窗口两端归零，最终路径沿原切线接回既有线路。保留的追踪折线用于辨别相邻色带。

在 `shenzhen/` 内从现存的追踪样本重建。需要带 NumPy 和 Pillow 的 Python。可通过 `SHENZHEN_ROUTE_PYTHON` 环境变量指定解释器可执行文件路径。

```powershell
python -B scripts/center-route-bands.py --help
node --check scripts/build-clean-routes.mjs
node --check scripts/validate-route-geometry.mjs
$review = Join-Path $env:TEMP 'shenzhen-route-p2-review'
node scripts/build-clean-routes.mjs --review-dir "$review"
node scripts/build-clean-routes.mjs --check
node scripts/validate-route-geometry.mjs
node scripts/validate-map.mjs
node scripts/validate-map-registration.mjs
git diff --check -- README.md scripts/center-route-bands.py scripts/build-clean-routes.mjs scripts/validate-route-geometry.mjs src/data/route-paths.json src/data/route-corridors.json
```

重建输出各段留出截面的修复前后中轴误差 P90，修复后的目标上限为 1.5 个原图像素。查看 `$review` 中的 `line-10.png`、`line-13.png`、`line-2.png`，在 4 倍原图裁片上分别检查色带居中、胶囊过渡和修正段接缝。几何校验直接读取发布路径，检查站点的分线接点距离、三次曲线接缝切线和已复核的直线区段。

重建历史静态矢量背景（不影响当前页面）：

```powershell
# 从已保存、校验 SHA-256 的 63 个 Z12 瓦片离线重建
node scripts/build-vector-basemap.mjs
# 首次补齐缺失缓存，或显式刷新公开服务快照（需网络）
node scripts/build-vector-basemap.mjs --download
node scripts/build-vector-basemap.mjs --refresh
node scripts/validate-vector-basemap.mjs
node scripts/build-vector-basemap.mjs --check
```

刷新后需复核历史背景数据。生成器沿用在线地图的统一坐标配准，真实道路与示意线路仍可能有位置偏差；不会修改线路、站点或标签，背景也不再进入页面构建。

站点详情中的线路徽标悬停显示编号与传统/常用文字名，例如 `1 号线 / 罗宝线`，名称维护在 `src/data/line-names.ts`。运营公司根据本站实际线路显示图标，悬停提示完整公司名称，点击打开官网；深圳 4 号线与 13 号线分别提示对应的港铁运营公司。各城运营公司资源由 `operatorsByStation` 中的 `logo` 字段指定。

## 站圈居中复核（2026-12-14）

351 个运营站及西丽高铁站计 366 个部件、434 次分线接触。290 个独立圆中修正 270 个，含湖贝、红岭南的分离圆和福民 10 号线独立圆；观澜偏差最大，2.509 px。修后独立圆最大偏差小于 0.000063 px。罗湖、福田口岸两端和莲塘 2／8 贯通点原已对齐，未移动。

保留 57 个共用胶囊或圆角方形及 8 组人工复核的连续外轮廓。以纯色底图对照，机场东、布吉逐圆吸附会拉细连接，大运、双龙、上屋、凤凰城会改变圆间距或轴向，公明广场会从横向变成近竖向，深圳北保留 4／6 共用胶囊与 5 号线圆的组合。按部件角度反旋转后，各线接点距相应外缘至少 2.138 px。共用外轮廓的几何中心并非各线均应经过的点。放大复核了观澜、长湖、上述换乘及湖贝、香梅；后二站英文布局框仍与外圈接近，字形未压到色芯。

从原始锚点重建时，先按原顺序生成站符和线路。`build-clean-routes.mjs` 产出最终曲线后，在仓库根目录执行 `python shenzhen/scripts/align-route-circles.py shenzhen --write`（Python 3.10+、NumPy），去掉 `--write` 可只读复查。按站序和所属线路在局部三次曲线上求最近点，单圆站同步示意坐标，不改真实经纬度。逐部件前后坐标、到曲线距离及接点可按需使用 `--audit <路径>` 导出 CSV，单位为图面像素，非屏幕像素。
