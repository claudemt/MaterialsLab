<!--meta:title=晶体化学：从离子半径到晶体结构-->
<!--meta:group=材料化学-->
<!--meta:desc=离子性、配位半径比、Born–Landé 晶格能、键价和、晶场分裂，附逐步计算实例。-->

# 晶体化学：从化学键到结构稳定性

晶体结构既受到几何堆积限制，也受到电子结构和自由能的决定。**几何能够排除不可能的配位方式，却一般不足以单独证明某结构稳定。** 将配位、静电能和局域电子态分开计算，再比较它们的适用条件，可以减少“凭半径比猜晶体”的错误。

可调参模型：[电负性与离子性](../app/web/models/11-crystal-chemistry/ionicity.html)、[离子半径比](../app/web/models/11-crystal-chemistry/radius_ratio.html)、[Born–Landé 晶格能](../app/web/models/11-crystal-chemistry/born_lande.html)、[Morse 化学键势](../app/web/models/11-crystal-chemistry/morse.html)、[键价和](../app/web/models/11-crystal-chemistry/bond_valence.html)、[八面体 \(d^6\) 晶场](../app/web/models/11-crystal-chemistry/cfse_d6.html)、[钙钛矿容忍因子](../app/web/models/11-crystal-chemistry/perovskite_tolerance.html)、[氧化物受主掺杂](../app/web/models/11-crystal-chemistry/ysz_doping.html)、[Ellingham 平衡氧分压](../app/web/models/11-crystal-chemistry/ellingham.html)、[Langmuir 吸附](../app/web/models/11-crystal-chemistry/langmuir_adsorption.html)。

## 离子性与电负性差

Pauling 电负性差 \(\Delta\chi=|\chi_A-\chi_B|\) 常用于定性比较化学键极性。常用经验离子性指标为

\[
P_{\mathrm{ion}}=\left[1-\exp\left(-\frac{(\Delta\chi)^2}{4}\right)\right]\times100\%.
\]

对于 Na 与 Cl，取 \(\chi_{\mathrm{Na}}=0.93\)、\(\chi_{\mathrm{Cl}}=3.16\)，则 \(\Delta\chi=2.23\)，从而 \(P_{\mathrm{ion}}\approx71.2\%\)。这不是 Bader 电荷、Born 有效电荷或离子形式价数；真实电子密度仍由多电子波函数和成键环境确定。

## 由接触几何推出半径比阈值

将阴离子近似为半径 \(r_-\) 的不可压缩硬球。若中心阳离子半径为 \(r_+\)，必须同时接触多面体各顶点才能维持该配位。令最近邻阴离子之间先接触，计算顶点到多面体中心的距离 \(R\)，于是

\[
r_++r_-=R,\qquad \frac{r_+}{r_-}=\frac{R}{r_-}-1.
\]

正四面体边长为 \(2r_-\)，外接球半径为 \(R=\sqrt6(2r_-)/4\)，故

\[
\left(\frac{r_+}{r_-}\right)_{\rm tet}=\sqrt{\frac32}-1\approx0.225.
\]

正八面体中相邻顶点间距为 \(2r_-\)，外接球半径为 \(R=\sqrt2r_-\)，因此

\[
\left(\frac{r_+}{r_-}\right)_{\rm oct}=\sqrt2-1\approx0.414.
\]

立方体中边长 \(2r_-\)，体对角线的一半为 \(R=\sqrt3r_-\)，于是

\[
\left(\frac{r_+}{r_-}\right)_{\rm cube}=\sqrt3-1\approx0.732.
\]

这三个临界值是**理想接触几何下限**，并不是各结构的普适稳定区间。实际 Shannon 半径随氧化态和配位数变化；结构的最终选择还取决于晶格能、极化、共价性、压力及温度。

## Madelung 求和与 Born–Landé 能量

对于简单离子晶体，每个离子与无限多个正、负离子的相互作用要用条件收敛的带电晶格求和处理。将静电能写成 Madelung 常数 \(M\) 与最近邻离子间距 \(r\) 的乘积，可得每摩尔化学式单位的势能近似

