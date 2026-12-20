
const sequence=(chapter,count,start=1)=>Array.from({length:count},(_,i)=>chapter+'-'+String(i+start).padStart(2,'0'));
export const DOMAINS=[
  {id:'atoms',title:'原子',tools:['molecules'],models:[...sequence('01',13),'11-01','11-03','11-04','11-15']},
  {id:'symmetry',title:'对称',tools:['atlas','workbench','molecules'],models:[...sequence('02',9),...sequence('02',5,11),...sequence('02',4,17)]},
  {id:'structures',title:'结构',tools:['structures','workbench'],models:[...sequence('03',6,10),'11-02','11-14','11-16']},
  {id:'diffraction',title:'衍射',tools:['diffraction'],models:[...sequence('04',6),...sequence('04',2,9)]},
  {id:'defects',title:'缺陷',tools:[],models:[...sequence('05',11),...sequence('07',4),'11-05','11-11']},
  {id:'phases',title:'相变',tools:[],models:[...sequence('06',16),...sequence('09',3),...sequence('10',5),'11-08','11-10','11-13']},
  {id:'interfaces',title:'界面',tools:[],models:[...sequence('08',4),'11-06','11-07','11-09','11-12','11-17','11-18','11-19']},
  {id:'mechanics',title:'力学',tools:[],models:sequence('12',16)}
];
export const TOOL_LABELS={
  characterization:'材料表征',processing:'相变与工艺',strength:'强度与失效',transport:'扩散与输运',
  structures:'晶体结构',diffraction:'晶体衍射',workbench:'晶胞工具',
  molecules:'分子对称',atlas:'点群',docs:'讲义',quiz:'小测'
};
export const MODULE_GROUPS=[
  {id:'learn',title:'学习',tools:['quiz']},
  {id:'explore',title:'晶体学',tools:['structures','diffraction','workbench','molecules','atlas']},
  {id:'materials',title:'材料',tools:['characterization','processing','strength','transport']}
];
export const MODULE_ORDER=MODULE_GROUPS.flatMap(group=>group.tools);
export const MODEL_LABELS={
  '01-01':'Bohr 原子','01-02':'原子轨道','01-03':'杂化轨道','01-04':'VSEPR',
  '01-05':'金属键与电子海','01-06':'离子键与解理','01-07':'金刚石共价网络',
  '01-08':'氢键与冰','01-09':'能带','01-10':'原子间势','01-11':'分子轨道 → 能带',
  '01-12':'电子填充','01-13':'带隙与吸收边',
  '02-01':'平移对称','02-02':'对称矩阵','02-03':'4mm','02-04':'石墨烯',
  '02-05':'正多边形镶嵌','02-06':'二维点群','02-07':'晶体学限制',
  '02-08':'二维晶系','02-09':'二维 Bravais 点阵',
  '02-11':'二维滑移','02-12':'立方 · 四方 · 正交','02-13':'三维晶系',
  '02-14':'底心 → 面心','02-15':'三维 Bravais 点阵',
  '02-17':'晶面与面间距','02-18':'极射赤面投影','02-19':'17 种平面群','02-20':'Cayley 表',
  '03-10':'钙钛矿','03-11':'Miller 指数','03-12':'半径比与配位',
  '03-13':'无规网络与 RDF','03-14':'六方四指数','03-15':'单晶 · 多晶 · 非晶',
  '04-01':'双频叠加与拍频','04-02':'一维 Fourier 变换','04-03':'二维倒易点阵',
  '04-04':'三维倒易点阵','04-05':'Bragg 条件','04-06':'粉末 XRD',
  '04-09':'Scherrer 展宽','04-10':'原位衍射',
  '05-01':'Burgers 回路','05-02':'刃型位错滑移','05-03':'螺型位错滑移',
  '05-04':'混合位错滑移','05-05':'位错环','05-06':'全刃型位错环',
  '05-07':'交滑移','05-08':'双交滑移','05-09':'攀移','05-10':'扩展位错与层错',
  '05-11':'Thompson 四面体',
  '06-01':'规则溶液 G–x','06-02':'匀晶','06-03':'共晶','06-04':'共析',
  '06-05':'包晶','06-06':'包析','06-07':'偏晶','06-08':'稳定化合物',
  '06-09':'Fe–C','06-10':'三元共晶','06-11':'能量地形','06-12':'G–T 与过冷度',
  '06-13':'混合熵','06-14':'自由能 → 共晶','06-15':'Ellingham 图','06-16':'p–T 相图',
  '07-01':'随机游走','07-02':'空位平衡','07-03':'Kröger–Vink 反应','07-04':'Kirkendall 漂移',
  '08-01':'小角晶界','08-02':'CSL 与 Σ','08-03':'烧结颈','08-04':'接触角',
  '09-01':'形核能垒','09-02':'成分过冷','09-03':'竞争生长',
  '10-01':'TTT 路径','10-02':'Bain 应变','10-03':'调幅分解 / 形核',
  '10-04':'Landau 序参量','10-05':'热处理路径',
  '11-01':'电负性与离子性','11-02':'离子半径比','11-03':'Born–Landé 晶格能',
  '11-04':'键刚度','11-05':'空位浓度','11-06':'Nernst 电势','11-07':'电极动力学',
  '11-08':'相分离','11-09':'界面能','11-10':'临界晶核','11-11':'扩散长度',
  '11-12':'离子电导','11-13':'溶质分配','11-14':'键价和','11-15':'d⁶ 晶场',
  '11-16':'容忍因子','11-17':'氧化锆电荷补偿','11-18':'金属氧化',
  '11-19':'Langmuir 吸附',
  '12-01':'弹塑性','12-02':'泊松比','12-03':'弹性各向异性','12-04':'Mohr 圆',
  '12-05':'Schmid 因子','12-06':'Hall–Petch 强化','12-07':'Griffith 起裂',
  '12-08':'断裂韧度','12-09':'Paris 裂纹扩展','12-10':'稳态蠕变',
  '12-11':'圆孔应力','12-12':'梁挠度','12-13':'Euler 屈曲','12-14':'圆轴扭转',
  '12-15':'复合材料模量','12-16':'热应力'
};
export function domainFor(route) {
  if(route?.type==='model')return DOMAINS.find(d=>d.models.includes(route.id))?.id||'structures';
  return {characterization:'diffraction',processing:'phases',strength:'mechanics',transport:'interfaces',structures:'structures',diffraction:'diffraction',workbench:'symmetry',atlas:'symmetry',molecules:'atoms'}[route?.id]||'structures';
}
export function domainForChapter(chapter) {
  return {'01':'atoms','02':'symmetry','03':'structures','04':'diffraction','05':'defects','06':'phases','07':'defects','08':'interfaces','09':'phases','10':'phases','11':'atoms','12':'mechanics'}[chapter]||'structures';
}
export function assertCatalogue(registry) {
  const expected=new Set(registry.models.map(m=>m.id));
  const ids=DOMAINS.flatMap(d=>d.models);
  if(ids.length!==expected.size||new Set(ids).size!==ids.length||ids.some(id=>!expected.has(id)))throw new Error('模型目录分组不完整。');
  const tools=new Set(registry.workspaces.map(w=>w.id));
  if(DOMAINS.some(d=>d.tools.some(id=>!tools.has(id))))throw new Error('工作区目录包含无效路由。');
}
