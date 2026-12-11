<!--meta:title=几何晶体学基础-->
<!--meta:group=材料科学-->
<!--meta:desc=从平移对称到 14 种布拉维点阵与点群，建立描述晶体周期性的代数语言。-->

# 几何晶体学基础

本模块对应模型：

- [晶体的平移对称性](../app/web/models/02-crystallography/translation.html)
- [对称操作的矩阵化](../app/web/models/02-crystallography/matrix_symmetry.html)
- [4mm 对称操作](../app/web/models/02-crystallography/4mm.html)
- [二维复式点阵：石墨烯](../app/web/models/02-crystallography/graphene.html)
- [正多边形镶嵌](../app/web/models/02-crystallography/tessellate.html)
- [二维点群](../app/web/models/02-crystallography/2D_point_group.html)
- [晶体学限制定理](../app/web/models/02-crystallography/restriction.html)
- [二维晶系与对称性](../app/web/models/02-crystallography/2D_crystal_systems_symmetry.html)
- [二维布拉维点阵](../app/web/models/02-crystallography/2D_centering.html)
- [旋转与平移对称性耦合](../app/web/index.html?tool=workbench)
- [二维滑移](../app/web/models/02-crystallography/2D_glide.html)
- [立方/四方/正交对称](../app/web/models/02-crystallography/symmetry_operations.html)
- [三维晶系](../app/web/models/02-crystallography/3D_crystal_system.html)
- [底心到面心点阵](../app/web/models/02-crystallography/base_face_center.html)
- [三维布拉维点阵](../app/web/models/02-crystallography/3D_Bravais_lattice.html)
- [三维点群](../app/web/index.html?tool=atlas)
- [立方晶面与面间距](../app/web/models/02-crystallography/sc-planes.html)
- [极射赤面投影几何](../app/web/models/02-crystallography/stereographic_projection.html)
- [17 种平面群的生成与识别](../app/web/models/02-crystallography/plane_group_17.html)
- [凯莱表与生成元闭包](../app/web/models/02-crystallography/cayley_table.html)

## 核心物理

