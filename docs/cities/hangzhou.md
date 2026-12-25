# 杭州 10 号线北延及杭德市域铁路复核（2026.12）

[杭州政协网报道](https://www.hzzx.gov.cn/cshz/content/2026-12/22/content_9441010.htm)列明 12 月 26—28 日免费试乘，12 月 30 日计划开通试运营。按用户要求试乘期即采用 10 号线金色与贯通统计。部分列车直达德清，图中线路不代表每班车的终点。

从逸盛路向北依次为双陈、云会、东山漾、仁和、启航路、八字桥、下渚湖、舞阳、地信小镇、春晖公园、德清体育中心、狮子山（预留）、浙工大莫干山校区、德清高铁站。新增 13 座计数站，10 号线共 25 站。火车东站合并后杭州共 282 站，狮子山、汤家村不计入。新段只用新站名，不增加旧名搜索。未改到访和说明。

- [杭州段及启航路](https://hznews.hangzhou.com.cn/chengshi/content/2026-09/05/content_9299066.htm)、[杭德段及贯通方式](https://zj.people.com.cn/n2/2026/0902/c186327-41684762.html)、[站名及预留站对照](https://zh.wikipedia.org/wiki/杭州地铁10号线)、[八字桥站门楣](https://www.sina.cn/news/detail/5361303931587757.html)。英文参照规划图与站点资料，狮子山为暂用拼音，待现场核实。
- [德清站](https://zh.wikipedia.org/wiki/德清站)按步行接驳高铁处理。站位 WGS84 取自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（ODbL 1.0），节点号见 hangzhou/scripts/hangde-source.json。
- 使用简办 2026.11 杭州 3.0-c 规划版（至 2028 年以上）的纯色底和地图底，分别置于 output/playwright/hz10/plan-plain.jpg 和 plan-map.jpg。两图均为 6300 × 4500。脚本校验哈希，仅提取 [1700,200,2670,1370] 北段，沿用 2026.05 杭绍基准，画布上界扩至 −200。逸盛路切线连续，无新增换乘，其他规划线路不收录。
- 在仓库根目录执行 `python hangzhou/scripts/extract-hangde.py`、`node hangzhou/scripts/validate-map.mjs`。重建结果见 hangzhou/data/hangde.json 与 hangzhou/scripts/hangde-review.json。14 个区间共 199 段三次曲线，相对追踪中心线偏差 P95 为 1.22 像素，最大 1.73 像素。

复核了北段叠图、逸盛路接续、筛选、点击、新名及旧名搜索，872 个标签与站圈元素未检测到跨站重叠。Edge 在 320 像素宽逐站定位 14 站，标签横向均完整。另检查 375、414、768 像素宽德清高铁站。未使用实体手机。
