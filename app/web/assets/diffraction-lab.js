import * as THREE from 'three';
import { createSceneRuntime, disposeObject } from './scene-runtime.js';
import { ATOM_STYLE, atomDisplayRadius, atomMaterial, ELEMENT_COLORS } from './atom-visuals.js';
import { cellReferencePoints, addComparisonReference, referenceLegend, referenceMatches, deriveComparisonReference } from './comparison-reference.js';
import { createSceneControls, bindTabKeys } from './scene-controls.js';
import { STRUCTURES, createCrystal, fractionalToCartesian, reciprocalBasis, reciprocalVector,
  structureFactor, interplanarSpacing, braggAngle, buildSupercell, planeSection, neighborShells, IDEAL_HEX_RATIO } from './crystal-core.mjs';

const DIFFRACTION_PARAMETERS = [
  { key: 'a', label: '晶格常数', symbolTeX: 'a', unit: 'nm', min: .2, max: .9, step: .005, default: .4 },
  { key: 'wavelength', label: '入射波长', symbolTeX: '\\lambda', unit: 'nm', min: .04, max: .35, step: .001, default: .154 },
  { key: 'rotation', label: '相对取向', symbolTeX: '\\omega', unit: '°', min: -30, max: 30, step: .1, default: 0 },
  { key: 'contrast', label: '散射权重比', symbolTeX: 'f_2/f_1', unit: '1', min: 0, max: 2, step: .01, default: .65 }
];
const DEFAULTS = { structure: 'fcc', a: .4, wavelength: .154, h: 1, k: 1, l: 1, order: 3, contrast: .65,
  contrast3: .5, cOverA: IDEAL_HEX_RATIO, u: .375, rotation: 0, view: 'reciprocal', projection: 'perspective',
  showForbidden: true, showEwald: true, panel: 'parameters', analysis: 'intensity' };
const STRUCTURE_KEYS = Object.keys(STRUCTURES);
const TAU = 2 * Math.PI;
const DISPLAY_A = DEFAULTS.a * 1e-9; 
const clamp = (n, a, b, fallback) => Number.isFinite(Number(n)) ? Math.min(b, Math.max(a, Number(n))) : fallback;
const escaped = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (x, digits = 3) => Number.isFinite(x) ? x.toFixed(digits) : '—';
const vec = a => new THREE.Vector3(...a);
const hklText = hkl => `(${hkl.join(' ')})`;

function sanitize(input = {}) {
  const state = { ...DEFAULTS, ...(input.params || input) };
  if (!STRUCTURES[state.structure]) state.structure = 'fcc';
  for (const p of DIFFRACTION_PARAMETERS) state[p.key] = clamp(state[p.key], p.min, p.max, p.default);
  for (const key of ['h', 'k', 'l']) state[key] = Math.round(clamp(state[key], -5, 5, DEFAULTS[key]));
  if (!state.h && !state.k && !state.l) state.l = 1;
  state.order = Math.round(clamp(state.order, 1, 4, 3));
  state.cOverA = clamp(state.cOverA, 1.3, 2.1, IDEAL_HEX_RATIO);
  state.u = clamp(state.u, .28, .46, .375);
  state.contrast3 = clamp(state.contrast3, 0, 2, .5);
  state.projection = state.projection === 'orthographic' ? 'orthographic' : 'perspective';
  state.view = state.view === 'real' ? 'real' : 'reciprocal';
  state.panel = ['parameters','appearance','data','theory'].includes(state.panel) ? state.panel : 'parameters';
  state.analysis = state.analysis === 'phase' ? 'phase' : 'intensity';
  for (const key of ['showForbidden', 'showEwald']) state[key] = ![false, 'false', '0', 0].includes(state[key]);
  return Object.fromEntries(Object.keys(DEFAULTS).map(key => [key, state[key]]));
}

const THEORY = String.raw`
<h3>从晶格到相干散射</h3>
<p>用三个线性无关的基矢定义晶格，晶胞内的第 \(\alpha\) 个散射体具有分数坐标 \(\mathbf u_\alpha\)。位置与倒格基矢满足</p>
<div class="d-equation">\[\mathbf r_{\mathbf n\alpha}=\sum_i(n_i+u_{\alpha i})\mathbf a_i,\qquad \mathbf a_i\cdot\mathbf b_j=2\pi\delta_{ij}.\]</div>
<p>设 \(V=\mathbf a_1\cdot(\mathbf a_2\times\mathbf a_3)\ne0\)。向量 \(\mathbf a_2\times\mathbf a_3\) 已与后两根实空间基矢正交，除以 \(V\) 并乘 \(2\pi\) 便使它与 \(\mathbf a_1\) 的内积为 \(2\pi\)，因而</p>
<div class="d-equation">\[\mathbf b_1=2\pi\frac{\mathbf a_2\times\mathbf a_3}{V},\quad \mathbf b_2=2\pi\frac{\mathbf a_3\times\mathbf a_1}{V},\quad \mathbf b_3=2\pi\frac{\mathbf a_1\times\mathbf a_2}{V}.\]</div>
<p>在单次、弹性散射近似下，令 \(\mathbf q=\mathbf k_{\rm out}-\mathbf k_{\rm in}\)。所有散射体的复振幅相加，晶胞平移与胞内结构自然分离：</p>
<div class="d-equation">\[A(\mathbf q)=\sum_{\mathbf n,\alpha} f_\alpha e^{i\mathbf q\cdot\mathbf r_{\mathbf n\alpha}}=\left(\sum_{\mathbf n}e^{i\mathbf q\cdot\mathbf R_{\mathbf n}}\right)\left(\sum_\alpha f_\alpha e^{i\mathbf q\cdot\mathbf r_\alpha}\right).\]</div>
<p>沿一个晶向有 \(N\) 个晶胞时，第一因子包含有限几何级数：</p>
<div class="d-equation">\[\sum_{n=0}^{N-1}e^{inx}=e^{i(N-1)x/2}\frac{\sin(Nx/2)}{\sin(x/2)},\quad x=\mathbf q\cdot\mathbf a_i.\]</div>
<p>在 \(x=2\pi m\) 处极限为 \(N\)，而非零除以零。三方向同时相长时，\(\mathbf q=\mathbf G_{hkl}=h\mathbf b_1+k\mathbf b_2+l\mathbf b_3\)。本工作区显示这些整数反射位置；没有把几何高亮宽度当成有限晶粒的衍射峰宽。</p>
<h3>晶面、Bragg 条件与 Ewald 球</h3>
<p>晶面族满足 \(h u_1+k u_2+l u_3=m\)，故 \(\mathbf G_{hkl}\cdot\mathbf r=2\pi m\)。相邻两个面沿单位法向的位移为 \(d_{hkl}\)，相减得</p>
<div class="d-equation">\[|\mathbf G_{hkl}|d_{hkl}=2\pi,\qquad d_{hkl}=2\pi/|\mathbf G_{hkl}|.\]</div>
<p>弹性散射要求 \(|\mathbf k_{\rm out}|=|\mathbf k_{\rm in}|=k=2\pi/\lambda\)。把 \(\mathbf k_{\rm out}=\mathbf k_{\rm in}+\mathbf G\) 代入并展开，得到</p>
<div class="d-equation">\[2\mathbf k_{\rm in}\cdot\mathbf G+|\mathbf G|^2=0,\qquad |\mathbf G|=2k\sin\theta,\qquad 2d_{hkl}\sin\theta=\lambda.\]</div>
<p>因此 Ewald 球的球心为 \(-\mathbf k_{\rm in}\)，半径为 \(k\)，并通过倒空间原点。图中使用 \(2\pi\) 约定，绘图采用固定物理尺度；调节 \(a\) 时，倒格矢按 \(1/a\) 改变。晶面间距采用所输入的整数指标；高阶衍射等价于把 \((hkl)\) 换成 \((nh,nk,nl)\)，无需另乘一次阶数。</p>
<p>相对取向 \(\omega=0\) 时，若 \(\lambda\le 2d_{hkl}\)，程序把入射方向定为所选反射的 Bragg 方位；调节 \(\omega\) 改变入射束与晶体的夹角。几何失谐 \(\delta=(|\mathbf k_{\rm in}+\mathbf G|-k)/k\) 为零才满足弹性条件。转动观察相机只改变观察方向，不改变实验几何。</p>
<h3>结构因子与选择定则</h3>
<p>在整数反射处，胞内振幅为</p>
<div class="d-equation">\[F_{hkl}=\sum_\alpha f_\alpha e^{2\pi i(hu_{\alpha1}+ku_{\alpha2}+lu_{\alpha3})},\qquad I_{\rm cell}=|F_{hkl}|^2.\]</div>
<p>强度图给出 \(|F|^2/(\sum_\alpha|f_\alpha|)^2\)，并非实测粉末谱。原子散射因子的动量依赖、热振动、吸收、多重性、偏振和多重散射均未引入；输入的 \(f_\alpha\) 是实数点散射权重。相位图中的多边形直接逐项相加，闭合即 \(F=0\)。</p>
<div class="d-equation">\[F_{\rm bcc}=f\,[1+(-1)^{h+k+l}].\]</div>
<p>体心平移使奇数 \(h+k+l\) 的振幅相消。fcc 的四个格点则给出</p>
<div class="d-equation">\[F_{\rm fcc}=f\,[1+(-1)^{k+l}+(-1)^{h+l}+(-1)^{h+k}].\]</div>
<p>当指标全奇或全偶时四项均为正；混合奇偶时正负项成对抵消。这是点阵加心导致的系统禁戒。金刚石再叠加位移 \((1/4,1/4,1/4)\)，于是</p>
<div class="d-equation">\[F_{\rm diamond}=F_{\rm fcc}\,[1+e^{i\pi(h+k+l)/2}].\]</div>
<p>全偶指标中，\(h+k+l=4n+2\) 额外相消。若两套子晶格的散射权重不同，如闪锌矿，令 \(S_F=F_{\rm fcc}/f\) 表示纯几何加心和，则 \(F=S_F[f_1+f_2e^{i\pi(h+k+l)/2}]\)。因此不能沿用金刚石的全部禁戒。</p>
<p>同理，CsCl 的 \(F=f_{\rm Cl}+(-1)^{h+k+l}f_{\rm Cs}\)。\(f_{\rm Cl}=f_{\rm Cs}\) 时出现的奇数和相消只是这个权重设定的额外抵消；CsCl 的 Bravais 点阵仍为简单立方。改变权重比即可区分几何点阵禁戒与胞内散射体的抵消。</p>
<h3>来源与模型界限</h3>
<p>几何定义参见 <a href="https://dictionary.iucr.org/Ewald_sphere" target="_blank" rel="noreferrer">IUCr：Ewald sphere</a>，一般与特殊反射条件参见 <a href="https://dictionary.iucr.org/Reflection_conditions" target="_blank" rel="noreferrer">IUCr：Reflection conditions</a>。完整散射分解见 <a href="https://journals.iucr.org/j/issues/2021/02/00/in5043/" target="_blank" rel="noreferrer">IUCr，2021：Unifying the concepts of scattering and structure factor</a>。这些来源同时说明：满足 Bragg 几何并不保证结构因子非零。</p>`;

