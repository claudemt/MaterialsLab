<!--meta:title=位错、滑移与材料强化-->
<!--meta:group=材料力学-->
<!--meta:desc=Schmid 因子、位错线能、Peach–Koehler 力、晶粒细化和多种强化机制的边界条件。-->

# 位错、滑移与材料强化

## 为什么晶体的理论剪切强度高于实际屈服应力

若整个滑移面上的原子同时跨过势垒，可用周期性层错滑移势简化为 \(\tau=\tau_\mathrm{th}\sin(2\pi x/b)\)；取小位移时晶体剪切模量约为 \(G\sim\tau_\mathrm{th}2\pi d/b\)，得到理论剪切强度为剪切模量的显著分数。实际金属中的位错逐列移动，使得每一步只有局部原子附近跨过能垒，因此宏观屈服远低于同时滑移整个晶面的理想强度。

位错的 Burgers 矢量 \(\mathbf b\) 是通过 Burgers 回路不闭合量确定的晶格矢量。对于位错线单位切向 \(\boldsymbol\xi\)，\(\mathbf b\parallel\boldsymbol\xi\) 为螺型，\(\mathbf b\perp\boldsymbol\xi\) 为刃型。长程弹性应变能每单位长度按 \(Gb^2\ln(R/r_c)\) 标度，不能把不同位错芯或几何边界统一用一个固定数值系数描述。

## 应力在滑移系上的投影

单轴应力张量 \(\boldsymbol\sigma=\sigma\hat{\mathbf l}\otimes\hat{\mathbf l}\)。设滑移面单位法向 \(\hat{\mathbf n}\)、滑移方向 \(\hat{\mathbf s}\)，且 \(\hat{\mathbf n}\cdot\hat{\mathbf s}=0\)。在滑移面上牵引 \(\mathbf t=\boldsymbol\sigma\hat{\mathbf n}\)，沿滑移方向投影得

\[
\tau_\mathrm{RSS}=\hat{\mathbf s}\cdot\boldsymbol\sigma\hat{\mathbf n}
=\sigma(\hat{\mathbf s}\cdot\hat{\mathbf l})(\hat{\mathbf l}\cdot\hat{\mathbf n})
=\sigma\cos\lambda\cos\phi.
\]

两个方向与同一载荷方向的夹角并非独立。取单位法向 \(\hat{\mathbf n}\)、滑移方向 \(\hat{\mathbf s}\) 和第三正交方向 \(\hat{\mathbf q}=\hat{\mathbf n}\times\hat{\mathbf s}\)，那么

\[
(\hat{\mathbf l}\cdot\hat{\mathbf n})^2+(\hat{\mathbf l}\cdot\hat{\mathbf s})^2
+(\hat{\mathbf l}\cdot\hat{\mathbf q})^2=1,
\]

所以 \(\cos^2\phi+\cos^2\lambda\le1\)。这就是 [Schmid 因子交互](../app/web/models/12-mechanics/schmid.html) 中限制两角组合的几何理由。真实晶体的激活顺序还要与临界分解剪应力比较，不能只看最大因子。

## 位错受力与运动方式

一般应力场对位错线单位长度的 Peach–Koehler 力为

\[
\mathbf f=(\boldsymbol\sigma\cdot\mathbf b)\times\boldsymbol\xi.
\]

纯螺位错可在含有 \(\mathbf b\) 的不同滑移面之间交滑移；刃位错若要离开原滑移面，则需要吸收或放出点缺陷而发生攀移。位错滑移与扩散攀移对应完全不同的温度和时间尺度，后者在 [高温蠕变](materials-creep-structures.md) 中发挥重要作用。

## 晶界与位错塞积：Hall–Petch 经验律

晶粒减小时滑移位错的平均无障碍滑移长度通常减小，屈服强度在一定范围内可用

\[
\sigma_y=\sigma_0+k_y d^{-1/2}
\]

近似。其量纲检查为 \([k_y]=[\sigma]\sqrt{\mathrm{length}}\)，因此若 \(d\) 用米，\(k_y\) 的单位可用 \(\mathrm{MPa}\sqrt{\mathrm m}\)。例如 \(\sigma_0=100\,\mathrm{MPa}\)、\(k_y=0.5\,\mathrm{MPa}\sqrt{\mathrm m}\)、\(d=20\,\mu\mathrm m\)，则

\[
\sigma_y=100+\frac{0.5}{\sqrt{20\times10^{-6}}}
\approx212\,\mathrm{MPa}.
\]

可在 [Hall–Petch 模型](../app/web/models/12-mechanics/hall_petch.html) 调节晶粒尺寸。需注意该关系不保证在任意纳米晶粒尺寸下继续成立。

## 固溶强化、析出强化和加工硬化

在同一金属基体中，不同强化机制不能用一个没有明确定义的统一参数替代。固溶强化使位错周围的应变场与溶质相互作用；析出强化涉及切过析出相或绕过析出相，转折受颗粒半径、间距与界面性质控制；加工硬化主要来自位错密度上升引发的位错相互阻碍。

一个常见的位错密度强化标度是 \(\Delta\tau\approx\alpha Gb\sqrt\rho\)，其中 \(\rho\) 为位错线长度/体积、量纲 \(\mathrm m^{-2}\)，\(\alpha\) 是依微结构变化的系数。它与 Hall–Petch 晶界强化的根源不同，实际强度叠加应依据实验及微观机制，不能总是直接线性相加。
