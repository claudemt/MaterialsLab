<!--meta:title=晶体缺陷与位错动力学-->
<!--meta:group=材料科学-->
<!--meta:desc=从有向伯格斯回路到线能、受力与点缺陷交换，区分滑移、攀移、交滑移和位错增殖的条件。-->

# 晶体缺陷与位错动力学

位错把晶体的塑性剪切分解为局域原子重排。理解一条位错，需要同时给出它携带的平移不匹配、局部线方向，以及应力和缺陷通量允许的运动。本章采用 SI 制；\(\mathbf b\) 为伯格斯矢量，\(b=|\mathbf b|\)，\(\boldsymbol\xi\) 为有向位错线的单位切向量。

## 核心物理

### 有向回路与位错类型

固定 \(\boldsymbol\xi\) 后，沿与它成右手关系的方向，在含位错的晶体中走闭合的格点回路。把同一串格矢步骤复制到完整参考晶体中，定义从终点补回起点的矢量为 \(\mathbf b\)。改变回路形状而不跨越新的位错、且保持绕行方向及链接数，\(\mathbf b\) 不变；反转回路方向会反转符号。若同时反转线方向和相配的伯格斯矢量，所代表的物理位错不变。回路位置不敏感并不意味着可以忽略取向约定；可对照 [Kiel 的伯格斯回路定义](https://www.tf.uni-kiel.de/matwis/amat/def_en/kap_5/backbone/r5_1_1.html)。

完整位错的 \(\mathbf b\) 是完整晶体的平移矢量；偏位错则可携带不属于完整晶格平移群的位移，并与层错等面缺陷相连。沿不发生分叉的同一条位错，\(\mathbf b\) 保持不变，\(\boldsymbol\xi\) 可随位置改变。因此局部类型由夹角决定：\(\mathbf b\perp\boldsymbol\xi\) 为刃型，\(\mathbf b\parallel\boldsymbol\xi\) 为螺型，其余为混合型。弯曲位错通常包含不同局部成分，并不要求两端恰好为纯刃和纯螺。

### 线能、芯截断与位错反应

在线性、各向同性弹性体中，远离芯区的直螺位错可写为 \(u_z=b\varphi/(2\pi)\)。剪切应变随距离按 \(b/(2\pi r)\) 衰减。以剪切模量 \(G\) 表示能量密度，对垂直于线的截面积分，得到单位长度弹性能

\[
\frac{E_{\rm el}}{L}=\int_{r_c}^{R}\frac G2\left(\frac{b}{2\pi r}\right)^2 2\pi r\,\mathrm dr
=\frac{Gb^2}{4\pi}\ln\frac R{r_c}.
\]

这里 \(r_c\) 是线性弹性失效处的芯截断，\(R\gg r_c\) 是由边界、其他位错或屏蔽设定的外尺度。结果单位为 \(\mathrm{J\,m^{-1}}\)，尚未包括芯能。相同近似下，直刃位错的弹性能为上式再乘 \(1/(1-\nu)\)，\(\nu\) 为泊松比；强弹性各向异性和复杂边界应使用相应弹性解。

位错节点必须满足按统一方向计数的伯格斯矢量守恒，例如分解反应 \(\mathbf b_1=\mathbf b_2+\mathbf b_3\)。若线长、线类型、截断尺度和环境近似可比，\(b_1^2>b_2^2+b_3^2\) 提示分解可降低弹性线能，这就是 Frank 判据的用途。它不是充分的动力学判据：新生层错面积、芯能、外应力做功与成核势垒都可能改变结果。

例如 fcc 的一个允许分解为

\[
\frac a2[1\bar10]=\frac a6[2\bar1\bar1]+\frac a6[1\bar21].
\]

两条 Shockley 偏位错均位于 \((111)\) 面内；右侧总 \(b^2=a^2/3\)，小于左侧 \(a^2/2\)。偏位错间的弹性排斥与层错能 \(\gamma_{\rm SF}\) 的收缩作用竞争，决定有限分离宽度。其他参数固定时，降低 \(\gamma_{\rm SF}\) 通常增大间距；比例系数仍依赖位错的刃/螺成分和弹性常数。

### 应力驱动、滑移与攀移

在给定应力张量 \(\boldsymbol\sigma\) 下，Peach–Koehler 力密度定义为每单位位错线长所受的力：

\[
\mathbf f=(\boldsymbol\sigma\cdot\mathbf b)\times\boldsymbol\xi,
\qquad [\mathbf f]=\mathrm{N\,m^{-1}}.
\]

由于 \(\boldsymbol\xi\) 是单位向量，量纲核对为 \(\mathrm{Pa}\times\mathrm m=\mathrm{N\,m^{-1}}\)。有限线段的总力需再沿弧长积分。在非螺段，\(\mathbf b\) 与 \(\boldsymbol\xi\) 确定局部滑移面。位错在此面内运动称为滑移，理想情况下无需净吸收或发射点缺陷；垂直于该面的运动含攀移分量，需要与空位或自间隙原子交换物质。

攀移速率受点缺陷输运、缺陷化学势、芯区反应及驱动力制约。温度升高通常会显著加速这些过程，因此攀移常见于高温回复和蠕变；“仅在高温才能发生”不是普遍定律，过饱和点缺陷等条件也可改变其速率。滑移与攀移的守恒性区别见 [Kiel 的位错运动讲义](https://skripte.tf.uni-kiel.de/def_en/kap_5/backbone/r5_3_1.html)。

螺段的 \(\mathbf b\parallel\boldsymbol\xi\)，仅由这两个方向不能选出唯一平面。交滑移是螺段转入另一个允许的、含 \(\mathbf b\) 的滑移面；实际发生仍需克服芯结构和局部势垒。若螺位错已扩展成偏位错，先局部束集等过程可能成为限制步骤。

### 位错增殖与宏观塑性

两端相距 \(L\) 的钉扎位错段受到分解切应力 \(\tau\) 时，单位长度驱动力为 \(\tau b\)。在各向同性常线张力近似下，以 \(\mathcal T\) 表示线张力，圆弧平衡给出 \(\tau b=\mathcal T/R\)。固定两端可达到的半圆形状满足 \(R=L/2\)，因此 Frank–Read 源的临界应力估计为

\[
\tau_c\simeq\frac{2\mathcal T}{bL}.
\]

超过此值后，位错段继续弓出，绕过钉扎端形成新环，并留下可重复工作的源段。\(\mathcal T\) 为力，故右侧单位为应力；真实线张力随方向、芯结构与相互作用变化，公式给出尺度估计。双交滑移能够产生新的钉扎配置，但不是 Frank–Read 机制的必要步骤。

把可移动位错密度 \(\rho_m\) 定义为单位体积内的可动位错线长，单滑移系的平均塑性剪切率满足运动学关系 \(\dot\gamma=\rho_m b\bar v\)，其中 \(\bar v\) 是平均滑移速度。增殖增加 \(\rho_m\)，相互缠结又可能降低 \(\bar v\)；位错更多与流动更快不能简单画等号。

## 各模型观察要点

[伯格斯回路与矢量](../app/web/models/05-defects/Burgers_edge_dislocation.html) 应保持同一回路方向，比较包围相同与不同缺陷的闭合差。改变路径但不改变有向链接数，是检查拓扑不变性的有效操作。

[刃型位错产生及滑移](../app/web/models/05-defects/local_slip_and_edge_dislocation.html)、[螺型位错产生及滑移](../app/web/models/05-defects/local_slip_and_screw_dislocation.html) 与 [混合位错产生及滑移](../app/web/models/05-defects/local_slip_and_mixed_dislocation.html) 应分别比较 \(\mathbf b\)、线方向和运动方向。伯格斯矢量描述跨越已滑移区域的相对位移，不必与位错线本身的推进方向相同。

[位错环的扩张与演化](../app/web/models/05-defects/dislocation_loop.html) 中，一个固定滑移面内的环可以同时含刃、螺和混合段，各段具有相同 \(\mathbf b\)。[全刃型位错环](../app/web/models/05-defects/dislocation_loop_edge.html) 则可取 \(\mathbf b\) 垂直于环面，使所有切向量与 \(\mathbf b\) 垂直；这是棱柱型环的几何。点缺陷聚集可形成此类环，整体滑移与改变环面积所需的攀移应分开观察。

[螺型位错交滑移](../app/web/models/05-defects/cross_slip.html) 与 [双交滑移及位错源](../app/web/models/05-defects/cross_slip_FR.html) 展示平面切换与源配置形成。[刃型位错攀移](../app/web/models/05-defects/climb.html) 展示物质交换：吸收或发射点缺陷改变多余半原子面的终止位置；动画速度本身并不是经过标定的扩散速率。

[扩展位错与层错](../app/web/models/05-defects/extended_dislocation.html) 应同时看偏位错矢量相加、层错面与分离距离。[汤普森四面体与位错反应](../app/web/models/05-defects/thompson_tetrahedron.html) 编码 fcc 中 \(a\langle110\rangle/2\) 的完整位错及相关偏位错反应；先检查矢量守恒及所属滑移面，再比较弹性能，不能只看标量 \(b^2\)。

## 小结

| 量或机制 | 关键关系 | 必须保留的条件 |
|---|---|---|
| 伯格斯矢量 | 有向回路的闭合差 | 固定取向与参考晶体，路径变形不跨越新缺陷 |
| 位错类型 | \(\mathbf b\) 与 \(\boldsymbol\xi\) 的夹角 | 类型是局部性质，\(\boldsymbol\xi\) 为单位切向量 |
| 螺位错线能 | \(E_{\rm el}/L=Gb^2\ln(R/r_c)/(4\pi)\) | 各向同性线性弹性、直线、芯外区域 |
| PK 力密度 | \(\mathbf f=(\boldsymbol\sigma\cdot\mathbf b)\times\boldsymbol\xi\) | 单位为 \(\mathrm{N/m}\)，不是整段总力 |
| 攀移 | 位错与点缺陷交换 | 需要物质通量，不由几何图像单独确定速率 |
| Frank–Read 源 | \(\tau_c\simeq2\mathcal T/(bL)\) | 双端钉扎、常线张力近似 |
| 塑性剪切率 | \(\dot\gamma=\rho_m b\bar v\) | 单滑移系平均运动学关系 |

## 跨模块关联

位错运动与 [塑性及强化](materials-plasticity.md)、[蠕变机制](materials-creep-structures.md) 相连。点缺陷的热力学浓度与动力学通量分别可在 [空位浓度](../app/web/models/11-crystal-chemistry/vacancies.html)、[扩散系数](../app/web/models/11-crystal-chemistry/diffusivity.html) 和 [离子电导](../app/web/models/11-crystal-chemistry/ion_transport.html) 中比较。

固定 \(N\) 个独立等价格点，令 \(n\) 个空位的分数为 \(c_v=n/N\)，并允许原子与表面等库交换。取单空位形成焓 \(\Delta H_f\) 和非配置形成熵 \(\Delta S_f\)，独立格点模型的配置数为 \(\binom Nn\)。在热力学极限下，形成自由能除以 \(Nk_BT\) 为

\[
g(c_v)=c_v\left(\frac{\Delta H_f}{k_BT}-\frac{\Delta S_f}{k_B}\right)
+c_v\ln c_v+(1-c_v)\ln(1-c_v).
\]

由 \(g'(c_v)=0\) 得到

\[
\frac{c_v}{1-c_v}=\exp\left(\frac{\Delta S_f}{k_B}-\frac{\Delta H_f}{k_BT}\right).
\]

常用的指数近似 \(c_v\simeq\exp(\Delta S_f/k_B-\Delta H_f/k_BT)\) 还需 \(c_v\ll1\)。形成浓度不等于迁移速率；后者另受迁移势垒与可用跃迁通道控制。高浓度、相互作用强或非平衡辐照条件下，独立格点的平衡模型需要修正。
