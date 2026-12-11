
const model=(id,label)=>({route:{type:'model',id},label});
const tool=(id,label,state)=>({route:{type:'tool',id},label,...(state?{state}:{})});
const path=(id,domain,title,steps)=>({id,domain,title,steps});
export const EXPERIMENT_PATHS=[
 path('orbitals','atoms','轨道与构型',[model('01-01','Bohr'),model('01-02','轨道'),model('01-03','杂化'),model('01-04','构型')]),
 path('bonding','atoms','成键与刚度',[model('01-10','原子势'),model('11-04','刚度'),model('01-05','金属键'),model('01-06','离子键'),model('01-07','共价键'),model('01-08','氢键'),model('11-01','离子性'),model('11-03','晶格能')]),
 path('bands','atoms','电子态与响应',[model('01-11','轨道耦合'),model('01-12','电子填充'),model('01-09','能带'),model('01-13','吸收边'),model('11-15','晶场')]),
 path('group-action','symmetry','对称与表示',[tool('molecules','分子'),model('02-02','矩阵'),model('02-03','4mm'),model('02-20','群乘法'),tool('atlas','点群表示')]),
 path('lattices-2d','symmetry','平移与周期性',[model('02-01','平移'),model('02-05','镶嵌'),model('02-07','旋转限制'),model('02-08','二维晶系'),model('02-09','Bravais')]),
 path('plane-groups','symmetry','平面群与基元',[model('02-06','点群'),model('02-11','滑移'),model('02-19','平面群'),model('02-04','石墨烯')]),
 path('crystal-groups','symmetry','晶系与空间群',[model('02-12','晶胞形变'),model('02-13','七晶系'),model('02-14','中心化'),model('02-15','Bravais'),tool('workbench','空间群')]),
 path('crystal-planes','structures','晶向、晶面与投影',[model('03-11','三指数'),model('03-14','四指数'),model('02-17','面间距'),model('02-18','极射赤面')]),
 path('packing','structures','结构与局域配位',[tool('structures','晶胞与配位',{structure:'fcc',mode:'coordination'}),model('03-12','接触几何'),model('11-02','半径比'),model('03-10','钙钛矿'),model('11-16','容忍因子'),model('11-14','键价和')]),
 path('disorder','structures','有序与无序',[model('03-15','晶态'),model('03-13','RDF'),tool('characterization','原子对',{view:'pairs'})]),
 path('fourier','diffraction','Fourier 与周期性',[model('04-01','拍频'),model('04-02','一维变换'),model('04-03','二维倒易')]),
 path('crystal-diffraction','diffraction','从晶体到衍射',[tool('structures','结构'),model('04-04','倒易点阵'),model('04-05','Bragg'),tool('diffraction','相位与消光',{presentation:'phase'}),model('04-06','粉末'),model('04-09','线宽'),model('04-10','原位')]),
 path('glide','defects','位错与滑移',[model('05-01','Burgers'),model('05-02','刃型'),model('05-03','螺型'),model('05-04','混合')]),
 path('dislocation-motion','defects','位错运动与反应',[model('05-05','位错环'),model('05-06','刃型环'),model('05-07','交滑移'),model('05-08','双交滑移'),model('05-09','攀移'),model('05-10','扩展位错'),model('05-11','Thompson')]),
 path('diffusion','defects','缺陷与扩散',[model('07-01','随机游走'),model('07-02','空位平衡'),model('11-05','空位浓度'),model('11-11','扩散长度'),model('07-04','Kirkendall'),model('07-03','缺陷反应')]),
 path('free-energy','phases','自由能与相平衡',[model('06-13','混合熵'),model('06-01','G–x'),model('06-14','共切线'),model('11-08','相分离')]),
 path('phase-diagrams','phases','二元相图',[model('06-02','匀晶'),model('06-03','共晶'),model('06-04','共析'),model('06-05','包晶'),model('06-06','包析'),model('06-07','偏晶'),model('06-08','化合物')]),
 path('thermal-path','phases','相图与热处理',[model('06-09','Fe–C'),model('10-01','TTT'),model('10-05','热处理'),model('06-10','三元组成')]),
 path('nucleation','phases','形核与生长',[model('06-12','过冷度'),model('09-01','形核能垒'),model('11-10','临界晶核'),model('09-02','成分过冷'),model('11-13','溶质分配'),model('09-03','竞争生长')]),
 path('order-parameter','phases','能量地形与相变',[model('06-11','能量地形'),model('10-04','Landau'),model('10-03','调幅分解'),model('10-02','Bain 应变')]),
 path('stability','phases','温压与化学稳定性',[model('06-16','p–T'),model('06-15','Ellingham'),model('11-18','氧化平衡')]),
 path('interfaces','interfaces','界面与物质输运',[model('08-01','小角晶界'),model('08-02','CSL'),model('11-09','界面能'),model('08-04','润湿'),model('08-03','烧结'),model('11-19','吸附')]),
 path('electrochemistry','interfaces','电势与电流',[model('11-06','Nernst'),model('11-07','电极动力学'),model('11-12','离子电导'),model('11-17','电荷补偿')]),
 path('elasticity','mechanics','应力与弹性响应',[model('12-01','弹塑性'),model('12-02','泊松比'),model('12-03','各向异性'),model('12-04','Mohr'),model('12-15','复合材料'),model('12-16','热应力')]),
 path('strength','mechanics','塑性与强化',[model('12-05','Schmid'),model('12-06','Hall–Petch'),model('12-10','蠕变')]),
 path('fracture','mechanics','裂纹与寿命',[model('12-07','Griffith'),model('12-08','韧度'),model('12-09','Paris')]),
 path('structural-response','mechanics','构件几何与响应',[model('12-11','圆孔'),model('12-12','弯曲'),model('12-13','屈曲'),model('12-14','扭转')])
];
export const MATERIAL_STUDIES=[
 {id:'characterization',title:'结构与表征',label:'表征'},
 {id:'processing',title:'加工与组织',label:'加工'},
 {id:'strength',title:'组织与强度',label:'力学'},
 {id:'transport',title:'功能与输运',label:'输运'}
];
export const INTEGRATED_PATHS=[path('materials','structures','材料科学',MATERIAL_STUDIES.map(s=>tool(s.id,s.label)))];
export const sameRoute=(a,b)=>a?.type===b?.type&&a?.id===b?.id;
const preferred={structures:'crystal-diffraction',diffraction:'crystal-diffraction',molecules:'group-action',atlas:'group-action',workbench:'crystal-groups'};
export function experimentFor(route,preferredID){
 const matching=[...INTEGRATED_PATHS,...EXPERIMENT_PATHS].filter(path=>path.steps.some(step=>sameRoute(step.route,route)));
 return matching.find(path=>path.id===preferredID)||matching.find(path=>path.id===preferred[route?.id])||matching[0]||null;
}


