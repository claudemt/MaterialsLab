<!--meta:title=原子与化学键合-->
<!--meta:group=材料科学-->
<!--meta:desc=从波尔能级到能带，看清键合如何决定材料的刚度、熔点与电学输运。-->

# 原子与化学键合

本模块对应模型：

- [波尔原子模型](../app/web/models/01-bonding/Bohr.html)
- [原子轨道](../app/web/models/01-bonding/atomic_orbitals.html)
- [杂化轨道](../app/web/models/01-bonding/orbital_hybrid.html)
- [VSEPR 价层电子对互斥](../app/web/models/01-bonding/vsepr.html)
- [金属键与电子海模型](../app/web/models/01-bonding/metallic_bond.html)
- [离子键与解理断裂](../app/web/models/01-bonding/ionic_bond.html)
- [共价键：金刚石网络](../app/web/models/01-bonding/diamond_structure.html)
- [氢键与冰晶格空洞](../app/web/models/01-bonding/H2O_hydrogen_bond.html)
- [能带结构](../app/web/models/01-bonding/energy_band.html)
- [原子间势能曲线](../app/web/models/01-bonding/interatomic_potential.html)
- [从分子轨道到能带](../app/web/models/01-bonding/lcao_to_band.html)
- [电子填充与周期表](../app/web/models/01-bonding/electron_configuration.html)
- [带隙与吸收边](../app/web/models/01-bonding/band_gap_optics.html)

## 核心物理

孤立原子的电子态由定态薛定谔方程给出。波尔模型把能级写成

\[
E_n=-\frac{1}{n^2}\frac{me^4}{8\varepsilon_0^2h^2}\approx -\frac{13.6\,\text{eV}}{n^2},
\]

量子力学进一步给出轨道角动量 \(l=0,1,\dots,n-1\)、磁量子数 \(m\) 与自旋 \(m_s=\pm\tfrac12\)。电子按构造原理填充：泡利不相容原理规定每个完整的单电子量子态（包括自旋）至多容纳一个电子；同一空间轨道最多容纳两个自旋相反的电子，于是出现 \(s,p,d,f\) 亚壳层，元素周期律本质是壳层填充的周期性。

成键的能量根源是原子间相互作用势。对中心力双原子，常写成伦纳德—琼斯形式

\[
U(r)=4\varepsilon\left[\left(\frac{\sigma}{r}\right)^{12}-\left(\frac{\sigma}{r}\right)^6\right].
\]

吸引项 \(\propto r^{-6}\) 来自偶极涨落诱导的色散力，排斥项 \(\propto r^{-12}\) 近似描述电子云交叠的泡利排斥。势阱深度 \(\varepsilon\) 即结合能，平衡间距 \(r_0=2^{1/6}\sigma\)；势阱越陡，弹性模量越大、热膨胀系数越小。

把 \(N\) 个原子推到一起，孤立原子的一条能级因交叠分裂成 \(N\) 条间距 \(\sim 1/N\) 的准连续带。紧束缚图像下

\[
E(\mathbf k)=\varepsilon_0-2t\sum_{\delta\in\mathcal N_{+}}\cos(\mathbf k\cdot\delta),
\]

此处 \(\mathcal N_{+}\) 对每一对反向最近邻位移 \(\pm\boldsymbol\delta\) 仅取一个，以免对跃迁键重复计数；\(t\) 是最近邻跃迁积分。禁带是否存在和费米能级的位置能够判断零温下是否有可用单粒子态，但**不能单靠一个固定的带隙数值将真实材料普适地划分为半导体或绝缘体**；电导率还依赖温度、缺陷、掺杂、局域态和载流子迁移率。

## 各模型观察要点

[波尔原子模型](../app/web/models/01-bonding/Bohr.html)：切换元素查看核子数和示意性的电子壳层；选氢原子时可触发吸收、发射跃迁。仅单电子体系满足玻尔能级 \(E_n=-13.6Z^2\,\mathrm{eV}/n^2\)（忽略约化质量修正），吸收的原子能量变化为正，发射为负，光子能量始终为 \(E_\gamma=|E_f-E_i|>0\)。中性氦、锂等多电子原子不适用这一能级公式，其轨道圆环只作示意。

