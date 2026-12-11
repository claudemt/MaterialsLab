<!--meta:title=高温蠕变、梁柱失稳与复合材料-->
<!--meta:group=材料力学-->
<!--meta:desc=Norton–Arrhenius、高温微观机制、Euler 梁柱、圆轴扭转、热应力与复合材料混合法则。-->

# 蠕变、梁柱、热应力与复合材料

## 高温下不能再只比较瞬时屈服强度

高温材料在恒定应力下会随时间继续变形。初生、稳态和加速蠕变通常具有不同的微观控制机制。对给定稳态区，可近似取 Norton–Arrhenius 关系

\[
\dot\varepsilon=A\sigma^n\mathrm e^{-Q/(RT)}.
\]

取对数后得到 \(\ln\dot\varepsilon=\ln A+n\ln\sigma-Q/(RT)\)。因此固定温度拟合 \(\ln\dot\varepsilon\) 对 \(\ln\sigma\) 的斜率得到应力指数 \(n\)；固定应力拟合 \(\ln\dot\varepsilon\) 对 \(1/T\) 的斜率得到 \(-Q/R\)。若实验发现两种斜率随区间变化，说明单机制模型可能不充分。[蠕变参数模型](../app/web/models/12-mechanics/creep.html) 只描述稳态段。

## 简支梁跨中载荷：为什么截面高度重要

设一根长度 \(L\)、矩形截面宽 \(b\)、高 \(h\) 的均匀简支梁承受跨中集中力 \(F\)。绕水平中性轴的面积二次矩为

\[
I=\int_{-h/2}^{h/2}y^2b\,\mathrm dy=\frac{bh^3}{12}.
\]

最大弯矩在跨中，\(M_{max}=FL/4\)。Euler–Bernoulli 小挠度方程 \(EI y''=M(x)\)，对左右半跨分段积分并施加 \(y(0)=y(L)=0\) 与中点对称条件得到

\[
\delta_{max}=\frac{FL^3}{48EI},\qquad
\sigma_{max}=\frac{M_{max}(h/2)}I=\frac{FLh}{8I}.
\]

注意 \(\delta\propto h^{-3}\)，而 \(\sigma\propto h^{-2}\)：把截面高度增大一倍，挠度降至 \(1/8\)，最大弯曲应力降至 \(1/4\)。公式忽略剪切挠度与几何大变形。交互模型将 \(\delta_{\max}/L>0.05\) 或 \(L/h<10\) 的情形标记为小挠度与细长梁近似的设定显示范围之外，而非继续把外推曲线当作物理预测；这些阈值是可视化警戒标准，不是严格材料屈服判据。模型：[简支梁挠度](../app/web/models/12-mechanics/beam.html)。

## Euler 柱屈曲和材料屈服是竞争过程

受轴向压力 \(P\) 的细长直杆出现小横向位移 \(y(x)\)。小挠度下弯曲平衡给出 \(EIy''+Py=0\)，设 \(k^2=P/(EI)\)，通解 \(y=A\sin kx+B\cos kx\)。两端铰支时 \(y(0)=y(L)=0\)，因此非零解要求 \(\sin kL=0\)，最低模态 \(kL=\pi\)，故

\[
P_{cr}=\frac{\pi^2EI}{L^2}.
\]

矩形截面存在两个正交弯曲主轴，分别具有 \(I_x=bh^3/12\) 和 \(I_y=hb^3/12\)。若两方向的端部约束相同，最低屈曲载荷由较小者决定：

\[
I_{\min}=\min(I_x,I_y),\qquad P_{cr}=\frac{\pi^2 E I_{\min}}{(KL)^2}.
\]

如果两个平面具有不同的侧向支承条件，则不能直接取 \(I_{\min}\)，而必须分别比较 \(\pi^2EI_x/(K_xL)^2\) 与 \(\pi^2EI_y/(K_yL)^2\)。若材料先达到 \(P/A=\sigma_y\)，便发生塑性屈服，Euler 线弹性屈曲预测不再是实际临界极限。模型：[Euler 屈曲](../app/web/models/12-mechanics/buckling.html)。

## 圆轴扭转和剪切模量

在均匀实心圆轴扭转下，扭转角沿轴线变化率 \(\mathrm d\varphi/\mathrm dx\) 对应半径 \(r\) 处剪切应变 \(\gamma=r\,\mathrm d\varphi/\mathrm dx\)。线弹性剪应力 \(\tau=G\gamma\)，再由力矩平衡 \(T=\int_A\tau r\,\mathrm dA\) 得

\[
T=GJ\frac{\mathrm d\varphi}{\mathrm dx},
\qquad J=\int_A r^2\,\mathrm dA=\frac{\pi d^4}{32}.
\]

于是恒定扭矩 \(T\) 作用长度 \(L\) 时有 \(\varphi=TL/(GJ)\)，表面最大剪应力 \(\tau_{max}=Td/(2J)\)。这套圆轴专有的极惯性矩公式不能原样推广至开口薄壁或非圆截面。[圆轴扭转](../app/web/models/12-mechanics/torsion.html) 展示半径对应力的线性分布。

## 复合材料的上、下界

连续纤维与基体的体积分数分别为 \(V_f\) 与 \(1-V_f\)。假定界面完全粘结、两相在纵向共享相同应变 \(\varepsilon\)，则平均应力 \(\bar\sigma=V_fE_f\varepsilon+(1-V_f)E_m\varepsilon\)，从而

\[
E_V=V_fE_f+(1-V_f)E_m.
\]

若两相串联共享相同应力，则总应变是分数加权平均，得到

\[
E_R=\left(\frac{V_f}{E_f}+\frac{1-V_f}{E_m}\right)^{-1}.
\]

在这一维串并联理想化中，两式给出 Voigt 与 Reuss 极限；一般三维材料的上下界需对完整刚度和柔度张量处理，任意横向加载并不精确等于 Reuss 预测。两模量随体积分数变化的方向由 E_f−E_m 决定，名称“纤维”不自动意味着该相更硬。两界之差在任一纯相端点均为零，不能说差距随纤维体积分数始终扩大。模型：[复合材料模量](../app/web/models/12-mechanics/composites.html)。

两界之差可直接化为

\[
E_V-E_R=\frac{V_f(1-V_f)(E_f-E_m)^2}{(1-V_f)E_f+V_fE_m}\ge0.
\]

因此界面允许扫描完整的 \(0\le V_f\le1\) 以检查纯相极限，不能将其解释为所有体积分数都可按同一种纤维工艺制造。

## 热应变与固定端反作用力

一维弹性热应变可写为 \(\varepsilon_{th}=\alpha\Delta T\)。若杆两端可自由移动，则总应变等于热应变，弹性应力为零；若两端完全刚性固定，则总应变为零：

\[
0=\varepsilon_{total}=\frac\sigma E+\alpha\Delta T
\quad\Longrightarrow\quad \sigma=-E\alpha\Delta T.
\]

温升时反作用力表现为压应力，这种约束应力可能导致屈服或高温应力松弛，因此线弹性结果属于初始状态近似。模型：[约束热应力](../app/web/models/12-mechanics/thermal_stress.html)。