const foundation=(id,title,relation,step=0)=>({id,title,relation,step});
export const STUDY_FOUNDATIONS={
 processing:{
  path:[foundation('thermal-path','热处理','热历程与具体相变路径'),foundation('free-energy','自由能','平衡相由自由能决定'),foundation('diffusion','扩散','迁移速率的统计起源')],
  microstructure:[foundation('nucleation','形核','界面代价与体自由能竞争',1),foundation('phase-diagrams','相图','守恒约束的相组成'),foundation('order-parameter','相分离','守恒场与非守恒转变量的区别',2)],
  fraction:[foundation('nucleation','生长','长大与溶质分配的边界条件',3),foundation('thermal-path','TTT','转变时间与热历程',1),foundation('free-energy','相平衡','转变量不能替代相平衡组成',1)],
  growth:[foundation('nucleation','过冷','自由能驱动力与迁移势垒'),foundation('diffusion','迁移','热激活扩散与生长速率',3),foundation('interfaces','界面','界面结构与能量')],
  grains:[foundation('interfaces','晶界','晶界能与曲率驱动'),foundation('strength','强化','晶粒尺度进入 Hall–Petch 关系',1),foundation('diffusion','扩散','晶界迁移的热激活来源',3)]
 },
 strength:{
  grains:[foundation('interfaces','晶界','取向失配与晶界结构'),foundation('glide','滑移','位错的几何与运动'),foundation('packing','配位','原子结构和局域邻域')],
  curve:[foundation('elasticity','本构','弹塑性分解与卸载'),foundation('strength','强化','晶粒尺度与屈服阈值',1),foundation('bonding','刚度','键势曲率到弹性响应',1)],
  mechanisms:[foundation('glide','位错','Burgers 矢量与滑移'),foundation('dislocation-motion','反应','位错增殖、攀移与反应'),foundation('strength','蠕变','时间与温度控制的塑性',2)],
  tolerance:[foundation('fracture','起裂','能量释放率与裂纹阈值'),foundation('fracture','疲劳','循环载荷下的裂纹增长',2),foundation('structural-response','应力集中','构件几何改变局部应力')]
 },
 transport:{
  conductivity:[foundation('diffusion','空位','形成自由能约束缺陷浓度',1),foundation('diffusion','迁移','随机跳跃产生扩散'),foundation('electrochemistry','电荷补偿','受主浓度与氧位空位比例',3)],
  potential:[foundation('electrochemistry','平衡电势','电化学势差的平衡参考'),foundation('electrochemistry','界面动力学','电势降分配到两界面与体相',1),foundation('interfaces','界面','界面结构与反应边界')],
  current:[foundation('electrochemistry','反应速率','界面过电势与电流的非线性关系',1),foundation('electrochemistry','体相电导','载流子浓度和迁移率决定欧姆降',2),foundation('stability','化学环境','稳定性与氧分压',2)],
  impedance:[foundation('electrochemistry','微分电阻','给定偏置点的局部响应',1),foundation('electrochemistry','电导','体相电阻与几何尺度',2),foundation('interfaces','界面占位','吸附覆盖率的独立动力学假设',5)]
 },
 characterization:{
  spectrum:[foundation('crystal-diffraction','粉末','单胞结构因子与取向平均',4),foundation('crystal-diffraction','线宽','相干尺寸与峰宽',5),foundation('fourier','Fourier','有限实空间尺度和倒空间宽度',1)],
  crystal:[foundation('packing','晶胞','基元、堆垛、间隙与周期配位'),foundation('crystal-groups','空间群','晶胞度量与平移对称',4),foundation('group-action','点群','操作、表示与选择定则',4)],
  pairs:[foundation('packing','配位','壳层计数与局域距离'),foundation('disorder','RDF','距离分布的归一化和结构有序度',1),foundation('bonding','键势','键距与相互作用能')],
  components:[foundation('crystal-diffraction','相干求和','基元相位决定消光',3),foundation('disorder','无序','位移统计与结构相关性'),foundation('fourier','Fourier','相关函数与散射的联系',1)]
 }
};
export function studyFoundations(studyID,viewID){
 const views=STUDY_FOUNDATIONS[studyID];if(!views)return [];
 const links=views[viewID]||Object.values(views)[0];
 return links.map(link=>{const p=EXPERIMENT_PATHS.find(p=>p.id===link.id),s=p?.steps[link.step];if(!s)throw new Error('关联原理缺少规范入口。');return {id:link.id+':'+link.step,title:link.title,route:{...s.route},...(s.state?{state:structuredClone(s.state)}:{}),series:p.id,relation:link.relation};});
}
export function assertExperiments(registry){
 const modelIDs=EXPERIMENT_PATHS.flatMap(path=>path.steps.filter(step=>step.route.type==='model').map(step=>step.route.id));
 const models=new Set(registry.models.map(model=>model.id)),tools=new Set(registry.workspaces.map(tool=>tool.id));
 if(modelIDs.length!==models.size||new Set(modelIDs).size!==models.size||modelIDs.some(id=>!models.has(id)))throw new Error('实验路径模型覆盖不完整。');
 if([...EXPERIMENT_PATHS,...INTEGRATED_PATHS].some(path=>path.steps.some(step=>step.route.type==='tool'&&!tools.has(step.route.id))))throw new Error('实验路径引用了无效工作区。');
 for(const [study,views] of Object.entries(STUDY_FOUNDATIONS))for(const view of Object.keys(views))studyFoundations(study,view);
}