[原子轨道](../app/web/models/01-bonding/atomic_orbitals.html)：以同一个归一化氢样态联动三维概率云、可移动截面和径向概率。可选 \(1\le n\le4\)、\(l=0,1,2\) 且 \(n>l\)，核电荷为 \(Ze\)。模型采用固定原子核的非相对论库仑势，

\[
\psi_{nl\alpha}=R_{nl}(r)Y_{l\alpha}^{(\mathrm{real})}(\theta,\phi),\quad
R_{nl}=\left(\frac{2Z}{na_0}\right)^{3/2}\sqrt{\frac{(n-l-1)!}{2n(n+l)!}}e^{-\rho/2}\rho^lL_{n-l-1}^{2l+1}(\rho),\quad \rho=\frac{2Zr}{na_0}.
\]

三维点云按 \(|\psi|^2\,\mathrm d^3r=r^2|R|^2\,\mathrm dr\,|Y|^2\mathrm d\Omega\) 确定性抽样，表示概率密度的空间分布；点不是运动中的电子，也不是等密度面。点云径向取样截断于 \(8n^2a_0/Z\)，再对有限区间累积分布归一；最不利的 \(1s\) 截断保留概率约为 \(0.9999837\)。截面是在指定平面逐点计算 \(\psi\)，颜色表示符号，亮度为 \((|\psi|^2/|\psi|^2_{\max})^{1/4}\)；它沿视线不作积分。径向图则为 \(P(r)=r^2|R_{nl}|^2\)，满足 \(\int_0^\infty P(r)\,\mathrm dr=1\)，其中 \(P(r)\mathrm dr\) 是球壳内的概率。选择空间点或半径时，三维标记、截面和径向游标共同更新。

