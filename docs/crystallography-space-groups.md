<!--meta:title=空间群、螺旋轴与衍射消光-->
<!--meta:group=晶体学-->
<!--meta:desc=从 Seitz 群乘法推到点群商群、非共形对称、结构因子消光及 Bloch 小群-->

# 空间群、螺旋轴与衍射消光

点群只研究保持某个空间点不动的正交变换，然而晶体的对称还包括无限平移。空间群将这两种性质放在同一组群元中，它的意义也不只是给晶体贴上 1–230 的编号：空间群既约束了可能的晶体结构，也决定衍射峰的系统消光和能带在某些波矢处的表示。

## 从晶格到空间群

设 Bravais 晶格为 \(L=\{n_1\mathbf a_1+n_2\mathbf a_2+n_3\mathbf a_3:n_i\in\mathbb Z\}\)，其平移群为 \(T=\{\{I\mid\mathbf R\}:\mathbf R\in L\}\)。采用主动坐标变换，Seitz 元素定义为

\[
\{Q\mid\boldsymbol\tau\}\mathbf r=Q\mathbf r+\boldsymbol\tau,
\qquad Q^TQ=I_3.
\]

对同一个位置先施行 \(\{S\mid\mathbf u\}\)、再施行 \(\{Q\mid\boldsymbol\tau\}\)，直接代入可得

\[
\begin{aligned}
\{Q\mid\boldsymbol\tau\}\{S\mid\mathbf u\}\mathbf r
&=Q(S\mathbf r+\mathbf u)+\boldsymbol\tau\\
&=QS\mathbf r+\boldsymbol\tau+Q\mathbf u.
\end{aligned}
\]

因此空间群乘法及逆元分别为

\[
\boxed{\{Q\mid\boldsymbol\tau\}\{S\mid\mathbf u\}
=\{QS\mid\boldsymbol\tau+Q\mathbf u\}},
\qquad
\{Q\mid\boldsymbol\tau\}^{-1}
=\{Q^{-1}\mid-Q^{-1}\boldsymbol\tau\}.
\]

由于 \(\{Q\mid\boldsymbol\tau\}\{I\mid\mathbf R\}\{Q\mid\boldsymbol\tau\}^{-1}=\{I\mid Q\mathbf R\}\)，有 \(T\triangleleft G\)，而晶体点群 \(P=G/T\) 是一个有限群。等式 \(G/T\cong P\) 并不自动保证空间群是 \(T\rtimes P\)：是否能选取乘法一致、没有本质分数平移的点群截面，是另一项需要核对的事实。

原胞基矢组成矩阵 \(A=(\mathbf a_1,\mathbf a_2,\mathbf a_3)\)，若 \(Q\) 保持晶格，则存在整数矩阵 \(M\in GL(3,\mathbb Z)\)，使得 \(QA=AM\)。这就是晶体对称性将实空间的正交作用与格点整数结构联系起来的必要条件。所有晶体由 7 个晶系、14 种 Bravais 点阵、32 种晶体点群与 230 个三维空间群共同构成标准分类，但这些集合不是逐层的一一对应关系。

## 从旋转轴到螺旋轴

取一条沿 \(z\) 方向、周期为 \(c\) 的二重螺旋轴

\[
S=\left\{C_{2z}\,\middle|\,\frac{c}{2}\hat{\mathbf z}\right\}.
\]

因为旋转不改变轴向平移，故

\[
S^2=\left\{C_{2z}^2\,\middle|\,
\frac{c}{2}\hat{\mathbf z}+C_{2z}\frac{c}{2}\hat{\mathbf z}\right\}
=\{I\mid c\hat{\mathbf z}\}.
\]

所以 \(S\) 不是点群中一个阶为二的元素，而是满足 \(S^2=T_{c\hat z}\) 的空间群元；只有取商群 \(G/T\) 后，它的像才是二阶的。一般 \(n_m\) 螺旋轴表示每次绕轴转 \(2\pi/n\)，并沿轴平移 \(m/n\) 个周期。

滑移面也用相同方式定义。例如 \(g=\{m_y\mid(c/2)\hat{\mathbf z}\}\)，其中 \(m_y:(x,y,z)\mapsto(x,-y,z)\)。因为滑移平移平行于反射面，\(g^2=\{I\mid c\hat{\mathbf z}\}\)。这解释了为什么简单地把滑移面中的分数平移删除，就会改变原本的群乘法。

