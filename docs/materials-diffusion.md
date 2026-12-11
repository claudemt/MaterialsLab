<!--meta:title=点缺陷与原子扩散-->
<!--meta:group=材料科学-->
<!--meta:desc=由随机跳跃的主方程推导菲克定律、基本解、空位浓度与扩散偶的标记运动。-->

# 点缺陷与原子扩散

原子在晶体中的迁移不是沿某条固定轨迹连续滑动。对任意一次热激活跳跃而言，向左或向右通常具有相同概率；许多跳跃的平均位移可以为零，位置分布的宽度却不断增长。浓度梯度下的净物质流正是这种随机运动在不同位置具有不同粒子数的结果。 [随机游走模型](../app/web/models/07-diffusion/random_walk_diffusion.html) 展示了分布展宽，而 [空位平衡模型](../app/web/models/07-diffusion/vacancy_equilibrium.html) 给出热激活缺陷数。

## 从离散跳跃到连续扩散

考虑间距为 \(\ell\) 的一维等价格点，\(c_j(t)\) 是第 \(j\) 个位置的平均粒子占据数，\(\Gamma\) 是朝**每一个**相邻格点跳跃的速率。忽略粒子间关联时，相邻格点提供流入，当前格点提供流出，所以

\[
\frac{\mathrm dc_j}{\mathrm dt}=\Gamma(c_{j+1}+c_{j-1}-2c_j).
\]

对光滑的浓度场在位置 \(x=j\ell\) 作 Taylor 展开，有

\[
\begin{aligned}
c_{j\pm1}={}&c(x)\pm\ell\partial_xc
+\frac{\ell^2}{2}\partial_x^2c\\
&\pm\frac{\ell^3}{6}\partial_x^3c+O(\ell^4).
\end{aligned}
\]

代回跳跃方程时奇数阶导数相消，得

\[
\partial_t c=\Gamma\ell^2\partial_x^2c+O(\Gamma\ell^4\partial_x^4c).
\]

当浓度变化长度远大于 \(\ell\) 时，定义 \(D=\Gamma\ell^2\) 并保留主导项，就得到菲克第二定律。若用 \(\nu\) 表示**所有方向的总跳跃速率**，则在各向同性 \(d\) 维格子中 \(\nu=2d\Gamma\)，相应地 \(D=\nu\ell^2/(2d)\)。两种常见写法只是速率定义不同，不能将 \(\nu\) 与 \(\Gamma\) 混用。

粒子守恒要求 \(\partial_t c+\partial_xJ=0\)。与刚得到的扩散方程比较，选取无外加漂移、无常量背景通量的本构关系 \(J=-D\partial_xc\)，这就是菲克第一定律。它表明浓度由高到低的净通量来自随机运动，不意味着单个原子总沿该方向移动。

## 基本解与边界条件

均匀无限介质中设 \(D\) 为常数，初始时所有粒子集中于 \(x=0\)。满足归一化 \(\int_{-\infty}^{\infty}G(x,t)\,\mathrm dx=1\) 的基本解为

\[
G(x,t)=\frac{1}{\sqrt{4\pi Dt}}\exp\left(-\frac{x^2}{4Dt}\right).
\]

代回 \(\partial_tG=D\partial_x^2G\) 可以直接验证该式。由高斯积分得到 \(\langle x\rangle=0\)、\(\langle x^2\rangle=2Dt\)，独立且各向同性的三维运动则满足 \(\langle R^2\rangle=6Dt\)。例如 \(D=10^{-14}\,\mathrm{m^2/s}\)、\(t=3600\,\mathrm s\) 时，一维均方根位移为

\[
\sqrt{2Dt}=\sqrt{7.2\times10^{-11}\,\mathrm{m^2}}\approx 8.49\,\mu\mathrm m.
\]

若材料只占据 \(x\ge0\)，初始浓度恒为 \(C_0\)，表面在 \(t>0\) 始终保持 \(C_s\)，则解不再是无限空间中的单个高斯核。把 \(\eta=x/(2\sqrt{Dt})\) 代入扩散方程，设 \(C=C_0+(C_s-C_0)f(\eta)\)，可得 \(f''+2\eta f'=0\)。由 \(f(0)=1\) 与 \(f(\infty)=0\) 确定积分常数，得到

\[
\frac{C(x,t)-C_0}{C_s-C_0}
=\operatorname{erfc}\left(\frac{x}{2\sqrt{Dt}}\right).
\]

这两个解对应不同的初始条件与边界条件，不能仅因都描述扩散而交换使用。它们所共有的尺度 \(\sqrt{Dt}\) 也不是一条具有确定速度的扩散前沿。

## 热激活、空位与标记漂移

若迁移需要越过活化自由能势垒，扩散系数常近似服从 \(D=D_0\exp[-Q/(RT)]\)，这里 \(Q\) 按摩尔定义，必须与 \(R\) 配对。单个缺陷形成自由能 \(G_f\) 则按每缺陷定义，稀空位浓度近似为 \(c_v\simeq\exp[-G_f/(k_BT)]\)，应与 \(k_B\) 配对。替位原子的空位介导扩散往往同时包含空位形成和迁移代价；间隙扩散却不必支付空位形成代价。以此区别 [克罗格—明克缺陷配平](../app/web/models/07-diffusion/kroger_vink_builder.html) 中的形成反应与运动步骤。

在二元扩散偶中，两组元相对晶格的本征通量一般不同。晶格标记并不随实验室固定坐标静止，而是随晶格参考系移动；因此 [柯肯达尔标记实验](../app/web/models/07-diffusion/kirkendall_marker.html) 可以区分本征扩散与互扩散。标记移动方向取决于通量差的符号与坐标约定，不能不加条件地说成总是朝某一种材料运动。真实合金还可能出现空位聚集及孔洞，这时等价格点、稀缺陷与恒定扩散系数的近似都需要重新检查。
