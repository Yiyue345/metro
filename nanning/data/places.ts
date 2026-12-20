import boundaries from './place-boundaries.json';
import visited from './visited-places.json';
import { stations, lines } from './stations';

const park = { color: '#247552', icon: 'M12 2 5 12h3l-5 6h18l-5-6h3zM12 18v4' };

const market = { color: '#ad512e', icon: 'M3 10h18L18 4H6zM5 10v10h14V10M10 20v-6h4v6' };

const museumIcon = { color: '#5753a0', icon: 'M2 9l10-6 10 6zM5 12v7m5-7v7m4-7v7m5-7v7M2 21h20' };
const landmarks = [
  {
    id: '南湖公园', name: '南湖公园', ...park, point: [108.3498, 22.8117],
    stations: [{ id: '南湖', hint: '步行至湖边，路程较短' }, { id: '麻村', hint: 'B 口，步行约 700 米' }], source: 'relation/12477526', scope: '公园外缘',
    note: '绕湖一圈绿荫不断，岸边老榕树气根垂落水面，傍晚常见散步和夜跑的人。沿着木栈道能走到南湖大桥下，看桥影和城市天际线一起落在湖面上，是市区里最容易松弛下来的地方。',
  },
  {
    id: '青秀山', name: '青秀山', ...park, point: [108.3835, 22.7898],
    stations: [{ id: '青秀山', hint: 'B 口，步行至西门' }], source: 'relation/9649267', scope: '景区外缘',
    note: '南宁最有代表性的城中山水，林木茂密得像一片热带植物园。时间紧可以从西门一路走去龙象塔远眺邕江，想慢慢逛就留出半天，往东去看荫生植物园、水生花园和成片草坪，不同季节还能赶上樱花或叶子花盛开。',
  },
  {
    id: '广西壮族自治区博物馆', name: '广西壮族自治区博物馆', ...museumIcon,
    point: [108.33123, 22.81497], stations: [{ id: '民族广场', hint: 'B 口出站' }], source: 'way/476559327', scope: '馆舍轮廓',
    note: '想读懂广西的历史与民族文化，这里是最省心的起点。展厅里不仅能近距离看羽纹铜凤灯和硕大的古代铜鼓，也能顺着合浦汉墓出土的玻璃器、珠饰，一路串起两千年前岭南与海上丝绸之路的往来。还可以给棉花娃娃定制壮族服饰喔。',
  },
  {
    id: '南宁博物馆', name: '南宁博物馆', ...museumIcon,
    point: [108.37822, 22.77802], stations: [{ id: '市博物馆', hint: 'D 口，沿龙堤路向东步行约 700 米' }], source: 'way/1006681827', scope: '馆区外缘',
    note: '坐落在邕江南岸龙堤路旁，弧形建筑轮廓很有辨识度。常设展《邕容华桂》和《邕城百年》把南宁从远古先民、骆越古风一路讲到近代开埠变迁，一楼还有南宁民歌艺术和红陶专题展，安静好逛，出馆就能顺路沿江吹风。',
  },
  {
    id: '三街两巷', name: '三街两巷', ...market,
    point: [108.3155, 22.81635], stations: [{ id: '朝阳广场', hint: '步行至老街' }], source: 'way/908428559', scope: '商业街区',
    note: '由老骑楼街区和金狮巷、银狮巷等古巷组成，保留了青砖灰瓦的老宅、城隍庙和不少旧商号痕迹。白天适合钻进巷子看建筑细节、喝杯茶，天黑亮灯后街巷更有烟火气，慢逛吃东西都很舒服。',
  },
  {
    id: '南宁动物园', name: '南宁动物园', ...park, point: [108.2646, 22.8375],
    stations: [{ id: '动物园', hint: 'C 口，沿大学东路到园门' }], source: 'relation/20998616', scope: '园区外缘',
    note: '建在满园高大乔木和热带绿植里的老牌城市动物园，树荫连片，夏天走起来也不会太晒。顺着平缓的园区步道可以挨个看大熊猫、长颈鹿和灵长类展区，节奏很轻松，适合带家人慢悠悠逛上半天。',
  },
  {
    id: '平西夜市', name: '平西夜市', ...market, point: [108.3109289, 22.8006278],
    stations: [{ id: '福建园', hint: 'D 口，往平西路走' }], source: '', scope: '',
    note: '江南片区烟火气很足的老牌夜市，天色暗下来后整条街陆续亮起摊灯。沿街能找到现拌酸嘢、炭火烤串、螺蛳粉、糖水和各种广西风味小吃，摊位会随季节和当晚出摊情况略有变化，边走边尝最有意思。',
  },
  {
    id: '人民公园', name: '人民公园', ...park, point: [108.328, 22.832],
    stations: [{ id: '朝阳广场', hint: 'D 口，步行约 1.3 公里' }], source: 'way/388690530', scope: '公园外缘',
    note: '藏在老城中心的一座高坡公园，满山古树浓荫，很有老南宁的日常气息。进园可以先绕着白龙湖走一圈，再沿石阶登上望仙坡看清代留下的镇宁炮台和荫生植物园，安静又接地气。',
  },
  {
    id: '狮山公园', name: '狮山公园', ...park, point: [108.3384, 22.8611],
    stations: [{ id: '狮山公园', hint: 'D 口，步行至南门' }], source: 'way/136058562', scope: '公园外缘',
    note: '靠近老城区北侧的一片清静绿地，园里竹林成片、起伏平缓，不像热门景区那样喧闹。沿着竹影小径绕到鹭湖边，常能看见水鸟掠过水面，适合午后散步发呆或者在草坪边歇脚。',
  },
  {
    id: '埌西夜市', name: '埌西夜市', ...market, point: [108.3602892, 22.8089088],
    stations: [{ id: '埌西', hint: 'A 口，往金洲路东一巷走' }], source: '', scope: '',
    note: '开在居民区巷子里的本地人气宵夜聚集地，离金湖商务区不远，下班和入夜后格外热闹。从现炒老友粉、滑嫩卷筒粉到生榨米粉、烧烤和鲜切水果，选择密集又接地气，很有南宁夜生活的实感。',
  },
  {
    id: '五象岭森林公园', name: '五象岭森林公园', ...park, point: [108.339, 22.7571],
    stations: [{ id: '五象岭', hint: '入口开放情况待核实' }, { id: '建设路', hint: '四十四中附近入口待核实' }], source: 'way/875709408', scope: '公园外缘',
    note: '位于邕江南岸的一片山地森林公园，山脊连绵、植被茂密，空气里都是草木味。园内步道高低起伏，既有轻松的林荫路，也能登高俯瞰五象新区一带的城市轮廓，适合喜欢徒步流汗的人，注意不同入口之间相距较远。',
  },
  {
    id: '五象湖公园', name: '五象湖公园', ...park, point: [108.374, 22.746],
    stations: [{ id: '五象湖', hint: '靠近东侧湖区' }, { id: '庆歌路', hint: '步行约 700 米' }], source: 'relation/13418985', scope: '公园外缘',
    note: '围绕开阔湖面铺开的现代城市湿地公园，水面、廊桥和大片绿地分布在几座相连的片区里，视野很敞亮。挑个微风的傍晚沿湖慢走或看日落，节奏舒缓，离南宁之夜也不远，可以顺路连着逛。',
  },
  {
    id: '南宁之夜', name: '南宁之夜', ...market, point: [108.3656, 22.7497],
    stations: [{ id: '庆歌路', hint: 'D 口，建议骑行接驳' }, { id: '五象湖', hint: 'B 口，建议骑行接驳' }, { id: '广西规划馆', hint: 'A 口，建议骑行接驳' }], source: 'way/1135441548', scope: '商业街区',
    note: '融合广西民族元素和国风布景的露天夜游街区，入夜后整条步行街灯火通明。一路能看巡游、非遗表演，也穿插着文创小店和各地风味小吃，南端紧邻五象湖，很适合傍晚过来一路逛到晚上。',
  },
  {
    id: '农院路夜市', name: '农院路夜市', ...market, point: [108.2912, 22.8375],
    stations: [{ id: '广西大学', hint: 'M 口，步行约 360 米' }], source: '', scope: '',
    note: '紧挨广西大学的年轻态美食街，从傍晚起就挤满学生和来寻味的食客。沿街铺面和小摊密密麻麻，烤猪蹄、紫苏鸭腿、鲜果冰沙、螺蛳鸭脚煲和各式甜品一字排开，分量实在、花样更新也快。',
  },
] as const;

