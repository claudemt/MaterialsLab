
(function () {
  "use strict";
  var themeAssetURL = document.currentScript && document.currentScript.src;

  
  window.MLRenderPolicy = window.MLRenderPolicy || Object.freeze({
    pixelRatio: function () {
      var dpr = Math.max(1, window.devicePixelRatio || 1);
      var area = Math.max(1, window.innerWidth * window.innerHeight);
      var budget = area >= 3500000 ? 1.0 : area >= 2200000 ? 1.1 : 1.25;
      return Math.min(dpr, budget);
    }
  });

  
  window.MLRenderLoop = window.MLRenderLoop || {
    start: function (options) {
      options = options || {};
      var step = typeof options.step === "function" ? options.step : function () {};
      var active = typeof options.active === "function" ? options.active : function () { return false; };
      var controls = options.controls || null;
      var frameId = 0;
      var disposed = false, paused = false, stepCount = 0, lastStepMs = 0;
      var events = ["input", "change", "click", "pointerdown", "pointermove", "pointerup", "wheel", "touchstart", "touchmove"];
      function invalidate() {
        if (disposed || paused || frameId || document.hidden) return;
        frameId = requestAnimationFrame(tick);
      }
      function tick(time) {
        frameId = 0;
        if (disposed || paused || document.hidden) return;
        var keepRunning = false;
        var start = performance.now();
        try { keepRunning = step(time) === true; stepCount++; lastStepMs = performance.now() - start; }
        catch (error) { console.error("[MaterialsLab render]", error); }
        if (keepRunning || active() || (controls && controls.autoRotate)) invalidate();
      }
      function pause() {
        paused = true;
        if (frameId) cancelAnimationFrame(frameId);
        frameId = 0;
      }
      function resume() { if (!disposed) { paused = false; invalidate(); } }
      function onVisibility() {
        if (document.hidden) { if (frameId) cancelAnimationFrame(frameId); frameId = 0; }
        else invalidate();
      }
      function onPageHide(event) { if (event.persisted) pause(); else dispose(); }
      function onPageShow(event) { if (event.persisted) resume(); }
      function dispose() {
        if (disposed) return;
        disposed = true;
        if (frameId) cancelAnimationFrame(frameId);
        frameId = 0;
        if (controls && controls.removeEventListener) controls.removeEventListener("change", invalidate);
        events.forEach(function (name) { document.removeEventListener(name, invalidate); });
        window.removeEventListener("resize", invalidate);
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("pagehide", onPageHide);
        window.removeEventListener("pageshow", onPageShow);
      }
      if (controls && controls.addEventListener) controls.addEventListener("change", invalidate);
      events.forEach(function (name) { document.addEventListener(name, invalidate, { passive: true }); });
      window.addEventListener("resize", invalidate, { passive: true });
      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("pagehide", onPageHide);
      window.addEventListener("pageshow", onPageShow);
      invalidate();
      return { invalidate: invalidate, pause: pause, resume: resume, dispose: dispose,
        getMetrics: function () { return { stepCount: stepCount, lastStepMs: lastStepMs, pendingFrame: !!frameId, paused: paused, disposed: disposed }; } };
    }
  };

  var currentLang = "zh";
  var currentTheme = "light";
  var _onLangChange = null;
  var _onThemeChange = null;

  document.documentElement.classList.add("light-theme");
  function applyBodyTheme() {
    if (document.body) document.body.classList.add("light-theme");
  }
  applyBodyTheme();
  if (!document.body && typeof MutationObserver === "function") {
    var themeObserver = new MutationObserver(function () {
      if (!document.body) return;
      applyBodyTheme();
      themeObserver.disconnect();
    });
    themeObserver.observe(document.documentElement, { childList: true });
  }

  function initTheme() {
    currentTheme = "light";
    document.documentElement.classList.add("light-theme");
    applyBodyTheme();
  }

  
  window.MSE3D = {
    get lang() { return currentLang; },
    get theme() { return currentTheme; },
    get onLangChange() { return _onLangChange; },
    set onLangChange(fn) { _onLangChange = fn; },
    get onThemeChange() { return _onThemeChange; },
    set onThemeChange(fn) { _onThemeChange = fn; },
    vibrate: function (pattern) {
      
      try {
        if (!navigator.vibrate) return;
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
        navigator.vibrate(pattern);
      } catch (e) {}
    },
    
    toggleLang: function () {
      if (typeof _onLangChange === "function") { try { _onLangChange(currentLang); } catch (e) { console.error(e); } }
    },
    toggleTheme: function () {
      document.documentElement.classList.add("light-theme");
      applyBodyTheme();
      currentTheme = "light";
      if (typeof _onThemeChange === "function") { try { _onThemeChange(currentTheme); } catch (e) { console.error(e); } }
    }
  };

  
  
  function rootRel() {
    var parts = location.pathname.split("/").filter(Boolean);
    var dirs = Math.max(0, parts.length - 1);
    return dirs > 0 ? new Array(dirs + 1).join("../") : "";
  }
  function backHref() {
    return rootRel() + "index.html";
  }

  function injectSiteBar() {
    var existing = document.querySelector('header.site-bar');
    if (!existing) {
      var bar = document.createElement("header");
      bar.id = "site-bar";
      bar.className = "site-bar";
      bar.innerHTML =
        '<a class="site-bar-back" href="' + backHref() + '" aria-label="返回目录" title="返回目录"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></a>' +
        '<a class="site-bar-title"></a>' +
        '<span class="site-bar-spacer"></span>' +
        '<nav class="site-bar-actions"></nav>';
      document.body.appendChild(bar);
      existing = bar;
      var title = document.title ? document.title.replace(/[·|–—-].*$/, "").trim() : "";
      var tEl = bar.querySelector(".site-bar-title");
      if (title && tEl) tEl.textContent = title;
    }
    if (!existing.id) existing.id = "site-bar";
  }

  
  function addRelatedQuantLab() {
    var links = {
      'interatomic_potential.html': '11-crystal-chemistry/morse.html',
      'ionic_bond.html': '11-crystal-chemistry/born_lande.html',
      'perovskite.html': '11-crystal-chemistry/perovskite_tolerance.html',
      'pauling_radius_ratio.html': '11-crystal-chemistry/radius_ratio.html',
      'vacancy_equilibrium.html': '11-crystal-chemistry/vacancies.html',
      'kroger_vink_builder.html': '11-crystal-chemistry/ysz_doping.html',
      'regular_solution_Gx.html': '11-crystal-chemistry/regular_solution.html',
      'ellingham_nomograph.html': '11-crystal-chemistry/ellingham.html',
      'young_wetting_triangle.html': '11-crystal-chemistry/contact_angle.html',
      'nucleation_barrier.html': '11-crystal-chemistry/nucleation.html',
      'local_slip_and_edge_dislocation.html': '12-mechanics/schmid.html',
      'Burgers_edge_dislocation.html': '12-mechanics/hall_petch.html',
      'climb.html': '12-mechanics/creep.html',
      'spinodal_vs_nucleation.html': '11-crystal-chemistry/regular_solution.html'
    };
    var name = decodeURIComponent(location.pathname.split('/').pop() || '');
    var target=links[name], nav=document.querySelector('.site-bar-actions');
    if (!target || !nav || document.getElementById('related-lab-link')) return;
    var el=document.createElement('a');el.id='related-lab-link';el.className='text-btn';
    el.href=rootRel()+'models/'+target;el.textContent='定量模型';
    nav.insertBefore(el,nav.firstChild);
  }


  
  
  function addLectureLink() {
    var nav=document.querySelector('.site-bar-actions');
    if (!nav) return;
    var path=location.pathname.match(/\/models\/(.+\.html)$/);
    if (!path) return;
    var modelPath='models/'+path[1];
    fetch(rootRel()+'data/registry.json').then(function(r){
      if (!r.ok) throw new Error('catalog unavailable');
      return r.json();
    }).then(function(registry){
      var item=registry.models.find(function(x){return x.path===modelPath;});
      if (!item || !nav.isConnected) return;
      var workspace=document.createElement('a');workspace.className='text-btn';
      workspace.href=rootRel()+'index.html?model='+encodeURIComponent(item.id);
      workspace.textContent='工作区';
      nav.prepend(workspace);
      var title=document.querySelector('.site-bar-title');
      if(item.doc && title){
        if(title.tagName==='A') title.href=rootRel()+item.doc;
        else {
          var link=document.createElement('a');link.className=title.className;
          link.textContent=title.textContent;link.href=rootRel()+item.doc;
          title.replaceWith(link);title=link;
        }
        title.title='打开讲义';
      }
    }).catch(function(){});
  }
  
  function addTopicQuizLink() {
    var match = location.pathname.match(/\/models\/(\d{2})-[^/]+\/[^/]+\.html$/);
    var chapter = match ? Number(match[1]) : (/\/workbench\.html$/.test(location.pathname) ? 2 : null);
    if (!chapter || chapter < 1 || chapter > 12) return;
    var nav = document.querySelector('.site-bar-actions');
    if (!nav || document.getElementById('model-quiz-link') || nav.querySelector('a[href*="quiz/index.html"]')) return;
    var a = document.createElement('a');
    a.id='model-quiz-link';a.className='text-btn';a.textContent='小测';
    a.href=rootRel()+'quiz/index.html?topic='+chapter;
    a.setAttribute('aria-label','本章小测');
    nav.insertBefore(a,nav.firstChild);
  }

  
  window.addEventListener("error", function (event) {
    var loading = document.getElementById("loading");
    if (!loading || !event.message) return;
    loading.textContent = "加载失败：" + event.message;
    loading.style.cssText = "padding:24px;color:var(--muted);font-size:14px;text-align:center";
  });

  
  if (!window.__msSpinBtnInstalled) {
    window.__msSpinBtnInstalled = true;
    var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8 5h3v14H8zM13 5h3v14h-3z"/></svg>';
    var ICON_PLAY = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';

    function mountSpin(controls) {
      if (document.getElementById("mse3d-spin-btn")) return;
      var btn = document.createElement("button");
      btn.id = "mse3d-spin-btn";
      btn.type = "button";
      function sync() {
        var spinning = !!controls.autoRotate;
        btn.innerHTML = spinning ? ICON_PAUSE : ICON_PLAY;
        btn.classList.toggle("paused", !spinning);
        var label = spinning ? "暂停自转" : "恢复自转";
        btn.title = label;
        btn.setAttribute("aria-label", label);
      }
      btn.addEventListener("click", function () {
        controls.autoRotate = !controls.autoRotate;
        sync();
        if (typeof window.__msRequestSceneRender === "function") window.__msRequestSceneRender();
        try { window.MSE3D.vibrate(10); } catch (e) {}
      });
      sync();
      document.body.appendChild(btn);
      function place() {
        var el = controls.domElement;
        if (!el || !el.isConnected) { btn.style.display = "none"; return; }
        var r = el.getBoundingClientRect();
        if (r.width < 60 || r.height < 60) { btn.style.display = "none"; return; }
        btn.style.display = "flex";
        var top = Math.max(8, r.top + 10), left = Math.max(8, r.right - 46);
        var bar = document.getElementById("site-bar");
        if (bar) {
          var b = bar.getBoundingClientRect();
          if (top < b.bottom + 4) top = b.bottom + 6;
        }
        btn.style.top = top + "px";
        btn.style.left = left + "px";
      }
      place();
      window.addEventListener("resize", place, { passive: true });
      document.addEventListener('click', sync, {passive:true});
      document.addEventListener('scroll', place, {passive:true,capture:true});
      if (typeof ResizeObserver === 'function') new ResizeObserver(place).observe(controls.domElement);
    }
    (function waitControls() {
      var waited = 0;
      var timer = setInterval(function () {
        if (window.__mse3dSpin) { clearInterval(timer); mountSpin(window.__mse3dSpin); }
        else if ((waited += 150) > 20000) clearInterval(timer);
      }, 150);
    })();
  }

  
  function applyEmbedMode() {
    var v = new URLSearchParams(window.location.search).get("embed");
    if (!v || v === "0" || v === "false" || v === "no") return;
    var keepControls = (v === "controls");
    var style = document.createElement("style");
    style.id = "ms-embed";
    style.textContent =
      "#site-bar, #header, #loading, #status-panel { display:none !important; }" +
      (keepControls ? "" : "#controls-bottom { display:none !important; }") +
      "#app-layout { display:block !important; padding:0 !important; height:100% !important; }" +
      "#graph-wrapper { grid-column:1 !important; grid-row:1 !important; width:100% !important; height:100% !important; border:none !important; border-radius:0 !important; background:transparent !important; }" +
      "body { margin:0 !important; overflow:hidden !important; }";
    document.head.appendChild(style);
  }

  
  function boot() {
    initTheme();
    if (typeof _onThemeChange === "function") {
      try { _onThemeChange(currentTheme); } catch (e) { console.error(e); }
    }
    applyEmbedMode();
    const inStudio = new URLSearchParams(location.search).get('studio') === '1';
    if (!inStudio) {
      injectSiteBar();
      addLectureLink();
      addTopicQuizLink();
      addRelatedQuantLab();
    }
    
    
    if (themeAssetURL && /\/models\//.test(location.pathname)) {
      var compactURL = new URL('compact-workspace.js', themeAssetURL).href;
      window.MLCompactReady = import(compactURL)
        .catch(function () {
          return new Promise(function (resolve) { setTimeout(resolve, 180); }).then(function () { return import(compactURL + (compactURL.indexOf('?') >= 0 ? '&' : '?') + 'retry=1'); });
        })
        .then(function (module) { return module.mountCompactWorkspace({embedded:inStudio}); })
        .catch(function (error) { console.error('[MaterialsLab layout]', error); });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
