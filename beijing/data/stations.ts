import planned from './planned-stations.json';
import roster from './operating-stations.json';

export const plannedStations = planned as (typeof roster[number] & { status: 'planned' | 'suspended' })[];
export const stations = roster;
export const mapMeta = {
  "width": 5600,
  "height": 4750,
  "edition": "2026.12"
};
export const lines = [
  {
    "id": "1",
    "name": "1号线／八通线",
    "color": "#c23931"
  },
  {
    "id": "2",
    "name": "2号线",
    "color": "#006198"
  },
  {
    "id": "3",
    "name": "3号线",
    "color": "#e70034"
  },
  {
    "id": "4",
    "name": "4号线／大兴线",
    "color": "#008d9e"
  },
  {
    "id": "5",
    "name": "5号线",
    "color": "#a72180"
  },
  {
    "id": "6",
    "name": "6号线",
    "color": "#d29600"
  },
  {
    "id": "7",
    "name": "7号线",
    "color": "#fac670"
  },
  {
    "id": "8",
    "name": "8号线",
    "color": "#019a6b"
  },
  {
    "id": "9",
    "name": "9号线",
    "color": "#8ec21f"
  },
  {
    "id": "10",
    "name": "10号线",
    "color": "#009bc1"
  },
  {
    "id": "11",
    "name": "11号线",
    "color": "#ed7769"
  },
  {
    "id": "12",
    "name": "12号线",
    "color": "#c66b00"
  },
  {
    "id": "13",
    "name": "13号线",
    "color": "#f9e701"
  },
  {
    "id": "14",
    "name": "14号线",
    "color": "#d7a8a2"
  },
  {
    "id": "15",
    "name": "15号线",
    "color": "#69357d"
  },
  {
    "id": "16",
    "name": "16号线",
    "color": "#77a22c"
  },
  {
    "id": "17",
    "name": "17号线",
    "color": "#00a8a9"
  },
  {
    "id": "18",
    "name": "18号线",
    "color": "#5754a3"
  },
  {
    "id": "19",
    "name": "19号线",
    "color": "#d6abbf"
  },
  {
    "id": "22",
    "name": "22号线",
    "color": "#ea6183"
  },
  {
    "id": "s1",
    "name": "S1线",
    "color": "#b35a20"
  },
  {
    "id": "changping",
    "name": "昌平线",
    "color": "#df80b3"
  },
  {
    "id": "daxing-airport",
    "name": "大兴机场线",
    "color": "#0048a0"
  },
  {
    "id": "fangshan",
    "name": "房山线",
    "color": "#e96020"
  },
  {
    "id": "capital-airport",
    "name": "首都机场线",
    "color": "#a49cbb"
  },
  {
    "id": "xijiao",
    "name": "西郊线",
    "color": "#e80038"
  },
  {
    "id": "yanfang",
    "name": "燕房线",
    "color": "#e96020"
  },
  {
    "id": "yizhuang",
    "name": "亦庄线",
    "color": "#ea0078"
  },
  {
    "id": "t1",
    "name": "亦庄T1线",
    "color": "#eb002a"
  }
];