\(p_x,p_y\)、\(d_{xz},d_{yz}\) 是 \(m=\pm1\) 的实组合，\(d_{xy},d_{x^2-y^2}\) 是 \(m=\pm2\) 的实组合；这些实轨道没有确定的 \(L_z\) 本征值。\(s,p_z,d_{z^2}\) 对应 \(m=0\)。径向节点数为 \(n-l-1\)，角节点数为 \(l\)；例如 \(2s\) 的径向节点在 \(r=2a_0/Z\)。改变 \(Z\) 使长度缩为 \(1/Z\)、密度增为 \(Z^3\)，且 \(E_n=-13.605693Z^2/n^2\,\mathrm{eV}\)。连续 \(Z\) 滑杆用于检验尺度律，真实核电荷数取整数；本模型不包含核反冲、精细结构和多电子屏蔽。[归一化与氢样态约定](https://bohr.physics.berkeley.edu/classes/221/notes/hydrogen.pdf)，[广义 Laguerre 多项式约定](https://dlmf.nist.gov/18.3)。

[杂化轨道](../app/web/models/01-bonding/orbital_hybrid.html)：在 \(sp,sp^2,sp^3\) 间切换，看重叠方向数与键角 \(180°/120°/109.5°\) 的对应，杂化是原子轨道线性组合后的各向异性成键态。

[VSEPR 价层电子对互斥](../app/web/models/01-bonding/vsepr.html)：拖动配位数与孤对电子数，看电子对如何取最大张角构型，孤对比成键对更"胖"，压缩键角。

[金属键与电子海模型](../app/web/models/01-bonding/metallic_bond.html)：观察正离子实与离域电子的教学示意。金属键常缺少强定向性，但单晶输运张量仍可能具有各向异性，不能据此断言一切金属的导电性严格各向同性。

[离子键与解理断裂](../app/web/models/01-bonding/ionic_bond.html)：沿晶面切开时同号离子面对面，静电斥力使断裂面平整，这就是离子晶体解理脆断的根源。

[共价键：金刚石网络](../app/web/models/01-bonding/diamond_structure.html)：每个碳取 \(sp^3\) 杂化形成四个定向 \(\sigma\) 键，刚性三维网络对应金刚石超高硬度与宽带隙。

[氢键与冰晶格空洞](../app/web/models/01-bonding/H2O_hydrogen_bond.html)：氢键有方向、键能仅约 \(0.3\,\text{eV}\)，却迫使冰取开放六方骨架，因此冰密度小于水。

[能带结构](../app/web/models/01-bonding/energy_band.html)：通过对称双抛物线的带隙、费米能级和温度滑块观察能带边缘与费米–狄拉克占据数。它不计算自洽载流子密度、态密度或真实的掺杂电中性，因此禁带内费米能级位置不等于“本征”或“绝缘体”的充分证据；单电子能带闭合也不等同于莫特转变。

[原子间势能曲线](../app/web/models/01-bonding/interatomic_potential.html)：拖动温度或晶格常数，看力 \(F=-dU/dr\) 在平衡点附近线性回复、远离后软化失效的全过程。

[从分子轨道到能带](../app/web/models/01-bonding/lcao_to_band.html)：把两原子成键/反键能级逐步扩展到 \(N\) 原子链，直接数出每条原子能级分裂成一条带。

[电子填充与周期表](../app/web/models/01-bonding/electron_configuration.html)：按核电荷排序，看 \(4s\) 在 \(3d\) 之前填充造成的过渡金属区错位，周期律即壳层填充。

[带隙与吸收边](../app/web/models/01-bonding/band_gap_optics.html)：模型采用理想阶跃吸收边和单位吸收几率；真实材料还可能有带尾、激子、声子辅助间接跃迁和有限厚度透射。因此 \(\hbar\omega<E_g\) 不意味着所有真实材料都严格透明。

## 小结

| 键型 | 键能量级 | 方向性 | 典型性质 |
|---|---|---|---|
| 离子键 | 几百 kJ/mol | 无 | 脆、解理、绝缘 |
| 共价键 | 几百 kJ/mol | 强 | 硬、高熔点、半导体 |
| 金属键 | 几十~几百 | 无 | 延展、导电 |
| 氢键 | ~10–50 kJ/mol | 有 | 造成某些熔沸点与密度反常 |
| 范德华键 | <10 kJ/mol | 弱 | 层状易解理 |

| 材料类别 | 费米能级处态密度 | 室温电阻率 |
|---|---|---|
| 金属 | 连续有限 | \(10^{-8}\,\Omega\cdot\text{m}\) 量级 |
| 半导体 | 理想禁带内为零 | 随掺杂、温度和材料差异可跨多个数量级 |
| 绝缘体 | 理想禁带内为零 | 给定工作条件下自由载流子密度或迁移率很低，难用一个通用带隙阈值界定 |

## 跨模块关联

晶体化学的定量推导及典型无机化合物见 [晶体化学](materials-crystal-chemistry.md) 和 [NaCl、CsCl、ZnS、MgO 等实例](materials-chemical-examples.md)；电负性、Morse 键势及晶场能级均提供可调参数曲线。

在非正交原子轨道基底中，二中心 LCAO 的广义本征方程是 \(H\mathbf c=ES\mathbf c\)。令对角矩阵元为 \(\alpha\)、非对角哈密顿量为 \(\beta=H_{AB}\)，轨道重叠为 \(S=S_{AB}\)，则

\[
E_\pm=\frac{\alpha\pm\beta}{1\pm S},\qquad
E_\pm-\alpha=\pm\frac{\beta-\alpha S}{1\pm S}.
\]

因此不能将 \(\beta/(1+S)\) 直接称为相对原子能级的成键位移；只有把 \(\beta-\alpha S\) 事先定义为有效共振积分才可这样写。单电子能级下降也不足以判断真实双原子分子是否束缚，尚需电子—电子相互作用、核间排斥及一致的变分处理。
