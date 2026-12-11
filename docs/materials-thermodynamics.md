<!--meta:title=热力学和相图-->
<!--meta:group=材料科学-->
<!--meta:desc=自由能曲线、公切线与杠杆定律，把一张相图还原为两相平衡的几何条件。-->

# 热力学和相图

本模块对应模型：

- [规则溶液的自由能—成分曲线](../app/web/models/06-thermodynamics/regular_solution_Gx.html)
- [二元匀晶相图](../app/web/models/06-thermodynamics/phase_diagram_isomorphous.html)
- [二元共晶相图](../app/web/models/06-thermodynamics/phase_diagram_binary.html)
- [二元共析相图](../app/web/models/06-thermodynamics/phase_diagram_eutectoid.html)
- [二元包晶相图](../app/web/models/06-thermodynamics/phase_diagram_peritectic.html)
- [二元包析相图](../app/web/models/06-thermodynamics/phase_diagram_peritectoid.html)
- [二元偏晶相图](../app/web/models/06-thermodynamics/phase_diagram_monotectic.html)
- [生成稳定化合物的相图](../app/web/models/06-thermodynamics/phase_diagram_compound.html)
- [铁碳相图](../app/web/models/06-thermodynamics/phase_diagram_fe_c.html)
- [三元共晶相图](../app/web/models/06-thermodynamics/phase_diagram_ternary.html)
- [能量地形与热激活](../app/web/models/06-thermodynamics/thermal_activation_landscape.html)
- [G-T 曲线与过冷度](../app/web/models/06-thermodynamics/g_vs_t_melting.html)
- [混合熵与焓的棋盘](../app/web/models/06-thermodynamics/mixing_lattice.html)
- [自由能曲线长出相图](../app/web/models/06-thermodynamics/gx_to_eutectic.html)
- [埃林厄姆图与分压换算尺](../app/web/models/06-thermodynamics/ellingham_nomograph.html)
- [单组分 p-T 图与相界斜率](../app/web/models/06-thermodynamics/pt_clapeyron.html)

## 核心物理

恒温恒压下平衡态取吉布斯自由能 \(G=H-TS\) 最小。二元溶液写成

\[
G(x)=xG_B+(1-x)G_A+\Omega x(1-x)+RT[x\ln x+(1-x)\ln(1-x)].
\]

前两项为纯组元贡献，混合熵 \(-RT\sum x_i\ln x_i\) 总是把曲线拉向中间凹，相互作用能 \(\Omega=ZN_A(z_{AB}-z_{AA}/2-z_{BB}/2)\) 为正时把曲线向两边凸。两相共存时，两相自由能曲线存在一条公切线；**两个切点的横坐标**分别给出平衡成分 \(x_\alpha,x_\beta\)，而总组成 \(x_0\) 只决定相份。相份由杠杆定律给出：

\[
f^\alpha=\frac{x_\beta-x_0}{x_\beta-x_\alpha},\qquad f^\beta=\frac{x_0-x_\alpha}{x_\beta-x_\alpha}.
\]

温度改变使 \(G\) 曲线相对形状移动，公切点的轨迹连成液相线/固相线，公切于三点的等温线即三相水平线。

下列交互式二元匀晶、共晶、共析、包晶、包析、偏晶及中间化合物**相图模板的边界由预设线段或光滑曲线构造**，用于练习相区识别与杠杆定理。它们不代表由某套实际成分依赖的各相 Gibbs 自由能统一求得的热力学平衡预测；不能从图中的任意相界反推出真实材料的潜热、活度系数或相稳定性。要验证真实相平衡，还需要各相一致的 \(G^{\phi}(T,x)\) 及公切线条件。

经典三相反应（冷却方向）：

\[
\begin{aligned}
\text{共晶}\quad L&\to\alpha+\beta,\\
\text{包晶}\quad L+\alpha&\to\beta,\\
\text{共析}\quad \gamma&\to\alpha+\beta,\\
\text{包析}\quad \alpha+\gamma&\to\beta,\\
\text{偏晶}\quad L_1&\to L_2+\alpha.
\end{aligned}
\]

单组分相界斜率由 Clapeyron 方程给出 \(dP/dT=\Delta H/(T\Delta V)\)；反应速率则受热激活控制 \(k\propto e^{-Q/RT}\)。

## 各模型观察要点

[规则溶液的自由能—成分曲线](../app/web/models/06-thermodynamics/regular_solution_Gx.html)：调 \(\Omega/RT\)，区分自由能曲线的局部曲率失稳（旋节线）和由公切线确定的平衡共存组成（双节线）。

[二元匀晶相图](../app/web/models/06-thermodynamics/phase_diagram_isomorphous.html)：液相线在上固相线在下，固溶体全程连续，杠杆定律直接读出两相份。

[二元共晶相图](../app/web/models/06-thermodynamics/phase_diagram_binary.html)：水平线处 \(L\to\alpha+\beta\)，共晶温度与三相组成由液相、\(\alpha\) 相及 \(\beta\) 相的化学势平衡共同决定，不能单独从液相自由能的极小值猜出。

[二元共析相图](../app/web/models/06-thermodynamics/phase_diagram_eutectoid.html)：从固相 \(\gamma\) 同时析出两固相 \(\alpha+\beta\)，铁碳中即奥氏体分解为珠光体。

