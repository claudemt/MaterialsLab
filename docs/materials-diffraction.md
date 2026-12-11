<!--meta:title=晶体衍射与倒易空间-->
<!--meta:group=材料科学-->
<!--meta:desc=从傅里叶变换到倒格点、布拉格条件与结构因子，读懂一张 XRD 谱背后的全部几何。-->

# 晶体衍射与倒易空间

本模块对应模型：

- [傅里叶时频域空间分解](../app/web/models/04-diffraction/Fourier_time_frequency.html)
- [任意函数傅里叶分解](../app/web/models/04-diffraction/Fourier_transform.html)
- [二维晶格与倒易空间](../app/web/models/04-diffraction/2D_reciprocal.html)
- [三维晶格与倒易空间](../app/web/models/04-diffraction/3D_reciprocal.html)
- [系统消光](../app/web/index.html?tool=diffraction&lab=%7B%22structure%22%3A%22bcc%22%2C%22h%22%3A1%2C%22k%22%3A0%2C%22l%22%3A0%2C%22presentation%22%3A%22phase%22%7D)：体心平移使 \(F_{hkl}\propto 1+(-1)^{h+k+l}\)，只有满足布拉格条件的整数 \((hkl)\) 反射才谈得上系统消光；任意不满足布拉格条件的散射角不能用这一个两原子相位差判为“允许衍射峰”。

[布拉格方程](../app/web/models/04-diffraction/bragg.html)
- [粉末 XRD 原理](../app/web/models/04-diffraction/powder_xrd.html)
- [正空间与倒易空间的联动](../app/web/index.html?tool=diffraction&lab=%7B%22presentation%22%3A%22reciprocal%22%7D)
- [系统消光现象](../app/web/index.html?tool=diffraction&lab=%7B%22structure%22%3A%22bcc%22%2C%22h%22%3A1%2C%22k%22%3A0%2C%22l%22%3A0%2C%22presentation%22%3A%22phase%22%7D)
- [谢乐公式与晶粒尺寸](../app/web/models/04-diffraction/Scherrer.html)
- [原位衍射追踪相变](../app/web/models/04-diffraction/operando_xrd.html)

## 核心物理

对于 X 射线弹性衍射，在单次散射（运动学）近似下，散射振幅与晶体电子密度 \(\rho(\mathbf r)\) 的傅里叶变换成正比；中子衍射与电子衍射分别涉及核散射长度、磁散射或电子势等不同散射对象，不能全部等同于电子密度的傅里叶变换。倒易点阵基矢由正点阵导出：

\[
\mathbf b_1=2\pi\frac{\mathbf a_2\times\mathbf a_3}{V},\quad
\mathbf b_2=2\pi\frac{\mathbf a_3\times\mathbf a_1}{V},\quad
\mathbf b_3=2\pi\frac{\mathbf a_1\times\mathbf a_2}{V},
\]

满足 \(\mathbf b_i\cdot\mathbf a_j=2\pi\delta_{ij}\)。任意倒格矢 \(\mathbf G_{hkl}=h\mathbf b_1+k\mathbf b_2+l\mathbf b_3\) 垂直于正空间 \((hkl)\) 面族，且 \(|\mathbf G|=2\pi/d_{hkl}\)。

衍射条件即散射矢落在倒格点上：\(\Delta\mathbf k=\mathbf G\)。等价的布拉格方程

\[
2d_{hkl}\sin\theta=n\lambda
\]

把"哪一组面在什么角度衍射"直接读出来。在本讲义采用的 \(\mathbf b_i\cdot\mathbf a_j=2\pi\delta_{ij}\) 约定下，\(|\mathbf k_{\mathrm{in}}|=|\mathbf k_{\mathrm{out}}|=2\pi/\lambda\)。以倒空间中的 \(-\mathbf k_{\mathrm{in}}\) 为球心，作半径 \(2\pi/\lambda\) 的爱瓦尔德球；球面通过倒格点即满足弹性衍射条件。若改用不含 \(2\pi\) 的晶体学倒格基矢，球半径才写作 \(1/\lambda\)，不能把两种约定混用。

峰的位置由点阵决定，峰的强度由基元决定。一个惯用胞的结构因子

\[
F_{hkl}=\sum_\alpha f_\alpha\,e^{2\pi i(hx_\alpha+ky_\alpha+lz_\alpha)}
\]

是各原子散射贡献的相干叠加。当 \(F_{hkl}=0\) 时即使满足布拉格条件该反射也消失。只有由空间群对称性保证、与占位细节无关的反射禁戒才称为系统消光；偶然的结构因子抵消不一定属于系统消光。例如 bcc 要求 \(h+k+l\) 为偶，fcc 要求 \(h,k,l\) 全奇或全偶。峰宽 \(\beta\) 则受晶粒尺寸限制：

\[
\tau=\frac{K\lambda}{\beta\cos\theta}.
\]

## 各模型观察要点

