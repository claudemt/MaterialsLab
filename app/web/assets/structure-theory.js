
const e = text => String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p = text => '<p>'+text+'</p>';
const eq = tex => '<div class="s-equation">\\['+tex+'\\]</div>';
const f = n => Number(n.toPrecision(5)).toString();
const heading = text => '<h3>'+text+'</h3>';
const columns = (a,b) => '<div class="s-theory-grid"><div>'+a+'</div><div>'+b+'</div></div>';
function source(crystal) {
  return '<p class="s-ref">原型坐标与空间群：<a href="'+e(crystal.definition.sourceURL)+'" target="_blank" rel="noopener">AFLOW 晶体原型数据库</a>。当前采用 '+e(crystal.definition.cellDescription)+'；长度计算使用 m，界面以 nm 显示。<a href="docs/materials-crystal-structures.html" target="_blank" rel="noopener">完整推导与相关模型</a></p>';
}

export function structureDigest(state,crystal,{coord,selectedSite}={}) {
  let body='';
  if(state.mode==='lattice'){
    body=eq('\\mathbf r_{\\alpha\\mathbf n}=A(\\mathbf f_\\alpha+\\mathbf n)')+
      eq('V_c=|\\det A|,\\quad N_c=\\sum_jw_j')+
      eq('\\eta=\\frac{N_c\\,4\\pi R^3}{3V_c},\\quad R=\\frac{d_{\\min}}2')+
      p('\\(\\mathbf n\\in\\mathbb Z^3\\)；\\(\\eta\\) 限于等径硬球。')+
      (state.structure==='cscl'?p('CsCl：P 点阵，双原子基元。'):'');
  }else if(state.mode==='coordination'){
    body=eq('\\Delta\\mathbf f=\\mathbf f_\\beta-\\mathbf f_\\alpha+\\mathbf n')+
      eq('d^2=\\Delta\\mathbf f^{\\mathsf T}(A^{\\mathsf T}A)\\Delta\\mathbf f')+
      eq('\\mathrm{CN}_1='+coord.nearestCount+',\\qquad\\mathrm{CN}='+coord.count);
    if(state.structure==='hcp')body+=eq('d_\\perp=\\sqrt{a^2/3+c^2/4}')+eq('d_\\perp=a\\iff c/a=\\sqrt{8/3}');
    else if(state.structure==='wurtzite')body+=eq('d_\\parallel=uc,\\quad d_\\perp^2=a^2/3+c^2(u-1/2)^2')+eq('d_\\parallel=d_\\perp\\iff u=\\frac14+\\frac{a^2}{3c^2}');
    else if(coord.count===4)body+=eq('\\theta=\\arccos(-1/3)\\simeq109.47^\\circ');
    body+=p('CN₁：首个等距壳层；CN：所选邻域。');
  }else if(state.mode==='planes'){
    body=eq('B=2\\pi A^{-\\mathsf T},\\quad\\mathbf G_{hkl}=B(h,k,l)^{\\mathsf T}')+
      eq('\\mathbf G_{hkl}\\cdot\\mathbf r=2\\pi t')+
      eq('d_{hkl}=\\frac{2\\pi}{|\\mathbf G_{hkl}|}')+
      (crystal.definition.hexagonal?eq('d_{hkl}^{-2}=\\frac{4(h^2+hk+k^2)}{3a^2}+\\frac{l^2}{c^2}')+eq('(hkil):\\quad i=-h-k'):eq('d_{hkl}=a/\\sqrt{h^2+k^2+l^2}'))+
      p('一般晶格：\\([hkl]\\) 不一定垂直于 \\((hkl)\\)。');
  }else if(state.mode==='interstitials'){
    body=eq('r_{\\max}=\\min_j|\\mathbf r_s-\\mathbf r_j|-R')+
      (selectedSite?eq('r_{\\max}/R='+f(selectedSite.radiusRatio)):'')+
      (selectedSite?(state.structure==='bcc'?eq('\\rho_{\\rm tet}=\\sqrt{5/3}-1')+eq('\\rho_{\\rm oct}=2/\\sqrt3-1'):eq('\\rho_{\\rm tet}=\\sqrt{3/2}-1')+eq('\\rho_{\\rm oct}=\\sqrt2-1')):'')+
      p('\\(\\rho=r_{\\max}/R\\)。上列常数取理想宿主；不含松弛。');
  }else{
    body=eq('d_{\\rm layer}=\\sqrt{2/3}\\,a_\\triangle')+
      eq('\\mathrm{fcc}:\\quad ABCABC,\\quad d_{111}=a_c/\\sqrt3')+
      eq('\\mathrm{hcp}:\\quad ABAB,\\quad c/a=\\sqrt{8/3}')+
      eq('\\mathrm{CN}=12,\\qquad\\eta=\\frac{\\pi}{3\\sqrt2}')+p('等径密排球，理想轴比。');
  }
  return '<div class="s-digest">'+body+'</div><details class="s-full-theory"><summary>完整推导</summary>'+structureTheory(state,crystal,{coord,selectedSite})+'</details>';
}
export function structureTheory(state,crystal,{coord,selectedSite}={}) {
  const m=crystal.definition;
  let a='',b='';
  if(state.mode==='lattice'){
    a=heading('平移群与基元')+
      p('取晶格矩阵 \\(A=(\\mathbf a_1\\;\\mathbf a_2\\;\\mathbf a_3)\\)，列向量为三条基矢。基元原子 \\(\\alpha\\) 的分数坐标记作 \\(\\mathbf f_\\alpha\\)，元素种类是基元的一部分。无限晶体由整数平移生成：')+
      eq('\\mathbf r_{\\alpha\\mathbf n}=A(\\mathbf f_\\alpha+\\mathbf n),\\qquad\\mathbf n\\in\\mathbb Z^3.')+
      p('晶格点不是原子位置的同义词。晶格平移必须同时保留几何位置和元素标记。CsCl 的体心平移交换 Cs 与 Cl，故它属于简单立方 P 点阵；同种元素占据这两个位置才构成 bcc 点阵。')+
      p('体积由平行六面体的有向体积给出。将每个边界原子按相邻晶胞数分摊，与半开区域 \\([0,1)^3\\) 计数严格等价：')+
      eq('V_c=|\\mathbf a_1\\cdot(\\mathbf a_2\\times\\mathbf a_3)|,\\qquad N_c=\\sum_{j\\in\\mathrm{closed\\ cell}}w_j.')+
      p('角点、棱、面、内部的权重依次为 \\(1/8,1/4,1/2,1\\)。闭区间图形补全外表面，显示球数因此可大于晶胞有效原子数。');
    b=heading(m.name+'的晶胞')+
      p('当前晶胞有 '+crystal.basis.length+' 个基元位置，原胞有 '+m.primitiveAtoms+' 个原子。'+e(m.description))+
      (m.hexagonal?
        eq('A=\\begin{pmatrix}a&-a/2&0\\\\0&\\sqrt3\\,a/2&0\\\\0&0&c\\end{pmatrix},\\qquad V_c=\\frac{\\sqrt3}{2}a^2c.'):
        eq('A=aI,\\qquad V_c=a^3.'))+
      p('仅当所有原子以相同半径的不可重叠硬球表示时，令 \\(R=d_{\\min}/2\\) 可以定义最大等径球堆积因子。它不随本界面的示意球径滑块变化：')+
      eq('\\eta=\\frac{N_c(4\\pi R^3/3)}{V_c},\\qquad R=\\frac12\\min_{\\alpha,\\beta,\\mathbf n}^{\\prime}\\left|A(\\mathbf f_\\beta-\\mathbf f_\\alpha+\\mathbf n)\\right|.')+
      p('bcc、fcc、理想 hcp、金刚石分别得到 \\(\\sqrt3\\pi/8\\)、\\(\\pi/(3\\sqrt2)\\)、\\(\\pi/(3\\sqrt2)\\)、\\(\\sqrt3\\pi/16\\)。混合元素体系没有给定各类物理半径时，不报告一个无定义的“堆积率”。');
  }else if(state.mode==='coordination'){
    a=heading('距离由晶格度量决定')+
      p('选中心原子 \\(\\alpha\\)，将配体 \\(\\beta\\) 的所有周期像纳入。分数坐标差与实空间位移满足')+
      eq('\\Delta\\mathbf f=\\mathbf f_\\beta-\\mathbf f_\\alpha+\\mathbf n,\\qquad\\Delta\\mathbf r=A\\Delta\\mathbf f,\\qquad d^2=\\Delta\\mathbf f^{\\mathsf T}A^{\\mathsf T}A\\Delta\\mathbf f.')+
      p('固定元素组合后，将非零距离排序并合并相等距离，首个距离壳层的重数就是严格最近邻数。一般斜晶格不能通过把三个分数坐标分别折回 \\([-1/2,1/2]\\) 求最近像。')+
      p('用 \\(\\mathbf a_i\\cdot\\mathbf b_j=2\\pi\\delta_{ij}\\) 可给有限搜索以严格边界：')+
      eq('|\\Delta f_i|=\\frac{|\\mathbf b_i\\cdot\\Delta\\mathbf r|}{2\\pi}\\leq\\frac{|\\mathbf b_i|d_{\\max}}{2\\pi}.')+
      p('由这个界枚举平移整数，逐步增加 \\(d_{\\max}\\) 即可得到完整距离壳层。有限图像仅决定哪些键段可见，不能改变这个周期邻域的配位结果。');
    b=heading('等距壳层与参考配位')+
      p('当前中心为 '+e(coord.element)+'，配体为 '+e([].concat(coord.targetSpecies).join(' / '))+'。首壳有 '+coord.nearestCount+' 个原子，最近距离为 '+f(coord.distance*1e9)+' nm；参考配位邻域包含 '+coord.count+' 个原子。半径探针另外统计指定物种的累积邻居数。')+
      p('结构变形后，原本等距的配位邻居可以分成多个距离壳层。“参考配位邻域”按距离完整纳入壳层，直到达到理想原型的配位数；它不意味着这些邻居仍具有相同键长。')+
      (state.structure==='wurtzite'?
        p('纤锌矿的轴向一条键与倾斜三条键分别为')+
        eq('d_{\\parallel}=uc,\\qquad d_{\\mathrm{tilt}}=\\sqrt{a^2/3+c^2(u-1/2)^2}.')+
        p('令两者相等，展开平方后消去 \\(u^2c^2\\)，得到 \\(u=1/4+a^2/(3c^2)\\)。再取理想轴比 \\(c/a=\\sqrt{8/3}\\)，才有 \\(u=3/8\\)。'):
        state.structure==='hcp'?
          p('hcp 的六个同层邻居距离为 \\(a\\)，上下层各三个邻居的距离为')+
          eq('d_{\\perp}=\\sqrt{a^2/3+c^2/4}.')+
          p('令 \\(d_{\\perp}=a\\)，得到 \\(c/a=\\sqrt{8/3}\\)。偏离该值后，参考十二配位分成 \\(6+6\\) 两个壳层。'):
          coord.count===4?
            p('此四面体邻域的任意两条不同单位键矢满足 \\(\\hat{\\mathbf d}_i\\cdot\\hat{\\mathbf d}_j=-1/3\\)，因此键角为 \\(\\arccos(-1/3)\\approx109.47^\\circ\\)。四个邻居的凸包是正四面体。'):
          coord.count===6?
            p('此八面体邻域具有三对反平行键。非共线键互成 \\(90^\\circ\\)，配体顶点的凸包为正八面体；与六个点同处一平面的六角配位有不同三维几何。'):
          coord.count===8?
            p('此八配位邻域的八个顶点构成立方体。单位键矢可写为 \\((\\pm1,\\pm1,\\pm1)/\\sqrt3\\)，两个不同顶点间的点积为 \\(1/3,-1/3,-1\\)，故键角分为 \\(70.53^\\circ,109.47^\\circ,180^\\circ\\) 三类。'):
          coord.count===12?
            p('此十二配位邻域的顶点位于三个坐标面上，单位键矢由 \\((\\pm1,\\pm1,0)/\\sqrt2\\) 及其坐标轮换组成，凸包为立方八面体。相同配位数不意味着与 hcp 具有相同的局域顶点排布。'):
            p('当前中心的两个 B 配体位于相反方向，形成线形 B–O–B 邻域。这里计算的是指定元素组合的配位，而不是把所有元素的距离壳层混合。'))+
      p('萤石的 Ca 和 F 分别有 8、4 个异种配体。理想钙钛矿 A 位有 12 个 O，B 位有 6 个 O；本工作区的 O 位近邻定义为 2 个 B。改变中心原子即可切换所研究的局域几何。');
  }else if(state.mode==='planes'){
    a=heading('平面法向的推导')+
      p('晶面用分数坐标方程 \\(h f_1+k f_2+l f_3=t\\) 定义。由 \\(\\mathbf r=A\\mathbf f\\) 得 \\(\\mathbf f=A^{-1}\\mathbf r\\)，于是')+
      eq('(h,k,l)A^{-1}\\mathbf r=t,\\qquad\\mathbf G_{hkl}=2\\pi A^{-\\mathsf T}\\begin{pmatrix}h\\\\k\\\\l\\end{pmatrix},\\qquad\\mathbf G_{hkl}\\cdot\\mathbf r=2\\pi t.')+
      p('因此 \\(\\mathbf G_{hkl}\\) 是真实笛卡尔法向。相邻整数 \\(t\\) 对应的平行面之间沿单位法向的位移为 \\(d_{hkl}\\)，相减两平面方程得到')+
      eq('|\\mathbf G_{hkl}|d_{hkl}=2\\pi,\\qquad d_{hkl}=\\frac{2\\pi}{|\\mathbf G_{hkl}|}.')+
      p('一般非正交晶格中的 \\([hkl]\\) 晶向由实空间基矢构成，不能与 \\((hkl)\\) 晶面法向混为一谈。切片平移 \\(t\\) 只改变位置，未改变面间距。');
    b=heading('立方与六方的具体关系')+
      eq('d_{hkl}^{-2}=\\begin{cases}(h^2+k^2+l^2)/a^2,&\\text{立方},\\\\4(h^2+hk+k^2)/(3a^2)+l^2/c^2,&\\text{六方}.\\end{cases}')+
      p('六方平面使用 \\((hkil)\\) 四指数时，额外引入第三条基面轴 \\(\\mathbf a_{\\mathrm b3}=-\\mathbf a_1-\\mathbf a_2\\)，原晶格矩阵的第三列仍是 \\(\\mathbf c\\)。因此 \\(i=-(h+k)\\)。这与方向四指数转换不同：')+
      eq('[U\\,V\\,W]_3\\ \\longleftrightarrow\\ [\\,2U-V,\\ 2V-U,\\ -U-V,\\ 3W\\,]_4.')+
      p('方向四指数最后需约去公因子。晶面以整数族 \\(t\\in\\mathbb Z\\) 表示周期；界面连续滑块可放置同法向的任意截面，非整数位置并不声称必定穿过点阵面。')+
      p('令弹性散射波矢差等于 \\(\\mathbf G\\)，并使用 \\(|\\mathbf k|=2\\pi/\\lambda\\)，可进一步得到 \\(2d_{hkl}\\sin\\theta=\\lambda\\)。倒空间工作区继续把这条几何条件与基元结构因子联系起来。');
  }else if(state.mode==='interstitials'){
    a=heading('固定宿主下的最大空球')+
      p('宿主原子为半径 \\(R\\) 的等径硬球。给定间隙中心 \\(\\mathbf r_s\\)，它到第 \\(j\\) 个宿主原子中心的距离为 \\(d_j\\)。放入半径 \\(r\\) 的球且不使宿主移动，条件是每个 \\(r+R\\leq d_j\\)，所以')+
      eq('r_{\\max}=\\min_j d_j-R,\\qquad\\frac{r_{\\max}}R=\\frac{\\min_j d_j}{R}-1.')+
      p('这里的最小值仍需遍历无限周期像。当前滑块改变填隙球的几何半径，既不改变宿主晶格，也不暗含离子迁移、结构松弛或稳定相变化。')+
      p('正四面体的边长为 \\(2R\\)，中心至顶点距离为 \\(\\sqrt6(2R)/4\\)；正八面体的对边几何给中心距 \\(\\sqrt2R\\)。由此得到')+
      eq('\\left(\\frac rR\\right)_{\\mathrm{tet}}=\\sqrt{3/2}-1,\\qquad\\left(\\frac rR\\right)_{\\mathrm{oct}}=\\sqrt2-1.')+
      p('立方空隙对应 \\(r/R=\\sqrt3-1\\)。这些是指定几何下的接触阈值，单独不足以预测实际晶体的稳定配位。');
    b=heading('位置计数与畸变')+
      p('以宿主原子数计，fcc 与理想 hcp 每个宿主原子对应 2 个四面体、1 个八面体间隙。fcc 常规晶胞含 4 原子，因而有 8、4 个间隙；hcp 两原子原胞含 4、2 个。')+
      p('bcc 的常规晶胞有 12 个四面体型位置、6 个八面体型位置。后者不是正八面体：最近的 2 个宿主中心距为 \\(a/2\\)，其余 4 个为 \\(a/\\sqrt2\\)。宿主接触半径为 \\(R=\\sqrt3a/4\\)，因此')+
      eq('\\left(\\frac{r_{\\max}}R\\right)_{\\mathrm{bcc,oct}}=\\frac{2}{\\sqrt3}-1\\approx0.1547,\\qquad\\left(\\frac{r_{\\max}}R\\right)_{\\mathrm{bcc,tet}}=\\sqrt{5/3}-1\\approx0.2910.')+
      (selectedSite?p('当前代表位置为 \\(('+selectedSite.p.map(f).join(',')+')\\)，第一等距壳层含 '+selectedSite.nearestCount+' 个宿主原子，计算出的 \\(r_{\\max}/R='+f(selectedSite.radiusRatio)+'\\)。选择“完整局域空隙”后，边界外的周期邻居也会显示。'):'')+
      p('几何孔径大的位置未必具有更低的溶质形成自由能。判断真实间隙原子的占位，还需弹性畸变、键合、化学势及温度等信息。');
  }else{
    a=heading('从三角层到三维密排')+
      p('设层内最近邻距为 \\(a_{\\triangle}\\)。第二层原子处在第一层等边三角形中心上方，三角形中心到顶点的水平距离是 \\(a_{\\triangle}/\\sqrt3\\)。相邻层原子保持接触时，层距满足')+
      eq('d_{\\mathrm{layer}}^2+\\frac{a_{\\triangle}^2}{3}=a_{\\triangle}^2,\\qquad d_{\\mathrm{layer}}=\\sqrt{\\frac23}\\,a_{\\triangle}.')+
      p('第三层可以回到第一层的位置 A，形成 ABAB；也可以选未占据的另一组间隙 C，形成 ABCABC。它们具有相同的理想十二配位和等径球堆积因子，但平移周期及长程对称性不同。');
    b=heading('两种坐标系中的层序')+
      p('hcp 的两个基元高度为 \\(0,c/2\\)，故层距为 \\(c/2\\)。代入上式便有 \\(c/a=\\sqrt{8/3}\\)。fcc 使用常规立方晶格常数 \\(a_c\\)，层内最近距是 \\(a_c/\\sqrt2\\)，所以')+
      eq('d_{111}=\\frac{a_c}{\\sqrt3}=\\sqrt{\\frac23}\\frac{a_c}{\\sqrt2}.')+
      p('fcc 中原子所在层的整数序号为 \\(f_1+f_2+f_3\\)，对 3 取余区分 A、B、C；hcp 的层序号为 \\(2f_3\\)，对 2 取余区分 A、B。画面颜色直接取自这些分数坐标，未把原子移动到人为的示意层上。')+
      p('堆垛错误会改变局域连接与衍射，并与层错能、部分位错和相变途径有关；不能将两种堆垛的区别概括为“只改变层错能”。');
  }
  return columns(a,b)+source(crystal);
}
