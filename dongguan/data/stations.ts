export interface Station { id: string; name: string; x: number; y: number; lines: string[]; aliases?: string[]; status?: 'planned' }
export const plannedStations: Station[] = [];
export interface MetroLine { id: string; name: string; color: string }
export const mapMeta = { width: 2070, height: 1500, image: '/dongguan/maps/dongguan-reference.jpg', edition: '2026.08' };
export const lines: MetroLine[] = [{"id": "1", "name": "1号线", "color": "#398db8"}, {"id": "2", "name": "2号线", "color": "#e60012"}];
export const stations: Station[] = [
  {
    "id": "东莞西站",
    "name": "东莞西站",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 72.5,
    "y": 484.5
  },
  {
    "id": "厚德",
    "name": "厚德",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 240.7802,
    "y": 487.115
  },
  {
    "id": "昌平",
    "name": "昌平",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 377.4159,
    "y": 448.3414
  },
  {
    "id": "人民医院",
    "name": "人民医院",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 436.3112,
    "y": 395.6087
  },
  {
    "id": "曲海",
    "name": "曲海",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 530.4524,
    "y": 366.249
  },
  {
    "id": "坝头",
    "name": "坝头",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 576.6323,
    "y": 415.7728
  },
  {
    "id": "元美",
    "name": "元美",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 652.0714,
    "y": 446.0955
  },
  {
    "id": "中心广场",
    "name": "中心广场",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 715.5531,
    "y": 459.9256
  },
  {
    "id": "市民中心",
    "name": "市民中心",
    "lines": [
      "1",
      "2"
    ],
    "aliases": [],
    "x": 752,
    "y": 475
  },
  {
    "id": "立新",
    "name": "立新",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 815.595,
    "y": 517.5171
  },
  {
    "id": "东城南站",
    "name": "东城南站",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 832.2672,
    "y": 609.8448
  },
  {
    "id": "同沙公园",
    "name": "同沙公园",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 827.6358,
    "y": 702.5455
  },
  {
    "id": "牛山",
    "name": "牛山",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 833.5932,
    "y": 764.092
  },
  {
    "id": "连平",
    "name": "连平",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 987.7971,
    "y": 937.6353
  },
  {
    "id": "大岭山",
    "name": "大岭山",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1127.4941,
    "y": 1021.7978
  },
  {
    "id": "金桔",
    "name": "金桔",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1230.5386,
    "y": 1035.66
  },
  {
    "id": "广东医大",
    "name": "广东医大",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1301.9756,
    "y": 980.1043
  },
  {
    "id": "松山湖",
    "name": "松山湖",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1337.4528,
    "y": 936.1765
  },
  {
    "id": "松佛",
    "name": "松佛",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1484.8784,
    "y": 911.8495
  },
  {
    "id": "大朗",
    "name": "大朗",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1610.3332,
    "y": 941.7726
  },
  {
    "id": "荔香公园",
    "name": "荔香公园",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1739.8327,
    "y": 1001.7127
  },
  {
    "id": "凤山",
    "name": "凤山",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1838.5265,
    "y": 1048.0812
  },
  {
    "id": "黄江",
    "name": "黄江",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1980.2452,
    "y": 1130.3885
  },
  {
    "id": "黄牛埔",
    "name": "黄牛埔",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1969.4814,
    "y": 1249.9851
  },
  {
    "id": "梅塘",
    "name": "梅塘",
    "lines": [
      "1"
    ],
    "aliases": [],
    "x": 1912.5,
    "y": 1415.0
  },
  {
    "id": "东莞火车站",
    "name": "东莞火车站",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 1269.0,
    "y": 46.5
  },
  {
    "id": "茶山",
    "name": "茶山",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 1194.3734,
    "y": 95.8451
  },
  {
    "id": "榴花公园",
    "name": "榴花公园",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 1031.7167,
    "y": 96.1696
  },
  {
    "id": "下桥",
    "name": "下桥",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 896.5451,
    "y": 191.5405
  },
  {
    "id": "天宝",
    "name": "天宝",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 846.0607,
    "y": 277.5
  },
  {
    "id": "东城",
    "name": "东城",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 833.3037,
    "y": 358.9534
  },
  {
    "id": "旗峰公园",
    "name": "旗峰公园",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 791.424,
    "y": 427.9978
  },
  {
    "id": "西平",
    "name": "西平",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 682.2382,
    "y": 573.3099
  },
  {
    "id": "蛤地",
    "name": "蛤地",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 592.4491,
    "y": 665.2479
  },
  {
    "id": "陈屋",
    "name": "陈屋",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 392.0735,
    "y": 776.0751
  },
  {
    "id": "寮厦",
    "name": "寮厦",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 305.2342,
    "y": 870.2674
  },
  {
    "id": "珊美",
    "name": "珊美",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 257.8075,
    "y": 948.75
  },
  {
    "id": "展览中心",
    "name": "展览中心",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 243.5088,
    "y": 1085.9317
  },
  {
    "id": "虎门火车站",
    "name": "虎门火车站",
    "lines": [
      "2"
    ],
    "aliases": [],
    "x": 295.68,
    "y": 1324.32
  }
];
