# 深圳景点复核

按景点建档，入口和车站是到达方式，一个景点只用一个标记、一个到访 ID（直接使用中文景点名称，配置于 `shenzhen/src/data/visited-places.json`）。出口和步行时间来自公开交通与场馆指引，未作现场复测。线网按参考图等比配准，地铁站符号与道路并非完全重合。

## 分类与色彩

沿用全站统一的 `shenzhen/src/data/place-types.ts` 分类配色与图标（深圳、南宁共用）：

- 海滨与看海（`waterfront`）：`#1575a8`
- 城市山林公园（`park`）：`#247552`
- 生态湿地与植物园（`wetland`）：`#0f7f78`
- 博物馆、美术馆与文化场馆（`museum`）：`#5753a0`
- 古城、古镇与艺术村落（`heritage`）：`#9c5625`
- 主题乐园与动物园（`theme`）：`#d16a18`
- 文创街区与特色夜游（`market`）：`#b83e54`

## 已加入本地构建（共 38 处）

| 地点（即 ID） | 分类 | 邻近地铁站与到达参考 | 范围来源（OSM） |
| --- | --- | --- | --- |
| 深圳湾公园 | 海滨 | 深圳湾公园站 D2 口出站即到海边；人才公园站 B1 口接西段栈道 | [公园外缘](https://www.openstreetmap.org/relation/8133384) |
| 深圳人才公园 | 海滨 | 人才公园站 B1 口约 200 米；后海站 H 口约 10 分钟 | [公园外缘](https://www.openstreetmap.org/relation/18459537) |
| 欢乐港湾 | 海滨 | 临海站 B2 口约 5 分钟至东岸摩天轮；宝华站 A/D 口约 10 分钟至西岸 | [滨海街区](https://www.openstreetmap.org/way/771513760) |
| 前海石公园 | 海滨 | 桂湾站 E 口约 10 分钟；前湾站 D 口约 900 米或 B 口微巴 | [公园外缘](https://www.openstreetmap.org/way/542328084) |
| 大梅沙海滨公园 | 海滨 | 大梅沙站 A/B 口约 100 米即达沙滩 | [海滨公园外缘](https://www.openstreetmap.org/way/730043029) |
| 小梅沙 | 海滨 | 小梅沙站 C 口按指引步行至海滨区 | [度假区外缘](https://www.openstreetmap.org/way/995436671) |
| 盐田海滨栈道 | 海滨 | 盐田墟站 B 口约 5 分钟至海鲜街与栈道中段；海山站 B 口约 800 米至中央公园与灯塔图书馆 | 盐田墟段栈道参考点 [way/1250828495](https://www.openstreetmap.org/way/1250828495)（长距离线性栈道，不画封闭边界） |
| 莲花山公园 | 山林 | 少年宫站 F1/C/D 口；莲花村站 D 口；莲花西站 A 口 | [公园外缘](https://www.openstreetmap.org/way/41281446) |
| 笔架山公园 | 山林 | 冬瓜岭站 E 口经深业上城廊桥；黄木岗站 12B/13 口至东门 | [公园外缘](https://www.openstreetmap.org/way/98999987) |
| 东湖公园 | 山林 | 怡景站 B/C 口约 1.5 公里或公交接驳；黄贝岭站 C/D 口换乘公交至南门 | [公园外缘](https://www.openstreetmap.org/way/210730914) |
| 梧桐山 | 山林 | 梧桐山南站 D 口近南大门与仙桐体育公园 | [风景区外缘](https://www.openstreetmap.org/relation/15720307) |
| 仙湖植物园 | 生态 | 仙湖路站 C2/C3 口步行约 8 分钟至正门 | [园区外缘](https://www.openstreetmap.org/way/270859682) |
| 福田红树林生态公园 | 生态 | 沙尾站 A/B 口步行约 10 分钟；益田站 D 口约 20 分钟 | [公园外缘](https://www.openstreetmap.org/way/545246937) |
| 深圳国际园林花卉博览园 | 生态 | 侨城东站 A/C2 口步行约 8 分钟至西门 | [公园外缘](https://www.openstreetmap.org/way/207170378) |
| 洪湖公园 | 生态 | 洪湖站 D 口过天桥至东门 | [公园外缘](https://www.openstreetmap.org/way/219493684) |
| 海上田园 | 生态 | 海上田园东站 A 口步行或转乘接驳 | [景区外缘](https://www.openstreetmap.org/way/316491108) |
| 深圳科学技术馆 | 文博 | 光明站 C/D 口经二层连廊直通南/北门 | [馆舍外缘](https://www.openstreetmap.org/way/1455699525) |
| 深圳博物馆（历史民俗馆） | 文博 | 市民中心站 B 口至市民中心 A 区东翼；少年宫站 D 口穿广场 | 市民中心东翼参考点 [node/3829834370](https://www.openstreetmap.org/node/3829834370)（不以整座市民中心代画馆区） |
| 深圳博物馆（古代艺术馆） | 文博 | 科学馆站 A 口沿同心路步行约 700 米 | [馆区外缘](https://www.openstreetmap.org/way/183106483) |
| 深圳市当代艺术与城市规划馆 | 文博 | 少年宫站 A2 口出站即达广场 | [馆舍外缘](https://www.openstreetmap.org/way/456331569) |
| 深圳美术馆（新馆） | 文博 | 红山站 A1 口步行约 300 米 | [馆舍外缘](https://www.openstreetmap.org/way/1178327405) |
| 海上世界文化艺术中心 | 文博 | 海上世界站 A 口步行约 8 分钟 | [馆舍外缘](https://www.openstreetmap.org/way/740022007) |
| 何香凝美术馆 | 文博 | 华侨城站 C 口步行约 350 米 | [馆舍外缘](https://www.openstreetmap.org/relation/17068951) |
| 南山博物馆 | 文博 | 桃园站 B 口步行约 400 米 | [馆舍外缘](https://www.openstreetmap.org/way/330499627) |
| 南头古城 | 古城 | 中山公园站 D 口约 300 米；南头古城站 D/E 口约 500 米；大新站 B 口约 10 分钟 | [古城区外缘](https://www.openstreetmap.org/way/219961346) |
| 甘坑古镇 | 古城 | 甘坑站 B 口约 10 分钟或乘接驳线；凉帽山站 B 口约 12 分钟 | [景区外缘](https://www.openstreetmap.org/way/1039077937) |
| 大芬油画村 | 古城 | 大芬站 A1 口向西南步行约 6 分钟 | [街区外缘](https://www.openstreetmap.org/way/248181066) |
| 观澜古墟 | 古城 | 观澜站 B 口步行约 9 分钟 | [古墟外缘](https://www.openstreetmap.org/way/1284417908) |
| 世界之窗 | 乐园 | 世界之窗站 H/I/J 口出站即达前广场 | [园区外缘](https://www.openstreetmap.org/way/236402460) |
| 深圳欢乐谷 | 乐园 | 世界之窗站 A 口步行约 10 分钟至正门 | [园区外缘](https://www.openstreetmap.org/way/181234737) |
| 锦绣中华民俗村 | 乐园 | 华侨城站 D 口出站即近景区大门 | [园区外缘](https://www.openstreetmap.org/way/236402467) |
| 深圳野生动物园 | 乐园 | 西丽湖站 B 口步行直达南门 | [园区外缘](https://www.openstreetmap.org/way/249696516) |
| 华侨城创意文化园 | 街区 | 侨城东站 A 口约 8 分钟至南区；侨城北站 B 口约 7 分钟至北区 | [园区外缘](https://www.openstreetmap.org/way/741581536) |
| 海上世界 | 街区 | 海上世界站 A 口出站即见明华轮与中心广场 | [商圈外缘](https://www.openstreetmap.org/way/543176177) |
| 欢乐海岸 | 街区 | 深圳湾公园站 E 口出站向北即入曲水湾 | [园区外缘](https://www.openstreetmap.org/way/322631274) |
| K11 ECOAST | 街区 | 太子湾站 B1/C 口直达商场与滨海长廊 | [建筑群外缘](https://www.openstreetmap.org/relation/19056602) |
| 东门老街 | 街区 | 老街站 A/D/E 口出站即入核心区；晒布站 A2 口近北侧 | [步行街外缘](https://www.openstreetmap.org/way/1238852261) |
| 大运天地 | 街区 | 大运中心站 C/D 口直达南区 | [商业区外缘](https://www.openstreetmap.org/way/1231073311) |

## 几何与许可

边界数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。全部 36 处有界景点通过 OSM API 0.6 获取外环坐标（超大关系经轻微保形抽稀以控制打包体积），锚点通过多边形内部最大内切圆中心计算，保证标记落在对应蓝色轮廓内部，且缩放、平移与选中时采用固定地理坐标投影不漂移。

地图默认在 `zoom >= 13.2`（Z13 之后）才自动显示景点标记，保持中低缩放下地铁线网与站名优先；通过搜索（支持中文全称及常用简称/英文名）或 `?place=<景点名>` 链接随时可定位打开。深圳底图 `maxZoom` 同步提升至 `15`。
