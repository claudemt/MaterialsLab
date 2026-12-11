<!--meta:title=断裂力学、裂纹尖端与疲劳寿命-->
<!--meta:group=材料力学-->
<!--meta:desc=Griffith 能量释放率、Irwin 应力强度因子、Paris 定律与应力集中效应。-->

# 断裂、裂纹尖端与疲劳

## 完整材料的强度不等于含裂纹构件的强度

材料中的裂纹尖端会显著放大局部应力，控制危险程度的通常不是远场应力 \(\sigma\) 单独一个变量，还包括裂纹尺度 \(a\)、几何修正系数 \(Y\) 和材料的断裂阻力。与简单拉伸屈服不同，脆性断裂在远场应力远低于材料屈服强度时也可能发生。

## 从弹性能释放导出 Griffith 判据

无限板中心有总长 \(2a\) 的贯穿裂纹，在平面应力条件下，随裂纹增长的弹性能释放率为 \(G=\pi a\sigma^2/E\)。每产生单位投影裂纹面积需要两片新表面，表面能代价为 \(G_c=2\gamma_s\)。令驱动力达到阻力：

\[
\frac{\pi a\sigma_c^2}{E}=2\gamma_s
\quad\Longrightarrow\quad
\sigma_c=\sqrt{\frac{2E\gamma_s}{\pi a}}.
\]

若取 \(E=70\,\mathrm{GPa}\)、\(\gamma_s=1\,\mathrm{J/m^2}\)、\(a=0.05\,\mathrm{mm}\)，则 \(\sigma_c\approx29.9\,\mathrm{MPa}\)。当裂纹半长变为四倍时，临界应力减半。对于存在明显塑性耗散、微裂纹桥接和过程区的韧性材料，不能再以 \(2\gamma_s\) 代表全部断裂阻力。[Griffith 裂纹模型](../app/web/models/12-mechanics/griffith.html) 专门展示这个平方根关系。

## 应力强度因子与能量释放率

对于 I 型开裂，裂纹尖端应力的渐近形式含 \(1/\sqrt r\) 奇异因子，通常写成 \(\sigma_{ij}(r,\theta)\sim K_I f_{ij}(\theta)/\sqrt{2\pi r}\)。远场几何与应力幅值决定

\[
K_I=Y\sigma\sqrt{\pi a}.
\]

在各向同性线弹性中，能量释放率与应力强度因子的关系是

\[
G=\frac{K_I^2}{E'},\qquad E'=\begin{cases}
E,&\text{平面应力},\\
E/(1-\nu^2),&\text{平面应变}.
\end{cases}
\]

因此 \(K_I\ge K_{Ic}\) 是以材料断裂韧度为依据的判据，但只有足够厚、满足规范有效性与小范围屈服等条件时测量的 \(K_{Ic}\) 才可视为平面应变材料常数。交互模型：[Irwin 应力强度因子](../app/web/models/12-mechanics/irwin.html)。

## 圆孔应力集中与裂纹奇异性不同

在无限大板、圆孔自由边界、远场沿 x 单轴拉伸的 Kirsch 解中，孔缘环向应力为

\[
\sigma_{\theta\theta}(a,\theta)=\sigma_\infty\bigl[1-2\cos(2\theta)\bigr].
\]

最大值为 \(3\sigma_\infty\)，所以弹性应力集中系数 \(K_t=3\)，与圆孔实际半径无关（在无限板理想模型中）。圆孔仍是有限应力集中；裂纹尖端则具有不适用于孔缘的渐近奇异应力场。对应 [Kirsch 孔缘曲线](../app/web/models/12-mechanics/kirsch.html)。

## Paris 疲劳裂纹增长积分

在固定循环应力范围、固定应力比以及稳定 Paris 区间内，经验律为

\[
\frac{\mathrm da}{\mathrm dN}=C(\Delta K)^m,
\qquad \Delta K=Y\Delta\sigma\sqrt{\pi a}.
\]

分离变量得到

\[
\mathrm dN=\frac{\mathrm da}{C(Y\Delta\sigma\sqrt\pi)^m a^{m/2}}.
\]

对常数 \(m\ne2\)，由 \(a_0\) 积分至 \(a_f\) 得

\[
N=\frac{a_f^{1-m/2}-a_0^{1-m/2}}
{(1-m/2)C(Y\Delta\sigma\sqrt\pi)^m}.
\]

对于 \(m=2\)，有 \(N=\ln(a_f/a_0)/[C(Y\Delta\sigma\sqrt\pi)^2]\)。所谓“计算疲劳寿命”在这里指**给定常幅载荷、模型参数和初始裂纹后的稳定扩展周期数**，不含裂纹萌生寿命、短裂纹效应、超阈值失效之前的快速断裂与真实载荷谱。[Paris 扩展模型](../app/web/models/12-mechanics/fatigue_paris.html) 提供数值积分；其默认积分终点仅为教学约束，不是设计允许裂纹上限。
