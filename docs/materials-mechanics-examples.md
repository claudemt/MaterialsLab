<!--meta:title=材料力学综合计算例题-->
<!--meta:group=材料力学-->
<!--meta:desc=单轴拉伸、主应力、Griffith 起裂、疲劳积分、梁与屈曲的完整代入计算。-->

# 材料力学综合计算例题

## 例一：给定杨氏模量、泊松比与单轴载荷

一块各向同性金属试样的初始长度为 \(L_0=100\,\mathrm{mm}\)，横截面积为 \(A=40\,\mathrm{mm^2}\)，杨氏模量为 \(E=200\,\mathrm{GPa}\)，泊松比 \(\nu=0.30\)。施加轴向力 \(F=8.0\,\mathrm{kN}\)，并假定材料保持弹性。求轴向应力、轴向伸长、横向应变及体积应变。

轴向应力由力除以截面积给出：

\[
\begin{aligned}
\sigma&=\frac FA
=\frac{8000\,\mathrm N}{40\times10^{-6}\,\mathrm{m^2}}\\
&=200\,\mathrm{MPa}.
\end{aligned}
\]

轴向应变为

\[
\varepsilon_{xx}=\frac\sigma E=\frac{200\,\mathrm{MPa}}{200\times10^3\,\mathrm{MPa}}=10^{-3}.
\]

于是伸长 \(\Delta L=\varepsilon_{xx}L_0=0.1\,\mathrm{mm}\)，两横向小应变均为 \(-\nu\varepsilon_{xx}=-3\times10^{-4}\)，一阶体积应变为 \((1-2\nu)\varepsilon_{xx}=4\times10^{-4}\)。各应变无量纲，但 \(\Delta L\) 有长度量纲；不能把二者混写。

## 例二：从实际平面应力矩阵求主应力

令 \(\boldsymbol\sigma=\begin{pmatrix}160&50\\50&40\end{pmatrix}\,\mathrm{MPa}\)。特征方程为

\[
\det\begin{pmatrix}160-\lambda&50\\50&40-\lambda\end{pmatrix}
=(160-\lambda)(40-\lambda)-2500=0.
\]

展开得到 \(\lambda^2-200\lambda+3900=0\)，配方 \((\lambda-100)^2=6100\)，所以

\[
\sigma_{1,2}=100\pm\sqrt{6100}
\approx178.1\,\mathrm{MPa},\ 21.9\,\mathrm{MPa}.
\]

面内最大剪应力 \(\tau_{max}=\sqrt{6100}\approx78.1\,\mathrm{MPa}\)。在 [莫尔圆](../app/web/models/12-mechanics/mohr.html) 中用同样的三个输入，可同时验证本征值及应力圆半径。

## 例三：中心裂纹的起裂应力

一块理想脆性玻璃板有中心贯穿裂纹总长 \(0.10\,\mathrm{mm}\)，即**半长** \(a=0.05\,\mathrm{mm}=5\times10^{-5}\,\mathrm m\)。取 \(E=70\,\mathrm{GPa}\)、每个新表面的表面能 \(\gamma=1\,\mathrm{J/m^2}\)，平面应力 Griffith 判据给出

\[
\sigma_c=\sqrt{\frac{2E\gamma}{\pi a}}
=\sqrt{\frac{2\times70\times10^9\times1}{\pi\times5\times10^{-5}}}\,\mathrm{Pa}
\approx29.9\,\mathrm{MPa}.
\]

应力与裂纹半长的平方根成反比，若总裂纹长度增为四倍，临界应力降为一半。不能把题目中的总裂纹长度 \(2a\) 误当作公式中的 \(a\)。本算例是纯表面能的脆性极限，实际材料还需测试断裂韧度。对应 [Griffith 模型](../app/web/models/12-mechanics/griffith.html)。

## 例四：常幅载荷 Paris 疲劳寿命

