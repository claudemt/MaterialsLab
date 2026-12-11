<!--meta:title=弹性张量、方向模量和莫尔圆-->
<!--meta:group=材料力学-->
<!--meta:desc=从四阶 Hooke 定律出发推导立方晶体各向异性、泊松效应与主应力求解。-->

# 弹性张量、方向模量和应力主轴

## 各向同性 Hooke 定律

材料小应变能密度可以由二次型写为 \(w=\tfrac12C_{ijkl}\varepsilon_{ij}\varepsilon_{kl}\)。对弹性、无内变量且可逆的材料，刚度张量具有 \(C_{ijkl}=C_{jikl}=C_{ijlk}=C_{klij}\) 对称性，最大有 21 个独立分量。各向同性将其压缩为两个常数：

\[
C_{ijkl}=\lambda\delta_{ij}\delta_{kl}
+\mu(\delta_{ik}\delta_{jl}+\delta_{il}\delta_{jk}).
\]

缩并后 \(\sigma_{ij}=\lambda\varepsilon_{kk}\delta_{ij}+2\mu\varepsilon_{ij}\)。对于单轴 \(\sigma_{xx}=\sigma\)、其余外加应力为零，求解可以得到

\[
\varepsilon_{xx}=\frac\sigma E,
\qquad\varepsilon_{yy}=\varepsilon_{zz}=-\nu\frac\sigma E.
\]

体积变化 \(\Delta V/V=(1+\varepsilon_{xx})(1+\varepsilon_{yy})(1+\varepsilon_{zz})-1\) 对小应变展开到一阶给出 \((1-2\nu)\sigma/E\)。[泊松效应模型](../app/web/models/12-mechanics/poisson.html) 正在数值展示这一步。

## 立方晶体弹性张量

立方晶系材料虽然有旋转对称性，却不必各向同性。它的 Voigt 刚度矩阵含三个独立模量：

\[
\mathbf C=\begin{pmatrix}
C_{11}&C_{12}&C_{12}&0&0&0\\
C_{12}&C_{11}&C_{12}&0&0&0\\
C_{12}&C_{12}&C_{11}&0&0&0\\
0&0&0&C_{44}&0&0\\
0&0&0&0&C_{44}&0\\
0&0&0&0&0&C_{44}
\end{pmatrix}.
\]

稳定性要求 \(C_{11}-C_{12}>0\)、\(C_{11}+2C_{12}>0\)、\(C_{44}>0\)。对法向三维块求逆，可得柔度分量

\[
s_{11}=\frac{C_{11}+C_{12}}{(C_{11}-C_{12})(C_{11}+2C_{12})},\quad
s_{12}=-\frac{C_{12}}{(C_{11}-C_{12})(C_{11}+2C_{12})},\quad
s_{44}=\frac1{C_{44}}.
\]

若拉伸方向单位向量是 \(\hat{\mathbf n}=(n_1,n_2,n_3)\)，从单轴应力 \(\sigma_{ij}=\sigma n_i n_j\) 代入柔度本构、沿 \(\hat{\mathbf n}\) 投影伸长，得方向模量

\[
\frac1{E(\hat{\mathbf n})}=s_{11}-2\left(s_{11}-s_{12}-\frac{s_{44}}2\right)
(n_1^2n_2^2+n_2^2n_3^2+n_3^2n_1^2).
\]

因此 \(E_{100}=1/s_{11}\)，\(E_{110}=[s_{11}-(s_{11}-s_{12}-s_{44}/2)/2]^{-1}\)，\(E_{111}=[s_{11}-2(s_{11}-s_{12}-s_{44}/2)/3]^{-1}\)。交互图只画 \([001]\) 晶面内 \(\hat n=(\cos\theta,\sin\theta,0)\)，完整空间方向公式仍如上。以 [立方弹性各向异性](../app/web/models/12-mechanics/cubic_E.html) 查看铜单晶的不同方向。

## 平面应力与莫尔圆

平面应力张量为 \(\boldsymbol\sigma=\left(\begin{smallmatrix}\sigma_x&\tau_{xy}\\\tau_{xy}&\sigma_y\end{smallmatrix}\right)\)。主应力是张量的本征值，故

\[
0=\det(\boldsymbol\sigma-\lambda\mathbf I)
=(\sigma_x-\lambda)(\sigma_y-\lambda)-\tau_{xy}^2.
\]

将其展开为 \(\lambda^2-(\sigma_x+\sigma_y)\lambda+(\sigma_x\sigma_y-\tau_{xy}^2)=0\)。对二次方程配方：

\[
\left[\lambda-\frac{\sigma_x+\sigma_y}2\right]^2
=\left(\frac{\sigma_x-\sigma_y}2\right)^2+\tau_{xy}^2.
\]

因此圆心 \(\bar\sigma=(\sigma_x+\sigma_y)/2\) 与半径 \(R_\sigma=\sqrt{[(\sigma_x-\sigma_y)/2]^2+\tau_{xy}^2}\) 给出两个主应力 \(\sigma_1=\bar\sigma+R_\sigma\)、\(\sigma_2=\bar\sigma-R_\sigma\)。**最大面内剪应力是半径**，而非圆的直径；莫尔圆上转动 \(2\theta\) 对应物理面转动 \(\theta\)。[莫尔圆可视化](../app/web/models/12-mechanics/mohr.html) 使用直接的参数化圆而不是把两条应力分量错误视作彼此无关的曲线。
