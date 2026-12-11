
(function (host) {
  'use strict';
  if (host.MSMathSVG) return;
  const ns = 'http://www.w3.org/2000/svg';
  const greek = {α:'alpha',β:'beta',γ:'gamma',δ:'delta',ε:'varepsilon',η:'eta',θ:'theta',κ:'kappa',λ:'lambda',μ:'mu',ν:'nu',π:'pi',ρ:'rho',σ:'sigma',τ:'tau',φ:'varphi',χ:'chi',ψ:'psi',ω:'omega',Δ:'Delta',Γ:'Gamma',Σ:'Sigma',Ω:'Omega'};
  const lows='₀₁₂₃₄₅₆₇₈₉', highs='⁰¹²³⁴⁵⁶⁷⁸⁹', marks = new Map([...lows].map((ch,i)=>[ch,['sub',String(i)]]).concat([...highs].map((ch,i)=>[ch,['sup',String(i)]])));
  for(const [ch,val] of Object.entries({'ₐ':['sub','a'],'ₑ':['sub','e'],'ₕ':['sub','h'],'ᵢ':['sub','i'],'ⱼ':['sub','j'],'ₖ':['sub','k'],'ₗ':['sub','l'],'ₘ':['sub','m'],'ₙ':['sub','n'],'ₒ':['sub','o'],'ₚ':['sub','p'],'ᵣ':['sub','r'],'ₛ':['sub','s'],'ₜ':['sub','t'],'ₓ':['sub','x'],'₊':['sub','+'],'₋':['sub','-'],'⁺':['sup','+'],'⁻':['sup','-'],'ₘ':['sub','m'],'ₛ':['sub','s'],'ₓ':['sub','x']})) marks.set(ch,val);
  const ops={'≈':'\\approx','≤':'\\le','≥':'\\ge','≠':'\\ne','±':'\\pm','×':'\\times','·':'\\cdot','∞':'\\infty','∂':'\\partial','∇':'\\nabla','√':'\\sqrt','−':'-','°':'^{\\circ}'};
  const cache = new Map();
  function texFromLabel(str) {
    let tex='',inText=false;
    str=String(str).replace(/σθθ/g,'σ_{θθ}').replace(/δmax/g,'δ_{max}').replace(/r\*/g,'r^{*}');
    const close = () => {if(inText){tex+='}';inText=false;}};
    const open = () => {if(!inText){tex+='\\text{';inText=true;}};
    for (let i=0;i<str.length;i++) {
      const c=str[i];
      if (/[\u3400-\u9fff，：。；]/u.test(c)) {open(); tex+=c; continue;}
      close();
      if (greek[c]) {tex+='\\'+greek[c]+' ';continue;}
      if (c==='∞' && i>0 && str[i-1]==='σ') {tex+='_{\\infty}';continue;}
      const m=marks.get(c);
      if (m) {
        let body=m[1];
        while (i+1<str.length && marks.has(str[i+1]) && marks.get(str[i+1])[0]===m[0]) {
          body+=marks.get(str[++i])[1];
        }
        tex+=(m[0]==='sub'?'_{':'^{')+body+'}';continue;
      }
      if (ops[c]) {tex+=ops[c]+' ';continue;}
      if (c==='_' && /[A-Za-z0-9]/.test(str[i+1]||'')) {
        let j=i+1;while(j<str.length && /[A-Za-z0-9]/.test(str[j]))j++;
        tex+='_{'+str.slice(i+1,j)+'}';i=j-1;continue;
      }
      if (c==='%' || c==='#') {tex+='\\'+c;continue;}
      if (c==='Å') {tex+='\\mathrm{\\AA}';continue;}
      if (c==='μ') {tex+='\\mu ';continue;}
      if (c===' ' || c==='\u00a0') {tex+='\\ ';continue;}
      if (c==='(' || c===')' || c==='/' || c==='+' || c==='-' || c==='=' || c==='.' || c==='_' || c==='{' || c==='}' || /[A-Za-z0-9]/.test(c)) {tex+=c;continue;}
      
      open();tex+=c;
    }
    close();
    return tex.trim().replace(/(^|[^A-Za-z])log_\{/g,'$1\\log_{');
  }
  function needsMath(str) {return /[α-ωΑ-Ω₀-₉⁰-⁹₊₋⁺⁻ₘₛₓ√∂∇∞≤≥≈°ΔΣ]/u.test(String(str));}
  function cachedSvg(tex) {
    if (!cache.has(tex)) {
      const result = (async () => {
        if (!host.MathJax?.startup?.promise) throw Error('MathJax not ready');
        await host.MathJax.startup.promise;
        const node = await host.MathJax.tex2svgPromise(tex,{display:false});
        const graphic=node.querySelector('svg');
        if (!graphic || node.querySelector('mjx-merror')) throw Error('Invalid math label '+tex);
        return graphic.cloneNode(true);
      })();
      cache.set(tex,result);
      result.catch(() => cache.delete(tex));
    }
    return cache.get(tex);
  }
  function append(svg,text,options={}) {
    const {x=0,y=0,size=16,anchor='middle',rotate=0,color='var(--text-2)'}=options;
    const g=document.createElementNS(ns,'g');
    g.setAttribute('transform',`translate(${x} ${y})${rotate?' rotate('+rotate+')':''}`);
    g.setAttribute('style','color:'+color);g.setAttribute('data-math-label',String(text));
    svg.append(g);
    
    const fallback=document.createElementNS(ns,'text');
    fallback.setAttribute('font-size',size);fallback.setAttribute('text-anchor',anchor);
    fallback.setAttribute('fill',color);fallback.textContent=text;g.append(fallback);
    if (!needsMath(text) && !/[A-Za-z]_[A-Za-z0-9]/.test(String(text))) {return g;}
    const tex=texFromLabel(text);
    function start(){
      cachedSvg(tex).then(graphic=>{
        if(!g.isConnected) return;
        const vals=(graphic.getAttribute('viewBox')||'0 0 1000 1000').split(/\s+/).map(Number);
        if(vals.length!==4 || vals.some(v=>!Number.isFinite(v)) || vals[3]<=0) return;
        const width=vals[2]*size/950, height=vals[3]*size/950;
        
        graphic.removeAttribute('style'); graphic.removeAttribute('class');
        graphic.setAttribute('width',width);graphic.setAttribute('height',height);
        graphic.setAttribute('x',anchor==='end'?-width:anchor==='start'?0:-width/2);
        graphic.setAttribute('y',-height*.78);
        graphic.setAttribute('preserveAspectRatio','xMidYMid meet');
        g.replaceChildren(graphic.cloneNode(true));
      }).catch(()=>{  });
    }
    if(host.MathJax?.tex2svgPromise) start();
    else host.addEventListener('load',start,{once:true});
    return g;
  }
  host.MSMathSVG={append,texFromLabel,needsMath};
})(window);
