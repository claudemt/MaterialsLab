<!--meta:title=晶体学符号与坐标约定-->
<!--meta:group=晶体学-->
<!--meta:desc=晶胞基矢、分数坐标、Miller 指数、点群与空间群记号、工作台配色语义-->

# 晶体学符号与坐标约定

本站所有三维模型与晶体学工作台共用同一套记号，避免不同教材写法混用。本文固定这些约定。

## 基矢、原胞与惯用胞

取三条不共面的基矢 \(\mathbf a_1,\mathbf a_2,\mathbf a_3\)，按列排成矩阵 \(A=[\mathbf a_1\;\mathbf a_2\;\mathbf a_3]\)。Bravais 点阵即全部整数平移

$$\mathbf R_{\mathbf n}=n_1\mathbf a_1+n_2\mathbf a_2+n_3\mathbf a_3,\qquad \mathbf n\in\mathbb Z^3.$$

实际晶体在每个格点上放置一组基元 \(\{\boldsymbol\tau_\alpha\}\)，原子位置为 \(\mathbf r_{\mathbf n\alpha}=\mathbf R_{\mathbf n}+\boldsymbol\tau_\alpha\)。原胞只含一个格点；惯用胞故意取大，以便把晶系对称性完整摆出来。

## 分数坐标

若某点的分数坐标为 \(\mathbf x=(x_1,x_2,x_3)\)，则其笛卡尔位置是 \(\mathbf r=A\mathbf x\)。空间群操作、基元位置都优先写成分数坐标——平移分量往往是 \(1/2,1/3,1/4\) 这类有理数，一目了然。注意：分数坐标之间不能直接做欧氏点积，长度要走度量张量 \(g=A^TA\)，即 \(|\mathbf r|^2=\mathbf x^Tg\mathbf x\)。

## Miller 指数与晶向

晶面 \((hkl)\) 按惯用胞定义：它在三条晶轴上的分数截距为 \(1/h,1/k,1/l\)，取倒数并化整即得指数；某指数为 0，表示晶面平行于该轴。晶向写作 \([uvw]\)，对应矢量 \(u\mathbf a_1+v\mathbf a_2+w\mathbf a_3\)。

> \((hkl)\) 的法向属于倒空间，\([hkl]\) 属于实空间；只有在立方晶系里二者才恰好平行。

六方晶系用四指数 Miller–Bravais 记号：\((hkil)\) 中 \(i=-(h+k)\)；对应晶向 \([uvtw]\) 中 \(t=-(u+v)\)。例如基面记作 \((0001)\)，柱面族记作 \(\{10\bar 10\}\)。

## 倒格记号

倒格基矢满足对偶关系 \(\mathbf a_i\cdot\mathbf b_j=2\pi\delta_{ij}\)，倒格矢 \(\mathbf G=h\mathbf b_1+k\mathbf b_2+l\mathbf b_3\)。定义与推导见 [晶格与倒格](crystallography-reciprocal.md)。

长度用米时，倒格矢单位为逆米。图中若取晶格尺度 \(a=1\)，坐标以晶格尺度为单位。以下资料可用于查阅晶体模型的基元和 Miller 指数的记号。[AFLOW 晶体原型图谱](https://aflow.org/prototype-encyclopedia/) · [IUCr 晶体学词典](https://dictionary.iucr.org/Miller_indices)

## 点群与空间群记号

点群采用 Hermann–Mauguin 记号：数字 \(n\) 表示 \(n\) 次旋转轴，上划线表示反演旋转，\(m\) 表示镜面。例如正方晶系 \(4/mmm\)、立方晶系 \(m\bar 3m\)，分别描述各自的对称程度。

空间群符号首字母给出点阵中心化：\(P\) 简单、\(I\) 体心、\(F\) 面心、\(C\) 底心、\(R\) 菱方；其后各位依次标出标准方向上的旋转轴或螺旋轴、镜面或滑移面。读法见 [230 空间群分类](crystallography-space-groups.md)。

## 工作台中的符号与颜色

- **冷灰蓝**：实空间的晶胞、格点与原子基元——你看到的结构本身。
- **矿物黄**：倒格矢、第一布里渊区与高对称点 \(\Gamma,X,L,K\)——动量空间。
- **低饱和红**：旋转轴、镜面等对称元素——对称性，不参与几何尺寸。

在左侧 inspector 中选中符号，右侧 theory 抽屉会给出对应的坐标与公式。相关页面：[第一布里渊区与 k 路径](crystallography-brillouin-kpath.md)、[使用说明](usage.md)、[晶体学工作台](../app/web/workbench.html)。
