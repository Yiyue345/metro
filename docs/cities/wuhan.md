# 武汉轨道交通地图

入口为 `/wuhan/`，从 `shenzhen/` 统一启动和构建。个人到访和站点说明分别放在 `wuhan/data/visited-stations.json` 与 `wuhan/data/station-notes.json`。

武汉使用简办动态演示的《武汉地铁线路3.0-a运营版（至2026年11月）》纯色底和地图底两张本地参考图。源图都是 5740 × 4100 像素，统一取 `[980, 45, 4860, 4050]`，运行时画布为 3880 × 4005。源图哈希见 `wuhan/data/source-meta.json`。原图和审核截图不随网站发布。

## 运营范围及换乘

- 地铁 1–8、11、12、16、19 号线及阳逻线共 13 条。12 号线 37 站闭环，10 月 29 日二期启用。阳逻线连接线从后湖大道经新春至中一路，与阳逻线贯通。中一路可同台换乘 12 号线，另可换乘 8 号线。10 号线、34 号线、场段线以及未开通延长段不计入运营。 [武汉市开通公告](https://3g.wuhan.gov.cn/hdjl/rdhy/202610/t20261028_2869806.shtml)。
- 车都 T1 计 22 站。光谷有轨电车 L1、L2、L3 分别为 17、25、15 站次，按共用站合并为 39 个站位。华中大附近保留单向折返环和环内两个只在出发方向停靠的站。 [武汉经开区运营记录](https://www.whkfq.gov.cn/ztjh/ztjlxkgc/ztjlxkgcdsj/202203/P020220316556760182252.pdf)、[东湖高新区答复](https://www.wehdz.gov.cn/2022/zfxxgk/fdzdgk/qtzdgk_68703/jytabl_68710/202508/t20250804_2629003.shtml)。
- 光谷空轨收录九峰山到龙泉山的 6 站。光谷四路地铁站、有轨电车同名站及空轨站使用独立站位，仅按公开接驳关系连接。 [武汉市交通运输局运营公告](https://jtj.wuhan.gov.cn/jtzx/zwdt/202309/t20230926_2271776.shtml)。
- 299 个地铁图面站位和 67 个辅助系统站位合计 366 个。武汉站三处地铁站、武昌站两处地铁站、汉口站两处地铁站、复兴路／紫阳湖，以及丹水池、兴业路的同名站之间保留独立站位和虚拟换乘连线。新荣地上与地下线路的两个圆圈按源图合成一组。 [换乘实施公告](https://jtj.wuhan.gov.cn/jtzx/tzgg/202507/t20250729_2626403.shtml)、[12 号线换乘公告](https://3g.wuhan.gov.cn/hdjl/rdhy/202610/t20261028_2869806.shtml)。
- 国铁与高铁分别按接入线路标注。武汉东站同时接入武昌南环铁路和武九客专方向，汉口站同时有普速及高速铁路接驳。武昌火车站和东广场接驳京广铁路、武咸城际。武汉站三处地铁站均标京广高速铁路接驳，葛店南站标武九客专。天河机场同时可接航站楼及汉孝城际铁路客站。汤逊湖铁路站没有在本版资料中找到当前客运停靠依据，保留同名有轨电车终点。 [武汉枢纽规划](https://www.wuhan.gov.cn/sy/whyw/202406/t20240612_2414548.shtml)、[武汉东站运营方资料](https://www.hb-railway.cn/newsCenter/groupNews/202607/t20260707_176505.shtml)、[葛店南站线路说明](https://fgw.ezhou.gov.cn/hdjl/lxhf/202408/t20240820_643849.html)、[天河机场空铁联运](https://jtj.wuhan.gov.cn/jtzx/zwdt/202312/t20231229_2332827.shtml)。

## 数据、标识与重建

地铁站序、英文和 GCJ-02 坐标来自 [高德公开快照](https://map.amap.com/service/subway?srhdata=4201_drw_wuhan.json)。`amap-wuhan-source.json` 保留查询响应。百度对有轨电车及空轨的站点记录以 UID、来源链接和原始 BD09 米制坐标保存在 `baidu-stop-source.json`，先转为 BD09 经纬度，再转 GCJ-02 并逆算 WGS84。选取候选时用参考图比对同名站位置，最终真实坐标全部取自地理来源。地图保持全图统一等比注册，299 个地铁控制站的中位残差为 45 米，95% 在 160 米内，最大 319 米。

站圈锚点由纯色底线路色、外圈和 OCR 候选匹配，并逐线查看裁片。`metro-anchors.json`、`anchor-overrides.json` 及 `auxiliary-stops.tsv` 保存站位。`route-anchors.json` 保存换乘胶囊分线接点的人工覆盖，`route-waypoints.json` 保存被站圈或文字盖住的色带和局部急弯的引导点。每条曲线沿色带追踪并拟合三次 Bézier，复核数据见 `route-review.json`。标签分别留出站圈、中文、英文及铁路图标的空间。人工覆盖单独保存在 `label-overrides.json`。

2026-11-21 将 18 条线路叠回 2026.11 参考图复核。重测园林路、国博中心南被文字干扰的站圈，校正丹水池 12 号线站圈和 8 号线 13 个普通站。徐家棚、宏图大道、中一路、武昌站东广场等按原图色带位置取各线接点，光霞使用相连的两个站圈。车都 T1 和光谷空轨按双描边中心追踪，并校正凤凰苑、龙泉山等弯道以及光谷 L1／L3 的华中大折返环。

2026-12-06 按 2026.11 纯色底复核站圈附近的曲线。现有符号中有 43 座宽大于高的换乘胶囊（含 13 × 12 像素的江汉路），共 91 个分线接点，其中 26 个接点有人工覆盖。生成器在外圈之外量测可见色带的中轴和切线，延伸到胶囊主轴。近似沿主轴的色带取胶囊内最贴合的位置。胶囊与圆站都用色带切线桥接遮挡短段，剔除 A* 在站圈空洞里的绕行点，并按外圈净距渐变恢复居中修正。人工覆盖仍优先，国博中心南 12 号线接点校至 `[1449.5, 2483.5]`。校验器逐线检查全部胶囊接点、人工覆盖和 3.5 像素的最大站距。全量重建并复核通过：18 条线、366 个站位、419 个区间、43 座胶囊站与 91 个分线接点全部通过校验，最大站距由 3.31 像素降至 2.77 像素；前后叠图对比老关村、国博中心南、瑞安街东、八铺街、中南路、香港路、循礼门与岳家嘴，站圈附近的伪弯曲均已消除。

独立复核随后确认了光谷有轨电车两处局部几何问题。#6 光谷天地至软件园路在站圈遮挡处出现回摆。L1／L3 原先共用 A* 追踪点，仍分别桥接站圈并拟合整条曲线。#7 华中大折返环的去程在常青藤路前被平滑内切。新的 `route-refinements.json` 记录两处按 3880 × 4005 裁切空间量测的中轴导点，以及局部拟合与既有曲线的接合位置。#6 以站圈两侧可见的双描边中轴跨过遮挡，#7 在线芯由南向东的紧弯连续取点。两处各拟合一次，L1／L3 直接共用这些三次 Bézier 段。两端沿原曲线切线接合，保留局部范围以外的曲线、东侧折返支路及其他线路。复核时用各线在换乘胶囊内的接点计算站距，有轨电车与空轨用参考图的线芯和描边判断走廊位置。

18 个线路标识为本地 SVG。地铁采用武汉市开通线网图的短色条式标牌，阳逻线使用现行命名，有轨电车及空轨按 11 月参考图的名称和色系重建。逐线记录在 `line-sign-research.json`。运营商分别取 [武汉地铁官网](https://www.wuhanrt.com/images/icon/favicon.ico)、[武汉公交官网](https://www.wuhanbus.com/favicon.ico) 和 [光谷交通官网](https://www.whggjtjs.com/favicon.ico) 的纯图形图标；12 号线保留实际运营公司名称及武汉地铁线网品牌图形。

从项目根目录重建。已复核锚点和坐标快照可离线使用。`read-reference.py --ocr` 可重新提取参考图文字候选，生成的候选供复核使用。

```powershell
$python = 'C:/Users/MR/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
& $python wuhan/scripts/read-reference.py
& $python wuhan/scripts/build-auxiliary-coordinates.py
& $python wuhan/scripts/build-map.py
& $python wuhan/scripts/layout-labels.py
node wuhan/scripts/generate-line-badges.mjs
node shenzhen/scripts/refresh-line-badge-colors.mjs
node wuhan/scripts/validate-map.mjs
node shenzhen/scripts/validate-line-badges.mjs
node shenzhen/scripts/validate-transport-transfers.mjs
npm --prefix shenzhen run check
npm --prefix shenzhen run build
```

### 光谷有轨电车局部几何复核

使用已有的 `output/playwright/wuhan/reference.png`，即 2026.11 纯色底裁图。重建前先保存旧路径，供逐段对比。在项目根目录执行以下命令。

```powershell
$python = 'C:/Users/MR/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
$auditDir = Join-Path ([IO.Path]::GetTempPath()) ("wuhan-tram-audit-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $auditDir | Out-Null
$before = Join-Path $auditDir 'route-paths-before.json'
Copy-Item -LiteralPath 'wuhan/data/route-paths.json' -Destination $before
& $python -B wuhan/scripts/build-map.py --routes-only
if ($LASTEXITCODE -ne 0) { throw '武汉线路重建失败' }
node wuhan/scripts/validate-map.mjs
if ($LASTEXITCODE -ne 0) { throw '武汉地图数据校验失败' }
& $python -B wuhan/scripts/review-tram-refinements.py $before $auditDir
if ($LASTEXITCODE -ne 0) { throw '光谷有轨电车几何复核失败' }
Get-ChildItem -LiteralPath $auditDir -Filter 'hotspot-*.png'
```

`--routes-only` 更新 `route-paths.json` 和 `route-review.json`。专项复核检查两处共用曲线的控制点完全一致、接合切线夹角小于 0.5°、#6 控制点沿去程单调前进，并逐段对比范围之外的曲线和东侧折返支路。人工查看 `hotspot-6.png` 中的进出站跨接和 `hotspot-7.png` 中向东转入常青藤路前的弯道，确认贴合纯色底色带。上述重建、校验与修复后叠图待在可启动 Python 和 Node 的环境执行。

## 浏览器复核

2026-11-20 使用本地静态构建与 Edge 验证。1510 × 955 桌面视口首次打开时 18 条线路整体可见，761 个实际渲染的中文、英文及徽标元素未检测到跨站重叠或与站圈相交。另目检汉江与长江交汇、武汉站、武昌站、光谷、车都 T1 及天河机场。截屏位于本地 `output/playwright/wuhan/`。

18 个线路徽标全部加载，逐个试过选择与取消。12 号线的选中下划线与徽标实测均宽 41 像素，按钮高 52 像素。英语搜索汉口火车站后，卡片显示可换乘汉口站、汉口站北广场。武汉和成都切换以及浏览器返回通过，320、375、414、768 像素视口无横向溢出。地图数据及共享校验、Astro 类型检查、九页静态构建通过。本次验证范围为本地浏览器与构建产物。

2026-11-21 重建后通过 419 个站间区间的地图校验，Edge 局部放大复核 11 处。再次测量 761 个渲染文字和徽标，无跨站重叠或站圈遮挡。全图首屏覆盖、线路筛选、搜索、城市切换及四种窄视口检查均通过。

站名排版使用 `route-paths.json` 的曲线和线宽，逐项检查中文、每行英文及接驳徽标。候选位置优先避开站圈和其他标签，再按与所属站的距离、压线面积及与邻站混淆的风险评分。密集区的人工位置保存在 `label-overrides.json`，生成后的压线估计保存在 `label-layout-review.json`。

Edge 在相同桌面视口下对比了排版前后。按已渲染标签外框与线路描边计算，压线涉及的站点由 245 个减至 36 个，覆盖面积减少约 81%。中文标签到所属站中心的最近距离中位数由 9 增至 10 个图面像素，95% 在 21.2 个图面像素内。最终测量的 768 个文字和徽标元素无跨站重叠或与站圈相交。

## 2026-12-14 站圈对线

366 个站位、368 个部件，调整 294 站的 296 个圆。新荣、光霞各圆及渐变分别处理；同步移动虚拟换乘连接端点。43 个胶囊沿用原图的 91 个独立接点。光谷有轨电车共线站同时核算 L1、L2、L3 实际停靠路径及华中大折返支路，线路并非完全重合；共用圆在各自投影间居中，最远为当代国际花园 0.715 px。

完整运行 `build-map.py` 时在路径生成后自动校正。`--routes-only` 保留只改线路的语义，如线位更新，需额外运行下述命令并附加 `--write`。真实站点经纬度未改，调整图面圆心后的整图配准残差中位数 46 m、95% 分位 160 m、最大 320 m。

逐站复核按站位、部件、线路和交路列出原始圆心与显示圆心、分线锚点、曲线接点及前后距离。按站序检查最终三次 Bézier 曲线，单路径圆心误差小于 0.000001 图面 px；胶囊按分线锚点到曲线的距离记录，检查接点在旋转轮廓内，不强行共用中心。从仓库根目录用 `python -B shenzhen/scripts/align_station_parts.py wuhan`（NumPy）只读复核。
