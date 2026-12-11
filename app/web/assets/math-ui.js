
(function () {
  'use strict';
  if (window.__msMathUI) return;
  window.__msMathUI = true;

  const greek = {
    'α':'alpha','β':'beta','γ':'gamma','δ':'delta','ε':'varepsilon','ζ':'zeta',
    'η':'eta','θ':'theta','ι':'iota','κ':'kappa','λ':'lambda','μ':'mu','ν':'nu',
    'ξ':'xi','π':'pi','ρ':'rho','σ':'sigma','τ':'tau','υ':'upsilon',
    'φ':'varphi','χ':'chi','ψ':'psi','ω':'omega','Γ':'Gamma','Δ':'Delta',
    'Θ':'Theta','Λ':'Lambda','Ξ':'Xi','Π':'Pi','Σ':'Sigma','Φ':'Phi','Ψ':'Psi','Ω':'Omega'
  };
  const sub = Object.fromEntries(Array.from('₀₁₂₃₄₅₆₇₈₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜₓ₊₋').map((c,i) => [c, '0123456789aehijklmnoprstx+-'[i]]));
  const sup = Object.fromEntries(Array.from('⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻¹²³').map((c,i) => [c, '0123456789+-123'[i]]));
  const operators = {'≈':'\\approx','≃':'\\simeq','≤':'\\le','≥':'\\ge','≠':'\\ne','∂':'\\partial',
    '∇':'\\nabla','∑':'\\sum','∫':'\\int','∞':'\\infty','∝':'\\propto','⊥':'\\perp',
    '×':'\\times','÷':'\\div','±':'\\pm','→':'\\to','↔':'\\leftrightarrow'};
  
  const atom = /(?:[A-Z][a-z]?[₀-₉]+[⁰-⁹⁺⁻¹²³]*|[A-Z][a-z]?[⁰-⁹⁺⁻¹²³]+|[A-Za-z][A-Za-z0-9]*[₀-₉⁰-⁹⁺⁻¹²³]+|[α-ωΑ-Ω][A-Za-z0-9₀-₉⁰-⁹⁺⁻¹²³‡]*|√\s*(?:\([^()]+\)|[\d.]+|[A-Za-zα-ωΑ-Ω][A-Za-z0-9₀-₉⁰-⁹]+)|[∂∇∑∫∞≈≃≠≤≥±⊥∝][A-Za-z0-9α-ωΑ-Ω₀-₉⁰-⁹⁺⁻¹²³]*|[A-Za-z0-9]+[¹²³⁴⁵⁶⁷⁸⁹])/gu;
  const blocked = 'SCRIPT,STYLE,SVG,CANVAS,TEXTAREA,INPUT,OPTION,SELECT,CODE,PRE,NOSCRIPT,MJX-CONTAINER';
  function insideExcluded(el) {
    return !el || !!el.closest(blocked + ',[data-no-math]') || !!el.isContentEditable;
  }
  function convertAtom(token) {
    const chemical = /^([A-Z][a-z]?)([₀-₉]*)([⁰-⁹⁺⁻¹²³]*)$/u.exec(token);
    if (chemical && (chemical[2] || chemical[3]) && (chemical[1].length > 1 || !!chemical[3])) {
      return '\\mathrm{' + chemical[1] + '}' +
        (chemical[2] ? '_{' + [...chemical[2]].map(c => sub[c] || c).join('') + '}' : '') +
        (chemical[3] ? '^{' + [...chemical[3]].map(c => sup[c] || c).join('') + '}' : '');
    }
    let result = '';
    for (let i = 0; i < token.length; i++) {
      const c = token[i];
      if (sub[c]) {
        let e = ''; while (i < token.length && sub[token[i]]) e += sub[token[i++]];
        result += '_{' + e + '}'; i--; continue;
      }
      if (sup[c]) {
        let e = ''; while (i < token.length && sup[token[i]]) e += sup[token[i++]];
        result += '^{' + e + '}'; i--; continue;
      }
      if (c === '_') {
        let j=i+1;while(j<token.length && /[A-Za-z0-9]/.test(token[j])) j++;
        if(j>i+1){result+='_{'+token.slice(i+1,j)+'}';i=j-1;continue;}
      }
      if (c === '‡') { result += '^{\\ddagger}'; continue; }
      if (c === '√') {
        const rest = token.slice(i+1).replace(/^\((.*)\)$/,'$1');
        return result+'\\sqrt{'+convertAtom(rest)+'}';
      }
      if (greek[c]) { result += '\\' + greek[c] + (/[a-zA-Z0-9]/.test(token[i+1] || '') ? ' ' : ''); continue; }
      if (operators[c]) { result += operators[c] + ' '; continue; }
      result += c;
    }
    return result;
  }
  
  
  const asciiSubscript = /(?<![\w\\])([A-Za-z][A-Za-z0-9]*)(?:_([A-Za-z0-9]+))(?![\w])/gu;
  
  
  const texCommands = /^(?:mathrm|mathbf|mathit|mathsf|text|operatorname|sqrt|frac|dfrac|tfrac|vec|hat|bar|overline|underline|boldsymbol|Delta|Gamma|Omega|Theta|Phi|Sigma|lambda|theta|alpha|beta|gamma|sigma|rho|mu|nu|varepsilon|epsilon|partial|nabla|infty|chi|psi|omega|pi|tau|ell|hbar|times|cdot|leq|geq|approx|sim|to|in|sum|int|exp|log|sin|cos|tan|det|operatorname)$/;
  const commandWithArgument = /^(?:mathrm|mathbf|mathit|mathsf|text|operatorname|sqrt|frac|dfrac|tfrac|vec|hat|bar|overline|underline|boldsymbol)$/;
  const fraction = /^(?:frac|dfrac|tfrac)$/;
  const unicodeMath = /[α-ωΑ-Ω₀-₉⁰-⁹¹²³⁺⁻√≈≤≥≠∇∂∑∫∞⊥∝]/u;
  function braced(str, start) {
    if (str[start] !== '{') return -1;
    let depth = 0;
    for (let i=start; i<str.length; i++) {
      if (str[i] === '\\') { i++; continue; }
      if (str[i] === '{') depth++;
      else if (str[i] === '}' && --depth === 0) return i+1;
    }
    return -1;
  }
  function readTex(str, i) {
    if (str[i] !== '\\' || str[i+1] === '\\') return null;
    const m=/^\\([A-Za-z]+)/.exec(str.slice(i));
    if (!m || !texCommands.test(m[1])) return null;
    let j=i+m[0].length, cmd=m[1];
    
    if(commandWithArgument.test(cmd)) {
      const count=fraction.test(cmd)?2:1;
      for(let n=0;n<count;n++) {
        while(str[j]===' ')j++;
        j=braced(str,j);
        if(j<0)return null;
      }
    }
    
    while(str[j]==='_'||str[j]==='^') {
      j++;
      if(str[j]==='{') { j=braced(str,j);if(j<0)return null; }
      else if(/[a-zA-Z0-9]/.test(str[j]||'')) j++;
      else if(str[j]==='\\'){const cmd=/^\\[A-Za-z]+/.exec(str.slice(j));if(!cmd)return null;j+=cmd[0].length;}
      else return null;
    }
    return {end:j, raw:str.slice(i,j)};
  }
  function normalizeBareTex(s) {
    let out='',last=0;
    for(let i=0;i<s.length;i++) {
      if(s[i]!=='\\')continue;
      const token=readTex(s,i);
      if(!token)continue;
      out+=s.slice(last,i)+'\\('+token.raw+'\\)';
      i=token.end-1;last=token.end;
    }
    return out+s.slice(last);
  }
  function joinDetachedScripts(str) {
    
    
    return str.replace(/\\\(([^()]*?)\\\)([₀-₉]+)/gu,
      (_,expr,suffix)=>'\\('+expr+'_{'+[...suffix].map(c=>sub[c]||c).join('')+'}\\)')
      .replace(/\\\(([^()]*?)\\\)_([A-Za-z0-9]+)/g,
      (_,expr,suffix)=>'\\('+expr+'_{'+suffix+'}\\)');
  }
  function normalizeText(str) {
    if (!unicodeMath.test(str) && !/[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9]+/.test(str) && !/\\[A-Za-z]+/.test(str)) return str;
    str=joinDetachedScripts(str);
    
    
    return str.split(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$)/g)
      .map((part,index)=>{
        if(index%2)return part;
        part=normalizeBareTex(part);
        part=part.replace(/(?<![\w\\])([A-Za-z][A-Za-z0-9]*)_([A-Za-z0-9]+)(?![\w])/gu,
          (_,base,sub)=>'\\('+base+'_{'+sub+'}\\)');
        
        return part.split(/(\\\([\s\S]*?\\\))/g)
          .map((fragment,k)=>k%2?fragment:fragment.replace(atom, value=>unicodeMath.test(value)?'\\('+convertAtom(value)+'\\)':value)).join('');
      }).join('');
  }
  const pending = new Set();
  let timer = null;
  let typesetting = false;
  let mathReady = false;
  let readinessAttempts = 0;
  function gather(n) {
    if (!n || !mathReady) return;
    if (n.nodeType === Node.TEXT_NODE) {
      if (insideExcluded(n.parentElement)) return;
      const value = n.nodeValue || '';
      const replacement = normalizeText(value);
      if (value !== replacement) {
        n.nodeValue = replacement;
        pending.add(n.parentElement);
      } else if (/\\\(|\\\[/.test(value)) {
        
        pending.add(n.parentElement);
      }
    } else if (n.nodeType === Node.ELEMENT_NODE && !insideExcluded(n)) {
      const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
      for (let x = walker.nextNode(); x; x = walker.nextNode()) {
        if (!insideExcluded(x.parentElement)) {
          const value = x.nodeValue || '';
          const replacement = normalizeText(value);
          if (value !== replacement) { x.nodeValue = replacement; pending.add(x.parentElement); }
          else if (/\\\(|\\\[|\$\$/.test(value)) pending.add(x.parentElement);
        }
      }
    }
  }
  async function flush() {
    timer = null;
    if (typesetting || !pending.size) return;
    if (!window.MathJax || typeof MathJax.typesetPromise !== 'function') {
      
      if (++readinessAttempts <= 25) window.setTimeout(schedule, 220);
      else console.warn('离线数学排版引擎未就绪，停止重试');
      return;
    }
    readinessAttempts = 0;
    typesetting = true;
    
    const els = Array.from(pending).filter(e => e.isConnected && !insideExcluded(e));
    pending.clear();
    const roots = els.filter((e,i) => !els.some((p,j) => i !== j && p.contains(e)));
    try {
      
      
      
      if (MathJax.startup && MathJax.startup.promise) await MathJax.startup.promise;
      if (roots.length) await MathJax.typesetPromise(roots);
    }
    catch (err) { console.warn('数学排版失败：', err); }
    finally { typesetting = false; if (pending.size) schedule(); }
  }
  function schedule() { if (timer === null) timer = window.setTimeout(flush, 120); }
  function changed(records) {
    for (const r of records) {
      if (r.type === 'characterData') gather(r.target);
      else for (const node of r.addedNodes) gather(node);
    }
    if (pending.size) schedule();
  }
  function start() {
    const observer = new MutationObserver(changed);
    observer.observe(document.body, {subtree:true,characterData:true,childList:true});
    
    
    let attempts = 0;
    (function whenMathJaxReady() {
      if (window.MathJax && MathJax.startup && MathJax.startup.promise) {
        MathJax.startup.promise.then(function () {
          mathReady = true;
          
          gather(document.body);
          if (pending.size) schedule();
        }).catch(function () {});
      } else if (++attempts <= 100) {
        setTimeout(whenMathJaxReady, 100);
      }
    })();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
  
  
  window.msSetMath = (el,tex,display=false) => {
    if(!el) return;
    if(window.MathJax?.typesetClear) MathJax.typesetClear([el]);
    el.textContent=(display?'\\[':'\\(')+tex+(display?'\\]':'\\)');
    pending.add(el);schedule();
  };
  window.msMathLabel = raw => {
    const expanded=String(raw).replace(/σ∞/g,'σ_∞');
    const grouped=expanded.split(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/g);
    return grouped.map((part,index) => index%2?part:
      part.replace(/(?:[A-Za-zα-ωΑ-Ω][A-Za-z0-9α-ωΑ-Ω]*)_[A-Za-z0-9α-ωΑ-Ω∞]+|(?:[α-ωΑ-Ω][A-Za-z0-9α-ωΑ-Ω_∞₀-₉⁰-⁹⁺⁻‡]*)|(?:[A-Za-z][A-Za-z0-9]*[₀-₉⁰-⁹⁺⁻¹²³]+)|(?:[A-Za-z0-9]+[⁰-⁹¹²³]+)/gu,
        token => '\\('+convertAtom(token.replace('_∞','_{\\infty}')).replace(/^log_/, '\\log_')+'\\)')
    ).join('');
  };
  window.msTypesetMath = el => { gather(el); if (el && el.nodeType === 1) pending.add(el); schedule(); };
})();
