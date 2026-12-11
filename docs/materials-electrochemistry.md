<!--meta:title=电化学、腐蚀与离子输运-->
<!--meta:group=材料化学-->
<!--meta:desc=从 Gibbs 自由能推出电极电势与动力学，贯通缺陷化学和固体离子输运。-->

# 电化学、腐蚀与离子输运

化学反应可能同时受**热力学反应方向、界面电子转移动力学、溶液输运与固体缺陷扩散**四种不同约束。平衡电极电势回答“反应是否有驱动力”，电流密度回答“反应能多快发生”，两者不是同一个物理量。

相关交互：[Nernst 电势](../app/web/models/11-crystal-chemistry/nernst.html)、[Butler–Volmer 界面动力学](../app/web/models/11-crystal-chemistry/butler_volmer.html)、[理想离子电导](../app/web/models/11-crystal-chemistry/ion_transport.html)、[扩散系数](../app/web/models/11-crystal-chemistry/diffusivity.html)、[空位热激活](../app/web/models/11-crystal-chemistry/vacancies.html)、[Ellingham 氧分压](../app/web/models/11-crystal-chemistry/ellingham.html)、[表面吸附](../app/web/models/11-crystal-chemistry/langmuir_adsorption.html)。

## 电势来自 Gibbs 自由能

以还原反应 \(\mathrm{Ox}+ne^-\rightleftharpoons\mathrm{Red}\) 为例。反应标准自由能与标准还原电势满足 \(\Delta_rG^\circ=-nFE^\circ\)，对一般非标准活度则有

\[
\Delta_rG=\Delta_rG^\circ+RT\ln Q=-nFE.
\]

两式相减得

\[
-nF(E-E^\circ)=RT\ln Q
\quad\Longrightarrow\quad
E=E^\circ-\frac{RT}{nF}\ln Q.
\]

这里 \(Q\) 是无量纲反应商，固体纯相的活度在标准近似下取 1，离子活度通常不应简单用浓度代替。298 K 时 \(2.303RT/F\approx0.0592\,\mathrm V\)，所以对一电子反应，十倍反应商变化对应约 59 mV 的电势移动。

## 从平衡电流到界面动力学

在平衡点附近，氧化与还原方向的部分电流大小均约为交换电流密度 \(j_0\)，净电流为零。过电势 \(\eta=E-E_{eq}\) 改变反应活化自由能。以电荷转移系数 \(\alpha\) 为模型参数，则

\[
j=j_0\left[\exp\left(\frac{\alpha nF\eta}{RT}\right)-\exp\left(-\frac{(1-\alpha)nF\eta}{RT}\right)\right].
\]

若 \(|nF\eta|\ll RT\)，对指数分别展开到一阶，两个常数项抵消，得到

\[
j\simeq j_0\left(\frac{\alpha nF\eta}{RT}+\frac{(1-\alpha)nF\eta}{RT}\right)=\frac{nFj_0}{RT}\eta.
\]

因此近零过电势是线性电荷转移电阻区域，其面积比电阻约为 \(R_{ct}=RT/(nFj_0)\)。大过电势下若只有单侧反应贡献占优，则可得到 Tafel 对数关系，但扩散极限电流、电极膜阻抗与溶液欧姆降会使真实曲线偏离无限指数增长。

## 腐蚀电流与腐蚀电位

在开放的腐蚀体系中，金属的阳极溶解和氧还原或析氢等阴极反应耦合。混合电位 \(E_{corr}\) 由总阳极电流与总阴极电流的大小平衡确定，此处净外电流可为零，但各部分反应仍在进行，因此存在有限的腐蚀电流密度 \(j_{corr}\)。**腐蚀电位不等于腐蚀速率**：后者还取决于交换电流、传质、界面面积和电化学反应的电子数。

若已知金属密度 \(\rho\)、摩尔质量 \(M\)、溶解反应电子数 \(n\) 与腐蚀电流密度 \(j_{corr}\)，Faraday 定律给出理想均匀腐蚀的厚度下降速度

\[
\frac{\mathrm dh}{\mathrm dt}=\frac{j_{corr}M}{nF\rho}.
\]

例如取某二价金属 \(j_{corr}=0.1\,\mathrm{A/m^2}\)、\(M=0.05585\,\mathrm{kg/mol}\)、\(\rho=7870\,\mathrm{kg/m^3}\)，则速度约为 \(3.7\times10^{-12}\,\mathrm{m/s}\)，即约 \(0.12\,\mathrm{mm/year}\)。这个结果假定电子效率为 100%、表面均匀溶解，不适用于孔蚀深度预测。

## 固体离子电导与跳跃扩散

带电粒子数密度 \(n\) 和电荷 \(q\) 的漂移电流密度为 \(j=nqv_d\)。若迁移率定义为 \(v_d=\mu E\)，则电导率 \(\sigma=nq\mu\)。在稀独立粒子、局部热平衡假设下，Einstein 关系为 \(D=\mu k_BT/q\)，于是

\[
\sigma=\frac{nq^2D}{k_BT}.
\]

这表达了一个经常混淆的问题：空位浓度增加不自动意味着导电率按同样倍数增加；空位可与掺杂离子缔合，迁移势垒和迁移相关性也可能发生变化。[理想离子电导](../app/web/models/11-crystal-chemistry/ion_transport.html) 仅展示这些效应被忽略的基准关系。