\[
U(r)=-\frac{N_AM|z_+z_-|e^2}{4\pi\varepsilon_0r}+\frac{N_AB}{r^n}.
\]

令 \(A=N_AM|z_+z_-|e^2/(4\pi\varepsilon_0)\)。势能极小值处满足

\[
\frac{\mathrm dU}{\mathrm dr}=\frac{A}{r^2}-\frac{nN_AB}{r^{n+1}}=0
\quad\Longrightarrow\quad
N_AB=\frac{A r_0^{n-1}}{n}.
\]

将这一关系代回原式，而不是单独拟合排斥项的绝对系数：

\[
U(r_0)=-\frac{A}{r_0}+\frac{A}{nr_0}
=-\frac{N_AM|z_+z_-|e^2}{4\pi\varepsilon_0r_0}\left(1-\frac1n\right).
\]

NaCl 取 \(M\approx1.74756\)、\(r_0\approx0.282\,\mathrm{nm}\)、\(n\approx9\)，计算所得晶格形成能约为 \(-7.5\times10^2\,\mathrm{kJ\,mol^{-1}}\)。这是特定符号约定下**离子从无限远处形成固体**的负值，晶格拆散能取正。此模型不包括离子极化、振动自由能和电子云重新分布。

## 化学键势能与弹性刚度

Morse 势给出不对称的单键能量曲线：

\[
U(r)=D_e\bigl(1-\mathrm e^{-a(r-r_e)}\bigr)^2-D_e.
\]

设 \(x=r-r_e\)，泰勒展开 \(\mathrm e^{-ax}=1-ax+\tfrac12a^2x^2+O(x^3)\)，于是

\[
U(r_e+x)=-D_e+D_ea^2x^2+O(x^3)
=-D_e+\frac12(2D_ea^2)x^2+O(x^3).
\]

故键的局域弹簧常数 \(k=2D_ea^2\)。从单键常数到晶体的三维刚度张量，仍需考虑晶格几何、单位体积键数和非中心力贡献。可以在 [各向异性弹性模型](../app/web/models/12-mechanics/cubic_E.html) 中比较局域成键与宏观方向模量的区别。

## 键价和与局域配位判断

经验键价模型把键长 \(R_{ij}\) 转换成局域价数 \(s_{ij}\)：

\[
s_{ij}=\exp\left(\frac{R_0-R_{ij}}{B}\right),\qquad V_i=\sum_j s_{ij}.
\]

若中心离子有六个等长配位键，则 \(V_i=6\exp[(R_0-R)/B]\)。以 \(R_0=1.75\,\mathrm{\AA}\)、\(B=0.37\,\mathrm{\AA}\)、\(R=2.15\,\mathrm{\AA}\) 代入得 \(V_i\approx2.04\)。经验参数必须与指定离子对、价态相匹配，否则该值没有化学鉴定意义。

## 八面体晶场与自旋态

六个配体沿坐标轴方向靠近中心离子，\(d_{x^2-y^2}\) 与 \(d_{z^2}\) 轨道受静电排斥较强而形成高能 \(e_g\) 二重态，另外三个组成 \(t_{2g}\) 三重态。相对五轨道重心，单个 \(t_{2g}\) 电子能量为 \(-0.4\Delta_o\)，单个 \(e_g\) 电子为 \(+0.6\Delta_o\)。

对 \(d^6\) 体系，高自旋排布 \(t_{2g}^4e_g^2\) 对应晶场能 \(-0.4\Delta_o\) 且一对成对电子，低自旋 \(t_{2g}^6\) 晶场能 \(-2.4\Delta_o\) 且三对成对电子。因此在同一简化配对能 \(P\) 下，

\[
E_{\rm LS}-E_{\rm HS}=-2\Delta_o+2P.
\]

低自旋相对有利的简化条件为 \(\Delta_o>P\)。真实材料的电子相关、共价杂化与晶格弛豫都可能改变交叉位置，不能把这条判据用于所有过渡金属化合物。
