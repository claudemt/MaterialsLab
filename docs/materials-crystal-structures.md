<!--meta:title=晶体结构与局域几何-->
<!--meta:group=材料科学-->
<!--meta:desc=从周期晶格、基元和距离度量出发，计算配位、密堆、间隙、晶面与衍射选择定则。-->

# 晶体结构与局域几何

[结构工作区](../app/web/structures.html)将晶胞、配位、晶面和间隙放在同一个坐标模型中。结构的自由参数是晶格尺度、六方轴比以及纤锌矿内部位移；屏幕上的示意球径只改变遮挡与辨识度，不改变原子位置、距离、配位壳层或材料相稳定性。这里给出各项读数的数学定义及其与十种结构原型的关系。

## 周期结构与距离

取三条线性无关的平移基矢 \(\mathbf a_1,\mathbf a_2,\mathbf a_3\)，以米为长度单位。记矩阵 \(A=(\mathbf a_1\ \mathbf a_2\ \mathbf a_3)\) 的列为基矢，晶胞内第 \(\alpha\) 个原子的分数坐标为 \(\mathbf u_\alpha\in[0,1)^3\)，元素种类为 \(s_\alpha\)。周期结构由全部位置与元素标签共同定义：

\[
\mathbf r_{\mathbf n\alpha}=A(\mathbf n+\mathbf u_\alpha),
\qquad \mathbf n\in\mathbb Z^3.
\]

只有同时保持位置与元素标签的平移，才属于晶体的平移群。常规晶胞可以包含多个点阵格点；原胞只包含一个点阵格点，但可以含有多个基元原子。因此“胞内有两个原子”和“体心点阵”不是同一判断。

在一般斜晶格中，分数坐标差的欧氏长度没有物理意义。对第 \(\alpha\) 个原子与第 \(\mathbf n\) 个晶胞中的第 \(\beta\) 个原子，先组成无量纲差矢，再用度量矩阵 \(g=A^{\mathsf T}A\) 计算距离：

\[
\begin{aligned}
\boldsymbol\delta_{\alpha\beta\mathbf n}
&=\mathbf n+\mathbf u_\beta-\mathbf u_\alpha,\\
\Delta\mathbf r_{\alpha\beta\mathbf n}
&=A\boldsymbol\delta_{\alpha\beta\mathbf n},\\
d_{\alpha\beta\mathbf n}^{2}
&=\boldsymbol\delta_{\alpha\beta\mathbf n}^{\mathsf T}
 g\boldsymbol\delta_{\alpha\beta\mathbf n}
 =\sum_{i,j=1}^{3}\delta_i\delta_j\,\mathbf a_i\cdot\mathbf a_j.
\end{aligned}
\]

固定中心元素与被统计的邻居元素后，把所有非零距离从小到大排列，相等的距离组成一个壳层。第一壳层的原子数是严格最近邻配位数。对于有意改变轴比或内部坐标的结构，原来简并的近邻距离可能分裂；这时“第一等距壳层”与“沿原型连续延伸的局域配位环境”必须分别报告。改变显示晶胞数则不改变任何体相壳层。

周期邻接不能只检查有限画布中已经出现的原子，也不能对分数坐标逐分量取最近整数后就断言得到了最近像。一般斜晶格的最短平移可能需要大于一的整数分量。由对偶基矢 \(\mathbf a_i\cdot\mathbf b_j=2\pi\delta_{ij}\) 得

\[
\delta_i=\frac{\mathbf b_i\cdot\Delta\mathbf r}{2\pi},
\qquad
\lvert\Delta\mathbf r\rvert\le R
\quad\Longrightarrow\quad
\lvert\delta_i\rvert\le\frac{R\lvert\mathbf b_i\rvert}{2\pi}.
\]

这个界为半径 \(R\) 内的全部整数平移提供完备的有限搜索域。先穷尽该域，再按真实距离分壳层，就能区分边界上未显示的邻居与真正的几何变化。可见键线只连接画布中实际出现的两个端点；周期像用于体相计数，不应被画成横跨整个超晶胞的长键。

