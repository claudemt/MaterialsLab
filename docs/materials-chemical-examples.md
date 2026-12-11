<!--meta:title=典型无机材料的化学实例与计算-->
<!--meta:group=材料化学-->
<!--meta:desc=NaCl、CsCl、ZnS、MgO、掺杂氧化锆、过渡金属配位、锂离子电池的具体物理化学计算。-->

# 典型无机材料：从化学式到可计算性质

## NaCl：岩盐结构与高配位的静电稳定

NaCl 的理想岩盐结构中每个 Na⁺ 由六个 Cl⁻ 围绕、每个 Cl⁻ 同样由六个 Na⁺ 围绕，整体是互相穿插的两个面心立方子点阵。若立方晶胞边长为 \(a\)，最近邻距为 \(r_0=a/2\)；一个常规晶胞含四个 NaCl 化学式单位，因此密度为

\[
\rho=\frac{4M_{\rm NaCl}}{N_Aa^3}.
\]

例如以 \(a\approx0.564\,\mathrm{nm}\)、\(M_{\rm NaCl}=58.44\,\mathrm{g/mol}\) 估算，得到 \(\rho\approx2.16\,\mathrm{g/cm^3}\)。[晶格能模拟](../app/web/models/11-crystal-chemistry/born_lande.html) 中最近邻距离取约 \(0.282\,\mathrm{nm}\)，与 \(a/2\) 一致。**晶胞总粒子数与化学式单位数是两个不同的计数对象**：一个常规晶胞含四个 Na⁺ 和四个 Cl⁻，共有八个离子、四个化学式单位。

## CsCl：不能把结构类型直接当作 Bravais 点阵

CsCl 结构中一类离子位于立方体八个顶点，另一类位于体心；其配位数为 8。由于两种离子化学种类不同，将体心原子与顶点原子互换的平移不能保持完整晶体结构，因此 CsCl 的 **Bravais 点阵是简单立方**，原胞基底包含两个不同种类的原子，而不是“体心立方 Bravais 点阵”。

CsCl 最近邻距离为体对角线一半，\(r_0=\sqrt3a/2\)，如果把两个离子半径视为相切，则 \(r_++r_-=\sqrt3a/2\)。这一表达式可与 [离子半径比模型](../app/web/models/11-crystal-chemistry/radius_ratio.html) 联立用于几何比较，但结构是否稳定还取决于具体阳阴离子的自由能。

## ZnS：闪锌矿与纤锌矿

ZnS 常见的闪锌矿（立方）与纤锌矿（六方）多型分别对应阴离子子晶格的 ABCABC 与 ABAB 堆垛，但两者中 Zn 与 S 的理想局域配位均为四面体。该事实说明局域配位**并不唯一确定**长程堆垛或空间群。若把 ZnS 看作强混合离子—共价键材料，只用硬球半径比判断结构会漏掉成键方向性。

## MgO：二价离子晶体的库仑能

Born–Landé 晶格能中电荷因子是 \(|z_+z_-|\)。MgO 的名义离子价数分别为 \(+2\) 与 \(-2\)，故电荷因子为 4；NaCl 为 1。其他参数不变时库仑项会增加四倍，但不同晶体的最近邻距、排斥指数以及极化可同时改变，不能据此简单认定实验熔点恰为四倍。[晶格能](../app/web/models/11-crystal-chemistry/born_lande.html) 中可直接调节电荷数观察这类尺度变化。

## 掺杂氧化锆：化学计量与氧空位

以 Y³⁺ 取代 ZrO₂ 中的 Zr⁴⁺，晶体中每发生两次有效负电荷取代，需要一个二价有效正电荷的氧空位补偿。在 Kröger–Vink 记号下可写出典型受主掺杂反应：

\[
\mathrm{Y_2O_3}\ \xrightarrow{\mathrm{ZrO_2}}\ 2\mathrm{Y}_{\mathrm{Zr}}^{\prime}+V_{\mathrm O}^{\bullet\bullet}+3\mathrm O_{\mathrm O}^{\times}.
\]

因此理想电中性条件为 \(2[V_{\mathrm O}^{\bullet\bullet}]\approx[\mathrm{Y}_{\mathrm{Zr}}^{\prime}]\)，这里浓度必须选取相同的归一化方式。氧空位作为扩散载体可以促进高温氧离子输运，但实际迁移率还受空位—掺杂离子缔合、迁移势垒和晶界电阻影响；可结合 [空位形成](../app/web/models/11-crystal-chemistry/vacancies.html)、[扩散系数](../app/web/models/11-crystal-chemistry/diffusivity.html)、[离子电导](../app/web/models/11-crystal-chemistry/ion_transport.html) 观察温度与载流子浓度的不同作用。