取 \(\Delta\sigma=80\,\mathrm{MPa}\)，几何因子 \(Y=1\)，Paris 系数 \(C=10^{-12}\,\mathrm{m/cycle}/(\mathrm{MPa}\sqrt{\mathrm m})^3\)，指数 \(m=3\)，初始裂纹半长 \(a_0=0.5\,\mathrm{mm}\)。假定稳定扩展只延续至 \(a_f=5\,\mathrm{mm}\)，其后不再用本方程。

先代入 \(\Delta K=Y\Delta\sigma\sqrt{\pi a}\) 到 Paris 微分方程：

\[
\frac{\mathrm da}{\mathrm dN}=C(\Delta\sigma\sqrt\pi)^3a^{3/2},
\qquad
\mathrm dN=\frac{a^{-3/2}\,\mathrm da}{C(\Delta\sigma\sqrt\pi)^3}.
\]

积分可得

\[
N=\frac{2(a_0^{-1/2}-a_f^{-1/2})}{C(\Delta\sigma\sqrt\pi)^3}.
\]

长度必须用米，代入 \(a_0=5\times10^{-4}\,\mathrm m\)、\(a_f=5\times10^{-3}\,\mathrm m\) 便有数量级约 \(2.1\times10^7\) 周次。这个周次是理想稳定扩展阶段，不是材料疲劳 S–N 曲线中的总寿命。[疲劳模型](../app/web/models/12-mechanics/fatigue_paris.html) 可用于改变不同载荷和裂纹初值，进行数量级比较。

## 例五：简支梁的强度与刚度约束

一根矩形截面梁，\(L=1.2\,\mathrm m\)，\(b=50\,\mathrm{mm}\)，\(h=70\,\mathrm{mm}\)，\(E=70\,\mathrm{GPa}\)，中点施加 \(F=1500\,\mathrm N\)。面积二次矩为

\[
I=\frac{bh^3}{12}
=\frac{0.05(0.07)^3}{12}\,\mathrm{m^4}
\approx1.429\times10^{-6}\,\mathrm{m^4}.
\]

最大弯曲应力 \(\sigma_{max}=(FL/4)(h/2)/I\approx11.0\,\mathrm{MPa}\)。最大挠度

\[
\delta_{max}=\frac{FL^3}{48EI}
=\frac{1500(1.2)^3}{48(70\times10^9)(1.429\times10^{-6})}\,\mathrm m
\approx0.54\,\mathrm{mm}.
\]

若材料的强度允许值很高，也不能因此忽略构件变形限制；强度验算与挠度验算应当分开。[梁挠度交互](../app/web/models/12-mechanics/beam.html) 中可直接查看 \(h^3\) 敏感性。

## 例六：细长柱是否在屈服前先失稳

对两端铰支柱 \(K=1\)，取 \(E=70\,\mathrm{GPa}\)，\(L=2\,\mathrm m\)，矩形截面 \(b=50\,\mathrm{mm}\)、\(h=30\,\mathrm{mm}\)，由于 \(h<b\) 且两方向端部约束相同，弱轴为 \(I_{\min}=bh^3/12=1.125\times10^{-7}\,\mathrm{m^4}\)。Euler 临界载荷

\[
P_{cr}=\frac{\pi^2EI}{L^2}\approx19.4\,\mathrm{kN}.
\]

截面积 \(A=0.05\times0.03=1.5\times10^{-3}\,\mathrm{m^2}\)，临界平均压应力约为 \(13\,\mathrm{MPa}\)。若材料屈服强度为 \(200\,\mathrm{MPa}\)，则理想弹性柱可能远在屈服以前发生整体屈曲。若反将截面改为 \(b=30\,\mathrm{mm}\)、\(h=50\,\mathrm{mm}\)，则应改取 \(I_{\min}=hb^3/12\)，仍得到相同临界载荷，而不能误用 \(bh^3/12\)。对于真实结构还须检查初始弯曲、偏心载荷、局部屈曲与制造缺陷。
