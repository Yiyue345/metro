export interface Station { id: string; name: string; x: number; y: number; lines: string[]; aliases?: string[] }
import planned from './planned-stations.json';
export const plannedStations: Station[] = planned;
export const mapMeta = {"width":4825,"height":2820,"edition":"2026.12"};
export const lines = [
  {
    "id": "1",
    "name": "1号线",
    "color": "#ca252a"
  },
  {
    "id": "2",
    "name": "2号线",
    "color": "#efe215"
  },
  {
    "id": "3",
    "name": "3号线",
    "color": "#0093b9"
  },
  {
    "id": "4",
    "name": "4号线",
    "color": "#018349"
  },
  {
    "id": "5",
    "name": "5号线",
    "color": "#da6317"
  },
  {
    "id": "6",
    "name": "6号线",
    "color": "#9e3c78"
  },
  {
    "id": "7",
    "name": "7号线",
    "color": "#b58452"
  },
  {
    "id": "8",
    "name": "8号线",
    "color": "#6d498b"
  },
  {
    "id": "9",
    "name": "9号线",
    "color": "#005ba9"
  },
  {
    "id": "10",
    "name": "10号线",
    "color": "#c0d800"
  },
  {
    "id": "11",
    "name": "11号线",
    "color": "#004b85"
  },
  {
    "id": "z4",
    "name": "Z4线",
    "color": "#9176a6"
  },
  {
    "id": "jinjing",
    "name": "津静线",
    "color": "#e3a7b2"
  }
];
export const stations: Station[] = [
  {
    "id": "刘园",
    "name": "刘园",
    "x": 352.866,
    "y": 798.083,
    "lines": [
      "1"
    ],
    "aliases": [
      "刘园站",
      "LIU YUAN"
    ]
  },
  {
    "id": "瑞景新苑",
    "name": "瑞景新苑",
    "x": 389.72,
    "y": 859.167,
    "lines": [
      "1"
    ],
    "aliases": [
      "瑞景新苑站",
      "RUI JING XIN YUAN"
    ]
  },
  {
    "id": "佳园里",
    "name": "佳园里",
    "x": 428.116,
    "y": 923.018,
    "lines": [
      "1"
    ],
    "aliases": [
      "佳园里站",
      "JIA YUAN LI"
    ]
  },
  {
    "id": "本溪路",
    "name": "本溪路",
    "x": 494.261,
    "y": 972.585,
    "lines": [
      "1"
    ],
    "aliases": [
      "本溪路站",
      "BEN XI LU"
    ]
  },
  {
    "id": "勤俭道",
    "name": "勤俭道",
    "x": 579.042,
    "y": 1027.939,
    "lines": [
      "1"
    ],
    "aliases": [
      "勤俭道站",
      "QIN JIAN DAO"
    ]
  },
  {
    "id": "洪湖里",
    "name": "洪湖里",
    "x": 630.103,
    "y": 1084.955,
    "lines": [
      "1"
    ],
    "aliases": [
      "洪湖里站",
      "HONG HU LI"
    ]
  },
  {
    "id": "西站",
    "name": "西站",
    "x": 646.654,
    "y": 1198.6,
    "lines": [
      "1",
      "4",
      "6"
    ],
    "aliases": [
      "天津西站",
      "XI ZHAN"
    ]
  },
  {
    "id": "西北角",
    "name": "西北角",
    "x": 688.907,
    "y": 1274.746,
    "lines": [
      "1"
    ],
    "aliases": [
      "西北角站",
      "XI BEI JIAO"
    ]
  },
  {
    "id": "西南角",
    "name": "西南角",
    "x": 689.28,
    "y": 1343.567,
    "lines": [
      "1",
      "2"
    ],
    "aliases": [
      "西南角站",
      "XI NAN JIAO"
    ]
  },
  {
    "id": "二纬路",
    "name": "二纬路",
    "x": 706.913,
    "y": 1395.651,
    "lines": [
      "1"
    ],
    "aliases": [
      "二纬路站",
      "ER WEI LU"
    ]
  },
  {
    "id": "海光寺",
    "name": "海光寺",
    "x": 732.942,
    "y": 1466.538,
    "lines": [
      "1",
      "7"
    ],
    "aliases": [
      "海光寺站",
      "HAI GUANG SI"
    ]
  },
  {
    "id": "鞍山道",
    "name": "鞍山道",
    "x": 784.098,
    "y": 1474.283,
    "lines": [
      "1"
    ],
    "aliases": [
      "鞍山道站",
      "AN SHAN DAO"
    ]
  },
  {
    "id": "营口道",
    "name": "营口道",
    "x": 841.62,
    "y": 1485.76,
    "lines": [
      "1",
      "3"
    ],
    "aliases": [
      "营口道站",
      "YING KOU DAO"
    ]
  },
  {
    "id": "小白楼",
    "name": "小白楼",
    "x": 947.615,
    "y": 1513.417,
    "lines": [
      "1"
    ],
    "aliases": [
      "小白楼站",
      "XIAO BAI LOU"
    ]
  },
  {
    "id": "下瓦房",
    "name": "下瓦房",
    "x": 992.968,
    "y": 1589.599,
    "lines": [
      "1",
      "5",
      "8"
    ],
    "aliases": [
      "下瓦房站",
      "XIA WA FANG"
    ]
  },
  {
    "id": "南楼",
    "name": "南楼",
    "x": 997.166,
    "y": 1656.95,
    "lines": [
      "1"
    ],
    "aliases": [
      "南楼站",
      "NAN LOU"
    ]
  },
  {
    "id": "土城",
    "name": "土城",
    "x": 1047.743,
    "y": 1707.2,
    "lines": [
      "1",
      "8"
    ],
    "aliases": [
      "土城站",
      "TU CHENG"
    ]
  },
  {
    "id": "陈塘庄",
    "name": "陈塘庄",
    "x": 1144.856,
    "y": 1752.264,
    "lines": [
      "1"
    ],
    "aliases": [
      "陈塘庄站",
      "CHEN TANG ZHUANG"
    ]
  },
  {
    "id": "复兴门",
    "name": "复兴门",
    "x": 1214.201,
    "y": 1801.762,
    "lines": [
      "1"
    ],
    "aliases": [
      "复兴门站",
      "FU XING MEN"
    ]
  },
  {
    "id": "华山里",
    "name": "华山里",
    "x": 1222.734,
    "y": 1886.811,
    "lines": [
      "1"
    ],
    "aliases": [
      "华山里站",
      "HUA SHAN LI"
    ]
  },
  {
    "id": "财经大学",
    "name": "财经大学",
    "x": 1315.475,
    "y": 1900.623,
    "lines": [
      "1",
      "10"
    ],
    "aliases": [
      "财经大学站",
      "CAI JING DA XUE"
    ]
  },
  {
    "id": "双林",
    "name": "双林",
    "x": 1403.895,
    "y": 1955.841,
    "lines": [
      "1"
    ],
    "aliases": [
      "双林站",
      "SHUANG LIN"
    ]
  },
  {
    "id": "李楼",
    "name": "李楼",
    "x": 1554.978,
    "y": 1978.199,
    "lines": [
      "1"
    ],
    "aliases": [
      "李楼站",
      "LI LOU"
    ]
  },
  {
    "id": "洪泥河东",
    "name": "洪泥河东",
    "x": 1720.131,
    "y": 2026.699,
    "lines": [
      "1"
    ],
    "aliases": [
      "洪泥河东站",
      "HONG NI HE DONG"
    ]
  },
  {
    "id": "高庄子",
    "name": "高庄子",
    "x": 1816.91,
    "y": 2061.309,
    "lines": [
      "1"
    ],
    "aliases": [
      "高庄子站",
      "GAO ZHUANG ZI"
    ]
  },
  {
    "id": "国家会展中心",
    "name": "国家会展中心",
    "x": 1952.44,
    "y": 2168.677,
    "lines": [
      "1"
    ],
    "aliases": [
      "国家会展中心站",
      "GUO JIA HUI ZHAN ZHONG XIN"
    ]
  },
  {
    "id": "国瑞路",
    "name": "国瑞路",
    "x": 1992.55,
    "y": 2223.601,
    "lines": [
      "1"
    ],
    "aliases": [
      "国瑞路站",
      "GUO RUI LU"
    ]
  },
  {
    "id": "东沽路",
    "name": "东沽路",
    "x": 2101.087,
    "y": 2300.786,
    "lines": [
      "1"
    ],
    "aliases": [
      "东沽路站",
      "DONG GU LU"
    ]
  },
  {
    "id": "双桥河",
    "name": "双桥河",
    "x": 2234.712,
    "y": 2373.825,
    "lines": [
      "1"
    ],
    "aliases": [
      "双桥河站",
      "SHUANG QIAO HE"
    ]
  },
  {
    "id": "滨海国际机场",
    "name": "滨海国际机场",
    "x": 1818.862,
    "y": 1372.701,
    "lines": [
      "2"
    ],
    "aliases": [
      "滨海国际机场站",
      "天津滨海国际机场",
      "滨海机场",
      "BIN HAI GUO JI JI CHANG"
    ]
  },
  {
    "id": "空港经济区",
    "name": "空港经济区",
    "x": 1660.009,
    "y": 1185.241,
    "lines": [
      "2"
    ],
    "aliases": [
      "空港经济区站",
      "KONG GANG JING JI QU"
    ]
  },
  {
    "id": "国山路",
    "name": "国山路",
    "x": 1515.164,
    "y": 1212.553,
    "lines": [
      "2"
    ],
    "aliases": [
      "国山路站",
      "GUO SHAN LU"
    ]
  },
  {
    "id": "登州路",
    "name": "登州路",
    "x": 1430.819,
    "y": 1240.456,
    "lines": [
      "2"
    ],
    "aliases": [
      "登州路站",
      "DENG ZHOU LU"
    ]
  },
  {
    "id": "屿东城",
    "name": "屿东城",
    "x": 1333.5,
    "y": 1268,
    "lines": [
      "2",
      "10"
    ],
    "aliases": [
      "屿东城站",
      "YU DONG CHENG"
    ]
  },
  {
    "id": "翠阜新村",
    "name": "翠阜新村",
    "x": 1197.936,
    "y": 1288.631,
    "lines": [
      "2"
    ],
    "aliases": [
      "翠阜新村站",
      "CUI FU XIN CUN"
    ]
  },
  {
    "id": "靖江路",
    "name": "靖江路",
    "x": 1118.505,
    "y": 1298.874,
    "lines": [
      "2",
      "5"
    ],
    "aliases": [
      "靖江路站",
      "JING JIANG LU"
    ]
  },
  {
    "id": "顺驰桥",
    "name": "顺驰桥",
    "x": 1057.388,
    "y": 1308.671,
    "lines": [
      "2"
    ],
    "aliases": [
      "顺驰桥站",
      "SHUN CHI QIAO"
    ]
  },
  {
    "id": "远洋国际中心",
    "name": "远洋国际中心",
    "x": 984.621,
    "y": 1348.302,
    "lines": [
      "2"
    ],
    "aliases": [
      "远洋国际中心站",
      "YUAN YANG GUO JI ZHONG XIN"
    ]
  },
  {
    "id": "天津站",
    "name": "天津站",
    "x": 911.698,
    "y": 1339.765,
    "lines": [
      "2",
      "3",
      "9"
    ],
    "aliases": [
      "天津东站",
      "TIAN JIN ZHAN"
    ]
  },
  {
    "id": "建国道意风区",
    "name": "建国道意风区",
    "x": 861.689,
    "y": 1333.233,
    "lines": [
      "2"
    ],
    "aliases": [
      "建国道意风区站",
      "建国道",
      "JIAN GUO DAO YI FENG QU"
    ]
  },
  {
    "id": "东南角",
    "name": "东南角",
    "x": 799.923,
    "y": 1347.661,
    "lines": [
      "2",
      "4"
    ],
    "aliases": [
      "东南角站",
      "DONG NAN JIAO"
    ]
  },
  {
    "id": "鼓楼",
    "name": "鼓楼",
    "x": 744.256,
    "y": 1346.716,
    "lines": [
      "2",
      "7"
    ],
    "aliases": [
      "鼓楼站",
      "GU LOU"
    ]
  },
  {
    "id": "广开四马路",
    "name": "广开四马路",
    "x": 631.012,
    "y": 1340.563,
    "lines": [
      "2"
    ],
    "aliases": [
      "广开四马路站",
      "GUANG KAI SI MA LU"
    ]
  },
  {
    "id": "长虹公园",
    "name": "长虹公园",
    "x": 555.035,
    "y": 1339.272,
    "lines": [
      "2",
      "6"
    ],
    "aliases": [
      "长虹公园站",
      "CHANG HONG GONG YUAN"
    ]
  },
  {
    "id": "咸阳路",
    "name": "咸阳路",
    "x": 477.001,
    "y": 1337.75,
    "lines": [
      "2"
    ],
    "aliases": [
      "咸阳路站",
      "XIAN YANG LU"
    ]
  },
  {
    "id": "芥园西道",
    "name": "芥园西道",
    "x": 378.17,
    "y": 1300.842,
    "lines": [
      "2"
    ],
    "aliases": [
      "芥园西道站",
      "JIE YUAN XI DAO"
    ]
  },
  {
    "id": "卞兴",
    "name": "卞兴",
    "x": 313.852,
    "y": 1271.889,
    "lines": [
      "2"
    ],
    "aliases": [
      "卞兴站",
      "BIAN XING"
    ]
  },
  {
    "id": "曹庄",
    "name": "曹庄",
    "x": 204.252,
    "y": 1275.478,
    "lines": [
      "2"
    ],
    "aliases": [
      "曹庄站",
      "CAO ZHUANG"
    ]
  },
  {
    "id": "小淀",
    "name": "小淀",
    "x": 1199.951,
    "y": 559.806,
    "lines": [
      "3"
    ],
    "aliases": [
      "小淀站",
      "XIAO DIAN"
    ]
  },
  {
    "id": "丰产河",
    "name": "丰产河",
    "x": 1068.817,
    "y": 567.684,
    "lines": [
      "3"
    ],
    "aliases": [
      "丰产河站",
      "FENG CHAN HE"
    ]
  },
  {
    "id": "华北集团",
    "name": "华北集团",
    "x": 1019.799,
    "y": 649.943,
    "lines": [
      "3"
    ],
    "aliases": [
      "华北集团站",
      "HUA BEI JI TUAN"
    ]
  },
  {
    "id": "天士力",
    "name": "天士力",
    "x": 947.398,
    "y": 818.701,
    "lines": [
      "3"
    ],
    "aliases": [
      "天士力站",
      "TIAN SHI LI"
    ]
  },
  {
    "id": "宜兴埠",
    "name": "宜兴埠",
    "x": 968.454,
    "y": 879.206,
    "lines": [
      "3"
    ],
    "aliases": [
      "宜兴埠站",
      "YI XING BU"
    ]
  },
  {
    "id": "张兴庄",
    "name": "张兴庄",
    "x": 945.903,
    "y": 925.747,
    "lines": [
      "3",
      "5"
    ],
    "aliases": [
      "张兴庄站",
      "ZHANG XING ZHUANG"
    ]
  },
  {
    "id": "铁东路",
    "name": "铁东路",
    "x": 898.84,
    "y": 1014.166,
    "lines": [
      "3"
    ],
    "aliases": [
      "铁东路站",
      "TIE DONG LU"
    ]
  },
  {
    "id": "北站",
    "name": "北站",
    "x": 902.663,
    "y": 1116.552,
    "lines": [
      "3",
      "6"
    ],
    "aliases": [
      "天津北站",
      "BEI ZHAN"
    ]
  },
  {
    "id": "中山路",
    "name": "中山路",
    "x": 889.316,
    "y": 1153.774,
    "lines": [
      "3"
    ],
    "aliases": [
      "中山路站",
      "ZHONG SHAN LU"
    ]
  },
  {
    "id": "金狮桥",
    "name": "金狮桥",
    "x": 902.945,
    "y": 1237.343,
    "lines": [
      "3"
    ],
    "aliases": [
      "金狮桥站",
      "JIN SHI QIAO"
    ]
  },
  {
    "id": "津湾广场",
    "name": "津湾广场",
    "x": 901.157,
    "y": 1382.926,
    "lines": [
      "3"
    ],
    "aliases": [
      "津湾广场站",
      "JIN WAN GUANG CHANG"
    ]
  },
  {
    "id": "和平路",
    "name": "和平路",
    "x": 892.773,
    "y": 1421.999,
    "lines": [
      "3",
      "4"
    ],
    "aliases": [
      "和平路站",
      "HE PING LU"
    ]
  },
  {
    "id": "西康路",
    "name": "西康路",
    "x": 777.35,
    "y": 1542.215,
    "lines": [
      "3",
      "8"
    ],
    "aliases": [
      "西康路站",
      "XI KANG LU"
    ]
  },
  {
    "id": "吴家窑",
    "name": "吴家窑",
    "x": 773.483,
    "y": 1623.684,
    "lines": [
      "3",
      "11"
    ],
    "aliases": [
      "吴家窑站",
      "WU JIA YAO"
    ]
  },
  {
    "id": "天塔",
    "name": "天塔",
    "x": 729.38,
    "y": 1668.718,
    "lines": [
      "3",
      "7"
    ],
    "aliases": [
      "天塔站",
      "TIAN TA"
    ]
  },
  {
    "id": "周邓纪念馆",
    "name": "周邓纪念馆",
    "x": 639.972,
    "y": 1685.66,
    "lines": [
      "3"
    ],
    "aliases": [
      "周邓纪念馆站",
      "ZHOU DENG JI NIAN GUAN"
    ]
  },
  {
    "id": "红旗南路",
    "name": "红旗南路",
    "x": 553.815,
    "y": 1683.301,
    "lines": [
      "3",
      "6"
    ],
    "aliases": [
      "红旗南路站",
      "HONG QI NAN LU"
    ]
  },
  {
    "id": "王顶堤",
    "name": "王顶堤",
    "x": 491.863,
    "y": 1683.794,
    "lines": [
      "3"
    ],
    "aliases": [
      "王顶堤站",
      "WANG DING DI"
    ]
  },
  {
    "id": "华苑",
    "name": "华苑",
    "x": 428.236,
    "y": 1724.39,
    "lines": [
      "3"
    ],
    "aliases": [
      "华苑站",
      "HUA YUAN"
    ]
  },
  {
    "id": "大学城",
    "name": "大学城",
    "x": 333.195,
    "y": 1835.668,
    "lines": [
      "3"
    ],
    "aliases": [
      "大学城站",
      "DA XUE CHENG"
    ]
  },
  {
    "id": "高新区",
    "name": "高新区",
    "x": 249.971,
    "y": 1840.191,
    "lines": [
      "3"
    ],
    "aliases": [
      "高新区站",
      "GAO XIN QU"
    ]
  },
  {
    "id": "学府工业区",
    "name": "学府工业区",
    "x": 130.965,
    "y": 1843.472,
    "lines": [
      "3"
    ],
    "aliases": [
      "学府工业区站",
      "XUE FU GONG YE QU"
    ]
  },
  {
    "id": "杨伍庄",
    "name": "杨伍庄",
    "x": 77.531,
    "y": 1873.555,
    "lines": [
      "3"
    ],
    "aliases": [
      "杨伍庄站",
      "YANG WU ZHUANG"
    ]
  },
  {
    "id": "南站",
    "name": "南站",
    "x": 33.613,
    "y": 1958.942,
    "lines": [
      "3"
    ],
    "aliases": [
      "天津南站",
      "NAN ZHAN"
    ]
  },
  {
    "id": "金街",
    "name": "金街",
    "x": 806.823,
    "y": 1385.777,
    "lines": [
      "4"
    ],
    "aliases": [
      "金街站",
      "JIN JIE"
    ]
  },
  {
    "id": "徐州道",
    "name": "徐州道",
    "x": 966.748,
    "y": 1511.641,
    "lines": [
      "4"
    ],
    "aliases": [
      "徐州道站",
      "XU ZHOU DAO"
    ]
  },
  {
    "id": "六纬路",
    "name": "六纬路",
    "x": 1015.594,
    "y": 1507.435,
    "lines": [
      "4"
    ],
    "aliases": [
      "六纬路站",
      "LIU WEI LU"
    ]
  },
  {
    "id": "成林道",
    "name": "成林道",
    "x": 1127.557,
    "y": 1393.7,
    "lines": [
      "4",
      "5"
    ],
    "aliases": [
      "成林道站",
      "CHENG LIN DAO"
    ]
  },
  {
    "id": "泰昌路",
    "name": "泰昌路",
    "x": 1191.268,
    "y": 1454.967,
    "lines": [
      "4"
    ],
    "aliases": [
      "泰昌路站",
      "TAI CHANG LU"
    ]
  },
  {
    "id": "万东路",
    "name": "万东路",
    "x": 1260.203,
    "y": 1479.552,
    "lines": [
      "4"
    ],
    "aliases": [
      "万东路站",
      "WAN DONG LU"
    ]
  },
  {
    "id": "沙柳南路",
    "name": "沙柳南路",
    "x": 1387.211,
    "y": 1495.258,
    "lines": [
      "4",
      "10"
    ],
    "aliases": [
      "沙柳南路站",
      "SHA LIU NAN LU"
    ]
  },
  {
    "id": "登州南路",
    "name": "登州南路",
    "x": 1484.995,
    "y": 1502.83,
    "lines": [
      "4"
    ],
    "aliases": [
      "登州南路站",
      "DENG ZHOU NAN LU"
    ]
  },
  {
    "id": "跃进北路",
    "name": "跃进北路",
    "x": 1564.034,
    "y": 1517.853,
    "lines": [
      "4"
    ],
    "aliases": [
      "跃进北路站",
      "YUE JIN BEI LU"
    ]
  },
  {
    "id": "航双路",
    "name": "航双路",
    "x": 1654.165,
    "y": 1539.257,
    "lines": [
      "4"
    ],
    "aliases": [
      "航双路站",
      "HANG SHUANG LU"
    ]
  },
  {
    "id": "民航大学",
    "name": "民航大学",
    "x": 1746.093,
    "y": 1558.359,
    "lines": [
      "4"
    ],
    "aliases": [
      "民航大学站",
      "MIN HANG DA XUE"
    ]
  },
  {
    "id": "新兴村",
    "name": "新兴村",
    "x": 1874.868,
    "y": 1613.568,
    "lines": [
      "4"
    ],
    "aliases": [
      "新兴村站",
      "XIN XING CUN"
    ]
  },
  {
    "id": "小街",
    "name": "小街",
    "x": 245.326,
    "y": 51.875,
    "lines": [
      "4"
    ],
    "aliases": [
      "小街站",
      "XIAO JIE"
    ]
  },
  {
    "id": "郎园",
    "name": "郎园",
    "x": 288.894,
    "y": 214.018,
    "lines": [
      "4"
    ],
    "aliases": [
      "郎园站",
      "LANG YUAN"
    ]
  },
  {
    "id": "柴楼",
    "name": "柴楼",
    "x": 304.587,
    "y": 306.865,
    "lines": [
      "4"
    ],
    "aliases": [
      "柴楼站",
      "CHAI LOU"
    ]
  },
  {
    "id": "双街",
    "name": "双街",
    "x": 322.796,
    "y": 379.059,
    "lines": [
      "4"
    ],
    "aliases": [
      "双街站",
      "SHUANG JIE"
    ]
  },
  {
    "id": "西赵庄",
    "name": "西赵庄",
    "x": 353.694,
    "y": 461.105,
    "lines": [
      "4"
    ],
    "aliases": [
      "西赵庄站",
      "XI ZHAO ZHUANG"
    ]
  },
  {
    "id": "延吉道",
    "name": "延吉道",
    "x": 401.212,
    "y": 606.291,
    "lines": [
      "4"
    ],
    "aliases": [
      "延吉道站",
      "YAN JI DAO"
    ]
  },
  {
    "id": "北仓",
    "name": "北仓",
    "x": 439.884,
    "y": 688.876,
    "lines": [
      "4"
    ],
    "aliases": [
      "北仓站",
      "BEI CANG"
    ]
  },
  {
    "id": "果园南道",
    "name": "果园南道",
    "x": 485.856,
    "y": 747.107,
    "lines": [
      "4"
    ],
    "aliases": [
      "果园南道站",
      "GUO YUAN NAN DAO"
    ]
  },
  {
    "id": "南仓",
    "name": "南仓",
    "x": 520.856,
    "y": 802.09,
    "lines": [
      "4"
    ],
    "aliases": [
      "南仓站",
      "NAN CANG"
    ]
  },
  {
    "id": "天穆",
    "name": "天穆",
    "x": 570.876,
    "y": 874.099,
    "lines": [
      "4"
    ],
    "aliases": [
      "天穆站",
      "TIAN MU"
    ]
  },
  {
    "id": "柳滩",
    "name": "柳滩",
    "x": 644.049,
    "y": 955.976,
    "lines": [
      "4"
    ],
    "aliases": [
      "柳滩站",
      "LIU TAN"
    ]
  },
  {
    "id": "白庙",
    "name": "白庙",
    "x": 690.118,
    "y": 989.892,
    "lines": [
      "4"
    ],
    "aliases": [
      "白庙站",
      "BAI MIAO"
    ]
  },
  {
    "id": "北洋桥",
    "name": "北洋桥",
    "x": 735.225,
    "y": 1035.004,
    "lines": [
      "4"
    ],
    "aliases": [
      "北洋桥站",
      "BEI YANG QIAO"
    ]
  },
  {
    "id": "西沽公园",
    "name": "西沽公园",
    "x": 685.761,
    "y": 1075.202,
    "lines": [
      "4"
    ],
    "aliases": [
      "西沽公园站",
      "XI GU GONG YUAN"
    ]
  },
  {
    "id": "同城商务区西于庄",
    "name": "同城商务区西于庄",
    "x": 651,
    "y": 1126,
    "lines": [
      "4"
    ],
    "aliases": [
      "同城商务区西于庄站",
      "TONG CHENG SHANG WU QU XI YU ZHUANG"
    ]
  },
  {
    "id": "京华东道",
    "name": "京华东道",
    "x": 602.33,
    "y": 2158.783,
    "lines": [
      "5",
      "jinjing"
    ],
    "aliases": [
      "京华东道站",
      "JING HUA DONG DAO"
    ]
  },
  {
    "id": "李七庄南",
    "name": "李七庄南",
    "x": 682.298,
    "y": 2116.672,
    "lines": [
      "5"
    ],
    "aliases": [
      "李七庄南站",
      "LI QI ZHUANG NAN"
    ]
  },
  {
    "id": "中医一附院",
    "name": "中医一附院",
    "x": 764.372,
    "y": 2037.951,
    "lines": [
      "5"
    ],
    "aliases": [
      "中医一附院站",
      "ZHONG YI YI FU YUAN"
    ]
  },
  {
    "id": "昌凌路",
    "name": "昌凌路",
    "x": 763.27,
    "y": 1953.422,
    "lines": [
      "5",
      "10"
    ],
    "aliases": [
      "昌凌路站",
      "CHANG LING LU"
    ]
  },
  {
    "id": "凌宾路",
    "name": "凌宾路",
    "x": 689.406,
    "y": 1875.021,
    "lines": [
      "5"
    ],
    "aliases": [
      "凌宾路站",
      "LING BIN LU"
    ]
  },
  {
    "id": "体育中心",
    "name": "体育中心",
    "x": 692.397,
    "y": 1825.081,
    "lines": [
      "5"
    ],
    "aliases": [
      "体育中心站",
      "TI YU ZHONG XIN"
    ]
  },
  {
    "id": "肿瘤医院",
    "name": "肿瘤医院",
    "x": 754.042,
    "y": 1793.122,
    "lines": [
      "5",
      "6",
      "7"
    ],
    "aliases": [
      "肿瘤医院站",
      "ZHONG LIU YI YUAN"
    ]
  },
  {
    "id": "天津宾馆",
    "name": "天津宾馆",
    "x": 850.844,
    "y": 1744.012,
    "lines": [
      "5",
      "6"
    ],
    "aliases": [
      "天津宾馆站",
      "TIAN JIN BIN GUAN"
    ]
  },
  {
    "id": "文化中心",
    "name": "文化中心",
    "x": 896.573,
    "y": 1719.597,
    "lines": [
      "5",
      "6",
      "11"
    ],
    "aliases": [
      "文化中心站",
      "WEN HUA ZHONG XIN"
    ]
  },
  {
    "id": "西南楼",
    "name": "西南楼",
    "x": 951.9,
    "y": 1661.003,
    "lines": [
      "5"
    ],
    "aliases": [
      "西南楼站",
      "XI NAN LOU"
    ]
  },
  {
    "id": "直沽",
    "name": "直沽",
    "x": 1056.948,
    "y": 1540.602,
    "lines": [
      "5",
      "9"
    ],
    "aliases": [
      "直沽站",
      "ZHI GU"
    ]
  },
  {
    "id": "津塘路",
    "name": "津塘路",
    "x": 1107.324,
    "y": 1496.683,
    "lines": [
      "5"
    ],
    "aliases": [
      "津塘路站",
      "JIN TANG LU"
    ]
  },
  {
    "id": "幸福公园",
    "name": "幸福公园",
    "x": 1118.936,
    "y": 1210.998,
    "lines": [
      "5"
    ],
    "aliases": [
      "幸福公园站",
      "XING FU GONG YUAN"
    ]
  },
  {
    "id": "月牙河",
    "name": "月牙河",
    "x": 1128.048,
    "y": 1128.978,
    "lines": [
      "5"
    ],
    "aliases": [
      "月牙河站",
      "YUE YA HE"
    ]
  },
  {
    "id": "金钟河大街",
    "name": "金钟河大街",
    "x": 1107.233,
    "y": 1075.706,
    "lines": [
      "5",
      "6"
    ],
    "aliases": [
      "金钟河大街站",
      "JIN ZHONG HE DA JIE"
    ]
  },
  {
    "id": "建昌道",
    "name": "建昌道",
    "x": 1062.095,
    "y": 1013.926,
    "lines": [
      "5"
    ],
    "aliases": [
      "建昌道站",
      "JIAN CHANG DAO"
    ]
  },
  {
    "id": "思源路",
    "name": "思源路",
    "x": 1023.002,
    "y": 986.073,
    "lines": [
      "5"
    ],
    "aliases": [
      "思源路站",
      "SI YUAN LU"
    ]
  },
  {
    "id": "志成路",
    "name": "志成路",
    "x": 970.586,
    "y": 958.421,
    "lines": [
      "5"
    ],
    "aliases": [
      "志成路站",
      "ZHI CHENG LU"
    ]
  },
  {
    "id": "宜兴埠北",
    "name": "宜兴埠北",
    "x": 887.864,
    "y": 839.083,
    "lines": [
      "5"
    ],
    "aliases": [
      "宜兴埠北站",
      "YI XING BU BEI"
    ]
  },
  {
    "id": "辽河北道",
    "name": "辽河北道",
    "x": 855.846,
    "y": 787.462,
    "lines": [
      "5"
    ],
    "aliases": [
      "辽河北道站",
      "LIAO HE BEI DAO"
    ]
  },
  {
    "id": "淮河道",
    "name": "淮河道",
    "x": 811.553,
    "y": 721.296,
    "lines": [
      "5"
    ],
    "aliases": [
      "淮河道站",
      "HUAI HE DAO"
    ]
  },
  {
    "id": "职业大学",
    "name": "职业大学",
    "x": 750.309,
    "y": 628.795,
    "lines": [
      "5"
    ],
    "aliases": [
      "职业大学站",
      "ZHI YE DA XUE"
    ]
  },
  {
    "id": "北辰道",
    "name": "北辰道",
    "x": 699.324,
    "y": 551.788,
    "lines": [
      "5"
    ],
    "aliases": [
      "北辰道站",
      "BEI CHEN DAO"
    ]
  },
  {
    "id": "丹河北道",
    "name": "丹河北道",
    "x": 638.384,
    "y": 459.744,
    "lines": [
      "5"
    ],
    "aliases": [
      "丹河北道站",
      "DAN HE BEI DAO"
    ]
  },
  {
    "id": "北辰科技园北",
    "name": "北辰科技园北",
    "x": 557.137,
    "y": 340.907,
    "lines": [
      "5"
    ],
    "aliases": [
      "北辰科技园北站",
      "BEI CHEN KE JI YUAN BEI"
    ]
  },
  {
    "id": "南孙庄",
    "name": "南孙庄",
    "x": 1563.019,
    "y": 813.251,
    "lines": [
      "6"
    ],
    "aliases": [
      "南孙庄站",
      "NAN SUN ZHUANG"
    ]
  },
  {
    "id": "南何庄",
    "name": "南何庄",
    "x": 1400.055,
    "y": 817.168,
    "lines": [
      "6"
    ],
    "aliases": [
      "南何庄站",
      "NAN HE ZHUANG"
    ]
  },
  {
    "id": "大毕庄",
    "name": "大毕庄",
    "x": 1325.04,
    "y": 839.141,
    "lines": [
      "6"
    ],
    "aliases": [
      "大毕庄站",
      "DA BI ZHUANG"
    ]
  },
  {
    "id": "金钟街",
    "name": "金钟街",
    "x": 1246.552,
    "y": 861.812,
    "lines": [
      "6"
    ],
    "aliases": [
      "金钟街站",
      "JIN ZHONG JIE"
    ]
  },
  {
    "id": "徐庄子",
    "name": "徐庄子",
    "x": 1178.813,
    "y": 929.134,
    "lines": [
      "6"
    ],
    "aliases": [
      "徐庄子站",
      "XU ZHUANG ZI"
    ]
  },
  {
    "id": "民权门",
    "name": "民权门",
    "x": 1058.971,
    "y": 1098.085,
    "lines": [
      "6"
    ],
    "aliases": [
      "民权门站",
      "MIN QUAN MEN"
    ]
  },
  {
    "id": "北宁公园",
    "name": "北宁公园",
    "x": 992.939,
    "y": 1118.466,
    "lines": [
      "6"
    ],
    "aliases": [
      "北宁公园站",
      "BEI NING GONG YUAN"
    ]
  },
  {
    "id": "新开河",
    "name": "新开河",
    "x": 872.173,
    "y": 1100.706,
    "lines": [
      "6"
    ],
    "aliases": [
      "新开河站",
      "XIN KAI HE"
    ]
  },
  {
    "id": "外院附中",
    "name": "外院附中",
    "x": 808.609,
    "y": 1081.578,
    "lines": [
      "6"
    ],
    "aliases": [
      "外院附中站",
      "WAI YUAN FU ZHONG"
    ]
  },
  {
    "id": "天泰路",
    "name": "天泰路",
    "x": 760.487,
    "y": 1106.893,
    "lines": [
      "6"
    ],
    "aliases": [
      "天泰路站",
      "TIAN TAI LU"
    ]
  },
  {
    "id": "北运河",
    "name": "北运河",
    "x": 727.318,
    "y": 1134.463,
    "lines": [
      "6"
    ],
    "aliases": [
      "北运河站",
      "BEI YUN HE"
    ]
  },
  {
    "id": "北竹林",
    "name": "北竹林",
    "x": 695.955,
    "y": 1167.871,
    "lines": [
      "6"
    ],
    "aliases": [
      "北竹林站",
      "BEI ZHU LIN"
    ]
  },
  {
    "id": "复兴路",
    "name": "复兴路",
    "x": 606.984,
    "y": 1202.477,
    "lines": [
      "6"
    ],
    "aliases": [
      "复兴路站",
      "FU XING LU"
    ]
  },
  {
    "id": "人民医院",
    "name": "人民医院",
    "x": 555.989,
    "y": 1271.001,
    "lines": [
      "6"
    ],
    "aliases": [
      "人民医院站",
      "REN MIN YI YUAN"
    ]
  },
  {
    "id": "宜宾道",
    "name": "宜宾道",
    "x": 554.776,
    "y": 1422,
    "lines": [
      "6"
    ],
    "aliases": [
      "宜宾道站",
      "YI BIN DAO"
    ]
  },
  {
    "id": "鞍山西道",
    "name": "鞍山西道",
    "x": 553.788,
    "y": 1500.188,
    "lines": [
      "6",
      "8"
    ],
    "aliases": [
      "鞍山西道站",
      "AN SHAN XI DAO"
    ]
  },
  {
    "id": "天拖",
    "name": "天拖",
    "x": 553.796,
    "y": 1557,
    "lines": [
      "6"
    ],
    "aliases": [
      "天拖站",
      "TIAN TUO"
    ]
  },
  {
    "id": "一中心医院",
    "name": "一中心医院",
    "x": 553.802,
    "y": 1598.999,
    "lines": [
      "6"
    ],
    "aliases": [
      "一中心医院站",
      "YI ZHONG XIN YI YUAN"
    ]
  },
  {
    "id": "迎风道",
    "name": "迎风道",
    "x": 553.822,
    "y": 1732,
    "lines": [
      "6"
    ],
    "aliases": [
      "迎风道站",
      "YING FENG DAO"
    ]
  },
  {
    "id": "南翠屏",
    "name": "南翠屏",
    "x": 609.793,
    "y": 1783.711,
    "lines": [
      "6"
    ],
    "aliases": [
      "南翠屏站",
      "NAN CUI PING"
    ]
  },
  {
    "id": "水上公园东路",
    "name": "水上公园东路",
    "x": 695.017,
    "y": 1787.699,
    "lines": [
      "6"
    ],
    "aliases": [
      "水上公园东路站",
      "SHUI SHANG GONG YUAN DONG LU"
    ]
  },
  {
    "id": "乐园道",
    "name": "乐园道",
    "x": 959.301,
    "y": 1693.097,
    "lines": [
      "6"
    ],
    "aliases": [
      "乐园道站",
      "LE YUAN DAO"
    ]
  },
  {
    "id": "尖山路",
    "name": "尖山路",
    "x": 998.689,
    "y": 1724.867,
    "lines": [
      "6"
    ],
    "aliases": [
      "尖山路站",
      "JIAN SHAN LU"
    ]
  },
  {
    "id": "医大二院",
    "name": "医大二院",
    "x": 998.422,
    "y": 1770.536,
    "lines": [
      "6",
      "11"
    ],
    "aliases": [
      "医大二院站",
      "YI DA ER YUAN"
    ]
  },
  {
    "id": "梅江道",
    "name": "梅江道",
    "x": 1008.311,
    "y": 1863.053,
    "lines": [
      "6"
    ],
    "aliases": [
      "梅江道站",
      "MEI JIANG DAO"
    ]
  },
  {
    "id": "左江道",
    "name": "左江道",
    "x": 958.692,
    "y": 1933.793,
    "lines": [
      "6"
    ],
    "aliases": [
      "左江道站",
      "ZUO JIANG DAO"
    ]
  },
  {
    "id": "梅江公园",
    "name": "梅江公园",
    "x": 959.218,
    "y": 1992.996,
    "lines": [
      "6"
    ],
    "aliases": [
      "梅江公园站",
      "MEI JIANG GONG YUAN"
    ]
  },
  {
    "id": "梅江会展中心",
    "name": "梅江会展中心",
    "x": 959.506,
    "y": 2051.211,
    "lines": [
      "6"
    ],
    "aliases": [
      "梅江会展中心站",
      "MEI JIANG HUI ZHAN ZHONG XIN"
    ]
  },
  {
    "id": "解放南路",
    "name": "解放南路",
    "x": 1057.936,
    "y": 2077.785,
    "lines": [
      "6"
    ],
    "aliases": [
      "解放南路站",
      "JIE FANG NAN LU"
    ]
  },
  {
    "id": "洞庭路",
    "name": "洞庭路",
    "x": 1127.076,
    "y": 2057.27,
    "lines": [
      "6"
    ],
    "aliases": [
      "洞庭路站",
      "DONG TING LU"
    ]
  },
  {
    "id": "梅林路",
    "name": "梅林路",
    "x": 1180.973,
    "y": 2046.801,
    "lines": [
      "6"
    ],
    "aliases": [
      "梅林路站",
      "MEI LIN LU"
    ]
  },
  {
    "id": "渌水道",
    "name": "渌水道",
    "x": 1272.784,
    "y": 2044.146,
    "lines": [
      "6",
      "8"
    ],
    "aliases": [
      "渌水道站",
      "绿水道",
      "LU SHUI DAO"
    ]
  },
  {
    "id": "福安大街",
    "name": "福安大街",
    "x": 740.561,
    "y": 1409.038,
    "lines": [
      "7"
    ],
    "aliases": [
      "福安大街站",
      "FU AN DA JIE"
    ]
  },
  {
    "id": "天津大学六里台",
    "name": "天津大学六里台",
    "x": 731.497,
    "y": 1524.478,
    "lines": [
      "7",
      "8"
    ],
    "aliases": [
      "天津大学六里台站",
      "六里台",
      "TIAN JIN DA XUE LIU LI TAI"
    ]
  },
  {
    "id": "南开大学八里台",
    "name": "南开大学八里台",
    "x": 733.359,
    "y": 1617.242,
    "lines": [
      "7",
      "11"
    ],
    "aliases": [
      "南开大学八里台站",
      "八里台",
      "NAN KAI DA XUE BA LI TAI"
    ]
  },
  {
    "id": "丽江道",
    "name": "丽江道",
    "x": 807.795,
    "y": 1913.177,
    "lines": [
      "7",
      "10"
    ],
    "aliases": [
      "丽江道站",
      "LI JIANG DAO"
    ]
  },
  {
    "id": "王兰庄",
    "name": "王兰庄",
    "x": 826.945,
    "y": 2010.002,
    "lines": [
      "7"
    ],
    "aliases": [
      "王兰庄站",
      "WANG LAN ZHUANG"
    ]
  },
  {
    "id": "梅江会展中心南",
    "name": "梅江会展中心南",
    "x": 899.01,
    "y": 2114.947,
    "lines": [
      "7"
    ],
    "aliases": [
      "梅江会展中心南站",
      "MEI JIANG HUI ZHAN ZHONG XIN NAN"
    ]
  },
  {
    "id": "张道口",
    "name": "张道口",
    "x": 961.453,
    "y": 2175.121,
    "lines": [
      "7"
    ],
    "aliases": [
      "张道口站",
      "ZHANG DAO KOU"
    ]
  },
  {
    "id": "兴华道",
    "name": "兴华道",
    "x": 951.029,
    "y": 2243.993,
    "lines": [
      "7"
    ],
    "aliases": [
      "兴华道站",
      "XING HUA DAO"
    ]
  },
  {
    "id": "宏源道",
    "name": "宏源道",
    "x": 986.615,
    "y": 2337.417,
    "lines": [
      "7"
    ],
    "aliases": [
      "宏源道站",
      "HONG YUAN DAO"
    ]
  },
  {
    "id": "芦北路",
    "name": "芦北路",
    "x": 1030.284,
    "y": 2455.027,
    "lines": [
      "7"
    ],
    "aliases": [
      "芦北路站",
      "LU BEI LU"
    ]
  },
  {
    "id": "赛达路",
    "name": "赛达路",
    "x": 1048.156,
    "y": 2530.859,
    "lines": [
      "7"
    ],
    "aliases": [
      "赛达路站",
      "SAI DA LU"
    ]
  },
  {
    "id": "中北",
    "name": "中北",
    "x": 203.053,
    "y": 1432.518,
    "lines": [
      "8"
    ],
    "aliases": [
      "中北站",
      "ZHONG BEI"
    ]
  },
  {
    "id": "福姜路",
    "name": "福姜路",
    "x": 288.92,
    "y": 1404.921,
    "lines": [
      "8"
    ],
    "aliases": [
      "福姜路站",
      "FU JIANG LU"
    ]
  },
  {
    "id": "南泥湾路",
    "name": "南泥湾路",
    "x": 362.867,
    "y": 1378.221,
    "lines": [
      "8"
    ],
    "aliases": [
      "南泥湾路站",
      "NAN NI WAN LU"
    ]
  },
  {
    "id": "乐山道",
    "name": "乐山道",
    "x": 404.588,
    "y": 1423.446,
    "lines": [
      "8"
    ],
    "aliases": [
      "乐山道站",
      "LE SHAN DAO"
    ]
  },
  {
    "id": "绿水公园",
    "name": "绿水公园",
    "x": 447.569,
    "y": 1468.8,
    "lines": [
      "8"
    ],
    "aliases": [
      "绿水公园站",
      "LV SHUI GONG YUAN"
    ]
  },
  {
    "id": "兰坪路",
    "name": "兰坪路",
    "x": 492.008,
    "y": 1508.787,
    "lines": [
      "8"
    ],
    "aliases": [
      "兰坪路站",
      "LAN PING LU"
    ]
  },
  {
    "id": "南丰路",
    "name": "南丰路",
    "x": 644.013,
    "y": 1518.553,
    "lines": [
      "8"
    ],
    "aliases": [
      "南丰路站",
      "NAN FENG LU"
    ]
  },
  {
    "id": "成都道",
    "name": "成都道",
    "x": 806.34,
    "y": 1579.783,
    "lines": [
      "8"
    ],
    "aliases": [
      "成都道站",
      "CHENG DU DAO"
    ]
  },
  {
    "id": "马场道",
    "name": "马场道",
    "x": 874.353,
    "y": 1585.155,
    "lines": [
      "8"
    ],
    "aliases": [
      "马场道站",
      "MA CHANG DAO"
    ]
  },
  {
    "id": "人民公园",
    "name": "人民公园",
    "x": 942,
    "y": 1600.133,
    "lines": [
      "8"
    ],
    "aliases": [
      "人民公园站",
      "REN MIN GONG YUAN"
    ]
  },
  {
    "id": "湘江道",
    "name": "湘江道",
    "x": 1042.964,
    "y": 1631.025,
    "lines": [
      "8"
    ],
    "aliases": [
      "湘江道站",
      "XIANG JIANG DAO"
    ]
  },
  {
    "id": "澧水道",
    "name": "澧水道",
    "x": 1047.861,
    "y": 1757.882,
    "lines": [
      "8",
      "11"
    ],
    "aliases": [
      "澧水道站",
      "LI SHUI DAO"
    ]
  },
  {
    "id": "梅江道东",
    "name": "梅江道东",
    "x": 1046.75,
    "y": 1859,
    "lines": [
      "8"
    ],
    "aliases": [
      "梅江道东站",
      "MEI JIANG DAO DONG"
    ]
  },
  {
    "id": "南珠桥",
    "name": "南珠桥",
    "x": 1046.75,
    "y": 1903.19,
    "lines": [
      "8",
      "10"
    ],
    "aliases": [
      "南珠桥站",
      "NAN ZHU QIAO"
    ]
  },
  {
    "id": "沂山路",
    "name": "沂山路",
    "x": 1093.04,
    "y": 1978.529,
    "lines": [
      "8"
    ],
    "aliases": [
      "沂山路站",
      "YI SHAN LU"
    ]
  },
  {
    "id": "长泰河东",
    "name": "长泰河东",
    "x": 1166.009,
    "y": 1983.12,
    "lines": [
      "8"
    ],
    "aliases": [
      "长泰河东站",
      "CHANG TAI HE DONG"
    ]
  },
  {
    "id": "双港",
    "name": "双港",
    "x": 1318.24,
    "y": 2159.887,
    "lines": [
      "8"
    ],
    "aliases": [
      "双港站",
      "SHUANG GANG"
    ]
  },
  {
    "id": "景荷道",
    "name": "景荷道",
    "x": 1359.775,
    "y": 2246.108,
    "lines": [
      "8"
    ],
    "aliases": [
      "景荷道站",
      "JING HE DAO"
    ]
  },
  {
    "id": "景荔道",
    "name": "景荔道",
    "x": 1389.275,
    "y": 2307.349,
    "lines": [
      "8"
    ],
    "aliases": [
      "景荔道站",
      "JING LI DAO"
    ]
  },
  {
    "id": "天津大学北洋园校区",
    "name": "天津大学北洋园校区",
    "x": 1503.88,
    "y": 2449.323,
    "lines": [
      "8"
    ],
    "aliases": [
      "天津大学北洋园校区站",
      "天津大学",
      "TIAN JIN DA XUE BEI YANG YUAN XIAO QU"
    ]
  },
  {
    "id": "海河教育园区",
    "name": "海河教育园区",
    "x": 1586.071,
    "y": 2477.786,
    "lines": [
      "8"
    ],
    "aliases": [
      "海河教育园区站",
      "HAI HE JIAO YU YUAN QU"
    ]
  },
  {
    "id": "南开大学津南校区",
    "name": "南开大学津南校区",
    "x": 1701.034,
    "y": 2521.845,
    "lines": [
      "8"
    ],
    "aliases": [
      "南开大学津南校区站",
      "南开大学",
      "NAN KAI DA XUE JIN NAN XIAO QU"
    ]
  },
  {
    "id": "和慧南路",
    "name": "和慧南路",
    "x": 1812.042,
    "y": 2532.465,
    "lines": [
      "8"
    ],
    "aliases": [
      "和慧南路站",
      "HE HUI NAN LU"
    ]
  },
  {
    "id": "咸水沽西",
    "name": "咸水沽西",
    "x": 1891.97,
    "y": 2539.234,
    "lines": [
      "8"
    ],
    "aliases": [
      "咸水沽西站",
      "XIAN SHUI GU XI"
    ]
  },
  {
    "id": "东海路",
    "name": "东海路",
    "x": 4059.8,
    "y": 2077.955,
    "lines": [
      "9"
    ],
    "aliases": [
      "东海路站",
      "DONG HAI LU"
    ]
  },
  {
    "id": "会展中心",
    "name": "会展中心",
    "x": 4025.471,
    "y": 2161.536,
    "lines": [
      "9"
    ],
    "aliases": [
      "会展中心站",
      "HUI ZHAN ZHONG XIN"
    ]
  },
  {
    "id": "太湖路",
    "name": "太湖路",
    "x": 3977.199,
    "y": 2238.1,
    "lines": [
      "9"
    ],
    "aliases": [
      "太湖路站",
      "TAI HU LU"
    ]
  },
  {
    "id": "市民广场",
    "name": "市民广场",
    "x": 3857.071,
    "y": 2251.847,
    "lines": [
      "9"
    ],
    "aliases": [
      "市民广场站",
      "SHI MIN GUANG CHANG"
    ]
  },
  {
    "id": "泰达",
    "name": "泰达",
    "x": 3715.98,
    "y": 2199.034,
    "lines": [
      "9"
    ],
    "aliases": [
      "泰达站",
      "TAI DA"
    ]
  },
  {
    "id": "塘沽",
    "name": "塘沽",
    "x": 3607.969,
    "y": 2169.106,
    "lines": [
      "9"
    ],
    "aliases": [
      "塘沽站",
      "TANG GU"
    ]
  },
  {
    "id": "胡家园",
    "name": "胡家园",
    "x": 3285.943,
    "y": 2080.446,
    "lines": [
      "9"
    ],
    "aliases": [
      "胡家园站",
      "HU JIA YUAN"
    ]
  },
  {
    "id": "钢管公司",
    "name": "钢管公司",
    "x": 2668.207,
    "y": 2087.461,
    "lines": [
      "9"
    ],
    "aliases": [
      "钢管公司站",
      "GANG GUAN GONG SI"
    ]
  },
  {
    "id": "军粮城",
    "name": "军粮城",
    "x": 2384.937,
    "y": 2024.333,
    "lines": [
      "9"
    ],
    "aliases": [
      "军粮城站",
      "JUN LIANG CHENG"
    ]
  },
  {
    "id": "小东庄",
    "name": "小东庄",
    "x": 2070.098,
    "y": 1901.772,
    "lines": [
      "9"
    ],
    "aliases": [
      "小东庄站",
      "XIAO DONG ZHUANG"
    ]
  },
  {
    "id": "东丽开发区",
    "name": "东丽开发区",
    "x": 1796.018,
    "y": 1783.958,
    "lines": [
      "9"
    ],
    "aliases": [
      "东丽开发区站",
      "DONG LI KAI FA QU"
    ]
  },
  {
    "id": "新立",
    "name": "新立",
    "x": 1666.864,
    "y": 1735.493,
    "lines": [
      "9"
    ],
    "aliases": [
      "新立站",
      "XIN LI"
    ]
  },
  {
    "id": "张贵庄",
    "name": "张贵庄",
    "x": 1501.111,
    "y": 1690.622,
    "lines": [
      "9"
    ],
    "aliases": [
      "张贵庄站",
      "ZHANG GUI ZHUANG"
    ]
  },
  {
    "id": "二号桥",
    "name": "二号桥",
    "x": 1411.03,
    "y": 1666.943,
    "lines": [
      "9"
    ],
    "aliases": [
      "二号桥站",
      "ER HAO QIAO"
    ]
  },
  {
    "id": "一号桥",
    "name": "一号桥",
    "x": 1350.974,
    "y": 1659.319,
    "lines": [
      "9"
    ],
    "aliases": [
      "一号桥站",
      "YI HAO QIAO"
    ]
  },
  {
    "id": "中山门",
    "name": "中山门",
    "x": 1240.809,
    "y": 1621.402,
    "lines": [
      "9"
    ],
    "aliases": [
      "中山门站",
      "ZHONG SHAN MEN"
    ]
  },
  {
    "id": "东兴路",
    "name": "东兴路",
    "x": 1109.942,
    "y": 1599.59,
    "lines": [
      "9"
    ],
    "aliases": [
      "东兴路站",
      "DONG XING LU"
    ]
  },
  {
    "id": "十一经路",
    "name": "十一经路",
    "x": 997.443,
    "y": 1460.669,
    "lines": [
      "9"
    ],
    "aliases": [
      "十一经路站",
      "SHI YI JING LU"
    ]
  },
  {
    "id": "大王庄",
    "name": "大王庄",
    "x": 965.223,
    "y": 1418.631,
    "lines": [
      "9"
    ],
    "aliases": [
      "大王庄站",
      "DA WANG ZHUANG"
    ]
  },
  {
    "id": "崂山道",
    "name": "崂山道",
    "x": 1354.933,
    "y": 1333.023,
    "lines": [
      "10"
    ],
    "aliases": [
      "崂山道站",
      "LAO SHAN DAO"
    ]
  },
  {
    "id": "香山道",
    "name": "香山道",
    "x": 1372.97,
    "y": 1386.792,
    "lines": [
      "10"
    ],
    "aliases": [
      "香山道站",
      "XIANG SHAN DAO"
    ]
  },
  {
    "id": "万山道",
    "name": "万山道",
    "x": 1378.605,
    "y": 1439.041,
    "lines": [
      "10"
    ],
    "aliases": [
      "万山道站",
      "WAN SHAN DAO"
    ]
  },
  {
    "id": "方山道",
    "name": "方山道",
    "x": 1389.627,
    "y": 1551.867,
    "lines": [
      "10"
    ],
    "aliases": [
      "方山道站",
      "FANG SHAN DAO"
    ]
  },
  {
    "id": "金贸产业园",
    "name": "金贸产业园",
    "x": 1381.666,
    "y": 1602.053,
    "lines": [
      "10"
    ],
    "aliases": [
      "金贸产业园站",
      "JIN MAO CHAN YE YUAN"
    ]
  },
  {
    "id": "龙涵道",
    "name": "龙涵道",
    "x": 1375.222,
    "y": 1674.022,
    "lines": [
      "10"
    ],
    "aliases": [
      "龙涵道站",
      "LONG HAN DAO"
    ]
  },
  {
    "id": "环宇道",
    "name": "环宇道",
    "x": 1368.864,
    "y": 1743.253,
    "lines": [
      "10",
      "11"
    ],
    "aliases": [
      "环宇道站",
      "HUAN YU DAO"
    ]
  },
  {
    "id": "柳林路",
    "name": "柳林路",
    "x": 1362.803,
    "y": 1843.999,
    "lines": [
      "10"
    ],
    "aliases": [
      "柳林路站",
      "LIU LIN LU"
    ]
  },
  {
    "id": "微山路",
    "name": "微山路",
    "x": 1213.027,
    "y": 1910.593,
    "lines": [
      "10"
    ],
    "aliases": [
      "微山路站",
      "WEI SHAN LU"
    ]
  },
  {
    "id": "玛钢厂",
    "name": "玛钢厂",
    "x": 1167.014,
    "y": 1913.113,
    "lines": [
      "10"
    ],
    "aliases": [
      "玛钢厂站",
      "MA GANG CHANG"
    ]
  },
  {
    "id": "春海路",
    "name": "春海路",
    "x": 1110.959,
    "y": 1908.227,
    "lines": [
      "10"
    ],
    "aliases": [
      "春海路站",
      "CHUN HAI LU"
    ]
  },
  {
    "id": "友谊南路",
    "name": "友谊南路",
    "x": 960.781,
    "y": 1904.338,
    "lines": [
      "10"
    ],
    "aliases": [
      "友谊南路站",
      "YOU YI NAN LU"
    ]
  },
  {
    "id": "江湾二支路",
    "name": "江湾二支路",
    "x": 894.035,
    "y": 1905.71,
    "lines": [
      "10"
    ],
    "aliases": [
      "江湾二支路站",
      "JIANG WAN ER ZHI LU"
    ]
  },
  {
    "id": "瑶环路",
    "name": "瑶环路",
    "x": 710.105,
    "y": 1975.326,
    "lines": [
      "10"
    ],
    "aliases": [
      "瑶环路站",
      "YAO HUAN LU"
    ]
  },
  {
    "id": "于台",
    "name": "于台",
    "x": 632.916,
    "y": 2039.4,
    "lines": [
      "10"
    ],
    "aliases": [
      "于台站",
      "YU TAI"
    ]
  },
  {
    "id": "水上公园西路",
    "name": "水上公园西路",
    "x": 657.981,
    "y": 1629.183,
    "lines": [
      "11"
    ],
    "aliases": [
      "水上公园西路站",
      "SHUI SHANG GONG YUAN XI LU"
    ]
  },
  {
    "id": "佟楼",
    "name": "佟楼",
    "x": 846.909,
    "y": 1631.413,
    "lines": [
      "11"
    ],
    "aliases": [
      "佟楼站",
      "TONG LOU"
    ]
  },
  {
    "id": "迎宾馆",
    "name": "迎宾馆",
    "x": 875.138,
    "y": 1673.9,
    "lines": [
      "11"
    ],
    "aliases": [
      "迎宾馆站",
      "YING BIN GUAN"
    ]
  },
  {
    "id": "内江路",
    "name": "内江路",
    "x": 1127.048,
    "y": 1797,
    "lines": [
      "11"
    ],
    "aliases": [
      "内江路站",
      "NEI JIANG LU"
    ]
  },
  {
    "id": "陈塘",
    "name": "陈塘",
    "x": 1150.6,
    "y": 1850.558,
    "lines": [
      "11"
    ],
    "aliases": [
      "陈塘站",
      "CHEN TANG"
    ]
  },
  {
    "id": "东江道",
    "name": "东江道",
    "x": 1204.915,
    "y": 1869.645,
    "lines": [
      "11"
    ],
    "aliases": [
      "东江道站",
      "DONG JIANG DAO"
    ]
  },
  {
    "id": "学苑北路",
    "name": "学苑北路",
    "x": 1285.162,
    "y": 1822.076,
    "lines": [
      "11"
    ],
    "aliases": [
      "学苑北路站",
      "XUE YUAN BEI LU"
    ]
  },
  {
    "id": "海河东路",
    "name": "海河东路",
    "x": 1312.319,
    "y": 1760.095,
    "lines": [
      "11"
    ],
    "aliases": [
      "海河东路站",
      "HAI HE DONG LU"
    ]
  },
  {
    "id": "雪莲南路",
    "name": "雪莲南路",
    "x": 1461.894,
    "y": 1763.316,
    "lines": [
      "11"
    ],
    "aliases": [
      "雪莲南路站",
      "XUE LIAN NAN LU"
    ]
  },
  {
    "id": "招远路",
    "name": "招远路",
    "x": 1517.022,
    "y": 1776.043,
    "lines": [
      "11"
    ],
    "aliases": [
      "招远路站",
      "ZHAO YUAN LU"
    ]
  },
  {
    "id": "东丽文体中心",
    "name": "东丽文体中心",
    "x": 1625.127,
    "y": 1787.668,
    "lines": [
      "11"
    ],
    "aliases": [
      "东丽文体中心站",
      "DONG LI WEN TI ZHONG XIN"
    ]
  },
  {
    "id": "驯海路",
    "name": "驯海路",
    "x": 1682.961,
    "y": 1806.137,
    "lines": [
      "11"
    ],
    "aliases": [
      "驯海路站",
      "XUN HAI LU"
    ]
  },
  {
    "id": "东丽一经路",
    "name": "东丽一经路",
    "x": 1748.764,
    "y": 1829.536,
    "lines": [
      "11"
    ],
    "aliases": [
      "东丽一经路站",
      "DONG LI YI JING LU"
    ]
  },
  {
    "id": "东丽三经路",
    "name": "东丽三经路",
    "x": 1799.804,
    "y": 1851.459,
    "lines": [
      "11"
    ],
    "aliases": [
      "东丽三经路站",
      "DONG LI SAN JING LU"
    ]
  },
  {
    "id": "东丽六经路",
    "name": "东丽六经路",
    "x": 1895.466,
    "y": 1893.083,
    "lines": [
      "11"
    ],
    "aliases": [
      "东丽六经路站",
      "DONG LI LIU JING LU"
    ]
  },
  {
    "id": "寨上",
    "name": "寨上",
    "x": 4539.308,
    "y": 651.343,
    "lines": [
      "z4"
    ],
    "aliases": [
      "寨上站",
      "ZHAI SHANG"
    ]
  },
  {
    "id": "汉沽医院",
    "name": "汉沽医院",
    "x": 4612.231,
    "y": 698.312,
    "lines": [
      "z4"
    ],
    "aliases": [
      "汉沽医院站",
      "HAN GU YI YUAN"
    ]
  },
  {
    "id": "中心渔港",
    "name": "中心渔港",
    "x": 4733.697,
    "y": 791.124,
    "lines": [
      "z4"
    ],
    "aliases": [
      "中心渔港站",
      "ZHONG XIN YU GANG"
    ]
  },
  {
    "id": "玉砂道",
    "name": "玉砂道",
    "x": 4544.305,
    "y": 989.469,
    "lines": [
      "z4"
    ],
    "aliases": [
      "玉砂道站",
      "YU SHA DAO"
    ]
  },
  {
    "id": "航母公园",
    "name": "航母公园",
    "x": 4440.337,
    "y": 1125.156,
    "lines": [
      "z4"
    ],
    "aliases": [
      "航母公园站",
      "HANG MU GONG YUAN"
    ]
  },
  {
    "id": "软件园",
    "name": "软件园",
    "x": 4385.163,
    "y": 1243.49,
    "lines": [
      "z4"
    ],
    "aliases": [
      "软件园站",
      "RUAN JIAN YUAN"
    ]
  },
  {
    "id": "绿创园",
    "name": "绿创园",
    "x": 4309.562,
    "y": 1360.434,
    "lines": [
      "z4"
    ],
    "aliases": [
      "绿创园站",
      "LV CHUANG YUAN"
    ]
  },
  {
    "id": "和顺路",
    "name": "和顺路",
    "x": 4214.164,
    "y": 1484.127,
    "lines": [
      "z4"
    ],
    "aliases": [
      "和顺路站",
      "HE SHUN LU"
    ]
  },
  {
    "id": "中新生态城",
    "name": "中新生态城",
    "x": 4150.041,
    "y": 1565.021,
    "lines": [
      "z4"
    ],
    "aliases": [
      "中新生态城站",
      "ZHONG XIN SHENG TAI CHENG"
    ]
  },
  {
    "id": "北塘",
    "name": "北塘",
    "x": 3977.148,
    "y": 1677.319,
    "lines": [
      "z4"
    ],
    "aliases": [
      "北塘站",
      "BEI TANG"
    ]
  },
  {
    "id": "精武",
    "name": "精武",
    "x": 407.401,
    "y": 2228.018,
    "lines": [
      "jinjing"
    ],
    "aliases": [
      "精武站",
      "JING WU"
    ]
  },
  {
    "id": "团泊健康城",
    "name": "团泊健康城",
    "x": 180,
    "y": 2591,
    "lines": [
      "jinjing"
    ],
    "aliases": [
      "团泊健康城站",
      "TUAN BO JIAN KANG CHENG"
    ]
  },
  {
    "id": "团泊医学园",
    "name": "团泊医学园",
    "x": 140.894,
    "y": 2772.832,
    "lines": [
      "jinjing"
    ],
    "aliases": [
      "团泊医学园站",
      "TUAN BO YI XUE YUAN"
    ]
  }
];