const ids = new Set<string>(landmarks.map(place => place.id));
if (!Array.isArray(visited)) throw new Error('visited-places.json 必须是景点名称数组');
const seenVisited = new Set<string>();
for (const id of visited) {
  if (typeof id !== 'string' || !ids.has(id)) throw new Error(`visited-places.json 包含未知景点：${String(id)}`);
  if (seenVisited.has(id)) throw new Error(`visited-places.json 包含重复景点：${id}`);
  seenVisited.add(id);
}
const byId = new Map(stations.map(station => [station.id, station]));
const colors = new Map(lines.map(line => [line.id, line.color]));
export const places = landmarks.map(place => {
  const boundary = place.source === '' ? [] : boundaries[place.id];
  const stops = place.stations.map(({ id, hint }) => {
    const station = byId.get(id);
    if (!station) throw new Error('未知邻近站：' + id);
    return { id, hint, colors: station.lines.map(line => colors.get(line)) };
  });
  if (new Set(stops.map(stop => stop.id)).size !== stops.length
    || boundary.some(ring => ring.length < 4 || ring[0].join() !== ring[ring.length - 1].join())) {
    throw new Error('请核对关联车站和边界数据：' + place.name);
  }
  return { ...place, stations: stops, boundary, visited: (visited as string[]).includes(place.id) };
});