function markup() {
  const range = (key, symbol, min, max, step, title) => `<label class="d-field"><span class="d-field-row"><span title="${title}">${symbol}</span><output data-d-output="${key}"></output></span><input data-d-input="${key}" type="range" min="${min}" max="${max}" step="${step}" aria-label="${title}"></label>`;
  return `<section class="d-workspace" aria-label="衍射工作区">
    <div class="d-stage">
      <div class="d-stagebar">
        <select data-d-input="structure" class="d-structure-select" aria-label="晶体原型" title="晶体原型">${STRUCTURE_KEYS.map(id => `<option value="${id}" title="${escaped(STRUCTURES[id].name)}">${escaped(STRUCTURES[id].shortName)}</option>`).join('')}</select>
        <div class="d-view-switch" role="group" aria-label="散射视图">${[['reciprocal','倒空间'],['real','实空间'],['phase','相位'],['intensity','强度']].map(([key,name])=>`<button type="button" data-d-view="${key}">${name}</button>`).join('')}</div>
        <select class="d-view-select" data-d-presentation aria-label="散射视图">${[['reciprocal','倒空间'],['real','实空间'],['phase','相位'],['intensity','强度']].map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select>
        <div class="d-actions"><button type="button" data-d-action="inspector" aria-controls="d-inspector" aria-expanded="false">参数</button><button class="d-icon-button" type="button" data-d-action="menu" aria-label="更多选项" aria-controls="d-menu" aria-expanded="false">⋯</button></div>
        <div class="d-menu" id="d-menu" aria-label="更多选项" hidden>${[['appearance','显示'],['data','规则'],['theory','推导']].map(([key,name]) => `<button type="button" data-d-panel="${key}">${name}<span aria-hidden="true">›</span></button>`).join('')}<div class="d-menu-tools"><button type="button" data-d-action="projection" title="切换透视 / 正交投影">透视</button><button type="button" data-d-action="reset" aria-label="复位视图" title="复位 · 0">↺</button></div></div>
      </div>
      <div class="d-canvas"><div class="d-canvas-note"></div><div class="d-labels" aria-hidden="true"></div><div class="d-legend" aria-label="图例"></div><div class="d-stage-readout" aria-live="polite"><div title="所选反射"><span>hkl</span><b data-d-read="hkl"></b></div><div title="晶面间距，nm"><span>d/nm</span><b data-d-read="spacing"></b></div><div class="d-reciprocal-control" title="散射角，度"><span>2θ/°</span><b data-d-read="angle"></b></div><div class="d-reciprocal-control" title="归一化单胞相干强度"><span>I/Iₘₐₓ</span><b data-d-read="intensity"></b></div></div></div>
    </div>
    <aside class="d-compare" aria-label="对比分析">
      <article class="d-compare-card" data-d-compare-pane="real">
        <button type="button" class="d-compare-head" data-d-compare="real" aria-label="放大实空间视图"><strong>实空间</strong><span class="d-compare-metric" data-d-compare-read="real"></span></button>
        <div class="d-compare-stage"><svg class="d-compare-real" role="img" aria-label="实空间晶胞、原子与所选晶面"></svg></div>
      </article>
      <article class="d-compare-card" data-d-compare-pane="reciprocal">
        <button type="button" class="d-compare-head" data-d-compare="reciprocal" aria-label="放大倒空间视图"><strong>倒空间</strong><span class="d-compare-metric" data-d-compare-read="reciprocal"></span></button>
        <div class="d-compare-stage"><svg class="d-compare-reciprocal" role="img" aria-label="倒格点、选择定则与所选倒格矢"></svg></div>
      </article>
      <article class="d-compare-card" data-d-compare-pane="intensity">
        <button type="button" class="d-compare-head" data-d-compare="intensity" aria-label="放大强度视图"><strong>强度</strong><span class="d-compare-metric" data-d-compare-read="intensity"></span></button>
        <div class="d-compare-stage"><svg class="d-compare-reflections" role="img" aria-label="整数反射的归一化结构因子强度"></svg></div>
      </article>
      <article class="d-compare-card" data-d-compare-pane="phase">
        <button type="button" class="d-compare-head" data-d-compare="phase" aria-label="放大相位求和视图"><strong>相位求和</strong><span class="d-compare-metric" data-d-compare-read="phase"></span></button>
        <div class="d-compare-stage"><svg class="d-compare-phase" role="img" aria-label="逐原子相位矢量求和"></svg></div>
      </article>
    </aside>
    <button class="d-panel-backdrop" type="button" data-d-action="close-inspector" aria-label="收起面板" tabindex="-1" hidden></button>
    <aside class="d-panel" id="d-inspector" aria-label="参数与分析" hidden>
      <div class="d-panel-head"><strong data-d-read="panel-title">参数</strong><button class="d-icon-button d-pin" type="button" data-d-action="pin" aria-label="固定面板" title="固定面板" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M9 3h6l-1 7 4 4v2H6v-2l4-4zM12 16v6"/></svg></button><button type="button" class="d-panel-close d-icon-button" data-d-action="close-inspector" aria-label="收起面板" title="收起">×</button></div>
      <div class="d-panel-body">
        <section data-d-pane="parameters" id="d-pane-parameters" role="region" aria-label="参数">
          <div class="d-section"><div class="d-hkl">${['h','k','l'].map(key => `<label>${key}<input data-d-input="${key}" type="number" min="-5" max="5" step="1" value="1" aria-label="Miller 指标 ${key}"></label>`).join('')}</div><div class="d-presets">${[[1,0,0],[1,1,0],[1,1,1],[2,0,0],[2,2,0],[2,2,2]].map(v=>`<button type="button" data-d-hkl="${v.join(',')}">${hklText(v)}</button>`).join('')}</div><output class="d-hex-indices" data-d-read="hex-indices" title="Miller–Bravais 四指标"></output></div>
          <div class="d-section d-reciprocal-control d-beam-controls">${range('rotation','ω',-30,30,.1,'相对于所选反射 Bragg 方位的取向角 ω')}<div class="d-geometry-state"><p class="d-badge" data-d-read="status"></p><button type="button" class="d-align" data-d-action="align" title="对准所选反射的 Bragg 方位；观察相机不改变实验取向">ω = 0</button></div>${range('wavelength','λ',.04,.35,.001,'入射波长 λ，单位 nm')}</div>
          <div class="d-section d-metric-controls">${range('a','a',.2,.9,.005,'晶格常数 a，单位 nm')}<div class="d-hex-field">${range('cOverA','c/a',1.3,2.1,'any','六方晶体轴比 c/a')}</div><div class="d-u-field">${range('u','u',.28,.46,'any','纤锌矿内部坐标 u')}</div></div>
          <div class="d-section d-contrast-field"><div class="d-field"><label class="d-field-row" for="d-param-contrast"><span data-d-read="contrast-label">f₂/f₁</span><output data-d-output="contrast"></output></label><input id="d-param-contrast" data-d-input="contrast" type="range" min="0" max="2" step=".01" title="实数点散射权重比；不含 q 依赖"></div><div class="d-field d-third-field"><label class="d-field-row" for="d-param-contrast3"><span data-d-read="third-label">f₃/f₁</span><output data-d-output="contrast3"></output></label><input id="d-param-contrast3" data-d-input="contrast3" type="range" min="0" max="2" step=".02" title="第三种元素的实数点散射权重比"></div></div>
        </section>
        <section data-d-pane="appearance" id="d-pane-appearance" role="region" aria-label="显示" class="d-hidden">
          <div class="d-section d-reciprocal-control"><label class="d-toggle"><span>F = 0</span><input data-d-input="showForbidden" type="checkbox" checked aria-label="显示零振幅位置"></label><label class="d-toggle"><span>Ewald</span><input data-d-input="showEwald" type="checkbox" checked aria-label="显示 Ewald 球与波矢"></label>${range('order','±H',1,4,1,'倒格指标范围 −H 到 H')}</div>
          <div class="d-camera-views d-section" role="group" aria-label="观察方向"><button type="button" data-d-camera="iso">3D</button><button type="button" data-d-camera="100" title="沿 x 轴观察">x</button><button type="button" data-d-camera="010" title="沿 y 轴观察">y</button><button type="button" data-d-camera="001" title="沿 z 轴观察">z</button></div>
          <nav class="d-related" aria-label="关联内容"><a data-d-link="structure" href="structures.html">结构</a><a href="index.html?model=04-06">粉末</a><a href="index.html?model=04-09">展宽</a></nav>
        </section>
        <section data-d-pane="data" id="d-pane-data" role="region" aria-label="数据" class="d-hidden">
          <section data-d-analysis-pane="intensity" id="d-data-intensity" aria-label="反射强度"><div class="d-plot-shell"><div class="d-plot-title" title="单胞相干强度；未含几何、多重性、热振动等因子">|F|² / (Σ|fα|)²</div><svg class="d-reflections" role="img" aria-label="整数反射的归一化结构因子强度，点击选择反射"></svg></div></section>
          <section data-d-analysis-pane="phase" id="d-data-phase" aria-label="相位求和" class="d-hidden"><svg class="d-phase" role="img" aria-label="逐原子相位矢量求和；虚线为合振幅 F"></svg><div class="d-factor-formula">\\(F=\\sum_\\alpha f_\\alpha e^{2\\pi i\\mathbf h\\cdot\\mathbf u_\\alpha}\\)</div><div class="d-factor-value" data-d-read="factor-value"></div></section>
          <details class="d-data-meta"><summary>规则与几何</summary><p class="d-help" data-d-read="selection-rule"></p><dl class="d-meta"><dt>Bravais</dt><dd data-d-read="bravais"></dd><dt>N</dt><dd data-d-read="basis-count"></dd><dt>|G| / nm⁻¹</dt><dd data-d-read="magnitude"></dd><dt>δ</dt><dd data-d-read="detuning"></dd></dl><p class="d-help" data-d-read="model-note"></p></details>
        </section>
        <section data-d-pane="theory" id="d-pane-theory" role="region" aria-label="推导" class="d-hidden">
          <div class="d-digest d-theory"><div class="d-equation">\\[F_{hkl}=\\sum_\\alpha f_\\alpha e^{2\\pi i\\mathbf h\\cdot\\mathbf u_\\alpha}\\]</div><div class="d-equation">\\[I_{\\rm norm}=\\frac{|F_{hkl}|^2}{(\\sum_\\alpha|f_\\alpha|)^2}\\]</div><div class="d-equation">\\[\\mathbf q=\\mathbf G,\\quad |\\mathbf k_{\\rm in}+\\mathbf G|=|\\mathbf k_{\\rm in}|\\]</div><div class="d-equation">\\[d=\\frac{2\\pi}{|\\mathbf G|},\\quad 2d\\sin\\theta=\\lambda\\]</div><p>实数点散射权重；单次弹性散射。</p></div>
          <div class="d-theory-toolbar"><button type="button" data-d-action="theory" aria-expanded="false" title="展开或收起完整推导">完整推导</button></div><article class="d-theory d-full-theory">${THEORY}</article>
        </section>
      </div>
    </aside>
  </section>`;
}

