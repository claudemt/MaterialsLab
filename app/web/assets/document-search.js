const INDEX_URL = new URL('../data/document-index.json', import.meta.url);
const normalize = text => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, ' ').trim();
let indexPromise;

async function documents() {
  if (!indexPromise) {
    indexPromise = fetch(INDEX_URL).then(async response => {
      if (!response.ok) throw new Error('讲义索引读取失败。');
      const index = await response.json();
      if (index.version !== 1 || !Array.isArray(index.documents)) throw new Error('讲义索引格式不正确。');
      return index.documents.map(document => ({
        ...document,
        normalized: {title: normalize(document.title), section: normalize(document.section), text: normalize(document.text)}
      }));
    }).catch(error => { indexPromise = undefined; throw error; });
  }
  return indexPromise;
}

const GREEK = {
  alpha: 'α', beta: 'β', gamma: 'γ', Gamma: 'Γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', varepsilon: 'ε',
  zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', Theta: 'Θ', iota: 'ι', kappa: 'κ', lambda: 'λ', Lambda: 'Λ',
  mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', Pi: 'Π', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', Sigma: 'Σ', tau: 'τ',
  upsilon: 'υ', phi: 'φ', varphi: 'φ', Phi: 'Φ', chi: 'χ', psi: 'ψ', Psi: 'Ψ', omega: 'ω', Omega: 'Ω'
};
const MATH_SYMBOLS = {
  partial: '∂', nabla: '∇', infty: '∞', approx: '≈', sim: '∼', simeq: '≃', times: '×', cdot: '·', cdots: '⋯',
  ldots: '…', dots: '…', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', to: '→', rightarrow: '→',
  leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', pm: '±', mp: '∓', propto: '∝', sum: 'Σ', prod: 'Π',
  int: '∫', sqrt: '√', circ: '∘', degree: '°', prime: '′', perp: '⊥', parallel: '∥', angle: '∠', in: '∈',
  notin: '∉', subset: '⊂', subseteq: '⊆', cup: '∪', cap: '∩', gg: '≫', ll: '≪', lesssim: '≲', gtrsim: '≳',
  ln: 'ln', log: 'log', exp: 'exp', sin: 'sin', cos: 'cos', tan: 'tan', max: 'max', min: 'min', lim: 'lim'
};
const MATH_FUNCTIONS = new Set(['ln', 'log', 'exp', 'sin', 'cos', 'tan', 'max', 'min', 'lim', 'det', 'dim']);

function readable(text) {
  let out = String(text ?? '');
  for (let pass = 0; pass < 4; pass++) {
    const next = out.replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1)/($2)');
    if (next === out) break;
    out = next;
  }
  out = out.replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)');
  out = out.replace(/\\(?:text|mathrm|mathbf|mathit|mathsf|mathtt|mathcal|mathbb|boldsymbol|operatorname|overline|underline|bar|vec|hat|tilde|dot)\s*\{([^{}]*)\}/g, '$1');
  out = out.replace(/\\(?:left|right|big|Big|bigg|Bigg)\s*/g, '');
  out = out.replace(/\\([a-zA-Z]+)/g, (match, name) => MATH_SYMBOLS[name] ?? GREEK[name] ?? (MATH_FUNCTIONS.has(name) ? name : ''));
  out = out.replace(/\\(?:,|;|:|!| |quad|qquad)/g, ' ');
  out = out.replace(/\\(?:\(|\)|\[|\])/g, '');
  out = out.replace(/\$\$?/g, '').replace(/\\\\/g, ' ');
  out = out.replace(/\^\{([^{}]*)\}/g, '^($1)').replace(/_\{([^{}]*)\}/g, '_$1');
  out = out.replace(/[{}]/g, '').replace(/\\/g, '');
  return out.replace(/\s+/g, ' ').trim();
}

function excerpt(text, terms) {
  const clean = readable(text);
  const normalized = normalize(clean);
  const hits = terms.map(term => normalized.indexOf(term)).filter(index => index >= 0);
  const start = Math.max(0, (hits.length ? Math.min(...hits) : 0) - 35);
  const end = Math.min(clean.length, start + 135);
  return (start ? '…' : '') + clean.slice(start, end).trim() + (end < clean.length ? '…' : '');
}


export async function documentCatalog() {
  const docs = await documents();
  const seen = new Set(), items = [];
  for (const document of docs) {
    const path = document.path.split('#')[0];
    if (seen.has(path)) continue;
    seen.add(path);
    items.push({path, title: document.title});
  }
  return items;
}

export async function searchDocuments(query, {limit = 6} = {}) {
  const phrase = normalize(query).slice(0, 160);
  const terms = [...new Set(phrase.split(' ').filter(Boolean))].slice(0, 8);
  const count = Number.isFinite(Number(limit)) ? Math.max(0, Math.min(20, Math.floor(Number(limit)))) : 6;
  if (!terms.length || !count) return [];
  const matches = [];
  for (const document of await documents()) {
    const {title, section, text} = document.normalized;
    if (!terms.every(term => title.includes(term) || section.includes(term) || text.includes(term))) continue;
    let score = 0;
    for (const term of terms) {
      if (title.includes(term)) score += 5;
      if (section.includes(term)) score += 12;
      if (text.includes(term)) score += 3;
    }
    if (section.includes(phrase)) score += 15;
    if (title.includes(phrase)) score += 8;
    if (text.includes(phrase)) score += 4;
    matches.push({document, score});
  }
  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, count).map(({document}) => ({title: document.title, section: document.section, path: document.path, excerpt: excerpt(document.text, terms)}));
}
