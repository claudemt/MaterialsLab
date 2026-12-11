<!--meta:title=混合、成核、润湿与凝固的化学热力学-->
<!--meta:group=材料化学-->
<!--meta:desc=正则溶液、双切线、形核临界尺寸、Young 接触角和 Scheil 溶质偏析推导。-->

# 混合、成核、润湿与凝固

## 二元固溶体的混合自由能

设 A、B 原子摩尔分数分别为 \(1-x\) 与 \(x\)。理想构型熵按独立格点占据计数可得 \(\Delta S_m=-R[(1-x)\ln(1-x)+x\ln x]\)。若同种与异种原子接触能差用正则溶液参数 \(\Omega\) 近似，则 \(\Delta H_m=\Omega x(1-x)\)。两项相减：

\[
\Delta G_m=RT[(1-x)\ln(1-x)+x\ln x]+\Omega x(1-x).
\]

先求一阶导数，再求二阶导数：

\[
\frac{\partial\Delta G_m}{\partial x}
=RT\ln\frac{x}{1-x}+\Omega(1-2x),
\]

\[
\frac{\partial^2\Delta G_m}{\partial x^2}
=RT\left(\frac1x+\frac1{1-x}\right)-2\Omega
=\frac{RT}{x(1-x)}-2\Omega.
\]

当二阶导数为负时，均匀固溶体对无限小成分起伏不稳定；对称临界点 \(x_c=1/2\) 满足 \(T_c=\Omega/(2R)\)。自旋线是局部失稳边界，*双切线*决定两相共存的平衡组成，两者不应当互相替代。对应 [正则溶液模型](../app/web/models/11-crystal-chemistry/regular_solution.html)。

### 从自由能曲线到温度—成分相图

以下包络针对与温度无关、且 \(\Omega>0\) 的对称正则溶液。对称性给出 \(x_\beta=1-x_\alpha\)，混合自由能的共切线为水平线。因此共存端点满足 \(\partial_x\Delta G_m=0\)，得到共存线与局部失稳线：

\[
T_b(x)=\frac{\Omega(2x-1)}{R\ln[x/(1-x)]},\qquad
T_s(x)=\frac{2\Omega x(1-x)}{R}.
\]

两者在 \(x=1/2\) 相交于 \(T_c=\Omega/(2R)\)。共存线的中点表达式按极限取值；纯组元端点 \(x\to0,1\) 均有 \(T_b\to0\)。界面中 \(\Omega\) 采用 kJ/mol，代入以 J/(mol·K) 为单位的 \(R\) 前需乘 \(10^3\)。当 \(\Omega\le0\) 且 \(T>0\) 时自由能严格凸，不存在该不互溶区。

在两相域内，平均成分 \(x\) 由杠杆规则分配：

\[
f_\beta=\frac{x-x_\alpha}{x_\beta-x_\alpha},\qquad
f_\alpha=1-f_\beta,\qquad
x=f_\alpha x_\alpha+f_\beta x_\beta.
\]

联动界面的左图用同一 \(T\) 截取温度—成分包络，右图显示该温度下的自由能、共切线与曲率。共存线与失稳线之间是均匀态的亚稳区；只有进入 \(G''<0\) 的区间，均匀态才对无限小成分扰动局部不稳定。相分数条表示平衡摩尔分数，不表示实际微结构、相区形状或相分离动力学。

## 经典球核成核势垒

半径 \(r\) 的球形新相晶核产生面积 \(4\pi r^2\) 与体积 \(4\pi r^3/3\)。取单位面积界面能 \(\gamma>0\)，单位体积转变自由能降低幅度 \(\Delta g_v>0\)，总变化为

\[
\Delta G(r)=4\pi r^2\gamma-\frac{4\pi r^3}{3}\Delta g_v.
\]

驻点方程 \(\mathrm d\Delta G/\mathrm dr=8\pi r\gamma-4\pi r^2\Delta g_v=0\) 的非零根为 \(r^*=2\gamma/\Delta g_v\)，继续代回得到

\[
\Delta G^*=\frac{16\pi\gamma^3}{3\Delta g_v^2}.
\]

对无量纲半径 \(u=r/r^*\)，消去材料参数后统一曲线为

\[
\frac{\Delta G(r)}{\Delta G^*}=3u^2-2u^3.
\]

交互 [经典成核模型](../app/web/models/11-crystal-chemistry/nucleation.html) 的横纵坐标就是这一普适结果。势垒越大并不直接等于形核速率越低多少，因为还需原子附着动力学与前因子。

## 润湿角与界面自由能

对光滑均匀的固体表面，接触线处沿平面的界面力平衡给出 Young 方程

\[
\gamma_{SV}=\gamma_{SL}+\gamma_{LV}\cos\theta.
\]

因此 \(\cos\theta=(\gamma_{SV}-\gamma_{SL})/\gamma_{LV}\)，其数值必须处在 \([-1,1]\) 才有有限接触角解。若计算比值大于 1，则表示理想完全润湿倾向，不能将反余弦作用于一个超过定义域的值。可逆分离的 Dupré 黏附功为 \(W_{ad}=\gamma_{SV}+\gamma_{LV}-\gamma_{SL}\)。模型包括 [接触角和黏附功](../app/web/models/11-crystal-chemistry/contact_angle.html)。

## Scheil 偏析式的质量守恒推导

固液界面局部平衡时 \(C_s=kC_l\)，这里 \(k\) 是分配系数。假定液相充分混匀、固相无反扩散。剩余液体中的溶质量是 \((1-f_s)C_l\)，每凝固质量分数 \(\mathrm df_s\) 转入固体的溶质为 \(C_s\mathrm df_s\)。溶质守恒为

\[
\mathrm d[(1-f_s)C_l]=-kC_l\mathrm df_s.
\]

对左边展开，得 \((1-f_s)\mathrm dC_l-C_l\mathrm df_s=-kC_l\mathrm df_s\)，整理为

\[
\frac{\mathrm dC_l}{C_l}=(1-k)\frac{\mathrm df_s}{1-f_s}.
\]

从 \(f_s=0\)、\(C_l=C_0\) 积分到一般凝固分数，得到 \(C_l=C_0(1-f_s)^{k-1}\)，最终

\[
C_s=kC_0(1-f_s)^{k-1}.
\]

[凝固偏析模型](../app/web/models/11-crystal-chemistry/scheil.html) 中，当 \(k<1\) 且 \(f_s\to1\) 时形式上发散，此时“固相零扩散、液相无限混合”的极限假设已不能保证可用，尤其当出现共晶、有限溶解度或液相体积分数趋零时。