export function mountDiffractionLab(container, options = {}) {
  if (!(container instanceof HTMLElement)) throw new TypeError('A mount element is required.');
  let state = sanitize(options.state), crystal, weights, selected, result, group, pickables = [], labels = [], disposed = false, mathGeneration = 0;
  let restoredCamera = options.state?.camera ?? null;
  const savedReference=options.state?.ui?.reference;
  // A saved outline is only meaningful with its structure: the old format
  // stored a/c/a/u alone, which silently mixed lattices. Legacy entries
  // without a known structure are discarded.
  let comparisonReference=Number.isFinite(savedReference?.a)&&savedReference.a>=.2&&savedReference.a<=.9&&STRUCTURES[savedReference.structure]
    ?{structure:savedReference.structure,a:savedReference.a,cOverA:clamp(savedReference.cOverA,1.3,2.1,IDEAL_HEX_RATIO),u:clamp(savedReference.u,.28,.46,.375)}
    :null;
  const hasReference=()=>!!comparisonReference&&!referenceMatches(state,comparisonReference);
  const abort = new AbortController();
  container.innerHTML = markup();
  const root = container.querySelector('.d-workspace');
  root.dataset.embedded = String(!!options.embedded || new URLSearchParams(location.search).get('studio') === '1');
  const $ = selector => root.querySelector(selector);
  const $$ = selector => [...root.querySelectorAll(selector)];
  const read = (name, value) => { const node = $(`[data-d-read="${name}"]`); if (node) node.textContent = value; };
  const savedPresentation=options.state?.presentation??options.state?.ui?.presentation;
  let presentation = ['real','reciprocal','phase','intensity'].includes(savedPresentation) ? savedPresentation : state.panel === 'data' ? state.analysis : state.view;
  let partialCount = clamp(options.state?.partialCount??options.state?.ui?.partialCount,0,100,Infinity);
  let hostPaused = false,sceneNeedsFit=false;
  const analysisStage = document.createElement('div'); analysisStage.className='d-analysis-stage';
  for(const pane of $$('[data-d-analysis-pane]'))analysisStage.append(pane);
  $('.d-canvas').append(analysisStage);
  const dock=document.createElement('div');dock.className='ui-scene-dock';
  dock.append($('.d-stage-readout'));
  const primary=document.createElement('div');dock.append(primary);$('.d-canvas').append(dock);
  const phaseSteps=document.createElement('div');phaseSteps.className='d-phase-steps';phaseSteps.setAttribute('aria-label','相位累加项');
  $('[data-d-analysis-pane="phase"]').append(phaseSteps);
  const sceneControls=createSceneControls(primary,{signal:abort.signal,onChange:(key,value)=>{
    if(key==='hkl'){const [h,k,l]=value.split(',').map(Number);setParameters({h,k,l});}
    else if(key==='partialCount'){partialCount=value;drawPhase();syncSceneControls();emit(false);}
    else setParameters({[key]:value});
  }});
  let runtime;
  try { runtime = createSceneRuntime($('.d-canvas'), { projection: state.projection, direction: [4.3, -6, 3.3],
    label: '衍射三维视图，点击倒格点选择反射；拖动旋转，滚轮缩放，右键平移。',
    onReset: () => resetView(), onInteractionEnd: () => emit(false),
    onAfterRender: (metrics, camera) => { if (new URLSearchParams(location.search).get('dev') === '1') {
      root.dataset.dMetrics = JSON.stringify(metrics); root.dataset.dCamera = JSON.stringify(camera); } }
  }); } catch (error) { root.innerHTML = '<p class="d-error">场景启动失败<br>' + escaped(error.message) + '</p>'; throw error; }
  const narrow = window.matchMedia('(max-width:720px)');
  let inspectorOpen = options.state?.ui?.open === true, inspectorPinned = options.state?.ui?.pinned === true, menuOpen = false, theoryExpanded = false;
  function syncInspector() {
    root.classList.toggle('d-panel-collapsed', !inspectorOpen);
    root.classList.toggle('d-panel-open', inspectorOpen);
    root.classList.toggle('d-wide-inspector', theoryExpanded && state.panel === 'theory' && inspectorOpen);
    root.dataset.panel = state.panel;
    root.dataset.pinned = String(inspectorPinned);
    read('panel-title', { parameters: '参数', appearance: '显示', data: '规则', theory: '推导' }[state.panel]);
    $('[data-d-action="inspector"]').setAttribute('aria-expanded', String(inspectorOpen && state.panel === 'parameters'));
    $('[data-d-action="pin"]').setAttribute('aria-pressed', String(inspectorPinned));
    $('[data-d-action="menu"]').setAttribute('aria-expanded', String(menuOpen));
    $('.d-menu').hidden = !menuOpen;
    $('.d-panel').hidden = !inspectorOpen;
    $('.d-panel-backdrop').hidden = !(inspectorOpen && narrow.matches && !inspectorPinned);
    $('.d-panel').inert = !inspectorOpen;
    $('.d-panel').setAttribute('aria-hidden', String(!inspectorOpen));
    const expansion = $('[data-d-action="theory"]');
    expansion.textContent = theoryExpanded ? '关系式' : '完整推导';
    expansion.setAttribute('aria-expanded', String(theoryExpanded));
    requestAnimationFrame(() => { if (!disposed) { runtime.resize(); drawReflections(); drawPhase(); drawLatticeCompare(); runtime.invalidate(); } });
  }
  narrow.addEventListener('change', () => { syncInspector(); }, { signal: abort.signal });
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const chartObserver = new ResizeObserver(() => { if (crystal && !disposed) { drawReflections(); drawPhase(); drawLatticeCompare(); } });
  chartObserver.observe($('.d-reflections'));
  chartObserver.observe($('.d-phase'));
  chartObserver.observe($('.d-compare-real'));
  chartObserver.observe($('.d-compare-reciprocal'));
  chartObserver.observe($('.d-compare-reflections'));
  chartObserver.observe($('.d-compare-phase'));
  
  
  const dockObserver = new ResizeObserver(() => {
    if (!disposed) analysisStage.style.bottom = `${dock.offsetHeight + parseFloat(getComputedStyle(dock).bottom) + 12}px`;
  });
  dockObserver.observe(dock);
  function typeset(nodes = [root]) {
    const token = ++mathGeneration;
    const queue = window.__materialsMathQueue || Promise.resolve();
    window.__materialsMathQueue = queue.catch(() => {}).then(async () => {
      if (window.MathJax?.startup?.promise) await window.MathJax.startup.promise;
      if (disposed || token !== mathGeneration || !root.isConnected) return;
      if (window.MathJax?.typesetPromise) await window.MathJax.typesetPromise(nodes);
    }).catch(error => { if (!disposed) console.error('Mathematics typesetting failed', error); });
  }
  function emit(push = false) {
    if (disposed) return;
    const snapshot = getState(); options.onStateChange?.(snapshot, { push });
    if (!options.embedded) {
      const url = new URL(location.href);
      for (const key of Object.keys(DEFAULTS)) {
        if (state[key] === DEFAULTS[key]) url.searchParams.delete(key); else url.searchParams.set(key, String(state[key]));
      }
      url.searchParams.set('structure', state.structure);
      url.searchParams.set('presentation',presentation);
      if(presentation==='phase')url.searchParams.set('partialCount',String(partialCount));else url.searchParams.delete('partialCount');
      history[push ? 'pushState' : 'replaceState'](null, '', url);
    }
  }
  function currentHKL() { return [state.h, state.k, state.l]; }
  function reciprocalDisplay(hkl) { return vec(reciprocalVector(crystal, hkl)).multiplyScalar(DISPLAY_A / TAU); }
  function compute() {
    crystal = createCrystal(state.structure, { a: state.a * 1e-9, cOverA: state.cOverA, u: state.u });
    const elements = Object.keys(crystal.species);
    weights = Object.fromEntries(elements.map((key, i) => [key, i === 0 ? 1 : i === 1 ? state.contrast : state.contrast3]));
    const hkl = currentHKL(), G = vec(reciprocalVector(crystal, hkl)), length = G.length();
    const k = TAU / (state.wavelength * 1e-9), normal = G.clone().normalize();
    const reference = Math.abs(normal.z) < .9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3().crossVectors(normal, reference).normalize();
    const accessible = length <= 2 * k * (1 + 1e-12);
    const incoming = accessible ? normal.clone().multiplyScalar(-length / 2).addScaledVector(tangent, Math.sqrt(Math.max(0, k * k - length * length / 4))) : normal.clone().multiplyScalar(-k);
    const rockingAxis = new THREE.Vector3().crossVectors(normal, tangent).normalize();
    incoming.applyAxisAngle(rockingAxis, THREE.MathUtils.degToRad(state.rotation));
    const outgoing = incoming.clone().add(G);
    const sf = structureFactor(crystal, hkl, weights);
    const spacing = interplanarSpacing(crystal, hkl), theta = braggAngle(crystal, hkl, state.wavelength * 1e-9);
    const detuning = (outgoing.length() - k) / k;
    selected = { hkl, G, k, incoming, outgoing, accessible, sf, spacing, theta, detuning };
    partialCount = Math.round(clamp(partialCount,0,sf.terms.length,sf.terms.length));
    result = { spacing, reciprocalMagnitude: length, theta, normalizedIntensity: sf.normalizedIntensity,
      structureFactor: { real: sf.real, imag: sf.imag, intensity: sf.intensity }, detuning, accessible, weights: { ...weights } };
  }
  function addLabel(text, point) {
    const node = document.createElement('span'); node.textContent = text; $('.d-labels').append(node); labels.push({ node, point });
  }
  function line(points, color, opacity = 1, dashed = false) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = dashed ? new THREE.LineDashedMaterial({ color, transparent: true, opacity, dashSize: .13, gapSize: .08 }) : new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
    const object = new THREE.Line(geometry, material); if (dashed) object.computeLineDistances(); group.add(object); return object;
  }
  function arrow(start, end, color, length = .16) {
    const delta = end.clone().sub(start), size = delta.length(); if (size < 1e-8) return;
    const object = new THREE.ArrowHelper(delta.normalize(), start, size, color, Math.min(length, size * .2), Math.min(length * .5, size * .1)); group.add(object);
  }
  function paintReciprocal() {
    const scale = DISPLAY_A / TAU, H = state.order;
    const buckets = { allowed: [], absent: [], near: [] };
    for (let h = -H; h <= H; h++) for (let k = -H; k <= H; k++) for (let l = -H; l <= H; l++) {
      if (!h && !k && !l) continue;
      const hkl = [h,k,l], sf = structureFactor(crystal, hkl, weights), point = reciprocalDisplay(hkl);
      const outgoing = vec(reciprocalVector(crystal, hkl)).add(selected.incoming);
      const near = Math.abs((outgoing.length() - selected.k) / selected.k) < .015;
      const absent = sf.normalizedIntensity < 1e-14;
      if (absent && !state.showForbidden) continue;
      buckets[absent ? 'absent' : near && state.showEwald ? 'near' : 'allowed'].push({ hkl, point, intensity: sf.normalizedIntensity });
    }
    for (const [kind, list] of Object.entries(buckets)) {
      if (!list.length) continue;
      const color = kind === 'absent' ? '#50616e' : kind === 'near' ? '#b07a22' : '#4d7f96';
      const material = atomMaterial({ color, roughness: kind === 'absent' ? .8 : .38,
        transparent: kind === 'absent', opacity: kind === 'absent' ? .42 : 1 });
      const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), material, list.length);
      const matrix = new THREE.Matrix4();
      list.forEach((item, i) => { const radius = kind === 'absent' ? .035 : .045 + .07 * Math.sqrt(item.intensity);
        matrix.makeScale(radius, radius, radius).setPosition(item.point); mesh.setMatrixAt(i, matrix); });
      mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); mesh.userData.reflections = list;
      group.add(mesh); pickables.push(mesh);
    }
    const G = selected.G.clone().multiplyScalar(scale), origin = new THREE.Vector3();
    const selectedMesh = new THREE.Mesh(new THREE.SphereGeometry(.14, 24, 16), selected.sf.normalizedIntensity < 1e-14 ? new THREE.MeshBasicMaterial({ color: '#0f8f88', wireframe: true }) : atomMaterial({ color: '#0f8f88', emissive: '#204545', emissiveIntensity: .18 }));
    selectedMesh.position.copy(G); group.add(selectedMesh); arrow(origin, G, '#0f8f88'); addLabel(hklText(selected.hkl), G.clone().add(new THREE.Vector3(0, 0, .22)));
    const axes = reciprocalBasis(crystal.lattice).map(b => vec(b).multiplyScalar(scale * (H + .55)));
    axes.forEach((point, i) => { line([point.clone().negate(), point], '#536878', .42); addLabel(`b${['₁','₂','₃'][i]}`, point.clone().multiplyScalar(1.07)); });
    addLabel('O', new THREE.Vector3(0, 0, -.18));
    if (state.showEwald) {
      const center = selected.incoming.clone().multiplyScalar(-scale), radius = selected.k * scale;
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), new THREE.MeshBasicMaterial({ color: '#6aa8bd', transparent: true, opacity: .055, side: THREE.DoubleSide, depthWrite: false })); sphere.position.copy(center); group.add(sphere);
      for (let axis = 0; axis < 3; axis++) {
        const points = [];
        for (let j = 0; j <= 128; j++) { const v = new THREE.Vector3(); v.setComponent((axis + 1) % 3, radius * Math.cos(j / 128 * TAU)); v.setComponent((axis + 2) % 3, radius * Math.sin(j / 128 * TAU)); points.push(v.add(center)); }
        line(points, '#729cac', .42);
      }
      arrow(center, origin, '#b07a22', .22);
      if (Math.abs(selected.detuning) < 1e-8) arrow(center, G, '#b55a36', .22); else line([center, G], '#b55a36', .7, true);
      addLabel('kᵢₙ', center.clone().multiplyScalar(.5).add(new THREE.Vector3(0,0,.18)));
    }
    $('.d-canvas-note').textContent = 'nm⁻¹';
    $('.d-canvas-note').title = '倒格矢读数单位 nm⁻¹；图形按固定比例绘制，点击倒格点选择反射';
  }
  function paintReal() {
    const supercell = buildSupercell(crystal, { repeat: 2, boundary: 'closed' }), scale = 1 / DISPLAY_A, center = vec(supercell.center).multiplyScalar(scale);
    const translate = p => vec(p).multiplyScalar(scale).sub(center);
    const nearest = Math.min(...crystal.basis.map((_, index) => neighborShells(crystal, index, { maxShells: 1 })[0].distance)) * scale;
    for (const [element, data] of Object.entries(crystal.species)) {
      const atoms = supercell.atoms.filter(atom => atom.element === element);
      const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(atomDisplayRadius(nearest, { elementScale: data.radiusScale ?? 1 }), ...ATOM_STYLE.sphereSegments), atomMaterial({ color: ELEMENT_COLORS[element] ?? data.color }), atoms.length);
      const matrix = new THREE.Matrix4(); atoms.forEach((atom, i) => { matrix.makeTranslation(...translate(atom.position).toArray()); mesh.setMatrixAt(i, matrix); });
      mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); group.add(mesh);
    }
    for (let mask = 0; mask < 8; mask++) for (let axis = 0; axis < 3; axis++) if (!(mask & (1 << axis))) {
      line([translate(supercell.corners[mask]), translate(supercell.corners[mask | (1 << axis)])], '#78939f', .7);
    }
    const hkl = selected.hkl, range = hkl.reduce((n, v) => n + Math.abs(v) * 2, 0);
    for (let offset = -range; offset <= range; offset++) {
      const plane = planeSection(crystal, hkl, { repeat: 2, offset });
      if (plane.points.length < 3 || plane.area < 1e-25) continue;
      const points = plane.points.map(translate), positions = [];
      for (let i = 1; i < points.length - 1; i++) positions.push(...points[0].toArray(), ...points[i].toArray(), ...points[i + 1].toArray());
      const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.computeVertexNormals();
      const material = new THREE.MeshBasicMaterial({ color: '#6bc4c9', transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false }); group.add(new THREE.Mesh(geometry, material));
      line([...points, points[0]], '#80c3c9', .3);
    }
    const origin = translate([0,0,0]);
    crystal.lattice.forEach((a, i) => { const endpoint = translate(a); arrow(origin, endpoint, ['#c68d7c','#8bb994','#8fb2dd'][i], .13); addLabel(`a${['₁','₂','₃'][i]}`, endpoint.clone().add(new THREE.Vector3(0,0,.15))); });
    const normal = selected.G.clone().normalize(), length = .9;
    arrow(new THREE.Vector3(), normal.clone().multiplyScalar(length), '#b07a22'); addLabel('G ⟂ (hkl)', normal.clone().multiplyScalar(length + .15));
    $('.d-canvas-note').textContent = 'nm';
    $('.d-canvas-note').title = '长度读数单位 nm；图形按固定比例绘制，晶面族法向平行于 G';
  }
  function paint({ fit = false } = {}) {
    if (group) disposeObject(group);
    group = new THREE.Group(); runtime.scene.add(group); pickables = []; labels = []; $('.d-labels').replaceChildren();
    if (state.view === 'real') paintReal(); else paintReciprocal();
    if(hasReference()){
      const reference=createCrystal(comparisonReference.structure,{a:comparisonReference.a*1e-9,cOverA:comparisonReference.cOverA,u:comparisonReference.u});
      const points=state.view==='real'?cellReferencePoints(reference.lattice,{max:2,scale:1/DISPLAY_A}):cellReferencePoints(reciprocalBasis(reference.lattice),{min:-state.order,max:state.order,scale:DISPLAY_A/TAU});
      addComparisonReference(group,{a:comparisonReference.a,kind:'cell',points});
    }
    root.dataset.referenceVisible=String(!!hasReference());
    if (fit) resetView(true);
    runtime.invalidate();
  }
  function resetView(preserveDirection = false) {
    const center = preserveDirection ? runtime.controls.target.clone() : new THREE.Vector3();
    const sphere = new THREE.Sphere(), instanceMatrix = new THREE.Matrix4(), worldMatrix = new THREE.Matrix4();
    let radius = 0;
    
    
    
    group.updateWorldMatrix(true, true);
    group.traverseVisible(object => {
      const geometry = object.geometry;
      if (!geometry || object.isSprite) return;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const include = matrix => {
        sphere.copy(geometry.boundingSphere).applyMatrix4(matrix);
        radius = Math.max(radius, center.distanceTo(sphere.center) + sphere.radius);
      };
      if (object.isInstancedMesh) {
        for (let i = 0; i < object.count; i++) {
          object.getMatrixAt(i, instanceMatrix);
          include(worldMatrix.multiplyMatrices(object.matrixWorld, instanceMatrix));
        }
      } else include(object.matrixWorld);
    });
    
    runtime.fit({ center: center.toArray(), radius: Math.max(radius, .01) }, {
      preserveDirection, preserveTarget: preserveDirection, padding: 1.22
    });
  }
  function updateLabels() {
    const canvas = $('.d-canvas'), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    const base = canvas.getBoundingClientRect(), placed = [];
    for (const sel of ['.d-canvas-note','.d-legend','.ui-scene-dock']) {
      const node = $(sel);
      if (!node) continue;
      const style = getComputedStyle(node), r = node.getBoundingClientRect();
      if (style.display === 'none' || style.visibility === 'hidden' || !r.width || !r.height) continue;
      placed.push({left:r.left-base.left-10,right:r.right-base.left+10,top:r.top-base.top-10,bottom:r.bottom-base.top+10});
    }
    const pad = 18;
    runtime.camera.updateMatrixWorld();
    const priority = item => item.node.textContent.startsWith('(') || item.node.textContent.startsWith('G') ? 0 : 1;
    for (const item of [...labels].sort((a,b)=>priority(a)-priority(b))) {
      const p = item.point.clone().project(runtime.camera);
      const visible = p.z >= -1 && p.z <= 1 && Math.abs(p.x) < .92 && Math.abs(p.y) < .92;
      item.node.style.display = visible ? '' : 'none';
      if (!visible) continue;
      const x0 = (p.x + 1) * w / 2, y0 = (1 - p.y) * h / 2;
      const halfW = Math.max(12,item.node.offsetWidth/2), halfH = Math.max(9,item.node.offsetHeight/2);
      let chosen = null;
      for (const [dx,dy] of [[0,0],[18,0],[-18,0],[0,-24],[0,24],[34,-22],[-34,-22],[34,22],[-34,22]]) {
        const x = Math.max(halfW+pad,Math.min(w-halfW-pad,x0+dx)), y = Math.max(halfH+pad,Math.min(h-halfH-pad,y0+dy));
        const box = {left:x-halfW-4,right:x+halfW+4,top:y-halfH-4,bottom:y+halfH+4};
        if (!placed.some(b=>!(box.right<b.left||box.left>b.right||box.bottom<b.top||box.top>b.bottom))) { chosen={x,y,box};break; }
      }
      if (!chosen) { item.node.style.display='none';continue; }
      placed.push(chosen.box);item.node.style.left=`${chosen.x}px`;item.node.style.top=`${chosen.y}px`;
    }
    return false;
  }
  runtime.setAnimation(updateLabels);
  function selectionRule() {
    const def = STRUCTURES[state.structure], sum = state.h + state.k + state.l;
    const mixed = !([state.h,state.k,state.l].every(x => Math.abs(x % 2) === 0) || [state.h,state.k,state.l].every(x => Math.abs(x % 2) === 1));
    if (def.bravaisSymbol === 'cI') return { forbidden: Math.abs(sum % 2) === 1, text: '体心平移：h + k + l 为偶数时允许。' };
    if (def.bravaisSymbol === 'cF') return { forbidden: mixed, text: state.structure === 'diamond' ? 'fcc 加心要求指标全奇或全偶；金刚石全偶指标还要求 h + k + l = 4n。' : 'fcc 加心要求 h、k、l 全奇或全偶；具体强度仍取决于基元。' };
    return { forbidden: false, text: state.structure === 'cscl' ? 'CsCl 为 P 点阵。只有散射权重相等时，奇数 h+k+l 才因基元相消。' : '此处按实际分数坐标和散射权重逐项求和；零振幅不一概称为点阵禁戒。' };
  }
  function syncSceneControls(){
    const hkl={key:'hkl',type:'select',label:'hkl',title:'反射指标',value:currentHKL().join(','),options:reflectionList().map(v=>({value:v.join(','),label:hklText(v)}))};
    const range=(key,label,title,min,max,step,display)=>({key,type:'range',label,title,min,max,step,value:state[key],display});
    const elements=Object.keys(crystal.species),controls=[hkl];
    if(presentation==='real')controls.push(range('a','a','晶格常数，nm',.2,.9,.005,`${fmt(state.a)} nm`));
    if(presentation==='reciprocal')controls.push(state.showEwald?range('rotation','ω','相对 Bragg 取向，度',-30,30,.1,`${fmt(state.rotation,1)}°`):range('a','a','晶格常数，nm',.2,.9,.005,`${fmt(state.a)} nm`));
    if(presentation==='phase')controls.push({key:'partialCount',type:'range',label:'n',title:'相干累加的基元数',min:0,max:selected.sf.terms.length,step:1,value:partialCount,display:`${partialCount} / ${selected.sf.terms.length}`});
    if(['phase','intensity'].includes(presentation)&&elements.length>1)controls.push(range('contrast','f₂/f₁','第二种元素的散射权重比',0,2,.01,fmt(state.contrast,2)));
    sceneControls.update(controls);
  }
  function setPresentation(value,{silent=false}={}){
    if(disposed||!['real','reciprocal','phase','intensity'].includes(value))return;
    presentation=value;inspectorOpen=false;menuOpen=false;
    if(['real','reciprocal'].includes(value))setParameters({view:value},{silent:true});
    else{state.analysis=value;syncControls();drawReflections();drawPhase();}
    if(!silent)emit(false);
  }
  function syncControls() {
    for (const node of $$('[data-d-input]')) { const key = node.dataset.dInput; if (node.type === 'checkbox') node.checked = state[key]; else node.value = state[key]; }
    for (const p of DIFFRACTION_PARAMETERS) { const out = $(`[data-d-output="${p.key}"]`); out.textContent = `${fmt(state[p.key], p.key === 'rotation' ? 1 : p.key === 'contrast' ? 2 : 3)} ${p.unit === '1' ? '' : p.unit}`; }
    for (const key of ['cOverA','u','contrast3']) $(`[data-d-output="${key}"]`).textContent = fmt(state[key], key === 'contrast3' ? 2 : 3);
    $('[data-d-output="order"]').textContent = String(state.order);
    const elements = Object.keys(crystal.species);
    $$('.d-reciprocal-control').forEach(node => node.classList.toggle('d-hidden', node.closest('.d-stage-readout')?presentation==='real':presentation!=='reciprocal'));
    $('.d-legend').innerHTML = state.view === 'real' ? elements.map(key=>`<span><i style="background:${ELEMENT_COLORS[key] ?? crystal.species[key].color}"></i>${escaped(crystal.species[key].label)}</span>`).join('')+ '<span title="晶面族"><i style="background:#25959a"></i>(hkl)</span>' : '<span title="非零振幅"><i style="background:#25959a"></i>F ≠ 0</span><span title="相消位置"><i style="background:#62727e"></i>F = 0</span><span title="Ewald 球附近的几何高亮，不表示峰宽"><i style="background:#b07a22"></i>|δ| &lt; 0.015</span>';
    if(hasReference())$('.d-legend').insertAdjacentHTML('beforeend',referenceLegend(comparisonReference.a,comparisonReference));
    $('.d-beam-controls').classList.toggle('d-hidden',presentation!=='reciprocal'||!state.showEwald);
    $('.d-contrast-field').classList.toggle('d-hidden', elements.length < 2||presentation==='real');
    $('.d-third-field').classList.toggle('d-hidden', elements.length < 3);
    $('.d-hex-field').classList.toggle('d-hidden', !STRUCTURES[state.structure].hexagonal);
    $('.d-u-field').classList.toggle('d-hidden', state.structure !== 'wurtzite');
    read('contrast-label', elements[1] ? `f(${elements[1]}) / f(${elements[0]})` : 'f₂/f₁');
    read('third-label', elements[2] ? `f(${elements[2]}) / f(${elements[0]})` : 'f₃/f₁');
    root.dataset.presentation=presentation;
    const analysis=['phase','intensity'].includes(presentation);
    $('[data-d-panel="appearance"]').hidden=analysis;$('.d-menu-tools').hidden=analysis;
    $('.d-metric-controls').classList.toggle('d-hidden',analysis&&state.structure!=='wurtzite');
    $('.d-metric-controls > .d-field').classList.toggle('d-hidden',analysis);
    $('.d-hex-field').classList.toggle('d-hidden',analysis||!STRUCTURES[state.structure].hexagonal);
    if(analysis&&state.panel==='appearance')inspectorOpen=false;
    analysisStage.hidden=!analysis;
    runtime.renderer.domElement.inert=analysis;
    if(analysis||hostPaused)runtime.pause();else runtime.resume();
    $('[data-d-presentation]').value=presentation;
    $$('[data-d-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dView === presentation)));
    $$('[data-d-compare]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dCompare === presentation)));
    $$('[data-d-compare-pane]').forEach(card => { card.dataset.active = String(card.dataset.dComparePane === presentation); });
    $$('[data-d-analysis-pane]').forEach(p => p.classList.toggle('d-hidden', p.dataset.dAnalysisPane !== presentation));
    $$('[data-d-pane]').forEach(p => p.classList.toggle('d-hidden', p.dataset.dPane !== state.panel));
    $$('[data-d-hkl]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dHkl === currentHKL().join(','))));
    $('[data-d-action="projection"]').textContent = state.projection === 'perspective' ? '透视' : '正交';
    syncSceneControls();
    syncInspector();
  }
  function syncReadouts() {
    const sf = selected.sf, rule = selectionRule();
    read('hkl', hklText(selected.hkl)); read('spacing', fmt(selected.spacing * 1e9, 4));
    read('angle', selected.theta === null ? '不可达' : fmt(THREE.MathUtils.radToDeg(2 * selected.theta), 2));
    read('intensity', fmt(sf.normalizedIntensity, 4)); read('magnitude', fmt(selected.G.length() * 1e-9, 3));
    read('detuning', Math.abs(selected.detuning) < 1e-12 ? '0' : selected.detuning.toExponential(3));
    read('bravais', STRUCTURES[state.structure].bravais); read('basis-count', crystal.basis.length);
    $('[data-d-read="factor-value"]').innerHTML = `<span>Re F</span><span>${fmt(sf.real,3)}</span><span>Im F</span><span>${fmt(sf.imag,3)}</span><span>|F|²</span><span>${fmt(sf.intensity,3)}</span>`;
    const cm = $('[data-d-compare-read="intensity"]'); if (cm) cm.textContent = `${hklText(selected.hkl)} · ${fmt(sf.normalizedIntensity,3)}`;
    const cp = $('[data-d-compare-read="phase"]'); if (cp) cp.textContent = `|F| ${fmt(Math.hypot(sf.real, sf.imag),3)}`;
    const cr = $('[data-d-compare-read="real"]'); if (cr) cr.textContent = `${hklText(selected.hkl)} · d ${fmt(selected.spacing*1e9,3)} nm`;
    const cg = $('[data-d-compare-read="reciprocal"]'); if (cg) cg.textContent = `${hklText(selected.hkl)} · |G| ${fmt(selected.G.length()*1e-9,2)} nm⁻¹`;
    read('selection-rule', rule.text);
    read('hex-indices', STRUCTURES[state.structure].hexagonal ? `(${state.h} ${state.k} ${-state.h-state.k} ${state.l})` : '');
    const absent = sf.normalizedIntensity < 1e-14;
    let status = rule.forbidden ? '点阵加心禁戒 · F = 0' : absent ? '胞内振幅相消 · F = 0' : !selected.accessible ? 'λ > 2d · 此反射无弹性 Bragg 方位' : Math.abs(selected.detuning) > 1e-8 ? '当前取向偏离弹性衍射条件' : '满足 Bragg 几何 · 结构因子非零';
    read('status', rule.forbidden ? 'F = 0 · 点阵禁戒' : absent ? 'F = 0 · 基元相消' : !selected.accessible ? 'λ > 2d' : Math.abs(selected.detuning) > 1e-8 ? 'δ ≠ 0' : 'δ = 0 · F ≠ 0');
    $('[data-d-read="status"]').title = status; $('[data-d-read="status"]').dataset.state = absent || !selected.accessible ? 'absent' : 'allowed';
    read('model-note', state.view === 'reciprocal' ? '金色仅标记 |δ| < 0.015 的几何邻域，不表示峰宽或测量分辨率。' : '晶面由 h·u = m 与显示晶胞相交生成；所有坐标、间距和强度使用同一晶格。');
    $('[data-d-link="structure"]').href = `structures.html?structure=${encodeURIComponent(state.structure)}&aNm=${state.a}&cOverA=${state.cOverA}&u=${state.u}`;
  }
  function reflectionList() {
    const list = STRUCTURES[state.structure].hexagonal ? [[1,0,0],[0,0,1],[0,0,2],[1,0,1],[1,0,2],[1,1,0],[1,0,3],[2,0,0],[1,1,2],[0,0,4]] :
      [[1,0,0],[1,1,0],[1,1,1],[2,0,0],[2,1,0],[2,1,1],[2,2,0],[2,2,1],[2,2,2],[3,1,1],[4,0,0]];
    const selectedText = currentHKL().join(',');
    if (!list.some(p => p.join(',') === selectedText)) list[list.length - 1] = currentHKL();
    return list;
  }
  function drawReflectionsIntoSvg(svg,compact=false) {
    if (!crystal || !svg.clientWidth) return;
    const focused = compact ? null : svg.contains(document.activeElement) ? document.activeElement.dataset.dReflection : null;
    const width = Math.max(compact ? 190 : 230, svg.clientWidth), height = Math.max(compact ? 170 : 285, svg.clientHeight), list = reflectionList();
    const left = compact ? 50 : 64, right = width - (compact ? 48 : 62), top = compact ? 20 : 30, bottom = height - (compact ? 8 : 18), row = (bottom - top) / list.length;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    let markup = `<line x1="${left}" y1="${top-7}" x2="${left}" y2="${bottom}" stroke="#52697a"/><line x1="${right}" y1="${top-7}" x2="${right}" y2="${bottom}" stroke="#52697a" stroke-dasharray="3 4"/><text x="${left}" y="11" text-anchor="middle">0</text><text x="${right}" y="11" text-anchor="middle">1</text>`;
    list.forEach((hkl,index) => {
      const sf = structureFactor(crystal,hkl,weights), intensity = sf.normalizedIntensity, y = top + (index+.5)*row;
      const active = hkl.join(',') === currentHKL().join(','), color = active ? '#0f8f88' : intensity < 1e-14 ? '#8a99a4' : '#4d7f96', x = left + intensity*(right-left);
      const label = hkl.map(v=>v<0?'−'+(-v):v).join('');
      markup += `<text x="${left-8}" y="${y+4}" text-anchor="end">${label}</text><line x1="${left}" y1="${y}" x2="${x}" y2="${y}" stroke="${color}" stroke-width="${active?6:4}" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="${active?4:2.5}" fill="${color}"/><text x="${right+8}" y="${y+4}" class="d-intensity-value">${fmt(intensity,3)}</text><rect class="d-bar-hit" x="1" y="${y-row/2+1}" width="${width-2}" height="${row-2}"${compact?'':' tabindex="0" role="button"'} data-d-reflection="${hkl.join(',')}" aria-pressed="${active}" aria-label="选择反射 ${hklText(hkl)}，归一强度 ${fmt(intensity,4)}"><title>${hklText(hkl)} · ${fmt(intensity,6)}</title></rect>`;
    });
    svg.innerHTML = markup;
    if (focused) svg.querySelector(`[data-d-reflection="${focused}"]`)?.focus({ preventScroll: true });
  }
  function drawReflections() {
    drawReflectionsIntoSvg($('.d-reflections'));
    drawReflectionsIntoSvg($('.d-compare-reflections'),true);
  }

  const arrowHead=(a,b,color,size=8)=>{const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);return `<path d="M${b[0]-size*Math.cos(angle-.45)},${b[1]-size*Math.sin(angle-.45)} L${b[0]},${b[1]} L${b[0]-size*Math.cos(angle+.45)},${b[1]-size*Math.sin(angle+.45)}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>`;};
  const compareProject=p=>[p[0]*0.86+p[1]*0.46,-p[2]*0.88-p[0]*0.18+p[1]*0.20];
  function fitCompare(points,width,height,padX=16,padY=11){
    const projected=points.map(compareProject);
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(const [x,y] of projected){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}
    const spanX=Math.max(maxX-minX,1e-12),spanY=Math.max(maxY-minY,1e-12);
    const scale=Math.min((width-padX*2)/spanX,(height-padY*2)/spanY);
    const ox=(width-spanX*scale)/2-minX*scale,oy=(height-spanY*scale)/2-minY*scale;
    return {scale,xy:p=>{const q=compareProject(p);return [q[0]*scale+ox,q[1]*scale+oy];}};
  }
  function renderRealCompareSvg(svg){
    if(!crystal||!selected||!svg.clientWidth)return;
    const width=Math.max(190,svg.clientWidth),height=Math.max(110,svg.clientHeight);
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    const corners=Array.from({length:8},(_,mask)=>[mask&1?1:0,mask&2?1:0,mask&4?1:0]);
    const cornerPos=corners.map(corner=>fractionalToCartesian(corner,crystal.lattice));
    const atoms=crystal.basis.map(atom=>({atom,pos:fractionalToCartesian(atom.p,crystal.lattice)}));
    const axes=crystal.lattice.map(vector=>[...vector]);
    let plane=null;
    try{const section=planeSection(crystal,selected.hkl,{repeat:1,offset:.5*(selected.hkl[0]+selected.hkl[1]+selected.hkl[2])});if(section.points.length>=3&&section.area>1e-34)plane=section;}catch{}
    const fit=fitCompare([...cornerPos,...axes,...atoms.map(atom=>atom.pos),...(plane?.points||[])],width,height);
    const xy=fit.xy,origin=xy([0,0,0]);
    let out='';
    for(let index=0;index<8;index++)for(let axis=0;axis<3;axis++){
      if(index&(1<<axis))continue;
      const a=xy(cornerPos[index]),b=xy(cornerPos[index|(1<<axis)]);
      out+=`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#8da3b0" stroke-width="1.35" stroke-linecap="round"/>`;
    }
    if(plane){
      const polygon=plane.points.map(xy).map(point=>`${point[0].toFixed(1)},${point[1].toFixed(1)}`).join(' ');
      out+=`<polygon points="${polygon}" fill="#25959a" fill-opacity=".2" stroke="#25959a" stroke-width="1.5" stroke-linejoin="round"/>`;
    }
    for(const {atom,pos} of atoms){
      const point=xy(pos),color=ELEMENT_COLORS[atom.element]??crystal.species[atom.element]?.color??'#5d7485';
      out+=`<circle cx="${point[0].toFixed(1)}" cy="${point[1].toFixed(1)}" r="3" fill="${color}" stroke="#ffffff" stroke-width="1"/>`;
    }
    ['a₁','a₂','a₃'].forEach((label,index)=>{
      const end=xy(axes[index]),dx=end[0]-origin[0],dy=end[1]-origin[1],length=Math.hypot(dx,dy)||1;
      out+=`<line x1="${origin[0].toFixed(1)}" y1="${origin[1].toFixed(1)}" x2="${end[0].toFixed(1)}" y2="${end[1].toFixed(1)}" stroke="#3f657c" stroke-width="1.6"/>`+arrowHead(origin,end,'#3f657c',6);
      const lx=Math.max(7,Math.min(width-7,end[0]+dx/length*9)),ly=Math.max(11,Math.min(height-4,end[1]+dy/length*9+3));
      out+=`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${dx>=0?'start':'end'}" font-weight="600">${label}</text>`;
    });
    svg.innerHTML=out;
  }
  function renderReciprocalCompareSvg(svg){
    if(!crystal||!selected||!svg.clientWidth)return;
    const width=Math.max(190,svg.clientWidth),height=Math.max(110,svg.clientHeight);
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    const display=DISPLAY_A/TAU;
    const basis=reciprocalBasis(crystal.lattice).map(vector=>vector.map(value=>value*display));
    const H=Math.min(state.order,2),points=[],seen=new Set();
    const pushPoint=hkl=>{
      const key=hkl.join(',');if(seen.has(key))return;seen.add(key);
      if(!hkl[0]&&!hkl[1]&&!hkl[2])return;
      const sf=structureFactor(crystal,hkl,weights),allowed=sf.normalizedIntensity>=1e-14;
      const active=hkl[0]===state.h&&hkl[1]===state.k&&hkl[2]===state.l;
      if(!allowed&&!state.showForbidden&&!active)return;
      const coord=[0,1,2].map(index=>hkl[0]*basis[0][index]+hkl[1]*basis[1][index]+hkl[2]*basis[2][index]);
      points.push({hkl,coord,allowed,intensity:sf.normalizedIntensity,active});
    };
    for(let h=-H;h<=H;h++)for(let k=-H;k<=H;k++)for(let l=-H;l<=H;l++)pushPoint([h,k,l]);
    pushPoint(selected.hkl);
    const axisEnds=basis.map(vector=>vector.map(value=>value*(H+.55)));
    const fit=fitCompare([...points.map(point=>point.coord),...axisEnds],width,height);
    const xy=fit.xy,origin=xy([0,0,0]);
    let out='';
    axisEnds.forEach((vector,index)=>{
      const end=xy(vector);
      out+=`<line x1="${origin[0].toFixed(1)}" y1="${origin[1].toFixed(1)}" x2="${end[0].toFixed(1)}" y2="${end[1].toFixed(1)}" stroke="#9db0bc" stroke-width="1.25"/>`+arrowHead(origin,end,'#9db0bc',5);
      const dx=end[0]-origin[0],dy=end[1]-origin[1],length=Math.hypot(dx,dy)||1;
      const lx=Math.max(7,Math.min(width-7,end[0]+dx/length*7)),ly=Math.max(11,Math.min(height-4,end[1]+dy/length*7+3));
      out+=`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${dx>=0?'start':'end'}">${['b₁','b₂','b₃'][index]}</text>`;
    });
    const active=points.find(point=>point.active);
    if(active){
      const end=xy(active.coord);
      out+=`<line x1="${origin[0].toFixed(1)}" y1="${origin[1].toFixed(1)}" x2="${end[0].toFixed(1)}" y2="${end[1].toFixed(1)}" stroke="#0f8f88" stroke-width="2.2"/>`+arrowHead(origin,end,'#0f8f88',7);
    }
    points.sort((a,b)=>(Number(a.active)-Number(b.active))||(Number(a.allowed)-Number(b.allowed)));
    for(const point of points){
      const [x,y]=xy(point.coord);
      if(point.active){
        out+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.4" fill="#0f8f88" stroke="#ffffff" stroke-width="1.6"/>`;
        const tx=Math.max(26,Math.min(width-26,x+(x>=origin[0]?9:-9))),ty=Math.max(12,Math.min(height-4,y-8));
        out+=`<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${x>=origin[0]?'start':'end'}" font-weight="600" fill="#0f6f6c">${hklText(point.hkl)}</text>`;
      }else{
        const radius=point.allowed?2+1.5*Math.sqrt(Math.max(0,point.intensity)):1.6;
        out+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(1)}" fill="${point.allowed?'#4d7f96':'#b5c2ca'}"${point.allowed?'':' fill-opacity=".65"'}/>`;
      }
    }
    svg.innerHTML=out;
  }
  function drawLatticeCompare(){
    renderRealCompareSvg($('.d-compare-real'));
    renderReciprocalCompareSvg($('.d-compare-reciprocal'));
  }
  function renderPhaseSvg(svg,compact=false) {
    if (!selected) return null;
    const terms=selected.sf.terms, partial=terms.slice(0,partialCount).reduce((sum,term)=>[sum[0]+term.real,sum[1]+term.imag],[0,0]).map(v=>Math.abs(v)<1e-11?0:v);
    if (!svg || !svg.clientWidth) return partial;
    const width = Math.max(compact ? 170 : 230, svg.clientWidth), height = Math.max(compact ? 140 : 210, svg.clientHeight);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const cumulative=terms=>{const points=[[0,0]];for(const term of terms){const last=points.at(-1);points.push([last[0]+term.real,last[1]+term.imag]);}return points;};
    const points=cumulative(selected.sf.terms),elements=Object.keys(crystal.species);
    
    
    const extent=[...points];
    for(const second of [0,2])for(const third of [0,2])extent.push(...cumulative(structureFactor(crystal,currentHKL(),Object.fromEntries(elements.map((key,i)=>[key,i===0?1:i===1?second:third]))).terms));
    const minX=Math.min(...extent.map(p=>p[0])),maxX=Math.max(...extent.map(p=>p[0]));
    const minY=Math.min(...extent.map(p=>p[1])),maxY=Math.max(...extent.map(p=>p[1]));
    const pad=compact?44:100;
    const scale = Math.min((width-pad)/Math.max(2,maxX-minX),(height-pad)/Math.max(2,maxY-minY));
    const xy = p => [width/2+(p[0]-(minX+maxX)/2)*scale,height/2-(p[1]-(minY+maxY)/2)*scale];
    const origin = xy([0,0]);
    const inset=compact?10:20;
    let output = `<line x1="${inset}" x2="${width-inset}" y1="${origin[1]}" y2="${origin[1]}" stroke="#52697a"/><line x1="${origin[0]}" x2="${origin[0]}" y1="${inset}" y2="${height-inset}" stroke="#52697a"/><text x="${compact?width-6:width-35}" y="${compact?16:origin[1]-12}"${compact?' text-anchor="end"':''}>Re</text><text x="${origin[0]+10}" y="${compact?17:26}">Im</text>`;
    const unit=xy([1,0]);if(unit[0]>18&&unit[0]<width-18)output+=`<line x1="${unit[0]}" x2="${unit[0]}" y1="${origin[1]-4}" y2="${origin[1]+4}" stroke="#6f8796"/><text x="${unit[0]}" y="${origin[1]+24}" text-anchor="middle">1</text>`;
    for (let i = 1; i < points.length; i++) { const a = xy(points[i-1]), b = xy(points[i]), term = selected.sf.terms[i-1], color = ELEMENT_COLORS[term.element] ?? crystal.species[term.element].color;
      const visible=i<=partialCount;
      output += `<g opacity="${visible?1:.16}"><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${color}" stroke-width="${i===partialCount?4:2}"/>${Math.hypot(b[0]-a[0],b[1]-a[1])>1?arrowHead(a,b,color,compact?6:8):''}<circle cx="${b[0]}" cy="${b[1]}" r="2.6" fill="${color}"/></g>`; }
    const last = xy(partial);
    output += `<line x1="${origin[0]}" y1="${origin[1]}" x2="${last[0]}" y2="${last[1]}" stroke="#b07a22" stroke-width="2.6" stroke-dasharray="7 6"/><circle cx="${origin[0]}" cy="${origin[1]}" r="3.5" fill="#ffffff"/><circle cx="${last[0]}" cy="${last[1]}" r="6.5" fill="#142737" stroke="#b07a22" stroke-width="2.6"/><text x="${Math.max(14,Math.min(width-(compact?54:45),last[0]+10))}" y="${Math.max(compact?18:25,Math.min(height-8,last[1]-(compact?12:18)))}">F${partialCount===selected.sf.terms.length?'':'ₙ'}</text>`;
    svg.innerHTML = output;
    return partial;
  }
  function drawPhase() {
    const partial=renderPhaseSvg($('.d-phase')); if(!partial)return;
    renderPhaseSvg($('.d-compare-phase'),true);
    root.dataset.partialFactor=JSON.stringify({n:partialCount,real:partial[0],imag:partial[1],intensity:partial[0]**2+partial[1]**2});
    const focusIndex=phaseSteps.contains(document.activeElement)?document.activeElement.dataset.dTerm:null;
    phaseSteps.innerHTML=selected.sf.terms.map((term,i)=>{
      const color=ELEMENT_COLORS[term.element]??crystal.species[term.element].color;
      const angle=term.phase,tip=[18+12*Math.cos(angle),18-12*Math.sin(angle)];
      return `<button type="button" data-d-term="${i+1}" aria-pressed="${i+1===partialCount}" aria-label="累加至第 ${i+1} 项，${escaped(term.element)}，相位 ${fmt(((angle/TAU)%1+1)%1,3)} 周" title="${escaped(term.element)} · f=${fmt(Math.hypot(term.real,term.imag),2)} · φ/2π=${fmt(((angle/TAU)%1+1)%1,3)}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="13" fill="none" stroke="#6f8796"/><line x1="18" y1="18" x2="${tip[0]}" y2="${tip[1]}" stroke="${color}" stroke-width="2.5"/>${arrowHead([18,18],tip,color,5)}</svg><span>${i+1}</span></button>`;
    }).join('');
    if(focusIndex)phaseSteps.querySelector(`[data-d-term="${focusIndex}"]`)?.focus({preventScroll:true});
    $('[data-d-read="factor-value"]').innerHTML=`<div><span>Re Fₙ</span><b>${fmt(partial[0])}</b></div><div><span>Im Fₙ</span><b>${fmt(partial[1])}</b></div><div><span>|Fₙ|²</span><b>${fmt(partial[0]**2+partial[1]**2)}</b></div>`;
  }
  function setParameters(patch = {}, { silent = false, push = false } = {}) {
    if(disposed)return;
    const previous = state; state = sanitize({ ...state, ...(patch.params || patch) });
    if(previous.structure!==state.structure){partialCount=Infinity;}
    comparisonReference=deriveComparisonReference(previous,state,comparisonReference);
    const onlyPanel = Object.keys(patch.params || patch).every(key => ['panel','analysis'].includes(key));
    if(Object.hasOwn(patch.params||patch,'view'))presentation=state.view;
    if(Object.hasOwn(patch.params||patch,'analysis'))presentation=state.analysis;
    const requestedPresentation=patch.ui?.presentation||(patch.params||patch).presentation;
    if(['real','reciprocal','phase','intensity'].includes(requestedPresentation)){
      presentation=requestedPresentation;
      if(['real','reciprocal'].includes(presentation))state.view=presentation;else state.analysis=presentation;
    }
    const requestedPartial=patch.ui?.partialCount??(patch.params||patch).partialCount;
    if(Number.isFinite(Number(requestedPartial)))partialCount=clamp(Number(requestedPartial),0,100,Infinity);
    if (Object.hasOwn(patch.params||patch,'panel'))inspectorOpen = true;
    if (previous.panel !== state.panel) theoryExpanded = false;
    if (!onlyPanel) {
      compute();
      const refit = ['view','order','structure','a','wavelength','cOverA','showEwald','showForbidden'].some(key => previous[key] !== state[key]) || (state.view === 'reciprocal' && Math.max(Math.abs(state.h),Math.abs(state.k),Math.abs(state.l)) > state.order && ['h','k','l'].some(key=>state[key]!==previous[key]));
      runtime.setProjection(state.projection);
      if(['real','reciprocal'].includes(presentation)){paint({fit:refit||sceneNeedsFit});sceneNeedsFit=false;}
      else sceneNeedsFit=sceneNeedsFit||refit;
      syncReadouts();
    }
    syncControls();drawReflections();drawPhase();drawLatticeCompare();
    if (!silent) emit(push);
    return getState();
  }
  function getState() { return { ...state, params: { ...state }, ui: { open: inspectorOpen, pinned: inspectorPinned, reference:comparisonReference, presentation, partialCount }, camera: runtime.getState(), physics: result ? { ...result } : null, metrics: runtime.getMetrics() }; }
  function toggleTheory() { theoryExpanded = !theoryExpanded; syncInspector(); typeset($$('.d-theory')); }
  function closeInspector(restoreFocus = true) { inspectorOpen = false; theoryExpanded = false; syncInspector(); emit(false); if (restoreFocus) $('[data-d-action="inspector"]').focus({ preventScroll: true }); }
  root.addEventListener('input', event => {
    const node = event.target.closest('[data-d-input]'); if (!node) return;
    const key = node.dataset.dInput;
    if (node.tagName === 'SELECT' || node.type === 'checkbox') return;
    if (['h','k','l'].includes(key) && node.value === '') return;
    const patch = { [key]: Number(node.value) };
    if (['h','k','l'].includes(key) && !['h','k','l'].some(k => (k === key ? patch[k] : state[k]) !== 0)) return;
    setParameters(patch);
  }, { signal: abort.signal });
  root.addEventListener('change', event => {
    if(event.target.matches('[data-d-presentation]')){setPresentation(event.target.value);return;}
    const node = event.target.closest('[data-d-input]'); if (!node) return;
    const key = node.dataset.dInput;
    if (node.tagName === 'SELECT' || node.type === 'checkbox') setParameters({ [key]: node.type === 'checkbox' ? node.checked : node.value }, { push: key === 'structure' });
    else if (['h','k','l'].includes(key)) setParameters({ [key]: Number(node.value) });
  }, { signal: abort.signal });
  root.addEventListener('click', event => {
    const target = event.target.closest('button,[data-d-reflection]'); if (!target) return;
    if (target.dataset.dView) setPresentation(target.dataset.dView);
    else if (target.dataset.dCompare) setPresentation(target.dataset.dCompare);
    else if(target.dataset.dTerm){partialCount=Number(target.dataset.dTerm);drawPhase();syncSceneControls();emit(false);}
    else if (target.dataset.dPanel) { menuOpen = false; setParameters({ panel: target.dataset.dPanel }); }
    else if (target.dataset.dCamera) { runtime.setViewDirection(target.dataset.dCamera === 'iso' ? [4.3,-6,3.3] : target.dataset.dCamera.split('').map(Number)); emit(false); }
    else if (target.dataset.dHkl || target.dataset.dReflection) { const [h,k,l] = (target.dataset.dHkl || target.dataset.dReflection).split(',').map(Number); setParameters({ h,k,l }); }
    else switch (target.dataset.dAction) {
      case 'projection': setParameters({ projection: state.projection === 'perspective' ? 'orthographic' : 'perspective' }); break;
      case 'reset': resetView(); emit(); break;
      case 'align': setParameters({ rotation: 0 }); break;
      case 'theory': toggleTheory(); break;
      case 'inspector': menuOpen = false; if (inspectorOpen && state.panel === 'parameters') closeInspector(); else setParameters({ panel: 'parameters' }); break;
      case 'menu': menuOpen = !menuOpen; if (menuOpen && !inspectorPinned) inspectorOpen = false; syncInspector(); break;
      case 'pin': inspectorPinned = !inspectorPinned; syncInspector(); emit(false); break;
      case 'close-inspector': closeInspector(); break;
    }
  }, { signal: abort.signal });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuOpen) { menuOpen = false; syncInspector(); $('[data-d-action="menu"]').focus({ preventScroll: true }); event.preventDefault(); }
    else if (event.key === 'Escape' && inspectorOpen) { if (theoryExpanded) { theoryExpanded = false; syncInspector(); } else closeInspector(); event.preventDefault(); }
    const reflection = event.target.closest('[data-d-reflection]');
    if (reflection && ['Enter',' '].includes(event.key)) { reflection.dispatchEvent(new MouseEvent('click', { bubbles: true })); event.preventDefault(); }
  }, { signal: abort.signal });
  bindTabKeys($('.d-view-switch'),()=>$$('[data-d-view]'),{signal:abort.signal});
  root.addEventListener('pointerdown', event => {
    if (menuOpen && !event.target.closest('.d-menu,[data-d-action="menu"]')) { menuOpen = false; syncInspector(); }
    if (inspectorOpen && !inspectorPinned && event.target.closest('.d-canvas')) closeInspector(false);
  }, { signal: abort.signal });
  let down = null;
  runtime.renderer.domElement.addEventListener('pointerdown', event => { if (event.button === 0) down = [event.clientX,event.clientY]; }, { signal: abort.signal });
  runtime.renderer.domElement.addEventListener('pointerup', event => {
    if (!down) return;
    if (state.view !== 'reciprocal') { down = null; return; }
    const distance = Math.hypot(event.clientX-down[0],event.clientY-down[1]); down = null; if (distance > 5) return;
    const rect = runtime.renderer.domElement.getBoundingClientRect(); pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    raycaster.setFromCamera(pointer, runtime.camera); const hit = raycaster.intersectObjects(pickables, false)[0];
    if (hit?.instanceId !== undefined) { const [h,k,l] = hit.object.userData.reflections[hit.instanceId].hkl; setParameters({ h,k,l }); }
  }, { signal: abort.signal });
  runtime.renderer.domElement.addEventListener('pointercancel', () => { down = null; }, { signal: abort.signal });
  compute(); paint({ fit: true }); syncControls(); syncReadouts(); drawReflections(); drawPhase(); drawLatticeCompare(); typeset();
  if (restoredCamera) runtime.restoreState(restoredCamera);
  if (!options.embedded) {
    window.addEventListener('popstate', () => { const input = Object.fromEntries(new URLSearchParams(location.search));partialCount=clamp(input.partialCount,0,100,Infinity);setParameters(sanitize(input), { silent: true });setPresentation(input.presentation||state.view,{silent:true}); }, { signal: abort.signal });
  }
  function dispose() { if (disposed) return; disposed = true; mathGeneration++; abort.abort(); chartObserver.disconnect(); dockObserver.disconnect(); window.MathJax?.typesetClear?.([root]); runtime.dispose(); container.replaceChildren(); }
  return { getState, setParameters, setPresentation, resize: runtime.resize, pause:()=>{hostPaused=true;runtime.pause();}, resume:()=>{hostPaused=false;if(['real','reciprocal'].includes(presentation))runtime.resume();}, dispose,
    getMetrics: runtime.getMetrics, selectReflection: (h,k,l) => setParameters({ h,k,l }), runtime };
}

const standalone = document.getElementById('diffraction-root');
if (standalone) {
  document.body.classList.toggle('d-embedded', new URLSearchParams(location.search).get('studio') === '1');
  const params = Object.fromEntries(new URLSearchParams(location.search));
  try { window.MaterialsLabDiffraction = mountDiffractionLab(standalone, { state: params }); }
  catch (error) { console.error('Diffraction workspace failed to initialize', error); }
}
