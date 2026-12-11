<!--meta:title=点群的生成、同构与表示-->
<!--meta:group=晶体学-->
<!--meta:desc=辨析 D4、C4v、D2d，证明特殊生成律，并由群作用推导特征标与投影算符-->

# 点群的生成、同构与表示

这里研究的是能够保持周期晶格的 **32 种晶体学点群**。孤立分子的点群不受周期晶格旋转限制；参见[分子点群专题](molecular-point-groups.md)及[三维分子例子](../app/web/molecules/index.html)。

空间中的点群是正交矩阵群 \(G\subset O(3)\)。其正旋转子群是 \(G^+=G\cap SO(3)\)。抽象群同构只保持乘法，不保证旋转、镜面与反演在两种空间实现中具有相同意义。对任意正交变换 \(Q\)，极向量与轴向量分别按 \(Q\) 与 \((\det Q)Q\) 变换。

## 四重对称群

| 点群（或 Hermann–Mauguin 符号） | 主轴操作 | 非主轴生成元 | \(G^+\) | 镜面 | 手性 |
|:---|:---|:---|:---|:---|:---|
| \(D_4\) 或 \(422\) | \(C_{4z}\) | \(C_{2x}\) | \(D_4\) | 无 | 是 |
| \(C_{4v}\) 或 \(4mm\) | \(C_{4z}\) | \(\sigma_{xz}\) | \(C_4\) | 竖直 | 否 |
| \(D_{2d}\) 或 \(\bar42m\) | \(S_{4z}\) | \(C_{2x}\) | \(D_2\) | 对角 | 否 |

取列向量坐标，令

\[
R=C_{4z}=\begin{pmatrix}0&-1&0\\1&0&0\\0&0&1\end{pmatrix},\qquad
H=\sigma_h=\begin{pmatrix}1&0&0\\0&1&0\\0&0&-1\end{pmatrix},\qquad
X=C_{2x}=\begin{pmatrix}1&0&0\\0&-1&0\\0&0&-1\end{pmatrix}.
\]

则三种群均可写成由 \(r,s\) 生成的集合

\[
D_4=\langle R,X\rangle,\qquad
C_{4v}=\langle R,XH\rangle,\qquad
D_{2d}=\langle RH,X\rangle.
\]

因为 \(R^4=I\)、\(X^2=(XH)^2=I\)、\(XRX=R^{-1}\)，且 \(H\) 与 \(R,X\) 交换，三个群都满足

\[
r^4=s^2=I,\qquad srs=r^{-1}.
\]

故作为抽象群它们均与阶为 \(8\) 的二面体群同构。空间差异可由 \(\det R=+1\)、\(\det(RH)=-1\) 和 \(\det(XH)=-1\) 立即识别。群的抽象特征标表可相同，但 \(z\) 分量的不可约表示在 \(D_4,C_{4v},D_{2d}\) 中依次是 \(A_2,A_1,B_2\)，所以光学选择定则不能只凭群同构判定。

## 正规子群与半直积

设 \(N\triangleleft G\)，\(H\le G\)，并满足 \(N\cap H=\{e\}\) 与 \(NH=G\)。则 \(G\cong N\rtimes_\varphi H\)，其中 \(\varphi(h)(n)=hnh^{-1}\)。对应乘法为

\[
(n_1,h_1)(n_2,h_2)=(n_1\varphi(h_1)(n_2),h_1h_2).
\]

若只知道 \(N\triangleleft G\) 与 \(G/N\cong H\)，尚不能推出半直积；还必须找到这样的补子群 \(H\)。例如 \(C_4\) 的二阶正规子群 \(C_2\) 不具有一个与之交平凡的二阶补子群。

四面体正旋转群中，三个二重旋转与单位元构成 \(D_2\cong C_2\times C_2\)。三重旋转循环置换这三个非单位元，于是

\[
T\cong (C_2\times C_2)\rtimes C_3\cong A_4,
\qquad T_d\cong T\rtimes C_s.
\]

在 \(T_d\) 的最后一个分解中，二阶补子群可由任意一个镜面反射生成；该作用并非平凡，故不是直积。类似地 \(D_{nh}=D_n\times C_s\)，其中水平镜面 \(\sigma_h\) 与 \(D_n\) 的纯旋转对易。

## 不正轴与竖直镜面

采用 Schoenflies 约定 \(S_m=C_m\sigma_h\)，其中旋转和水平镜面交换。若 \(m=2n+1\) 为奇数，则

\[
S_m^m=(C_m\sigma_h)^m=C_m^m\sigma_h^m=\sigma_h,\qquad
S_m^{m+1}=C_m.
\]

因此 \(\langle S_m\rangle\) 包含 \(C_m\) 与 \(\sigma_h\)；反过来其生成元本身等于两者之积，所以

\[
\langle S_{2n+1}\rangle
=\langle C_{2n+1},\sigma_h\rangle
=C_{(2n+1)h}.
\]

对 \(D_{nh}=\langle C_n,C_2',\sigma_h\rangle\)，取与主轴垂直的二重轴为 \(x\) 轴，则

\[
\sigma_hC_{2x}
=\operatorname{diag}(1,1,-1)\operatorname{diag}(1,-1,-1)
=\operatorname{diag}(1,-1,1)=\sigma_{xz}.
\]

这个镜面含主轴 \(z\)，因此是竖直镜面。相反，\(C_{nh}=\{C_n^a\sigma_h^b\}\) 中的行列式为负的元素必须含一次 \(\sigma_h\)，它们全都将 \(\hat{\mathbf z}\) 变为 \(-\hat{\mathbf z}\)，不可能是保持主轴方向不变的竖直镜面。后一结论对全部 \(n\ge2\) 成立，并不局限于奇数。

## 特征标与不可约分解

对有限群 \(G\)，令 \(\chi_\Gamma\) 是一组基函数所张成表示的特征标。不可约表示 \(\alpha\) 的重数为

\[
m_\alpha=\frac1{|G|}\sum_{C\subset G}|C|\,\chi_\Gamma(C)\,\overline{\chi_\alpha(C)}.
\]

只有在先确定每个共轭类的真实空间操作后，才能计算 \(\chi_\Gamma\)。对三维极向量表示，\(\chi_{\rm pol}(Q)=\operatorname{tr}Q\)；对轴向量表示，\(\chi_{\rm ax}(Q)=(\det Q)\operatorname{tr}Q\)。给定群作用 \(U(g)\) 时，不可约组分的等变投影算符为

\[
P_\alpha=\frac{d_\alpha}{|G|}\sum_{g\in G}\overline{\chi_\alpha(g)}U(g),
\qquad P_\alpha^2=P_\alpha.
\]

对于二维或更高维不可约表示，该投影算符提取的是整个 \(\alpha\)-等型分量；若要单独构造一套伙伴函数，还需使用矩阵元投影算符。红外活性取决于极向量分量，拉曼活性取决于对称二阶张量分量。相关空间操作可在 [晶体学工作台](../app/web/workbench.html) 的对称图层中查看。


## 完整群元与矩阵数据

[交互式 32 晶体点群表示图谱](../app/web/atlas/index.html) 将群元、共轭类、单值复不可约特征标、极向量／轴向量／对称二次基以及表示直积放在同一个群的界面。矩阵数据保存在 `app/web/data/pointgroups.json`；当前对称测试核对群乘积与矩阵乘法的一致性。各群的矩阵、物理基和表示直积可在图谱中按需展开；理论推导见[晶体点群与张量表示](crystallography-representations.md)。

从第一性原理展开表示理论及其在晶体物理中的用法，可继续阅读[晶体点群与张量表示专题](crystallography-representations.md)。
