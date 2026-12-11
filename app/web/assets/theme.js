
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

  var THEME_KEY = "ms_theme";
  var currentLang = "zh";
  var currentTheme = null;
  var _onLangChange = null;
  var _onThemeChange = null;

  function initTheme() {
    try { currentTheme = localStorage.getItem(THEME_KEY) || "dark"; } catch (e) { currentTheme = "dark"; }
    if (currentTheme === "light") document.body.classList.add("light-theme");
  }
  function persistTheme() {
    try { localStorage.setItem(THEME_KEY, currentTheme); } catch (e) {}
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
      var body = document.body;
      currentTheme = body.classList.contains("light-theme") ? "dark" : "light";
      body.classList.toggle("light-theme", currentTheme === "light");
      persistTheme();
      syncThemeBtn();
      if (typeof MSE3D.onThemeChange === "function") { try { MSE3D.onThemeChange(currentTheme); } catch (e) {} }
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
        '<a class="site-bar-back" href="' + backHref() + '">返回</a>' +
        '<span class="site-bar-title"></span>' +
        '<span class="site-bar-spacer"></span>' +
        '<nav class="site-bar-actions">' +
        '<button class="text-btn" id="ms-theme-toggle" type="button"></button>' +
        "</nav>";
      document.body.appendChild(bar);
      existing = bar;
      var title = document.title ? document.title.replace(/[·|–—-].*$/, "").trim() : "";
      var tEl = bar.querySelector(".site-bar-title");
      if (title && tEl) tEl.textContent = title;
    }
    if (!existing.id) existing.id = "site-bar";
    
    var btn = document.getElementById("ms-theme-toggle");
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = "1";
      btn.addEventListener("click", function () { MSE3D.toggleTheme(); });
    }
    syncThemeBtn();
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
    if (/\/workbench\.html$/.test(location.pathname)) {
      var el=document.createElement('a');el.className='text-btn';
      el.href=rootRel()+'docs/materials-crystallography.html';el.textContent='对应讲义';
      nav.prepend(el);return;
    }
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
      if(item.doc){
        var lecture=document.createElement('a');lecture.id='model-lecture-link';
        lecture.className='text-btn';lecture.href=rootRel()+item.doc;
        lecture.textContent='对应讲义';nav.prepend(lecture);
      }
    }).catch(function(){});
  }
  
  function addTopicQuizLink() {
    var match = location.pathname.match(/\/models\/(\d{2})-[^/]+\/[^/]+\.html$/);
    var chapter = match ? Number(match[1]) : (/\/workbench\.html$/.test(location.pathname) ? 2 : null);
    if (!chapter || chapter < 1 || chapter > 12) return;
    var nav = document.querySelector('.site-bar-actions');
    if (!nav || document.getElementById('model-quiz-link')) return;
    var a = document.createElement('a');
    a.id='model-quiz-link';a.className='text-btn';a.textContent='本章小测';
    a.href=rootRel()+'quiz/index.html?topic='+chapter;
    a.setAttribute('aria-label','打开本章练习题与解析');
    nav.insertBefore(a,nav.firstChild);
  }

  function syncThemeBtn() {
    var btn = document.getElementById("ms-theme-toggle");
    if (btn) btn.textContent = document.body.classList.contains("light-theme") ? "暗色" : "亮色";
  }

  
  window.addEventListener("error", function (event) {
    var loading = document.getElementById("loading");
    if (!loading || !event.message) return;
    function esc(s) {
      return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    loading.innerHTML =
      '<div style="text-align:left;padding:18px;font-size:13px;color:#c47d7d;' +
      'line-height:1.6;background:var(--surface-0);max-width:560px;margin:0 18px;' +
      'border:1px solid var(--line);border-radius:4px;overflow:auto;">' +
      "<b>页面脚本异常</b><br>" + esc(event.message) + "<br><br>" +
      "<span style='color:var(--muted);font-size:12px'>" + esc(event.error && event.error.stack || "") + "</span>" +
      "</div>";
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
    applyEmbedMode();
    const inStudio = new URLSearchParams(location.search).get('studio') === '1';
    if (!inStudio) {
      injectSiteBar();
      addLectureLink();
      addTopicQuizLink();
      addRelatedQuantLab();
    }
    
    
    if (themeAssetURL && /\/models\//.test(location.pathname)) {
      window.MLCompactReady = import(new URL('compact-workspace.js', themeAssetURL).href)
        .then(function (module) { return module.mountCompactWorkspace({embedded:inStudio}); })
        .catch(function (error) { console.error('[MaterialsLab layout]', error); });
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", syncThemeBtn);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
