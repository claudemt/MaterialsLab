<!--meta:title=材料力学：应力、应变与失效-->
<!--meta:group=材料力学-->
<!--meta:desc=16 个交互模型贯通本构、弹性各向异性、塑性、断裂、疲劳、蠕变、梁柱结构与复合材料。-->

# 材料力学：从晶体中的键到结构失效

材料力学在原子尺度回答键与晶格为何具有刚度，在介观尺度回答位错和裂纹为何改变强度，在结构尺度回答载荷、几何与边界条件如何共同决定变形与失效。这三个尺度不能用一个经验公式替代。

## 模型目录

| 理论层级 | 可交互模型 | 主要观测量 |
|---|---|---|
| 线弹性 | [单轴弹塑性](../app/web/models/12-mechanics/elastic_plastic.html)、[泊松效应](../app/web/models/12-mechanics/poisson.html) | 应力、应变、屈服点 |
| 晶体各向异性 | [立方晶体杨氏模量](../app/web/models/12-mechanics/cubic_E.html)、[平面应力莫尔圆](../app/web/models/12-mechanics/mohr.html) | 方向模量、主应力 |
| 晶体塑性 | [Schmid 分解剪应力](../app/web/models/12-mechanics/schmid.html)、[Hall–Petch 强化](../app/web/models/12-mechanics/hall_petch.html) | 滑移驱动力、晶粒强化 |
| 断裂 | [Griffith 起裂](../app/web/models/12-mechanics/griffith.html)、[Irwin 应力强度因子](../app/web/models/12-mechanics/irwin.html) | 起裂应力、断裂韧度 |
| 寿命 | [Paris 疲劳扩展](../app/web/models/12-mechanics/fatigue_paris.html)、[稳态蠕变](../app/web/models/12-mechanics/creep.html) | 扩展周次、蠕变速率 |
| 应力集中 | [圆孔 Kirsch 解](../app/web/models/12-mechanics/kirsch.html) | 孔缘局域应力 |
| 结构构件 | [简支梁弯曲](../app/web/models/12-mechanics/beam.html)、[Euler 柱屈曲](../app/web/models/12-mechanics/buckling.html)、[圆轴扭转](../app/web/models/12-mechanics/torsion.html) | 挠度、临界荷载、扭矩 |
| 多相与热载荷 | [连续纤维复合材料](../app/web/models/12-mechanics/composites.html)、[约束热应力](../app/web/models/12-mechanics/thermal_stress.html) | 有效模量、热胀应力 |

## 小应变与应力张量

位移场 \(\mathbf u(\mathbf x)\) 的小应变张量为对称位移梯度：

\[
\varepsilon_{ij}=\frac12(\partial_i u_j+\partial_j u_i).
\]

应力张量 \(\sigma_{ij}\) 描述作用在法向为 \(n_j\) 的面上的牵引 \(t_i=\sigma_{ij}n_j\)。在无体偶力的经典连续介质中，由角动量平衡得 \(\sigma_{ij}=\sigma_{ji}\)。静态平衡方程为 \(\partial_j\sigma_{ij}+f_i=0\)，它只提供三个方程；封闭问题还需材料本构关系与边界条件。

各向同性小变形弹性本构是

\[
\sigma_{ij}=2\mu\varepsilon_{ij}+\lambda\varepsilon_{kk}\delta_{ij},
\]

其中 \(\mu\) 为剪切模量、\(\lambda\) 为 Lamé 第一常数。对单轴应力状态，\(E=\mu(3\lambda+2\mu)/(\lambda+\mu)\)、\(\nu=\lambda/[2(\lambda+\mu)]\)。在稳定各向同性弹性体中通常取 \(E>0\)、\(-1<\nu<1/2\)。

## 弹性与屈服的区别

单轴线弹性段满足 \(\sigma=E\varepsilon\)，加载后卸载会恢复初始长度。屈服以后，材料会产生永久塑性变形；[双线性应力–应变](../app/web/models/12-mechanics/elastic_plastic.html) 用实验可拟合的切线模量描述一种简化的加工硬化。宏观屈服强度不是原子键被一次性拉断的强度，普通金属的屈服主要由位错运动开始的条件决定。

## 屈服、断裂与稳定性并非同一种极限

- 屈服判据涉及塑性滑移或等效应力，例如 von Mises 应力 \(\sigma_{eq}=\sqrt{3s_{ij}s_{ij}/2}\)；
- 断裂判据涉及裂纹尖端驱动力，例如 \(K_I\ge K_{Ic}\) 或 \(G\ge G_c\)；
- 稳定性判据涉及结构整体的几何分岔，例如 Euler 柱 \(P\ge P_{cr}\)。

一根低屈服强度的短粗柱可能先塑性屈服，而一根高强细长柱可能在材料未屈服时先失稳。强度、刚度、韧度是彼此独立的性能指标，不能将“硬材料”直接等同于“韧材料”。

后续定量推导分别见 [弹性张量与应力变换](materials-elasticity.md)、[位错滑移与强化](materials-plasticity.md)、[断裂和疲劳](materials-fracture.md)、[蠕变与构件稳定性](materials-creep-structures.md)。