晶胞计数也应与画出的球数分开。闭区间显示会同时画出相对两面的边界原子，落在一、二、三张外边界面上的点分别按 \(1/2,1/4,1/8\) 计数；内部点权重为一。半开区间 \([0,1)^3\) 则直接保留每个基元一次。复制 \(N_1N_2N_3\) 个晶胞后，计数始终是基元原子数乘 \(N_1N_2N_3\)。

## 结构与配位

把上述定义用于立方常规胞，先记面心平移集合

\[
\mathcal F=\left\{
(0,0,0),\ (0,1/2,1/2),\ (1/2,0,1/2),\ (1/2,1/2,0)
\right\}.
\]

其余分数坐标均按整数平移取等价位置。下表中的 \(a\) 是立方棱长，六方结构中则是基面平移长度；“晶胞内容”对应工作区实际采用的平行六面体，不对应六棱柱示意图。

| 原型 | 晶胞内容与位置 | Bravais 点阵 | 第一近邻关系 |
|---|---|---|---|
| bcc | 同种原子在 \((0,0,0)\)、\((1/2,1/2,1/2)\)；2 原子 | 立方 I | 8 个，距离 \(\sqrt3a/2\) |
| fcc | 同种原子在 \(\mathcal F\)；4 原子 | 立方 F | 12 个，距离 \(a/\sqrt2\) |
| hcp | \((0,0,0)\)、\((2/3,1/3,1/2)\)；2 原子 | 六方 P | 理想轴比时 12 个，距离 \(a\) |
| NaCl | Cl 在 \(\mathcal F\)，Na 在 \(\mathcal F+(1/2,0,0)\)；4 化学式单位 | 立方 F | Na–Cl 为 6:6，距离 \(a/2\) |
| CsCl | Cl 在原点，Cs 在 \((1/2,1/2,1/2)\)；1 化学式单位 | 立方 P | Cs–Cl 为 8:8，距离 \(\sqrt3a/2\) |
| 金刚石 | C 在 \(\mathcal F\) 与 \(\mathcal F+(1/4,1/4,1/4)\)；8 原子 | 立方 F | 4 个，距离 \(\sqrt3a/4\) |
| 闪锌矿 | Zn、S 分别在上述两套子晶格；4 化学式单位 | 立方 F | Zn–S 为 4:4，距离 \(\sqrt3a/4\) |
| 纤锌矿 | Zn 在 hcp 的两点，S 在其上沿 \(c\) 平移 \(u\)；2 化学式单位 | 六方 P | 理想值时 Zn–S 为 4:4 |
| 萤石 | Ca 在 \(\mathcal F\)，F 的三坐标独立取 \(1/4\) 或 \(3/4\)；4 化学式单位 | 立方 F | Ca–F 为 8:4，距离 \(\sqrt3a/4\) |
| 立方钙钛矿 | A 在角点，B 在体心，O 在三个独立面心；1 化学式单位 | 立方 P | A–O 为 12:4，B–O 为 6:2 |

bcc 的八个邻居相对中心位于 \((\pm a/2,\pm a/2,\pm a/2)\)，三个符号独立，故有 \(2^3=8\) 个，且每条距离的平方为 \(3a^2/4\)。fcc 的近邻位移是 \((0,\pm a/2,\pm a/2)\) 的三个坐标位置排列，共 \(3\times4=12\) 个，距离平方为 \(a^2/2\)。这两种计数都来自周期结构，单个画面边角上显示的键数并不完整。

金刚石四个近邻向量可以写成

\[
\frac a4(1,1,1),\quad
\frac a4(1,-1,-1),\quad
\frac a4(-1,1,-1),\quad
\frac a4(-1,-1,1).
\]