晶体 = 点阵 + 基元。点阵是平移群 \(\mathbf R=n_1\mathbf a_1+n_2\mathbf a_2+n_3\mathbf a_3\)，基元是附在每个格点上的原子团。所有对称操作写成 Seitz 形式 \(\{R\mid \mathbf t\}:\mathbf r'=R\mathbf r+\mathbf t\)，其中 \(R\) 为正交矩阵（点操作），\(\mathbf t\) 为平移。纯点操作 \(\mathbf t=0\) 给出点群，含分数平移的螺旋轴/滑移面给出空间群。

平移对称性对旋转阶数施加严格限制。设 \(n\) 重旋转轴作用于格矢 \(a\)，其矩阵在格矢基下必须取整数迹：

\[
2\cos\frac{2\pi}{n}\in\mathbb Z\quad\Longrightarrow\quad n=1,2,3,4,6.
\]

这就是晶体学限制定理：五重、七重旋转与周期平移不相容，准晶之所以反常正因为它放弃了严格平移周期。

三维按基矢夹角与长度比划分为 7 个晶系，再在每个晶系内按中心化方式枚举，共得 14 种 Bravais 点阵；把点操作与分数平移组合，得到 32 个点群与 230 个空间群。晶面间距的统一母式为

\[
\frac{1}{d_{hkl}^2}=\mathbf h^{\mathsf T}g^{-1}\mathbf h,\qquad g=A^{\mathsf T}A,
\]

立方系退化为 \(d_{hkl}=a/\sqrt{h^2+k^2+l^2}\)。极射赤面投影把球面方向压到平面，是用一张图记录晶向、晶面与点群对称的标准工具。

## 各模型观察要点

[晶体的平移对称性](../app/web/models/02-crystallography/translation.html)：观察选定基矢后所有格点等价，周期晶体具有离散平移对称性。非晶缺少这种长程周期，而准晶虽不具严格平移周期，仍可表现出长程有序和尖锐布拉格峰。

[对称操作的矩阵化](../app/web/models/02-crystallography/matrix_symmetry.html)：把镜面、反演、旋转写成正交矩阵 \(R^{\mathsf T}R=I\)，乘积即复合操作，群运算落到矩阵乘法。

[4mm 对称操作](../app/web/models/02-crystallography/4mm.html)：依次施加 \(C_4\) 与两个镜面，看八个对称面把平面切成八份，这是四方晶系点群的生成元。

[二维复式点阵：石墨烯](../app/web/models/02-crystallography/graphene.html)：蜂窝格不是 Bravais 点阵而是三角点阵加两点基元，关键是分清点阵与基元。

[正多边形镶嵌](../app/web/models/02-crystallography/tessellate.html)：试正三、四、六、七边形铺满平面，只有 \(n=3,4,6\) 成功，直观复现限制定理。

[二维点群](../app/web/models/02-crystallography/2D_point_group.html)：枚举 10 个二维点群，看旋转轴与镜面组合如何被"闭包"约束住数目。

[晶体学限制定理](../app/web/models/02-crystallography/restriction.html)：调旋转角并检测 \(2\cos\theta\) 是否整数，五重轴一旦出现就找不到能与它共处的平移格矢。

[二维晶系与对称性](../app/web/models/02-crystallography/2D_crystal_systems_symmetry.html)：区分四个二维晶系（斜、矩形、正方、六角）与五类二维布拉维点阵；有心矩形是独立点阵类型，不是第五个晶系。

[二维布拉维点阵](../app/web/models/02-crystallography/2D_centering.html)：在矩形胞加心后能否约化为更小原胞，是判断"新点阵"是否独立的判据。

[旋转与平移对称性耦合](../app/web/index.html?tool=workbench)：螺旋旋转转完一圈需配合分数平移才能回到等价位置，纯点操作不够用了。

[二维滑移](../app/web/models/02-crystallography/2D_glide.html)：镜面后紧跟半格平移，镜像单元错位拼接，这是 nonsymmorphic 操作的最简原型。

[立方/四方/正交对称](../app/web/models/02-crystallography/symmetry_operations.html)：切换晶系，看主轴方向的二阶轴、镜面数随对称性降低而锐减。

[三维晶系](../app/web/models/02-crystallography/3D_crystal_system.html)：从三斜到立方逐步抬高对称性，记下每级晶系对 \(a,b,c,\alpha,\beta,\gamma\) 的约束。 任意指定的三角也未必能围成三维晶胞。晶胞体积满足

\[
V=abc\sqrt{1-\cos^2\alpha-\cos^2\beta-\cos^2\gamma
+2\cos\alpha\cos\beta\cos\gamma},
\]

因而根号内必须严格为正。若 Gram 矩阵不正定，就不存在对应的非退化三维晶胞；不能通过人为指定极小的第三基矢高度来继续计算体积或倒格矢。页面判定的“晶系”仅用于说明给定胞参数所呈现的度量特征；确定整个点阵真正的最高对称晶系还须检验其全部晶格自同构。

[底心到面心点阵](../app/web/models/02-crystallography/base_face_center.html)：底心 \(C\) 与面心 \(F\) 不是同一种中心化点阵；面心立方惯用胞含四个格点，当然可以改用体积为惯用胞四分之一的原胞。

[三维布拉维点阵](../app/web/models/02-crystallography/3D_Bravais_lattice.html)：逐一点开 14 种惯用胞，数每胞格点数与原胞体积比，P/C/I/F 分别为 1/2/2/4。

[三维点群](../app/web/index.html?tool=atlas)：32 个晶体学点群按晶系排布，立方系包含 \(m\bar3m\)；三斜晶系有 \(1\) 与 \(\bar1\) 两种点群。

[立方晶面与面间距](../app/web/models/02-crystallography/sc-planes.html)：拖动 \(hkl\)，看 \(1/d^2\propto h^2+k^2+l^2\)，低指数面间距大、衍射先出现。

[极射赤面投影几何](../app/web/models/02-crystallography/stereographic_projection.html)：把球面极点沿投影极弦压到赤道面，南北半球分用实空/圆心符号区分。

[17 种平面群的生成与识别](../app/web/models/02-crystallography/plane_group_17.html)：把二维点操作与格矢平移、滑移反射组合并作群闭包，得到 17 种平面群；平面群中没有三维螺旋轴。

[凯莱表与生成元闭包](../app/web/models/02-crystallography/cayley_table.html)：两个生成元反复相乘填满整张表，读对角线与逆元列，即看到群的乘法结构。

## 小结

| 晶系 | 轴特征 | 独立 Bravais 点阵 |
|---|---|---|
| 三斜 | 一般轴长与轴角，不要求互不相等 | P |
| 单斜 | 一个 \(90°\) 以外夹角 | P, C |
| 正交 | 三轴垂直且不等 | P, C, I, F |
| 四方 | \(a=b\ne c\)，三个轴互相垂直 | P, I |
| 三方 | 菱面体 | R |
| 六方 | \(120°\) 六重轴 | P |
| 立方 | 等边垂直，四重/三重轴并存 | P, I, F |

| 概念 | 数学对象 |
|---|---|
| 点阵 | 平移群，3 个基矢 |
| 点群 | 固定一点的正交操作群 |
| 空间群 | 点操作 + 分数平移（螺旋/滑移） |
| 晶系 | 基矢度量 \(g=A^{\mathsf T}A\) 的对称等级 |
