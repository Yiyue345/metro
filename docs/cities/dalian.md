# 大连地铁 3.0-a 运营版复核

复核日期 2026-12-13，目标版本 2026.05。原图为用户提供的简办动态演示两张 5250 × 3750 JPG，使用原始坐标，纯白底测量，地图底版核对海岸和各方向范围。文件名、尺寸及哈希见 [source-meta.json](../../dalian/scripts/source-meta.json)。没有分图、跨城邻接、口岸或独立电车系统。场段细线、无名灰圈及规划线路不参与运营站统计和搜索。

## 站表和图形

[高德大连站表](https://map.amap.com/service/subway?srhdata=2102_drw_dalian.json)保存在 scripts/amap.json。[分路径站序](../../dalian/scripts/station-order.json)与运营版逐段比对，采用人工站圈候选和像素精测，不依赖 OCR。原图将高德的「机场」标为「周水子机场」，保留原名搜索。十九局英文采用参考图 CR 19th Bureau。其余英文取高德多语言字段。13 号线只取有站名且与站表相符的站点，包含大医三院。

| 路径 | 起讫 | 路径站次 |
| --- | --- | ---: |
| 1 | 姚家—河口 | 22 |
| 2 | 大连北站—海之韵 | 29 |
| 3 | 大连站—金石滩 | 12 |
| 3 支 | 九里—开发区 | 7 |
| 5 | 后关—虎滩新区 | 18 |
| 12 | 河口—旅顺新港 | 8 |
| 13 | 普兰店振兴街—九里 | 12 |

七条路径共 108 站次、101 个区间。开发区为同一编号的主支线共站，保留原图黑框和一枚线徽，按线去重后 107 站次。7 座跨编号换乘站，100 个运营 ID。九里按参考图和[贯通资料](https://www.china-emu.cn/UrbanRails/Line/210213/)联动 3 和 13 号线筛选，表示存在跨线服务，未标注每班车的交路。

- 后盐、大连站测量天地换乘的两侧圆心，使用[双圆复核数据](../../dalian/scripts/transfer-topology-overrides.json)生成统一外圈和连续渐变，3 号线绘于 5 号线上方。西安路按平行直线分开接点，大连北站按进出站色带分别接入同一胶囊。青泥洼桥、河口、开发区、九里保留各自方向。
- [采样审核](../../dalian/scripts/route-review.json)使用相邻 6 px 弦与 1 px 步长。9,644 个站外样本中，60 个距匹配色像素超过 1 px。超过 2 px 的位置为西安路、后盐、大连站交叠和秀月街文字遮挡，最远 5.32 px。9,154 个完整横断面按路径统计的中轴绝对误差 P95 均不超过 0.626 px。最大 12 px 窗转角 40.09° 在西安路南侧，开发区支线回弯 32.93°，已看原图叠线。以上是图像像素测量。
- [配准和标签](../../dalian/scripts/review.json)使用 100 站 GCJ-02 迭代反算 WGS84。北向 Web Mercator 全图等比配准的平均残差为 56.38 米，最大黑石礁 157.21 米，海之韵 31.1 米。海之韵站圈在岸上。图面位置不用于精确导航。
- 中文、逐行英文、接驳标志的不同站点估计框净距最小 5.44 px，中文距站最远 24.26 px。首轮联合路、友好广场偏远，调整密集区换行和相邻标签。开发区和河口为斜胶囊追加留白，大连北站双标置于英文下。保留 24 处标签估计框与色带少量相交，站圈和文字无重叠。

## 标识和对外接驳

六枚[逐线来源](../../dalian/scripts/line-sign-research.json)来自 Wikimedia Commons 的 DLM Line 系列，源文件在 scripts/signs。保留原比例、横向中英白字、13 号线黄色底，发布版仅输出路径和必要变换。标识色与地图色分开。运营主体按[大连交通集团公告](https://www.dltransgrp.com/subway/subwayShow.do?columnId=serviceCenter4&newsId=cc15c4638fa14ccea08e1a67cbd40ff6)及[招聘资料](https://companyads.51job.com/companyads/2024/cd/38130991/index.htm)核对。大连地铁运营有限公司使用[地铁组合标识](https://zh.wikipedia.org/wiki/大连地铁)左侧图形，提取透明蓝色图标。5 号线由中铁大连地铁五号线有限公司运营，使用项目已缓存的[中国中铁集团图形](https://www.crecg.com/web/xwzx61/zfgsdt39/2025021110093161700/index.html)，未另造子公司标志。两家换乘时并列显示。

- 按[沈大铁路接入记录](https://www.jprailfan.com/tools/stat/index.php?emphstat=大连&linename=沈大线)和[大连北站站场资料](https://tool.huiruisoft.com/train/station/53520.html)，大连北站标国铁、高铁。大连站按沈大铁路标国铁，经北广场步行。列车种类不单独作为增标依据。
- 周水子机场标航空，按[机场与地铁步行指引](https://www.dlhitech.gov.cn/resources/news/newsConstantAttachements/20180720161109.pdf)保留出站步行方式。港湾广场和旅顺新港按[2026 年港口客运指引](https://ep.bdcb.cn/shtml/bdcb/20260211/20260211A041.html)分别接大连港客运站与旅顺新港客运站。未确认大连湾站有直达客运码头的专门接驳，不凭同名加标。

## 重建与验收

仓库根目录运行 `node dalian/scripts/build-map.mjs`，由站表和 geometry.json 重建。仅在文件不存在时初始化到访及说明配置。更新图像时先执行 `python -B dalian/scripts/trace.py $referenceDirectory`，重建后执行 `python -B dalian/scripts/audit.py $referenceDirectory`。依赖 Pillow、NumPy、OpenCV、SciPy，复用了沈阳色带追踪函数，抽取前后沈阳 geometry.json 哈希相同。线徽用 `python dalian/scripts/badges.py` 重建后运行共享 refresh-line-badge-colors.mjs。

已通过线路标识、接驳、换乘拓扑和城市导航验证，Astro check 无错误或警告，静态构建 13 页。dist/dalian 仅有页面、6 枚线徽和 2 枚运营图标。本地 Edge 无头预览 `http://127.0.0.1:4387/dalian/`，320×568、375×667、414×896、768×360、1280×720 检查选线和取消、贯通高亮、弹窗边界和城市统计。桌面实测中文、机场别名、英文、后盐点击、各端点定位、港口机场及铁路信息、跨城及关于页返回。渲染后逐行标签和徽标未与站圈相交，未发现异站文字重叠。截图和叠图在本地 output/playwright/dalian，未测试实体手机或线上部署。

### 站圈与线路中轴复核（2026-12-14）

逐站复核按实际路径站序列出每个站符部件及所属线路，路径编号从 0 起。坐标为裁切后 SVG 原图像素；`beforePx`、`afterPx` 是圆心到所属路径三次 Bézier 的最近距离（含两端点和距离平方导数的所有区间内实根），不是采样顶点距离。多线共用轮廓（`shared`）的圆心不要求在线路上，分别看线芯接点 `contactX/Y` 和到圆角外轮廓的内侧余量 `clearancePx`。本次未改线路、真实经纬度、站圈宽高与角度。

逐一核对 100 站、102 个部件、108 个路径站次，含开发区的 3 号线主线和支线，未发现需要移动的站圈。所有单线部件（含后盐、大连站双圆）均已落在所属路径上。西安路和大连北站的共用胶囊按各线独立接点验证，西安路两线各约偏离胶囊几何中心 4 px 是并行线间距，并非站圈偏心。