任意两向量的点积为 \(-a^2/16\)，模平方为 \(3a^2/16\)，因而键角满足 \(\cos\theta=-1/3\)，即 \(\theta\approx109.47^\circ\)。更换其中一个子晶格的元素得到闪锌矿的化学有序网络，但不会保留金刚石全部空间群操作。相应理想原型的空间群分别为 \(Fd\overline3m\)（227）和 \(F\overline43m\)（216）；坐标的原点平移可以改变表面写法而不改变结构。[AFLOW 金刚石](https://aflow.org/p/A_cF8_227_a-001/)与[闪锌矿原型](https://www.aflow.org/prototype-encyclopedia/AB_cF8_216_a_c-001/)提供晶体学数据。

CsCl 与 bcc 的球心位置看似相同，但体心平移会交换 Cs 与 Cl，所以不属于 CsCl 的平移群。其 Bravais 点阵为简单立方，空间群为 \(Pm\overline3m\)（221）。同样，hcp 是六方点阵加两原子基元，不能作为第十五种 Bravais 点阵。[CsCl](https://aflow.org/p/QM6B/)和[hcp](https://www.aflow.org/prototype-encyclopedia/A_hP2_194_c-001/)的原型数据分别给出这两个分类。

对多组分晶体，配位数必须同时指明中心与邻居种类。萤石每胞有 4 个 Ca 和 8 个 F，Ca–F 键的双向计数为 \(4\times8=8\times4=32\)。立方钙钛矿每个 O 的两个最近 B 邻居距离为 \(a/2\)，四个 A 邻居距离为 \(a/\sqrt2\)；每个 A 的 12 个 O 邻居与每个 B 的 6 个 O 邻居属于不同壳层。面心氧的位置因此同时决定了共顶点 \(\mathrm{BO_6}\) 八面体与 A 位的局域环境。[萤石](https://aflow.org/prototype-encyclopedia/AB2_cF12_225_a_c-001/)和[理想立方钙钛矿](https://www.aflow.org/p/AB3C_cP5_221_a_c_b-001/)的数据用于核对晶胞内容；实际材料的倾转、偏心、缺陷和相稳定性需要额外模型。

## 六方几何与堆垛

六方原胞取

\[
\mathbf a_1=(a,0,0),\qquad
\mathbf a_2=(-a/2,\sqrt3a/2,0),\qquad
\mathbf a_3=(0,0,c).
\]

因而 \(g_{12}=-a^2/2\)，基元间横向位移 \((2/3)\mathbf a_1+(1/3)\mathbf a_2\) 的模平方为 \(a^2/3\)。hcp 的同层六个近邻距离为 \(a\)，上下层各三个邻居的距离为

\[
d_\perp=\sqrt{\frac{a^2}{3}+\frac{c^2}{4}}.
\]

令同层与异层距离相等，得到

\[
a^2=\frac{a^2}{3}+\frac{c^2}{4}
\quad\Longrightarrow\quad
\frac ca=\sqrt{\frac83}.
\]

在该轴比下，12 个邻居组成同一距离壳层。轴比稍增大时，同层六个邻居更近；稍减小时，异层六个邻居更近。原来的 12 邻居环境可连续跟踪，但不能把分裂的两组距离合并称作同一个等距壳层。

fcc 沿 \([111]\) 的密排层间距为 \(a/\sqrt3\)，层位依次为 ABCABC；hcp 沿 \(c\) 方向的层距为 \(c/2\)，层位依次为 ABAB。在同一三角层的两类空隙中选择下一层位置，产生不同的第三层配准。两者在理想硬球模型中的第一邻居数和体积分数相同，但整体平移对称性、远邻壳层与衍射结构因子不同。真实材料的堆垛层错能还依赖电子结构、化学成分和温度，不能从几何层序单独计算。

纤锌矿增加了沿 \(c\) 的内部相对位移 \(u\)。以 Zn 在原点为中心，一条 S 键平行 \(c\)，另外三条键的横向长度为 \(a/\sqrt3\)，轴向差为 \((u-1/2)c\)，故

\[
\begin{aligned}
d_\parallel&=uc,\\
d_\mathrm{tilt}^{2}&=\frac{a^2}{3}+c^2(u-1/2)^2,\\
d_\parallel^{2}=d_\mathrm{tilt}^{2}
&\quad\Longleftrightarrow\quad
u=\frac14+\frac{a^2}{3c^2}.
\end{aligned}
\]

代入理想轴比可得 \(u=3/8\) 和四条共同键长 \(d=\sqrt{3/8}\,a\)。只满足等键长条件还不能保证所有键角均为正四面体角；轴比与内部位移同时取理想值才得到正四面体。改变 \(u\) 后，一条轴向键与三条倾斜键通常分成两个壳层。[AFLOW 纤锌矿原型](https://www.aflow.org/prototype-encyclopedia/AB_hP4_186_b_b-001/)包含独立的轴比与内部位置参数；工作区的几何控制不预设材料对这些变形的能量响应。

## 硬球与间隙

堆积因子需要明确球模型。对单元素原型，设所有刚性球等大，以全体周期近邻距离的最小值 \(d_{\min}\) 决定最大不重叠半径 \(R=d_{\min}/2\)。每胞含 \(N\) 个原子、体积为 \(V\)，则

\[
\eta=\frac{N(4\pi R^3/3)}V.
\]

代入上面的距离与计数，得到

\[
\begin{aligned}
\eta_\mathrm{bcc}&=\frac{\sqrt3\pi}{8}\approx0.68017,\\
\eta_\mathrm{fcc}=\eta_\mathrm{hcp,ideal}
&=\frac{\pi}{3\sqrt2}\approx0.74048,\\
\eta_\mathrm{diamond}&=\frac{\sqrt3\pi}{16}\approx0.34009.
\end{aligned}
\]

这些是接触硬球的几何体积分数。NaCl、CsCl、ZnS、萤石和钙钛矿若没有指定每种离子的有效半径，就没有唯一的球体积占比。调小绘图球半径也不意味着材料的真实密度下降。

对一个已固定的宿主晶格，在候选间隙中心 \(\mathbf r_0\) 放入半径 \(r\) 的球。若所有宿主球半径均为 \(R\)，最大无重叠半径由最紧的接触约束给出：

\[
r_{\max}=\min_{\mathbf n,\alpha}
\lvert\mathbf r_0-\mathbf r_{\mathbf n\alpha}\rvert-R,
\qquad 0\le r\le r_{\max}.
\]

对于边长 \(2R\) 的正四面体、正八面体和立方体，其中心到顶点距离分别为 \(\sqrt6R/2\)、\(\sqrt2R\)、\(\sqrt3R\)。减去宿主球半径，得到下表。这是固定、相互接触的宿主球围成的空隙能容纳的最大尺寸。

| 正多面体空隙 | 顶点数 | 固定空隙的 \(r_{\max}/R\) |
|---|---|---|
| 四面体 | 4 | \(\sqrt{3/2}-1\approx0.22474\) |
| 八面体 | 6 | \(\sqrt2-1\approx0.41421\) |
| 立方体 | 8 | \(\sqrt3-1\approx0.73205\) |

若换一个问题，要求中心阳离子始终与全部配体球相切，同时允许配体间距随中心球增大，就有“配体不能互相穿透”的几何下限 \(r/R\ge r_{\mathrm{crit}}/R\)。数值与上表相同，不等号却对应不同的约束条件。把这些下限拼成配位“稳定区间”是半径比经验规则；它不计算自由能、极化、方向性成键或晶格弛豫，不能唯一预测 NaCl、CsCl 等结构的稳定性。

fcc 常规晶胞中有 8 个四面体位点（每个分数坐标独立取 \(1/4\) 或 \(3/4\)）和 4 个八面体位点。八面体位置可取胞心及三个独立棱心，即 \((1/2,1/2,1/2)\)、\((1/2,0,0)\)、\((0,1/2,0)\)、\((0,0,1/2)\)。hcp 的两原子原胞含 4 个四面体位点和 2 个八面体位点。因此两种密堆结构相同的是每个宿主原子对应两个四面体位点和一个八面体位点，而不是任意选取晶胞后得到相同数目。

bcc 的间隙不能套用正多面体结果。以棱心 \((1/2,0,0)\) 为例，两个最近宿主距离为 \(a/2\)，另外四个围成压扁八面体的宿主距离为 \(a/\sqrt2\)。用 \(R=\sqrt3a/4\) 得

\[
\frac{r_{\max,\mathrm{oct}}}{R}
=\frac{a/2-\sqrt3a/4}{\sqrt3a/4}
=\frac{2}{\sqrt3}-1\approx0.15470.
\]

bcc 四面体位点可取 \((1/2,1/4,0)\)，四个最近宿主距离均为 \(\sqrt5a/4\)，所以

\[
\frac{r_{\max,\mathrm{tet}}}{R}
=\sqrt{\frac53}-1\approx0.29099.
\]

每个 bcc 常规胞有 6 个八面体位点、12 个四面体位点。八面体位点的“六个围邻”分为 2+4 两个等距壳层；几何球形空隙较小，不排除特定间隙原子因化学成键和各向异性弛豫而偏好该位点。仅凭上述半径不能确定占位能。

## 晶面与衍射

晶面是实空间中的等相位面。令整数指标为 \((hkl)\)，则分数坐标满足

\[
hu_1+ku_2+lu_3=m,
\qquad m\in\mathbb Z.
\]

将 \(\mathbf r=A\mathbf u\) 代入，并要求倒基矢满足对偶关系，得到

\[
\begin{aligned}
\mathbf b_1&=2\pi\frac{\mathbf a_2\times\mathbf a_3}
{\mathbf a_1\cdot(\mathbf a_2\times\mathbf a_3)},\\
\mathbf G_{hkl}&=h\mathbf b_1+k\mathbf b_2+l\mathbf b_3,\\
\mathbf G_{hkl}\cdot\mathbf r&=2\pi m,
\qquad d_{hkl}=\frac{2\pi}{\lvert\mathbf G_{hkl}\rvert}.
\end{aligned}
\]

另两个倒基矢按循环置换得到。分母使用带符号的三重积，因而交换基矢顺序后仍满足对偶关系。晶面法向一般不是笛卡尔向量 \((h,k,l)\)，后者仅在正交等长的立方坐标中与法向平行。六方基矢代入同一公式给出

\[
\frac1{d_{hkl}^{2}}
=\frac{4(h^2+hk+k^2)}{3a^2}+\frac{l^2}{c^2}.
\]

六方四指数晶面写作 \((hkil)\)，其中 \(i=-h-k\)。方向指数的转换不同，因为第三条基面轴满足 \(\mathbf a_3^{\rm basal}=-\mathbf a_1-\mathbf a_2\)。将三指数方向 \([UVW]\) 改写成四轴线性组合，可取

\[
[uvtw]=[2U-V,\ 2V-U,\ -U-V,\ 3W],
\]

再约去公因数。反向转换为 \([UVW]=[u-t,v-t,w]\)，同样允许整体约分。不能把晶面的 \(i=-h-k\) 直接当作方向的转换公式。[IUCr 的 Miller 指数定义](https://dictionary.iucr.org/Miller_indices)与[倒易点阵定义](https://dictionary.iucr.org/Reciprocal_lattice)给出两种对象的区别；这里的倒基矢含 \(2\pi\)。

在运动学、弹性散射模型下，波矢转移满足 \(\mathbf q=\mathbf G_{hkl}\) 时，晶胞内各散射体的复振幅相干相加：

\[
F_{hkl}=\sum_\alpha f_\alpha(\mathbf G_{hkl})
\exp\!\left[2\pi\mathrm i(h u_{\alpha1}+k u_{\alpha2}+l u_{\alpha3})\right].
\]

\(f_\alpha\) 必须与所研究的探针对应。令各原子权重为常数，只得到点散射体的相位比较模型；它没有包含 X 射线原子形状因子、温度因子、吸收、择优取向或多重散射。理想 bcc 同种基元的两项给出 \(1+(-1)^{h+k+l}\)，fcc 四项则要求三个指标全奇或全偶。CsCl 的两项为 \(f_{\rm Cl}+(-1)^{h+k+l}f_{\rm Cs}\)，当权重不相等时奇和反射通常不为零；人为设定相同权重得到的抵消不能被解释成 CsCl 具有 bcc 平移对称性。

[衍射工作区](../app/web/diffraction.html)复用相同的基元与倒基矢，以晶面、散射相位和倒空间读数检验这些区别。对给定波长 \(\lambda>0\)，反射只有在 \(\lambda\le2d_{hkl}\) 时满足实数 Bragg 角 \(\theta=\arcsin[\lambda/(2d_{hkl})]\)；满足角度条件与具有非零结构因子是两个独立条件。

## 关联模型

| 研究对象 | 直接入口 | 比较的物理量 |
|---|---|---|
| bcc、fcc、hcp 的间隙 | [bcc](../app/web/index.html?tool=structures&lab=%7B%22structure%22%3A%22bcc%22%2C%22mode%22%3A%22interstitials%22%7D)、[fcc](../app/web/index.html?tool=structures&lab=%7B%22structure%22%3A%22fcc%22%2C%22mode%22%3A%22interstitials%22%7D)、[hcp](../app/web/index.html?tool=structures&lab=%7B%22structure%22%3A%22hcp%22%2C%22mode%22%3A%22interstitials%22%7D) | 位点数、等距壳层、无重叠球半径 |
| 密排层序 | [fcc/hcp 堆垛](../app/web/index.html?tool=structures&lab=%7B%22structure%22%3A%22fcc%22%2C%22mode%22%3A%22stacking%22%7D) | 层距、第三层配准、局域与长程结构 |
| 离子子晶格 | [NaCl](../app/web/index.html?tool=structures&lab=%7B%22structure%22%3A%22nacl%22%2C%22mode%22%3A%22coordination%22%7D)、[CsCl](../app/web/index.html?tool=structures&lab=%7B%22structure%22%3A%22cscl%22%2C%22mode%22%3A%22coordination%22%7D) | 元素标记与平移对称性 |
| 四面体网络 | [金刚石/闪锌矿](../app/web/index.html?tool=structures&lab=%7B%22structure%22%3A%22diamond%22%2C%22mode%22%3A%22coordination%22%7D)、[纤锌矿](../app/web/index.html?tool=structures&lab=%7B%22structure%22%3A%22wurtzite%22%2C%22mode%22%3A%22coordination%22%7D) | 基元、键角、轴比、内部位移 |
| 不同价态配位 | [萤石](../app/web/index.html?tool=structures&lab=%7B%22structure%22%3A%22fluorite%22%2C%22mode%22%3A%22coordination%22%7D)、[钙钛矿](../app/web/models/03-crystal-structures/perovskite.html) | 子晶格计数与分元素配位 |
| 晶面及方向 | [Miller 指数](../app/web/models/03-crystal-structures/miller_index_lab.html)、[六方四指数](../app/web/models/03-crystal-structures/hex_four_index.html) | 截面、法向、面间距与方向转换 |
| 半径比模型 | [几何接触条件](../app/web/models/03-crystal-structures/pauling_radius_ratio.html) | 固定间隙上限与完整接触下限 |
| 有序度与关联 | [径向分布](../app/web/models/03-crystal-structures/amorphous_rdf.html)、[单晶、多晶与非晶](../app/web/models/03-crystal-structures/order_continuum.html) | 相关长度、衍射峰及取向平均 |

非晶的短程有序可用三维径向分布函数量化。设 \(N\) 个粒子处于体积 \(V\)，数密度为 \(\rho=N/V\)，则

\[
g(r)=\frac1{4\pi r^2\rho N}
\left\langle\sum_{i\ne j}\delta(r-r_{ij})\right\rangle.
\]

有序粒子对的双重求和与分母中的 \(N\rho\) 配对，确保均匀、无关联的热力学极限中 \(g(r)\to1\)。有限 \(N\) 时可另用 \((N-1)/V\) 的条件数密度进行精确有限粒子归一化。二维示意图若计算径向统计，应使用环面积 \(2\pi r\,\mathrm d r\)，不能沿用三维球壳体积。不同材料或不同势函数产生的非晶与晶体不必有完全相同的第一峰，比较时应明确密度、相互作用与统计维数。