所谓 *symmorphic*（共形）空间群，是能够选取原点，使一个点群子群与平移子群组成半直积 \(T\rtimes P\) 的空间群。例如 \(Pm\bar3m\) 属于此类；\(P2_1/c\) 不能这样分解，是非共形空间群。分类的关键不是符号里是否偶然出现分数坐标，而是这些分数平移能否通过选取原点及平移代表元一致地消除。

## 由对称操作导出衍射消光

晶体单位胞的运动学结构因子写为

\[
F_{hkl}=\sum_{j\in\mathrm{cell}}f_j
\exp\!\left[2\pi i(hx_j+ky_j+lz_j)\right],
\]

其中 \((x_j,y_j,z_j)\) 为分数坐标，\(f_j\) 是该实验条件下的原子散射因子。若所有散射原子受二重螺旋轴 \(2_1\parallel z\) 成对联系，\((x,y,z)\) 与 \((-x,-y,z+\tfrac12)\) 对 \(00l\) 反射的贡献相加，得到

\[
\begin{aligned}
F_{00l}^{(\mathrm{pair})}
&=f\left[e^{2\pi ilz}+e^{2\pi il(z+1/2)}\right]\\
&=f e^{2\pi ilz}(1+(-1)^l).
\end{aligned}
\]

因此 \(l\) 为奇数时 \(F_{00l}=0\)，只允许 \(00(2n)\)。这个结论与具体原子在轨道中的坐标无关，是由对称性强制的*系统消光*；偶数反射虽然对称性允许，也可能因其他结构因子抵消而无峰。

对刚才的 \(c\) 滑移面 \(g=\{m_y\mid(c/2)\hat z\}\)，取 \(h0l\) 反射。原子对 \((x,y,z)\) 与 \((x,-y,z+\tfrac12)\) 产生的结构因子包含相同的因子 \(1+(-1)^l\)，因而 \(h0l\) 中 \(l\) 为奇数的反射消光。对于其他指数，不可将此条件机械地延伸到所有 \(hkl\)。此外，有限晶粒、缺陷、多重散射等会影响实验强度；这里推导的是理想晶体的运动学结构因子。

## 从空间操作到 Bloch 态的小群

设 Bloch 态满足 \(\psi_{\mathbf k}(\mathbf r+\mathbf R)=e^{i\mathbf k\cdot\mathbf R}\psi_{\mathbf k}(\mathbf r)\)。其波矢在晶体点群下变换为 \(Q\mathbf k\)；仅当

\[
Q\mathbf k=\mathbf k+\mathbf G,\qquad \mathbf G\in L^*,
\]

该操作才将态映入同一个波矢等价类。满足这一条件的操作及相应平移构成 \(\mathbf k\) 的 little group。平移作用 \((\hat T_{\boldsymbol\tau}\psi)(\mathbf r)=\psi(\mathbf r-\boldsymbol\tau)\) 给 Bloch 态产生相位，特别当 \(\boldsymbol\tau\in L\) 时为 \(e^{-i\mathbf k\cdot\boldsymbol\tau}\)。

若为每一个点群元素选定一个空间群代表元 \(\{Q\mid\boldsymbol\tau_Q\}\)，那么两个代表元的乘积与所选 \(QS\) 代表元一般相差一个晶格平移 \(\mathbf R_{Q,S}\)，因为

\[
\boldsymbol\tau_Q+Q\boldsymbol\tau_S-
\boldsymbol\tau_{QS}=\mathbf R_{Q,S}\in L.
\]

相应的 Bloch 表示便带有额外的因子 \(e^{-i\mathbf k\cdot\mathbf R_{Q,S}}\)。在布里渊区边界，这些因子可影响不可约表示和受对称性保护的简并。普通 32 点群的特征标表只适用于不带这类因子的常规点群表示；若进一步涉及自旋半整数和时间反演，还要考虑双群及反幺正对称。

空间群确定的是可能的对称关系，不会仅凭编号给出某个化合物的晶格常数、具体 Wyckoff 占据或能带。对角动量、极向量和对称张量的进一步群论推导，可转到[点群表示图谱](../app/web/atlas/index.html)及[晶体点群与张量表示专题](crystallography-representations.md)。