[二元包晶相图](../app/web/models/06-thermodynamics/phase_diagram_peritectic.html)：水平线处液相与初生固相反应生成新固相，未反应完的两相被包晶反应隔开。

[二元包析相图](../app/web/models/06-thermodynamics/phase_diagram_peritectoid.html)：两固相反应生成第三个固相，无液相参与；反应动力学与产物形貌需由扩散距离、界面迁移和具体材料决定。

[二元偏晶相图](../app/web/models/06-thermodynamics/phase_diagram_monotectic.html)：在偏晶温度发生 \(L_1\to\alpha+L_2\)，由一种液相生成固相与另一种液相。较高温度的两液相区是液液不互溶；是否出现重力分层还取决于密度差、润湿与动力学。

[生成稳定化合物的相图](../app/web/models/06-thermodynamics/phase_diagram_compound.html)：具有确定成分的中间化合物可出现一致熔化或包晶分解；相图峰顶形状并非仅由化合物稳定程度决定。

[铁碳相图](../app/web/models/06-thermodynamics/phase_diagram_fe_c.html)：叠合钢/铸铁分界、共晶点 4.3%C、共析点 0.77%C，是热处理与铸造工艺的地图。

[三元共晶相图](../app/web/models/06-thermodynamics/phase_diagram_ternary.html)：用三角重心坐标描述 \(c_A+c_B+c_C=1\) 的组成变化。若三相端点组成\(\mathbf c^{\alpha},\mathbf c^{\beta},\mathbf c^{\gamma}\) 已知，则整体组成必须满足 \(\mathbf c=f_\alpha\mathbf c^{\alpha}+f_\beta\mathbf c^{\beta}+f_\gamma\mathbf c^{\gamma}\)，并且 \(f_i\ge0\)、\(\sum_i f_i=1\)。两相杠杆定理亦须沿真实结线计算；端点在某组元方向上相同，就不能拿该组元的差作分母。当前互动模型仅用假设的理想相端点演示组成守恒，并没有三元 Gibbs 自由能函数、热力学数据库或真实结线数据，因此图上的示意相份额不应作为具体材料的平衡预测。

[能量地形与热激活](../app/web/models/06-thermodynamics/thermal_activation_landscape.html)：粒子越过势垒的速率随温度指数上升，势垒高度 \(Q\) 即激活能。

[G-T 曲线与过冷度](../app/web/models/06-thermodynamics/g_vs_t_melting.html)：液固自由能交点定义熔点。过冷度 \(\Delta T=T_m-T\) 是温差；凝固驱动力为每摩尔自由能差 \(D=G_L-G_\alpha\)，近熔点满足 \(D\simeq\Delta H_m\Delta T/T_m\)。

[混合熵与焓的棋盘](../app/web/models/06-thermodynamics/mixing_lattice.html)：随机撒黑棋看熵增能量，邻居相互作用计数得焓，两者竞争即 \(\Omega\) 的微观来源。

[自由能曲线长出相图](../app/web/models/06-thermodynamics/gx_to_eutectic.html)：逐温度平移公切线，切点轨迹在 \(T-x\) 平面上描出完整相图边界。

[埃林厄姆图与分压换算尺](../app/web/models/06-thermodynamics/ellingham_nomograph.html)：氧化物生成自由能对 \(T\) 作图，斜率即生成熵，叠加分压尺可直接读平衡氧分压。

[单组分 p-T 图与相界斜率](../app/web/models/06-thermodynamics/pt_clapeyron.html)：水的固液线斜率为负（冰浮），多数物质为正，根在 \(\Delta V\) 符号。

## 小结

| 反应 | 冷却方向 | 自由度 |
|---|---|---|
| 共晶 | \(L\to\alpha+\beta\) | 三相线 \(f=0\) |
| 包晶 | \(L+\alpha\to\beta\) | 三相线 |
| 共析 | \(\gamma\to\alpha+\beta\) | 三相线，全固相 |
| 包析 | \(\alpha+\gamma\to\beta\) | 三相线 |
| 偏晶 | \(L_1\to L_2+\alpha\) | 两液一固 |

| 公式 | 含义 |
|---|---|
| \(G=H-TS\) | 平衡判据 |
| 公切线 | 两相化学势相等 \(\mu_i^\alpha=\mu_i^\beta\) |
| 杠杆定律 | 相份由杠杆臂长比给出 |
| \(dP/dT=\Delta H/(T\Delta V)\) | 单组分相界斜率 |
| \(k\propto e^{-Q/RT}\) | 热激活速率 |

## 跨模块关联

凝固偏析、混合物分相、晶核势垒及接触润湿的同一组 Gibbs 自由能出发的计算见 [混合、成核与凝固](materials-chem-thermodynamics.md)，其中包含逐式积分。


对于对称正则溶液，曲率

\[
\frac{\partial^2 G_m}{\partial x^2}=\frac{RT}{x(1-x)}-2\Omega
\]

决定局部稳定性。只有 \(\Omega>0\) 且 \(T<\Omega/(2R)\) 时才存在两条自旋失稳边界；当 \(\Omega\leq0\) 时该曲率处处为正，不存在自旋失稳区。
