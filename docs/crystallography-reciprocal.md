<!--meta:title=晶格与倒格-->
<!--meta:group=晶体学-->
<!--meta:desc=正格矢、倒格矢定义、傅里叶变换关系、Wigner-Seitz 原胞与常见点阵倒格-->

# 晶格与倒格

实空间的周期性结构，在数学上对应倒空间的另一组点阵。本文给出两者的严格定义与作业级推导。

## 正格矢

以基矢 \(\mathbf a_1,\mathbf a_2,\mathbf a_3\) 展开，任一格点

$$\mathbf R_{\mathbf n}=n_1\mathbf a_1+n_2\mathbf a_2+n_3\mathbf a_3,\qquad \mathbf n\in\mathbb Z^3.$$

原胞体积为标量三重积 \(V=|\mathbf a_1\cdot(\mathbf a_2\times\mathbf a_3)|\)。下文约定原始基矢按右手方向排列，使 \(\mathbf a_1\cdot(\mathbf a_2\times\mathbf a_3)=V>0\)；若采用左手取向，倒格基矢公式须使用带符号三重积作分母。

## 倒格矢定义

要求对偶条件 \(\mathbf a_i\cdot\mathbf b_j=2\pi\delta_{ij}\)，可解出

$$\mathbf b_1=\frac{2\pi}{V}\,\mathbf a_2\times\mathbf a_3,$$

\(\mathbf b_2,\mathbf b_3\) 按指标循环置换。倒格点集为 \(\mathbf G_{\mathbf m}=m_1\mathbf b_1+m_2\mathbf b_2+m_3\mathbf b_3\)，\(\mathbf m\in\mathbb Z^3\)。直接代入验证：

$$\mathbf G_{\mathbf m}\cdot\mathbf R_{\mathbf n}=2\pi(m_1n_1+m_2n_2+m_3n_3)=2\pi N,\qquad N\in\mathbb Z,$$

故 \(e^{i\mathbf G\cdot\mathbf R}=1\)。

## 倒格是正格的傅里叶变换

周期势满足 \(V(\mathbf r+\mathbf R)=V(\mathbf r)\)，其傅里叶展开

$$V(\mathbf r)=\sum_{\mathbf G}V_{\mathbf G}\,e^{i\mathbf G\cdot\mathbf r}$$

只在倒格矢 \(\mathbf G\) 上有非零分量。可见倒格不是凭空定义的抽象格子，而是实空间周期性在波矢空间的投影。实验上，X 射线衍射的弹性散射极大恰好出现在散射矢量等于倒格矢的方向上，所以倒格矢也叫衍射矢量。倒格原胞体积 \(V^*=(2\pi)^3/V\)。

## Wigner–Seitz 原胞

对原点与最近邻格点 \(\mathbf R\) 作垂直平分面，取原点一侧的半空间，再与所有邻格点的平分面求交：

$$\mathcal W=\bigcap_{\mathbf R\ne 0}\left\{\mathbf r:\ \mathbf r\cdot\mathbf R\le\frac{|\mathbf R|^2}{2}\right\}.$$

这就是 Wigner–Seitz 原胞——保持点阵对称性最好的原胞。把同样的构造作用在倒格点集上，得到的正是 [第一布里渊区](crystallography-brillouin-kpath.md)。

## 常见点阵的倒格

| 正格 | 倒格 | 说明 |
|---|---|---|
| 简单立方 sc | 简单立方 sc | 基矢方向平行互换 |
| 面心立方 fcc | 体心立方 bcc | 两者互为倒格 |
| 体心立方 bcc | 面心立方 fcc | 两者互为倒格 |

## 中心化点阵的选择规则

倒格矢必须同时是倒基矢的整数组合。以惯用胞 Miller 指数写出的选择规则是：

- 简单点阵 \(P\)：无额外条件；
- 体心 \(I\)：\(h+k+l\) 为偶数；
- 面心 \(F\)：\(h,k,l\) 全奇或全偶；
- 底心 \(C\)：\(h+k\) 为偶数。

以惯用胞指标 \((hkl)\) 表示的散射矢量即使在 \(h,k,l\) 为整数时，也未必属于真实布拉维点阵的倒格点集。违反中心化平移选择条件的 \((hkl)\) 方向仍有几何意义，但相应 Fourier 分量由中心化平移的相位相消而为零；必须区分晶面几何、倒格点以及结构因子的系统消光。

## 作业级推导步骤

1. 写出惯用胞基矢 \(\mathbf a_1,\mathbf a_2,\mathbf a_3\) 与体积 \(V\)。
2. 按 \(\mathbf b_1=(2\pi/V)\mathbf a_2\times\mathbf a_3\) 叉乘，算出三个倒基矢。
3. 用 \(\mathbf a_i\cdot\mathbf b_j=2\pi\delta_{ij}\) 逐条验算对偶关系。
4. 由 \(\mathbf G=\sum m_i\mathbf b_i\) 列出倒格点，判断某 \((hkl)\) 是否为真实倒格矢。
5. 对倒格点集作垂直平分面，即得第一布里渊区。

记号总表见 [符号与坐标约定](crystallography-conventions.md)，工作台入口：[晶体学工作台](../app/web/workbench.html)。
