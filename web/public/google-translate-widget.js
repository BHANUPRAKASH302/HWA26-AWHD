(function () {
  'use strict';

  // Prevent double-initialization if included more than once
  if (window.__NEXTGENED_GT_INITIALIZED__) return;
  window.__NEXTGENED_GT_INITIALIZED__ = true;

  // ---------- React SPA Compatibility Guard for Google Translate ----------
  // Google Translate wraps text nodes in <font> elements, which can cause React's
  // virtual DOM reconciliation to throw NotFoundError on route transitions if unguarded.
  if (typeof Node === 'function' && Node.prototype) {
    var origRemoveChild = Node.prototype.removeChild;
    Node.prototype.removeChild = function (child) {
      if (child && child.parentNode !== this) {
        return child;
      }
      return origRemoveChild.apply(this, arguments);
    };

    var origInsertBefore = Node.prototype.insertBefore;
    Node.prototype.insertBefore = function (newNode, referenceNode) {
      if (referenceNode && referenceNode.parentNode !== this) {
        return newNode;
      }
      return origInsertBefore.apply(this, arguments);
    };
  }

  var STORAGE_KEY = 'nextgened_selected_lang';
  var COLLAPSE_KEY = 'nextgened_gt_collapsed';
  var PAGE_LANG = 'en';

  // ---------- Storage & Cookie Helpers ----------
  function safeGetStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function safeSetStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      // Ignore storage quota / privacy mode errors
    }
  }

  function readLangFromHash() {
    var hash = window.location.hash || '';
    var match = hash.match(/googtrans\((?:en|auto)\|([a-zA-Z0-9_-]+)\)/i);
    return match && match[1] ? match[1] : null;
  }

  function readLangFromCookie() {
    var match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
    if (!match || !match[1]) return null;
    var val = decodeURIComponent(match[1]);
    var parts = val.split('/');
    var lang = parts[parts.length - 1];
    return lang && lang !== 'auto' ? lang : null;
  }

  function normalizeLang(lang) {
    if (!lang || lang === 'auto' || lang === 'en') return PAGE_LANG;
    return String(lang).trim();
  }

  function getSavedLang() {
    var fromHash = readLangFromHash();
    if (fromHash) return normalizeLang(fromHash);
    var fromStorage = safeGetStorage(STORAGE_KEY);
    if (fromStorage) return normalizeLang(fromStorage);
    var fromCookie = readLangFromCookie();
    if (fromCookie) return normalizeLang(fromCookie);
    return PAGE_LANG;
  }

  function isIpAddress(host) {
    return /^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.indexOf(':') !== -1;
  }

  function clearGoogTransCookies() {
    var expire = 'expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
    document.cookie = 'googtrans=; path=/; ' + expire;
    document.cookie = 'googtrans=; ' + expire;

    var host = window.location.hostname;
    if (host && host !== 'localhost' && !isIpAddress(host)) {
      document.cookie = 'googtrans=; path=/; domain=' + host + '; ' + expire;
      document.cookie = 'googtrans=; path=/; domain=.' + host + '; ' + expire;
      var parts = host.split('.');
      if (parts.length > 2) {
        var rootDomain = parts.slice(-2).join('.');
        document.cookie = 'googtrans=; path=/; domain=.' + rootDomain + '; ' + expire;
      }
    }
  }

  function setGoogTransCookie(lang) {
    lang = normalizeLang(lang);
    clearGoogTransCookies();

    if (lang === PAGE_LANG) {
      return;
    }

    var value = '/' + PAGE_LANG + '/' + lang;
    var attrs = '; path=/; max-age=31536000; SameSite=Lax';
    document.cookie = 'googtrans=' + value + attrs;

    var host = window.location.hostname;
    if (host && host !== 'localhost' && !isIpAddress(host) && host.indexOf('.') !== -1) {
      document.cookie = 'googtrans=' + value + '; domain=.' + host + attrs;
    }
  }

  function clearGoogTransHash() {
    if (readLangFromHash() && window.history && window.history.replaceState) {
      var cleanUrl = window.location.href.replace(/#googtrans\([^)]*\)/i, '');
      try {
        window.history.replaceState(null, '', cleanUrl);
      } catch (e) {
        // Ignore on restricted origins
      }
    }
  }

  // Synchronously pre-apply saved language cookie BEFORE Google Translate loads
  var initialLang = getSavedLang();
  safeSetStorage(STORAGE_KEY, initialLang);
  setGoogTransCookie(initialLang);

  // ---------- Styles Injection ----------
  function injectStyles() {
    if (document.getElementById('nextgened-gt-styles')) return;
    var style = document.createElement('style');
    style.id = 'nextgened-gt-styles';
    style.textContent = [
      /* Hide Google Translate top banner & tooltips globally */
      'iframe.goog-te-banner-frame,',
      'iframe.VIpgJd-ZVi9od-ORHb-OEVmcd,',
      '.goog-te-banner-frame.skiptranslate,',
      '.VIpgJd-ZVi9od-ORHb-OEVmcd.skiptranslate {',
      '  display: none !important;',
      '  visibility: hidden !important;',
      '  height: 0 !important;',
      '}',
      'html, body {',
      '  top: 0px !important;',
      '  margin-top: 0px !important;',
      '}',
      '#goog-gt-tt,',
      '.goog-te-balloon-frame,',
      '.goog-tooltip,',
      '.goog-tooltip:hover,',
      '.VIpgJd-ZVi9od-aZ2wEe-wOHMyf,',
      '.VIpgJd-ZVi9od-yAWNEb-L7lbkb {',
      '  display: none !important;',
      '}',
      '.goog-text-highlight {',
      '  background-color: transparent !important;',
      '  box-shadow: none !important;',
      '}',
      /* Keep hidden native Google Translate host mounted offscreen */
      '#google_translate_element {',
      '  position: fixed !important;',
      '  left: -9999px !important;',
      '  top: -9999px !important;',
      '  width: 1px !important;',
      '  height: 1px !important;',
      '  overflow: hidden !important;',
      '  opacity: 0 !important;',
      '  pointer-events: none !important;',
      '}',
      /* Floating Language Switcher Card */
      '.gt-translate-card {',
      '  position: fixed;',
      '  bottom: 20px;',
      '  left: 20px;',
      '  z-index: 9999;',
      '  background: linear-gradient(145deg, #1e293b 0%, #0f172a 100%);',
      '  color: #ffffff;',
      '  border-radius: 14px;',
      '  padding: 14px 16px;',
      '  min-width: 225px;',
      '  max-width: 265px;',
      '  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(255, 255, 255, 0.1);',
      '  font-family: "Outfit", "Poppins", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
      '  direction: ltr;',
      '  text-align: left;',
      '  transition: all 0.25s ease;',
      '  box-sizing: border-box;',
      '}',
      '.gt-translate-card * {',
      '  box-sizing: border-box;',
      '}',
      '.gt-translate-card.gt-collapsed {',
      '  min-width: auto;',
      '  padding: 10px 14px;',
      '  border-radius: 999px;',
      '  cursor: pointer;',
      '}',
      '.gt-translate-card.gt-collapsed .gt-body {',
      '  display: none;',
      '}',
      '.gt-header {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 10px;',
      '}',
      '.gt-translate-card:not(.gt-collapsed) .gt-header {',
      '  margin-bottom: 10px;',
      '}',
      '.gt-title-wrap {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 8px;',
      '  min-width: 0;',
      '}',
      '.gt-globe {',
      '  font-size: 16px;',
      '  line-height: 1;',
      '}',
      '.gt-label {',
      '  color: rgba(255, 255, 255, 0.95);',
      '  font-size: 12px;',
      '  font-weight: 600;',
      '  letter-spacing: 0.5px;',
      '  text-transform: uppercase;',
      '  white-space: nowrap;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '}',
      '.gt-active-pill {',
      '  display: inline-block;',
      '  background: rgba(102, 126, 234, 0.28);',
      '  border: 1px solid rgba(165, 180, 252, 0.35);',
      '  color: #e0e7ff;',
      '  font-size: 10px;',
      '  font-weight: 600;',
      '  padding: 2px 7px;',
      '  border-radius: 999px;',
      '  max-width: 110px;',
      '  white-space: nowrap;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '}',
      '.gt-toggle-btn {',
      '  background: rgba(255, 255, 255, 0.12);',
      '  color: #ffffff;',
      '  border: none;',
      '  width: 26px;',
      '  height: 26px;',
      '  border-radius: 50%;',
      '  cursor: pointer;',
      '  font-size: 15px;',
      '  line-height: 1;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  flex-shrink: 0;',
      '  transition: background 0.2s ease;',
      '}',
      '.gt-toggle-btn:hover {',
      '  background: rgba(255, 255, 255, 0.24);',
      '}',
      '.gt-search {',
      '  width: 100%;',
      '  background: rgba(255, 255, 255, 0.1);',
      '  border: 1px solid rgba(255, 255, 255, 0.18);',
      '  border-radius: 8px;',
      '  padding: 7px 10px;',
      '  font-size: 12.5px;',
      '  color: #ffffff;',
      '  margin-bottom: 8px;',
      '  outline: none;',
      '  font-family: inherit;',
      '}',
      '.gt-search::placeholder {',
      '  color: rgba(255, 255, 255, 0.6);',
      '}',
      '.gt-search:focus {',
      '  border-color: #818cf8;',
      '  background: rgba(255, 255, 255, 0.14);',
      '}',
      '.gt-select {',
      '  width: 100%;',
      '  background: rgba(255, 255, 255, 0.98);',
      '  border: 1px solid rgba(255, 255, 255, 0.25);',
      '  border-radius: 8px;',
      '  padding: 8px 10px;',
      '  font-size: 13px;',
      '  color: #1e293b;',
      '  cursor: pointer;',
      '  outline: none;',
      '  font-family: inherit;',
      '}',
      '.gt-select:focus {',
      '  border-color: #667eea;',
      '  box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.35);',
      '}',
      '.gt-footer {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '  margin-top: 8px;',
      '}',
      '.gt-reset-btn {',
      '  display: none;',
      '  background: rgba(239, 68, 68, 0.2);',
      '  border: 1px solid rgba(248, 113, 113, 0.4);',
      '  color: #fecaca;',
      '  border-radius: 6px;',
      '  padding: 4px 8px;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  cursor: pointer;',
      '  font-family: inherit;',
      '  transition: background 0.2s ease;',
      '}',
      '.gt-reset-btn:hover {',
      '  background: rgba(239, 68, 68, 0.35);',
      '}',
      '.gt-reset-btn.visible {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 4px;',
      '}',
      '.gt-status {',
      '  font-size: 10.5px;',
      '  color: rgba(255, 255, 255, 0.65);',
      '  white-space: nowrap;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '}',
      '@media (max-width: 576px) {',
      '  .gt-translate-card {',
      '    bottom: 14px;',
      '    left: 14px;',
      '    min-width: 195px;',
      '    max-width: calc(100vw - 105px);',
      '    padding: 12px 14px;',
      '  }',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ---------- Widget DOM & State ----------
  var allLanguages = []; // [{ code: 'en', label: 'English (Original)' }, ...]
  var currentLang = initialLang;
  var customSelect = null;
  var searchInput = null;
  var activePill = null;
  var resetBtn = null;
  var statusEl = null;
  var wrapperEl = null;
  var toggleBtn = null;
  var isApplying = false;

  function getLanguageLabel(code) {
    code = normalizeLang(code);
    if (code === PAGE_LANG) return 'English';
    for (var i = 0; i < allLanguages.length; i++) {
      if (allLanguages[i].code === code) return allLanguages[i].label;
    }
    return code.toUpperCase();
  }

  function updateUIState(lang) {
    lang = normalizeLang(lang);
    currentLang = lang;
    if (activePill) {
      activePill.textContent = getLanguageLabel(lang);
    }
    if (resetBtn) {
      if (lang !== PAGE_LANG) {
        resetBtn.classList.add('visible');
      } else {
        resetBtn.classList.remove('visible');
      }
    }
    if (customSelect && customSelect.value !== lang) {
      for (var i = 0; i < customSelect.options.length; i++) {
        if (customSelect.options[i].value === lang) {
          customSelect.value = lang;
          break;
        }
      }
    }
  }

  function renderSelectOptions(filterText) {
    if (!customSelect) return;
    var query = (filterText || '').trim().toLowerCase();
    customSelect.innerHTML = '';

    var matches = 0;
    for (var i = 0; i < allLanguages.length; i++) {
      var item = allLanguages[i];
      if (
        !query ||
        item.label.toLowerCase().indexOf(query) !== -1 ||
        item.code.toLowerCase().indexOf(query) !== -1
      ) {
        var opt = document.createElement('option');
        opt.value = item.code;
        opt.textContent = item.label;
        if (item.code === currentLang) {
          opt.selected = true;
        }
        customSelect.appendChild(opt);
        matches++;
      }
    }

    if (matches === 0) {
      var emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.disabled = true;
      emptyOpt.selected = true;
      emptyOpt.textContent = 'No matching language';
      customSelect.appendChild(emptyOpt);
    }
  }

  function getGoogleCombo() {
    return document.querySelector('#google_translate_element select.goog-te-combo');
  }

  function dispatchChange(el) {
    if (!el) return;
    try {
      el.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
    } catch (e) {
      var evt = document.createEvent('HTMLEvents');
      evt.initEvent('change', true, true);
      el.dispatchEvent(evt);
    }
  }

  function isPageTranslated() {
    var cls = document.documentElement.className || '';
    return cls.indexOf('translated-ltr') !== -1 || cls.indexOf('translated-rtl') !== -1;
  }

  function tryBannerRestoreToOriginal() {
    var frames = document.querySelectorAll(
      'iframe.goog-te-banner-frame, iframe.VIpgJd-ZVi9od-ORHb-OEVmcd'
    );
    for (var i = 0; i < frames.length; i++) {
      try {
        var doc = frames[i].contentDocument || frames[i].contentWindow.document;
        if (!doc) continue;
        var restoreBtn =
          doc.querySelector('button[id$="restore"]') ||
          doc.querySelector('.goog-te-button button') ||
          doc.getElementById(':1.restore');
        if (restoreBtn) {
          restoreBtn.click();
          return true;
        }
      } catch (e) {
        // Cross-origin frame; ignore
      }
    }
    return false;
  }

  function isMockTestRunning() {
    var testLayout = document.getElementById('test-layout');
    if (!testLayout) return false;
    var style = window.getComputedStyle ? window.getComputedStyle(testLayout) : testLayout.style;
    return style && style.display !== 'none';
  }

  function applyLanguage(lang, userInitiated) {
    lang = normalizeLang(lang);
    isApplying = true;

    safeSetStorage(STORAGE_KEY, lang);
    setGoogTransCookie(lang);
    updateUIState(lang);

    if (lang === PAGE_LANG) {
      clearGoogTransHash();
      var combo = getGoogleCombo();
      if (combo && combo.value !== '' && combo.value !== PAGE_LANG) {
        combo.value = '';
        dispatchChange(combo);
      }

      if (isPageTranslated()) {
        var restored = tryBannerRestoreToOriginal();
        setTimeout(function () {
          isApplying = false;
          if (isPageTranslated() && !restored) {
            if (isMockTestRunning()) {
              if (statusEl) {
                statusEl.textContent = 'English will apply after test';
              }
            } else {
              window.location.reload();
            }
          }
        }, 300);
        return;
      }

      isApplying = false;
      return;
    }

    // Non-English target language
    var googleCombo = getGoogleCombo();
    if (googleCombo) {
      var hasOption = false;
      for (var i = 0; i < googleCombo.options.length; i++) {
        if (googleCombo.options[i].value === lang) {
          hasOption = true;
          break;
        }
      }

      if (hasOption) {
        if (googleCombo.value !== lang || !isPageTranslated() || userInitiated) {
          googleCombo.value = lang;
          dispatchChange(googleCombo);

          setTimeout(function () {
            if (currentLang === lang && (!isPageTranslated() || googleCombo.value !== lang)) {
              googleCombo.value = lang;
              dispatchChange(googleCombo);
            }
            isApplying = false;
          }, 550);
          return;
        }
      }
    }

    isApplying = false;
  }

  function buildWidget() {
    if (document.getElementById('google_translate_wrapper')) return;

    var hostEl = document.getElementById('google_translate_element');
    if (!hostEl) {
      hostEl = document.createElement('div');
      hostEl.id = 'google_translate_element';
      hostEl.className = 'notranslate';
      hostEl.setAttribute('translate', 'no');
      document.body.appendChild(hostEl);
    }

    wrapperEl = document.createElement('div');
    wrapperEl.id = 'google_translate_wrapper';
    wrapperEl.className = 'gt-translate-card notranslate';
    wrapperEl.setAttribute('translate', 'no');
    wrapperEl.setAttribute('dir', 'ltr');
    wrapperEl.setAttribute('role', 'region');
    wrapperEl.setAttribute('aria-label', 'Website Language Selector');

    var collapsed = safeGetStorage(COLLAPSE_KEY) === '1';
    if (collapsed) {
      wrapperEl.classList.add('gt-collapsed');
    }

    wrapperEl.innerHTML = [
      '<div class="gt-header">',
      '  <div class="gt-title-wrap">',
      '    <span class="gt-globe" aria-hidden="true">&#127760;</span>',
      '    <span class="gt-label">Language</span>',
      '    <span class="gt-active-pill" id="gt-active-pill">English</span>',
      '  </div>',
      '  <button type="button" class="gt-toggle-btn" id="gt-toggle-btn" aria-label="Toggle language menu" title="Minimize / Expand">' +
        (collapsed ? '+' : '&minus;') +
        '</button>',
      '</div>',
      '<div class="gt-body">',
      '  <input type="text" class="gt-search" id="gt-lang-search" placeholder="Search all languages..." aria-label="Search languages" autocomplete="off" />',
      '  <select class="gt-select" id="gt-custom-select" aria-label="Select website language">',
      '    <option value="en">Loading languages...</option>',
      '  </select>',
      '  <div class="gt-footer">',
      '    <button type="button" class="gt-reset-btn" id="gt-reset-btn" title="Switch back to English">&#8634; English</button>',
      '    <span class="gt-status" id="gt-status">Google Translate</span>',
      '  </div>',
      '</div>'
    ].join('');

    document.body.appendChild(wrapperEl);

    customSelect = document.getElementById('gt-custom-select');
    searchInput = document.getElementById('gt-lang-search');
    activePill = document.getElementById('gt-active-pill');
    resetBtn = document.getElementById('gt-reset-btn');
    statusEl = document.getElementById('gt-status');
    toggleBtn = document.getElementById('gt-toggle-btn');

    function setCollapsed(next) {
      if (next) {
        wrapperEl.classList.add('gt-collapsed');
        toggleBtn.innerHTML = '+';
        safeSetStorage(COLLAPSE_KEY, '1');
      } else {
        wrapperEl.classList.remove('gt-collapsed');
        toggleBtn.innerHTML = '&minus;';
        safeSetStorage(COLLAPSE_KEY, '0');
      }
    }

    toggleBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setCollapsed(!wrapperEl.classList.contains('gt-collapsed'));
    });

    wrapperEl.addEventListener('click', function () {
      if (wrapperEl.classList.contains('gt-collapsed')) {
        setCollapsed(false);
      }
    });

    searchInput.addEventListener('input', function () {
      renderSelectOptions(searchInput.value);
    });

    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && customSelect && customSelect.options.length > 0) {
        e.preventDefault();
        var firstVal = customSelect.options[0].value;
        if (firstVal) {
          customSelect.value = firstVal;
          applyLanguage(firstVal, true);
          searchInput.value = '';
          renderSelectOptions('');
        }
      }
    });

    customSelect.addEventListener('change', function () {
      var selected = customSelect.value;
      if (!selected) return;
      applyLanguage(selected, true);
      if (searchInput && searchInput.value) {
        searchInput.value = '';
        renderSelectOptions('');
      }
    });

    resetBtn.addEventListener('click', function () {
      if (searchInput) searchInput.value = '';
      renderSelectOptions('');
      applyLanguage(PAGE_LANG, true);
    });

    updateUIState(currentLang);
  }

  // ---------- Suppress Google Top Banner & Body Offset ----------
  function keepLayoutClean() {
    if (document.body && document.body.style.top && document.body.style.top !== '0px') {
      document.body.style.top = '0px';
    }
    var bodyChildren = document.body ? document.body.children : [];
    for (var i = 0; i < bodyChildren.length; i++) {
      var child = bodyChildren[i];
      if (
        child.id !== 'google_translate_wrapper' &&
        child.id !== 'google_translate_element' &&
        child.classList &&
        child.classList.contains('skiptranslate') &&
        child.querySelector('iframe')
      ) {
        child.style.display = 'none';
      }
    }
  }

  function startBannerGuard() {
    keepLayoutClean();
    if (typeof MutationObserver === 'undefined' || !document.body) return;
    var guard = new MutationObserver(keepLayoutClean);
    guard.observe(document.body, {
      attributes: true,
      attributeFilter: ['style'],
      childList: true
    });
  }

  // ---------- Sync Google's Full Language List ----------
  function populateFromGoogleCombo(combo) {
    if (!combo || combo.options.length <= 1) return false;

    var list = [{ code: PAGE_LANG, label: 'English (Original)' }];
    var seen = { en: true };

    for (var i = 0; i < combo.options.length; i++) {
      var opt = combo.options[i];
      var code = (opt.value || '').trim();
      var label = (opt.textContent || opt.innerText || '').trim();
      if (!code || seen[code]) continue;
      seen[code] = true;
      list.push({ code: code, label: label || code });
    }

    allLanguages = list;
    renderSelectOptions(searchInput ? searchInput.value : '');

    if (statusEl) {
      statusEl.textContent = allLanguages.length + ' languages';
    }

    if (!combo.__nextgenedBound) {
      combo.__nextgenedBound = true;
      combo.addEventListener('change', function () {
        if (isApplying) return;
        var val = normalizeLang(combo.value);
        safeSetStorage(STORAGE_KEY, val);
        setGoogTransCookie(val);
        updateUIState(val);
      });
    }

    var saved = getSavedLang();
    updateUIState(saved);

    if (saved !== PAGE_LANG) {
      if (!isPageTranslated() || combo.value !== saved) {
        applyLanguage(saved, false);
      }
    }

    return true;
  }

  function waitForGoogleCombo() {
    var attempts = 0;
    var maxAttempts = 100; // 15 seconds

    function check() {
      var combo = getGoogleCombo();
      if (populateFromGoogleCombo(combo)) {
        return;
      }
      attempts++;
      if (attempts < maxAttempts) {
        setTimeout(check, 150);
      } else if (statusEl && allLanguages.length === 0) {
        statusEl.textContent = 'Offline / unavailable';
      }
    }

    check();
  }

  // ---------- Cross-Page, SPA Navigation, Back/Forward & Multi-Tab Sync ----------
  function setupCrossPageSync() {
    window.addEventListener('pageshow', function () {
      var saved = getSavedLang();
      if (saved !== currentLang) {
        applyLanguage(saved, false);
      }
    });

    window.addEventListener('storage', function (e) {
      if (e.key === STORAGE_KEY && e.newValue) {
        var nextLang = normalizeLang(e.newValue);
        if (nextLang !== currentLang) {
          applyLanguage(nextLang, false);
        }
      }
    });

    // Re-sync translation smoothly across React Router client-side route transitions
    var routeSyncTimer = null;
    function scheduleRouteTranslation() {
      if (currentLang === PAGE_LANG) return;
      if (routeSyncTimer) clearTimeout(routeSyncTimer);
      routeSyncTimer = setTimeout(function () {
        var combo = getGoogleCombo();
        if (combo && currentLang !== PAGE_LANG) {
          setGoogTransCookie(currentLang);
          if (combo.value !== currentLang || !isPageTranslated()) {
            combo.value = currentLang;
            dispatchChange(combo);
          }
        }
      }, 250);
    }

    if (window.history && window.history.pushState) {
      var origPushState = window.history.pushState;
      window.history.pushState = function () {
        var res = origPushState.apply(this, arguments);
        scheduleRouteTranslation();
        return res;
      };
    }
    window.addEventListener('popstate', scheduleRouteTranslation);

    if (window.location.protocol === 'file:') {
      document.addEventListener('click', function (e) {
        if (currentLang === PAGE_LANG) return;
        var link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!link) return;
        var href = link.getAttribute('href');
        if (!href || /^(https?:|mailto:|tel:|javascript:|#)/i.test(href)) return;
        if (/\.(html?|php)(\?.*)?$/i.test(href)) {
          e.preventDefault();
          window.location.href = href + '#googtrans(' + PAGE_LANG + '|' + currentLang + ')';
        }
      });
    }
  }

  // ---------- Google Translate Bootstrap ----------
  window.googleTranslateElementInit = function () {
    if (!window.google || !window.google.translate || !window.google.translate.TranslateElement) {
      return;
    }
    new window.google.translate.TranslateElement(
      {
        pageLanguage: PAGE_LANG,
        autoDisplay: false,
        multilanguagePage: true
      },
      'google_translate_element'
    );
    waitForGoogleCombo();
  };

  function loadGoogleTranslateScript() {
    if (document.getElementById('nextgened-gt-script')) return;
    var script = document.createElement('script');
    script.id = 'nextgened-gt-script';
    script.type = 'text/javascript';
    script.async = true;
    script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    script.onerror = function () {
      if (statusEl) statusEl.textContent = 'Translate unavailable';
    };
    (document.body || document.head || document.documentElement).appendChild(script);
  }

  function init() {
    injectStyles();
    buildWidget();
    startBannerGuard();
    setupCrossPageSync();
    loadGoogleTranslateScript();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