## 过渡金属离子：价态与配体场不可混同

在八面体配位的 \(d^6\) 金属中心上，选择高自旋或低自旋由能级分裂与配对代价竞争。两种状态都可有同一整数氧化态，但未成对电子数不同，因此磁矩不同。若使用自旋纯贡献近似，\(\mu_{\rm spin}\approx\sqrt{n_u(n_u+2)}\,\mu_B\)，高自旋 \(d^6\) 的 \(n_u=4\)，低自旋 \(n_u=0\)。这是一种典型的**化学价态不变而磁响应变化**的例子，轨道磁矩与自旋–轨道耦合会修正实际数值。

## 锂离子电池：自由能与电化学电势

当一摩尔反应转移 \(n\) 摩尔电子时，若电池开路电压近似可逆，则 \(\Delta_rG=-nFE\)。若取 \(n=1\)、\(E=3.7\,\mathrm V\)，则可逆电功的量级为

\[
|\Delta_rG|=(96485\,\mathrm{C/mol})(3.7\,\mathrm V)
\approx357\,\mathrm{kJ/mol}.
\]

这是按转移一摩尔电子定义的反应自由能，不应与按每摩尔电极材料或每千克电池的比能量混淆。若电极活度随嵌锂状态变化，电压由 [Nernst 关系](../app/web/models/11-crystal-chemistry/nernst.html) 和非理想固溶体自由能共同决定；在强相互作用体系还可能出现相共存平台。[正则溶液自由能](../app/web/models/11-crystal-chemistry/regular_solution.html) 可帮助理解相分离平台出现的热力学条件，但不足以直接预测某特定电极的实际电压曲线。

## 钙钛矿 ABO₃：几何容忍因子与结构转变

在理想立方钙钛矿中，B 位阳离子与氧构成顶点共享的 BO₆ 八面体，B–O 距离近似为 \(a/2\)。A 位阳离子位于立方体中心，与最近邻氧的距离为 \(a/\sqrt2\)，故在硬球近似下将两种距离消去晶胞参数可得

\[
t=\frac{r_A+r_O}{\sqrt2(r_B+r_O)}.
\]

采用 Sr²⁺ 十二配位有效半径 0.144 nm、Ti⁴⁺ 六配位 0.0605 nm 和氧离子 0.140 nm，可得到 \(t\approx1.002\)。这提示几何上接近理想立方构型，但八面体倾转、铁电软模、应力和温度仍可能导致相变。调整 [容忍因子](../app/web/models/11-crystal-chemistry/perovskite_tolerance.html) 的有效半径只能比较结构几何，不直接给出转变温度。

## Langmuir 吸附与催化表面

独立等能位点的吸附动力学可写成 \(\mathrm d\theta/\mathrm dt=k_ap(1-\theta)-k_d\theta\)，达到平衡时 \(k_ap(1-\theta)=k_d\theta\)。令 \(K=k_a/k_d\)，可得 \(\theta=Kp/(1+Kp)\)。当 \(p=1/K\) 时达到半覆盖，压力继续升高后逐渐饱和。[吸附等温线](../app/web/models/11-crystal-chemistry/langmuir_adsorption.html) 可直观比较位点常数与气体分压的作用。

## 氧化物稳定性与氧分压

对反应 \(M+\tfrac12O_2\to MO\)，若凝聚相活度取 1，平衡反应商为 \(Q=(p_{O_2}/p^\circ)^{-1/2}\)。利用 \(\Delta G=\Delta H^\circ-T\Delta S^\circ+RT\ln Q=0\)，整理得到

\[
\log_{10}\frac{p_{O_2}}{p^\circ} =\frac{2(\Delta H^\circ-T\Delta S^\circ)}{RT\ln10}.
\]

[Ellingham 模型](../app/web/models/11-crystal-chemistry/ellingham.html) 的输出为平衡氧分压的对数而不是材料的腐蚀电流；实际反应速率还由界面动力学控制。

## 分子构型和点群

同一组键连关系未必对应唯一点群。以乙烷为例，交错式理想构象是 \(D_{3d}\)，重叠式为 \(D_{3h}\)；水的弯曲结构是 \(C_{2v}\)，线性 CO₂ 是 \(D_{\infty h}\)，而正四面体甲烷是 \(T_d\)。这类对称性不是把分子“贴上一个标签”就完成了：群元必须逐一保持核构型。

可直接进入[22 个分子点群三维实例](../app/web/molecules/index.html)，逐个核查旋转、反演与镜面对具体核的置换；理论推导见[分子点群专题](molecular-point-groups.md)。