[傅里叶时频域空间分解](../app/web/models/04-diffraction/Fourier_time_frequency.html)：拖动时间窗宽度，观察时频分辨率交换。这是一般傅里叶不确定关系；量子位置—动量不确定关系需要另行定义算符与相应量纲。

[任意函数傅里叶分解](../app/web/models/04-diffraction/Fourier_transform.html)：选方波/锯齿波，观察有限谐波叠加及截断误差。在运动学 X 射线散射近似下，散射振幅与电子密度的傅里叶分量相关；这一结论不能原样套用于所有波或多重散射情形。

[二维晶格与倒易空间](../app/web/models/04-diffraction/2D_reciprocal.html)：拉长正空间基矢，倒格矢反向缩短——正倒空间互为倒数标度。

[三维晶格与倒易空间](../app/web/models/04-diffraction/3D_reciprocal.html)：第一布里渊区定义为**倒易点阵**的 Wigner–Seitz 原胞；它并不是把实空间 Wigner–Seitz 胞逐点取倒数得到的几何体。改变正空间基矢时，倒格基矢按对偶关系变化。 对任意三维基矢，先检查晶胞体积公式的根号非负且严格大于零，再使用 \(\mathbf a_i\cdot\mathbf b_j=2\pi\delta_{ij}\) 构造倒格矢。图形中为避免遮挡而缩放倒格矢长度时，这只是展示比例，不可把缩放后的箭头误用于物理体积计算。

[布拉格方程](../app/web/models/04-diffraction/bragg.html)：调 \(\lambda\)、\(d\)、掠射角 \(\theta\)，检验 \(2d\sin\theta=m\lambda\)（\(m\) 为正整数）。此演示只叠加两晶面等振幅散射，\(I/I_{\max}=\cos^2(2\pi d\sin\theta/\lambda)\)；两波在非整数阶通常仍有非零强度，不应统称为“相消”。真实多晶面峰宽、结构因子和仪器展宽须另行计算。

[粉末 XRD 原理](../app/web/models/04-diffraction/powder_xrd.html)：无数随机取向晶粒让每个倒格点扫成球面，与爱瓦尔德球交出一个锥，底片上即为圆环。

[正空间与倒易空间的联动](../app/web/index.html?tool=diffraction&lab=%7B%22presentation%22%3A%22reciprocal%22%7D)：旋转晶体即旋转倒易点阵，球面上扫过的倒格点依次亮起，动态演示 Ewald 几何。

[系统消光现象](../app/web/index.html?tool=diffraction&lab=%7B%22structure%22%3A%22bcc%22%2C%22h%22%3A1%2C%22k%22%3A0%2C%22l%22%3A0%2C%22presentation%22%3A%22phase%22%7D)：加心后某些倒格点振幅对消，对比 bcc/fcc 允许反射序列，读选择定则。

[谢乐公式与晶粒尺寸](../app/web/models/04-diffraction/Scherrer.html)：把晶粒画小，倒易峰自然展宽，峰宽反比于相干散射尺度，纳米晶峰明显变胖。

[原位衍射追踪相变](../app/web/models/04-diffraction/operando_xrd.html)：随温度扫谱，老峰消失新峰出现，峰位移动给出热膨胀与相变开始/结束温度。

## 小结

| 量 | 公式 |
|---|---|
| 倒格基矢 | \(\mathbf b_i=2\pi(\mathbf a_j\times\mathbf a_k)/V\) |
| 布拉格条件 | \(2d_{hkl}\sin\theta=n\lambda\) |
| 结构因子 | \(F_{hkl}=\sum_\alpha f_\alpha e^{2\pi i(hx_\alpha+ky_\alpha+lz_\alpha)}\) |
| 峰宽—晶粒尺寸 | \(\tau=K\lambda/(\beta\cos\theta)\) |

| 点阵 | 允许反射 |
|---|---|
| 简单立方 | \(h,k,l\) 任意 |
| 体心立方 | \(h+k+l\) 为偶 |
| 面心立方 | \(h,k,l\) 全奇或全偶 |
| 金刚石 | fcc 条件外，全偶时 \(h+k+l=4n\) |


在用谢乐公式比较图谱时，必须区分**晶粒贡献的半高全宽**与**实际测得的半高全宽**。若曲线采用高斯型，且仪器与晶粒展宽均按半高全宽定义，则

\[
\beta_{\mathrm{size}}=\frac{K\lambda}{D\cos\theta},\qquad
\beta_{\mathrm{obs}}^2=\beta_{\mathrm{inst}}^2+\beta_{\mathrm{size}}^2.
\]

对应的归一化高斯线形为

\[
I(2\theta)=I_0\frac{\beta_{\mathrm{inst}}}{\beta_{\mathrm{obs}}}
\exp\!\left[-4\ln2\left(\frac{2\theta-2\theta_B}{\beta_{\mathrm{obs}}}\right)^2\right].
\]

此处的峰高缩放使积分强度保持不变。晶粒形状因子取决于线形及晶粒几何；实际衍射还可能包含微应变、仪器不对称和多峰叠加，不能把全部额外宽化都归因于晶粒尺寸。
