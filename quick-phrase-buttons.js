(function () {
  'use strict';

  if (window.__quickPhraseHost) {
    var existing = window.__quickPhraseHost;
    existing.style.display = existing.style.display === 'none' ? '' : 'none';
    return;
  }

  var STORAGE_KEY = 'quickPhraseButtons.v1';
  var state = {
    phrases: ['おはよう', 'ありがとう', 'こんにちは', 'おつかれさま', 'よろしくね'],
    fontSize: 14,
    sendEnter: false,
    locked: false,
    color: 'pink',
    colors: [],
    tabs: null,
    activeTab: 0,
    panelWidth: null,
    panelHeight: null,
    opacity: 0.88,
    pos: null
  };

  var THEMES = {
    pink:      { label: 'ピンク', bg: '#d6336c', border: '#ff5c8a', text: '#ffffff' },
    red:       { label: '赤',     bg: '#b91c1c', border: '#ef4444', text: '#ffffff' },
    orange:    { label: '橙',     bg: '#ea580c', border: '#fb923c', text: '#ffffff' },
    yellow:    { label: '黄色',   bg: '#ca8a04', border: '#facc15', text: '#ffffff' },
    lime:      { label: '黄緑',   bg: '#65a30d', border: '#a3e635', text: '#ffffff' },
    green:     { label: '緑',     bg: '#15803d', border: '#4ade80', text: '#ffffff' },
    teal:      { label: '青緑',   bg: '#0f766e', border: '#2dd4bf', text: '#ffffff' },
    lightblue: { label: '水色',   bg: '#0891b2', border: '#22d3ee', text: '#ffffff' },
    blue:      { label: '青',     bg: '#1d4ed8', border: '#60a5fa', text: '#ffffff' },
    indigo:    { label: '紺',     bg: '#4338ca', border: '#818cf8', text: '#ffffff' },
    purple:    { label: '紫',     bg: '#7e22ce', border: '#c084fc', text: '#ffffff' },
    magenta:   { label: '紫ピンク', bg: '#c026d3', border: '#e879f9', text: '#ffffff' },
    brown:     { label: '茶色',   bg: '#92400e', border: '#d97706', text: '#ffffff' },
    gray:      { label: '灰色',   bg: '#374151', border: '#9ca3af', text: '#ffffff' },
    black:     { label: '黒',     bg: '#111827', border: '#6b7280', text: '#ffffff' }
  };

  try {
    var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && Array.isArray(saved.phrases) && saved.phrases.length) {
      state.phrases = saved.phrases.filter(function (p) { return typeof p === 'string' && p.trim(); });
    }
    if (saved && saved.fontSize >= 10 && saved.fontSize <= 28) state.fontSize = saved.fontSize;
    if (saved && typeof saved.sendEnter === 'boolean') state.sendEnter = saved.sendEnter;
    if (saved && typeof saved.locked === 'boolean') state.locked = saved.locked;
    if (saved && THEMES[saved.color]) state.color = saved.color;
    if (saved && Array.isArray(saved.colors)) {
      state.colors = saved.colors.map(function (c) { return THEMES[c] ? c : 'pink'; });
    }
    if (saved && Array.isArray(saved.tabs) && saved.tabs.length) state.tabs = saved.tabs;
    if (saved && typeof saved.activeTab === 'number') state.activeTab = saved.activeTab;
    if (saved && saved.panelWidth >= 200 && saved.panelWidth <= 720) state.panelWidth = saved.panelWidth;
    if (saved && saved.panelHeight >= 160 && saved.panelHeight <= 1200) state.panelHeight = saved.panelHeight;
    if (saved && saved.opacity >= 0.5 && saved.opacity <= 1) state.opacity = saved.opacity;
    if (saved && saved.pos && typeof saved.pos.x === 'number' && typeof saved.pos.y === 'number') state.pos = saved.pos;
  } catch (e) { /* 保存データが読めない場合は初期値を使う */ }

  // ボタンごとの色を用意する（前の全体テーマがあれば、それを全ボタンに引き継ぐ）
  state.colors = state.phrases.map(function (_, i) {
    return THEMES[state.colors[i]] ? state.colors[i] : state.color;
  });

  // タブを用意する（今までのボタンは最初のタブに入る）
  if (!state.tabs) {
    state.tabs = [{ name: 'メイン', phrases: state.phrases, colors: state.colors }];
  }
  state.tabs = state.tabs.filter(function (t) { return t && Array.isArray(t.phrases); }).map(function (t) {
    var phrases = t.phrases.filter(function (x) { return typeof x === 'string' && x.trim(); });
    if (!phrases.length) phrases = ['おはよう'];
    var colors = phrases.map(function (_, i) {
      return (t.colors && THEMES[t.colors[i]]) ? t.colors[i] : 'pink';
    });
    return { name: (typeof t.name === 'string' && t.name.trim()) ? t.name : 'タブ', phrases: phrases, colors: colors };
  });
  if (!state.tabs.length) state.tabs = [{ name: 'メイン', phrases: state.phrases, colors: state.colors }];
  if (state.activeTab < 0 || state.activeTab >= state.tabs.length) state.activeTab = 0;

  function currentTab() { return state.tabs[state.activeTab]; }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* 保存できない環境ではそのまま使う */ }
  }

  function isEditable(el) {
    if (!el || el === document.body) return false;
    if (el.isContentEditable) return true;
    var tag = (el.tagName || '').toLowerCase();
    if (tag === 'textarea') return true;
    if (tag === 'input') {
      var type = (el.type || 'text').toLowerCase();
      return ['text', 'search', 'url', 'tel', 'email', 'password', ''].indexOf(type) !== -1;
    }
    return false;
  }

  var lastTarget = null;
  var pendingTarget = null;
  var pendingStart = null;
  var pendingEnd = null;
  var pendingRange = null;

  document.addEventListener('focusin', function (e) {
    if (isEditable(e.target)) lastTarget = e.target;
  }, true);

  function captureTarget() {
    var active = document.activeElement;
    var target = isEditable(active) ? active : lastTarget;
    pendingTarget = target || null;
    pendingStart = null;
    pendingEnd = null;
    pendingRange = null;
    if (!target) return;
    if (typeof target.selectionStart === 'number') {
      pendingStart = target.selectionStart;
      pendingEnd = target.selectionEnd;
    } else if (target.isContentEditable) {
      var sel = window.getSelection();
      if (sel && sel.rangeCount && target.contains(sel.anchorNode)) {
        pendingRange = sel.getRangeAt(0).cloneRange();
      }
    }
  }

  function findLikelyInput() {
    var candidates = Array.prototype.slice.call(
      document.querySelectorAll('textarea, input[type="text"], input:not([type]), [contenteditable="true"], [contenteditable=""]')
    ).filter(function (el) {
      var r = el.getBoundingClientRect();
      var style = window.getComputedStyle(el);
      return r.width > 40 && r.height > 10 && style.display !== 'none' && style.visibility !== 'hidden' && !el.disabled && !el.readOnly;
    });
    if (!candidates.length) return null;
    candidates.sort(function (a, b) {
      return b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom;
    });
    return candidates[0];
  }

  function dispatchInput(el) {
    try {
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    } catch (e) {
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function insertPhrase(phrase) {
    var target = (pendingTarget && document.contains(pendingTarget)) ? pendingTarget
      : (lastTarget && document.contains(lastTarget)) ? lastTarget
      : findLikelyInput();

    if (!target) {
      setStatus('先にチャット欄をクリックしてね');
      return;
    }

    target.focus();

    var inserted = false;
    if (typeof target.selectionStart === 'number' && 'value' in target) {
      var start = pendingStart !== null ? pendingStart : target.selectionStart;
      var end = pendingEnd !== null ? pendingEnd : target.selectionEnd;
      try { target.setSelectionRange(start, end); } catch (e) { /* そのまま挿入する */ }
      try { inserted = document.execCommand('insertText', false, phrase); } catch (e) { inserted = false; }
      if (!inserted) {
        var value = target.value || '';
        var newValue = value.slice(0, start) + phrase + value.slice(end);
        var proto = target.tagName.toLowerCase() === 'textarea'
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
        var setter = Object.getOwnPropertyDescriptor(proto, 'value');
        if (setter && setter.set) setter.set.call(target, newValue);
        else target.value = newValue;
        try { target.setSelectionRange(start + phrase.length, start + phrase.length); } catch (e) { /* 位置指定できない入力欄 */ }
        inserted = true;
      }
    } else if (target.isContentEditable) {
      if (pendingRange) {
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(pendingRange);
      }
      try { inserted = document.execCommand('insertText', false, phrase); } catch (e) { inserted = false; }
      if (!inserted) {
        var selection = window.getSelection();
        if (selection && selection.rangeCount) {
          var range = selection.getRangeAt(0);
          range.deleteContents();
          var node = document.createTextNode(phrase);
          range.insertNode(node);
          range.setStartAfter(node);
          range.collapse(true);
          selection.removeAllRanges();
          selection.addRange(range);
          inserted = true;
        }
      }
    }

    if (!inserted) {
      setStatus('この入力欄には入れられなかったよ');
      return;
    }

    dispatchInput(target);
    lastTarget = target;
    pendingTarget = null;
    pendingRange = null;

    if (state.sendEnter) {
      setTimeout(function () {
        ['keydown', 'keypress', 'keyup'].forEach(function (type) {
          target.dispatchEvent(new KeyboardEvent(type, {
            key: 'Enter', code: 'Enter', keyCode: 13, which: 13,
            bubbles: true, cancelable: true
          }));
        });
        setStatus('送信したよ: ' + phrase);
      }, 60);
    } else {
      setStatus('入れたよ: ' + phrase);
    }
  }

  // ---- パネル ----
  var host = document.createElement('div');
  host.id = 'quick-phrase-buttons-host';
  host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;';
  if (state.pos) {
    host.style.left = state.pos.x + 'px';
    host.style.top = state.pos.y + 'px';
    host.style.right = 'auto';
    host.style.bottom = 'auto';
  }
  document.body.appendChild(host);
  window.__quickPhraseHost = host;

  var shadow = host.attachShadow({ mode: 'open' });
  var style = document.createElement('style');
  style.textContent = [
    ':host{all:initial}',
    '.panel{position:relative;width:300px;max-width:92vw;background:rgba(24,8,18,.88);border:2px solid #ff5c8a;border-radius:16px;',
    'box-shadow:0 8px 28px rgba(0,0,0,.55);backdrop-filter:blur(3px);font-family:"Yu Gothic UI","Hiragino Sans",sans-serif;font-weight:700;',
    'color:#ffe4ef;padding:8px;box-sizing:border-box}',
    '.topbar{display:flex;align-items:center;gap:6px;padding:0 0 8px;user-select:none}',
    '.icon{border:none;background:#3a1226;color:#ffb7d5;border-radius:999px;width:30px;height:30px;',
    'cursor:pointer;font-size:15px;line-height:1;padding:0;flex:none}',
    '.icon.active{background:#d6336c;color:#fff}',
    '.spacer{flex:1}',
    '.move{border:none;background:#d6336c;color:#fff;border-radius:12px;width:52px;height:38px;',
    'cursor:move;font-size:24px;line-height:1;padding:0;flex:none;touch-action:none}',
    '.move.locked{opacity:.4;cursor:default}',
    '.tabbar{display:flex;gap:6px;overflow-x:auto;padding:0 0 8px;scrollbar-width:none}',
    '.tab{border:1px solid #6d2145;background:#2a0e1e;color:#f0a0c3;border-radius:999px;',
    'padding:5px 14px;cursor:pointer;font-size:13px;font-weight:700;white-space:nowrap;flex:none}',
    '.tab.active{background:#d6336c;border-color:#ff5c8a;color:#fff}',
    '.tab.add{padding:5px 10px}',
    '.tab.drop-target{background:#ff5c8a;color:#fff;border-color:#fff;transform:scale(1.08)}',
    '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(105px,1fr));gap:8px;max-height:52vh;overflow:auto;padding:2px}',
    '.phrase{border:2px solid #ff5c8a;border-radius:12px;cursor:grab;padding:10px 6px;font-weight:700;letter-spacing:.02em;text-shadow:0 1px 2px rgba(0,0,0,.45);',
    'word-break:break-word;line-height:1.35;font-family:inherit}',
    '.phrase:active{cursor:grabbing}',
    '.phrase.dragging{opacity:.45}',
    '.palette{display:none;align-items:center;gap:7px;flex-wrap:wrap;padding:8px 2px 2px;font-size:12px;color:#ffd6e8}',
    '.swatch{width:28px;height:28px;border-radius:999px;border:2px solid #fff;cursor:pointer;padding:0;',
    'box-shadow:0 0 0 1px rgba(0,0,0,.18)}',
    '.swatch.selected{box-shadow:0 0 0 3px #ff5c8a}',
    '.settings{display:none;padding-top:8px;border-top:1px solid #6d2145;margin-top:8px;color:#ffd6e8}',
    '.controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12px}',
    '.controls label{display:flex;align-items:center;gap:4px;cursor:pointer}',
    '.controls input[type=number]{width:52px;padding:3px;border:1px solid #ff5c8a;border-radius:8px;background:#2a0e1e;color:#fff;font-weight:700}',
    '.btn{background:#3a1226;border:1px solid #ff5c8a;border-radius:999px;color:#ffd6e8;font-weight:700;',
    'padding:5px 12px;cursor:pointer;font-size:12px}',
    '.btn.primary{background:#d6336c;color:#fff;font-weight:700}',
    '.status{font-size:11px;color:#f0a0c3;min-height:15px;padding-top:6px;word-break:break-word}',
    '.edit{display:none;padding-top:8px}',
    '.edit textarea{width:100%;height:150px;box-sizing:border-box;border:1px solid #ff5c8a;background:#2a0e1e;color:#fff;',
    'border-radius:10px;padding:8px;font-family:inherit;font-size:13px;font-weight:700;resize:vertical}',
    '.edit .row{display:flex;gap:8px;justify-content:flex-end;padding-top:8px}',
    '.resize{position:absolute;right:2px;bottom:2px;width:34px;height:34px;border:none;background:transparent;',
    'color:#ff8fb3;font-size:22px;line-height:1;cursor:nwse-resize;padding:0;touch-action:none}',
    '.resize.locked{opacity:.35;cursor:default}'
  ].join('');
  shadow.appendChild(style);

  var panel = document.createElement('div');
  panel.className = 'panel';
  shadow.appendChild(panel);

  // 上のバー：左に終了・設定・色・ロック、右端に大きめの移動マーク（離して置く）
  var topbar = document.createElement('div');
  topbar.className = 'topbar';

  var closeBtn = document.createElement('button');
  closeBtn.className = 'icon';
  closeBtn.textContent = '×';
  closeBtn.title = '閉じる（ブックマークをもう一度押すと開く）';
  closeBtn.addEventListener('click', function () { host.style.display = 'none'; });

  var settingsBtn = document.createElement('button');
  settingsBtn.className = 'icon';
  settingsBtn.textContent = '⚙';
  settingsBtn.title = '設定';

  var colorBtn = document.createElement('button');
  colorBtn.className = 'icon';
  colorBtn.textContent = '🎨';
  colorBtn.title = 'ボタンの色を変える';

  var lockBtn = document.createElement('button');
  lockBtn.className = 'icon';

  var addTabBtn = document.createElement('button');
  addTabBtn.className = 'icon';
  addTabBtn.textContent = '📑';
  addTabBtn.title = 'タブ追加';

  var spacer = document.createElement('div');
  spacer.className = 'spacer';

  var moveHandle = document.createElement('button');
  moveHandle.className = 'move';
  moveHandle.textContent = '⠿';
  moveHandle.title = '掴んで移動';

  topbar.appendChild(closeBtn);
  topbar.appendChild(settingsBtn);
  topbar.appendChild(colorBtn);
  topbar.appendChild(lockBtn);
  topbar.appendChild(addTabBtn);
  topbar.appendChild(spacer);
  topbar.appendChild(moveHandle);
  panel.appendChild(topbar);

  // タブ（押すとその種類のボタンに切り替わる）
  var tabbar = document.createElement('div');
  tabbar.className = 'tabbar';
  panel.appendChild(tabbar);

  // 使うときはボタンだけ
  var grid = document.createElement('div');
  grid.className = 'grid';
  panel.appendChild(grid);

  // 色パレット（🎨を押したときだけ出る）
  var colorMode = false;
  var selectedColor = 'pink';
  var palette = document.createElement('div');
  palette.className = 'palette';
  var paletteLabel = document.createElement('span');
  paletteLabel.textContent = '色を選んで、変えたいボタンを押してね';
  palette.appendChild(paletteLabel);
  var swatchBtns = {};
  Object.keys(THEMES).forEach(function (key) {
    var sw = document.createElement('button');
    sw.className = 'swatch';
    sw.style.background = THEMES[key].bg;
    sw.title = THEMES[key].label;
    sw.addEventListener('click', function () {
      selectedColor = key;
      applyPaletteSelection();
      setStatus(THEMES[key].label + 'を選んだよ。変えたいボタンを押してね');
    });
    swatchBtns[key] = sw;
    palette.appendChild(sw);
  });
  panel.appendChild(palette);

  // 設定（⚙を押したときだけ出る）
  var settings = document.createElement('div');
  settings.className = 'settings';
  var controls = document.createElement('div');
  controls.className = 'controls';

  var sendLabel = document.createElement('label');
  var sendCheck = document.createElement('input');
  sendCheck.type = 'checkbox';
  sendCheck.checked = state.sendEnter;
  sendCheck.addEventListener('change', function () {
    state.sendEnter = sendCheck.checked;
    save();
  });
  sendLabel.appendChild(sendCheck);
  sendLabel.appendChild(document.createTextNode('Enterで送信'));
  controls.appendChild(sendLabel);

  var fontLabel = document.createElement('label');
  fontLabel.appendChild(document.createTextNode('文字サイズ'));
  var fontInput = document.createElement('input');
  fontInput.type = 'number';
  fontInput.min = '10';
  fontInput.max = '28';
  fontInput.value = String(state.fontSize);
  fontInput.addEventListener('change', function () {
    var v = parseInt(fontInput.value, 10);
    if (v >= 10 && v <= 28) {
      state.fontSize = v;
      save();
      renderButtons();
    }
  });
  fontLabel.appendChild(fontInput);
  controls.appendChild(fontLabel);

  var editBtn = document.createElement('button');
  editBtn.className = 'btn';
  editBtn.textContent = '文字を編集';
  controls.appendChild(editBtn);

  var opacityLabel = document.createElement('label');
  opacityLabel.appendChild(document.createTextNode('背景の濃さ'));
  var opacityInput = document.createElement('input');
  opacityInput.type = 'range';
  opacityInput.min = '50';
  opacityInput.max = '100';
  opacityInput.value = String(Math.round(state.opacity * 100));
  opacityInput.addEventListener('input', function () {
    state.opacity = parseInt(opacityInput.value, 10) / 100;
    applyOpacity();
    save();
  });
  opacityLabel.appendChild(opacityInput);
  controls.appendChild(opacityLabel);

  var renameTabBtn = document.createElement('button');
  renameTabBtn.className = 'btn';
  renameTabBtn.textContent = 'タブ名変更';
  controls.appendChild(renameTabBtn);

  var deleteTabBtn = document.createElement('button');
  deleteTabBtn.className = 'btn';
  deleteTabBtn.textContent = 'タブ削除';
  controls.appendChild(deleteTabBtn);

  var exportBtn = document.createElement('button');
  exportBtn.className = 'btn';
  exportBtn.textContent = 'バックアップ保存';
  controls.appendChild(exportBtn);

  var importBtn = document.createElement('button');
  importBtn.className = 'btn';
  importBtn.textContent = 'バックアップ読込';
  controls.appendChild(importBtn);

  var importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = '.json,application/json';
  importInput.style.display = 'none';
  controls.appendChild(importInput);
  settings.appendChild(controls);

  var editArea = document.createElement('div');
  editArea.className = 'edit';
  var editBox = document.createElement('textarea');
  editBox.placeholder = '1行に1つずつ書いてね';
  editArea.appendChild(editBox);
  var editRow = document.createElement('div');
  editRow.className = 'row';
  var cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn';
  cancelBtn.textContent = 'やめる';
  var saveBtn = document.createElement('button');
  saveBtn.className = 'btn primary';
  saveBtn.textContent = '保存';
  editRow.appendChild(cancelBtn);
  editRow.appendChild(saveBtn);
  editArea.appendChild(editRow);
  settings.appendChild(editArea);
  panel.appendChild(settings);

  var status = document.createElement('div');
  status.className = 'status';
  panel.appendChild(status);

  var resizeHandle = document.createElement('button');
  resizeHandle.className = 'resize';
  resizeHandle.textContent = '⤡';
  resizeHandle.title = '掴んでサイズ変更';
  panel.appendChild(resizeHandle);

  function setStatus(text) { status.textContent = text; }

  settingsBtn.addEventListener('click', function () {
    var open = settings.style.display !== 'block';
    settings.style.display = open ? 'block' : 'none';
    settingsBtn.classList.toggle('active', open);
  });

  colorBtn.addEventListener('click', function () {
    colorMode = !colorMode;
    palette.style.display = colorMode ? 'flex' : 'none';
    colorBtn.classList.toggle('active', colorMode);
    setStatus(colorMode
      ? '色を選んで、変えたいボタンを押してね'
      : '色の変更を終わったよ');
  });

  editBtn.addEventListener('click', function () {
    editBox.value = currentTab().phrases.join('\n');
    editArea.style.display = 'block';
    editBox.focus();
  });
  cancelBtn.addEventListener('click', function () { editArea.style.display = 'none'; });
  saveBtn.addEventListener('click', function () {
    var lines = editBox.value.split(/\r?\n/).map(function (s) { return s.trim(); })
      .filter(function (s) { return s; });
    if (!lines.length) { setStatus('文字を1つ以上入れてね'); return; }
    currentTab().colors = lines.map(function (_, i) { return currentTab().colors[i] || 'pink'; });
    currentTab().phrases = lines;
    save();
    renderButtons();
    editArea.style.display = 'none';
    setStatus('保存したよ');
  });

  function applyPaletteSelection() {
    Object.keys(swatchBtns).forEach(function (key) {
      swatchBtns[key].classList.toggle('selected', key === selectedColor);
    });
  }

  function applyOpacity() {
    panel.style.background = 'rgba(24,8,18,' + state.opacity + ')';
  }

  function applySize() {
    var width = state.panelWidth || Math.round(Math.max(210, Math.min(360, state.fontSize * 19)));
    panel.style.width = width + 'px';
    grid.style.maxHeight = state.panelHeight ? Math.max(80, state.panelHeight - 96) + 'px' : '52vh';
    grid.style.gridTemplateColumns = 'repeat(auto-fill,minmax(' + Math.max(80, Math.round(state.fontSize * 7.5)) + 'px,1fr))';
    grid.style.gap = Math.max(4, Math.round(state.fontSize * 0.45)) + 'px';
    var padY = Math.max(4, Math.round(state.fontSize * 0.5));
    Array.prototype.forEach.call(grid.children, function (btn) {
      btn.style.fontSize = state.fontSize + 'px';
      btn.style.padding = padY + 'px 4px';
    });
    var rect = host.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
      host.style.left = Math.max(0, window.innerWidth - rect.width - 8) + 'px';
      host.style.right = 'auto';
    }
  }

  function applyLock() {
    lockBtn.textContent = state.locked ? '🔒' : '🔓';
    lockBtn.title = state.locked ? 'ロック中（押すと解除）' : '位置をロックする';
    lockBtn.classList.toggle('active', state.locked);
    moveHandle.classList.toggle('locked', state.locked);
    resizeHandle.classList.toggle('locked', state.locked);
    Array.prototype.forEach.call(grid.children, function (btn) {
      btn.draggable = !state.locked && !colorMode;
      btn.style.cursor = state.locked ? 'pointer' : 'grab';
    });
  }

  lockBtn.addEventListener('click', function () {
    state.locked = !state.locked;
    save();
    applyLock();
    setStatus(state.locked ? 'ロックしたよ🔒' : 'ロックを解除したよ🔓');
  });

  var draggedBtn = null;
  var suppressClickUntil = 0;

  function saveOrderFromButtons() {
    var orderedPhrases = [];
    var orderedColors = [];
    Array.prototype.forEach.call(grid.children, function (btn) {
      orderedPhrases.push(btn.dataset.phrase);
      orderedColors.push(btn.dataset.color || 'pink');
    });
    if (orderedPhrases.length) {
      currentTab().phrases = orderedPhrases;
      currentTab().colors = orderedColors;
      save();
    }
  }

  function renderButtons() {
    grid.textContent = '';
    currentTab().phrases.forEach(function (phrase, index) {
      var colorKey = THEMES[currentTab().colors[index]] ? currentTab().colors[index] : 'pink';
      var theme = THEMES[colorKey];
      var btn = document.createElement('button');
      btn.className = 'phrase';
      btn.textContent = phrase;
      btn.dataset.phrase = phrase;
      btn.dataset.color = colorKey;
      btn.dataset.index = String(index);
      btn.style.background = theme.bg;
      btn.style.borderColor = theme.border;
      btn.style.color = theme.text;
      btn.style.fontSize = state.fontSize + 'px';
      btn.draggable = !state.locked && !colorMode;

      btn.addEventListener('mousedown', captureTarget);
      btn.addEventListener('click', function () {
        if (Date.now() < suppressClickUntil) return;
        if (colorMode) {
          currentTab().colors[index] = selectedColor;
          save();
          renderButtons();
          setStatus('「' + phrase + '」を' + THEMES[selectedColor].label + 'にしたよ');
          return;
        }
        insertPhrase(phrase);
      });
      btn.addEventListener('dragstart', function (e) {
        if (state.locked || colorMode) { e.preventDefault(); return; }
        draggedBtn = btn;
        btn.classList.add('dragging');
        try {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', phrase);
        } catch (err) { /* ドラッグ情報が設定できなくても並べ替えは続ける */ }
      });
      btn.addEventListener('dragend', function () {
        if (!grid.contains(btn)) return; // タブへ移したあとは何もしない
        btn.classList.remove('dragging');
        draggedBtn = null;
        suppressClickUntil = Date.now() + 350;
        saveOrderFromButtons();
        renderButtons();
        setStatus('並び順を保存したよ');
      });
      btn.addEventListener('dragover', function (e) {
        if (!draggedBtn || draggedBtn === btn) return;
        e.preventDefault();
        var rect = btn.getBoundingClientRect();
        var after = (e.clientY - rect.top) > rect.height / 2 ||
          ((e.clientY - rect.top) > 0 && (e.clientX - rect.left) > rect.width / 2 &&
           Math.abs(e.clientY - (rect.top + rect.height / 2)) < rect.height / 2);
        if (after) grid.insertBefore(draggedBtn, btn.nextSibling);
        else grid.insertBefore(draggedBtn, btn);
      });

      grid.appendChild(btn);
    });
    applySize();
    applyLock();
    applyPaletteSelection();
    applyOpacity();
  }

  grid.addEventListener('dragover', function (e) {
    if (draggedBtn) { e.preventDefault(); try { e.dataTransfer.dropEffect = 'move'; } catch (err) {} }
  });
  tabbar.addEventListener('dragover', function (e) {
    if (draggedBtn) { e.preventDefault(); try { e.dataTransfer.dropEffect = 'move'; } catch (err) {} }
  });
  panel.addEventListener('dragover', function (e) {
    if (draggedBtn) { e.preventDefault(); try { e.dataTransfer.dropEffect = 'move'; } catch (err) {} }
  });
  grid.addEventListener('drop', function (e) { e.preventDefault(); });

  // 右上の移動マークを掴んでパネルを移動
  var moveOffset = null;
  moveHandle.addEventListener('pointerdown', function (e) {
    if (state.locked) return;
    var rect = host.getBoundingClientRect();
    moveOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    moveHandle.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  moveHandle.addEventListener('pointermove', function (e) {
    if (!moveOffset) return;
    var x = Math.max(0, Math.min(window.innerWidth - 60, e.clientX - moveOffset.x));
    var y = Math.max(0, Math.min(window.innerHeight - 40, e.clientY - moveOffset.y));
    host.style.left = x + 'px';
    host.style.top = y + 'px';
    host.style.right = 'auto';
    host.style.bottom = 'auto';
    state.pos = { x: x, y: y };
  });
  moveHandle.addEventListener('pointerup', function () {
    if (moveOffset) save();
    moveOffset = null;
  });

  // 右下の⤡を掴んでUIサイズ変更（文字サイズは固定。広げるとボタンが横に増える）
  var resizeStart = null;
  resizeHandle.addEventListener('pointerdown', function (e) {
    if (state.locked) return;
    var rect = panel.getBoundingClientRect();
    resizeStart = { x: e.clientX, y: e.clientY, width: rect.width, height: rect.height };
    resizeHandle.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  resizeHandle.addEventListener('pointermove', function (e) {
    if (!resizeStart) return;
    state.panelWidth = Math.max(200, Math.min(720, Math.round(resizeStart.width + (e.clientX - resizeStart.x))));
    state.panelHeight = Math.max(160, Math.min(Math.round(window.innerHeight * 0.9), Math.round(resizeStart.height + (e.clientY - resizeStart.y))));
    applySize();
  });
  resizeHandle.addEventListener('pointerup', function () {
    if (resizeStart) save();
    resizeStart = null;
  });


  function addTab() {
    var name = window.prompt('タブの名前を入れてね（例：挨拶）');
    if (!name || !name.trim()) return;
    state.tabs.push({ name: name.trim(), phrases: ['おはよう'], colors: ['pink'] });
    state.activeTab = state.tabs.length - 1;
    save();
    renderTabs();
    renderButtons();
    setStatus('「' + name.trim() + '」タブを作ったよ。⚙の文字を編集でボタンを入れてね');
  }
  addTabBtn.addEventListener('click', addTab);

  function renderTabs() {
    tabbar.textContent = '';
    state.tabs.forEach(function (tab, i) {
      var btn = document.createElement('button');
      btn.className = 'tab' + (i === state.activeTab ? ' active' : '');
      btn.textContent = tab.name;
      btn.addEventListener('click', function () {
        state.activeTab = i;
        save();
        renderTabs();
        renderButtons();
        setStatus('「' + tab.name + '」に切り替えたよ');
      });
      btn.addEventListener('dragover', function (e) {
        if (!draggedBtn) return;
        e.preventDefault();
        try { e.dataTransfer.dropEffect = 'move'; } catch (err) {}
        if (i !== state.activeTab) btn.classList.add('drop-target');
      });
      btn.addEventListener('dragleave', function () { btn.classList.remove('drop-target'); });
      btn.addEventListener('drop', function (e) {
        e.preventDefault();
        btn.classList.remove('drop-target');
        if (!draggedBtn || i === state.activeTab) return;
        var fromIndex = parseInt(draggedBtn.dataset.index, 10);
        var phrase = currentTab().phrases[fromIndex];
        var color = currentTab().colors[fromIndex] || 'pink';
        if (typeof phrase !== 'string') return;
        currentTab().phrases.splice(fromIndex, 1);
        currentTab().colors.splice(fromIndex, 1);
        if (!currentTab().phrases.length) {
          currentTab().phrases = ['おはよう'];
          currentTab().colors = ['pink'];
        }
        state.tabs[i].phrases.push(phrase);
        state.tabs[i].colors.push(color);
        draggedBtn = null;
        suppressClickUntil = Date.now() + 350;
        save();
        renderButtons();
        setStatus('「' + phrase + '」を「' + tab.name + '」タブに移したよ');
      });
      tabbar.appendChild(btn);
    });
    var addBtn = document.createElement('button');
    addBtn.className = 'tab add';
    addBtn.textContent = '＋';
    addBtn.title = 'タブを追加';
    addBtn.addEventListener('click', addTab);
    tabbar.appendChild(addBtn);
  }

  renameTabBtn.addEventListener('click', function () {
    var name = window.prompt('タブの名前', currentTab().name);
    if (!name || !name.trim()) return;
    currentTab().name = name.trim();
    save();
    renderTabs();
    setStatus('タブ名を「' + name.trim() + '」にしたよ');
  });

  deleteTabBtn.addEventListener('click', function () {
    if (state.tabs.length <= 1) { setStatus('タブは1つ以上必要だよ'); return; }
    if (!window.confirm('「' + currentTab().name + '」タブと中のボタンを消す？')) return;
    state.tabs.splice(state.activeTab, 1);
    state.activeTab = 0;
    save();
    renderTabs();
    renderButtons();
    setStatus('タブを消したよ');
  });

  exportBtn.addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'quick-phrase-backup.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    setStatus('バックアップを保存したよ');
  });

  importBtn.addEventListener('click', function () { importInput.click(); });
  importInput.addEventListener('change', function () {
    var file = importInput.files && importInput.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        if (!data || !Array.isArray(data.tabs) || !data.tabs.length) throw new Error('bad');
        state.tabs = data.tabs.filter(function (t) { return t && Array.isArray(t.phrases); }).map(function (t) {
          var phrases = t.phrases.filter(function (x) { return typeof x === 'string' && x.trim(); });
          if (!phrases.length) phrases = ['おはよう'];
          return {
            name: (typeof t.name === 'string' && t.name.trim()) ? t.name : 'タブ',
            phrases: phrases,
            colors: phrases.map(function (_, i) { return (t.colors && THEMES[t.colors[i]]) ? t.colors[i] : 'pink'; })
          };
        });
        if (!state.tabs.length) throw new Error('bad');
        state.activeTab = 0;
        if (data.fontSize >= 10 && data.fontSize <= 28) state.fontSize = data.fontSize;
        if (typeof data.sendEnter === 'boolean') state.sendEnter = data.sendEnter;
        if (data.opacity >= 0.5 && data.opacity <= 1) state.opacity = data.opacity;
        fontInput.value = String(state.fontSize);
        sendCheck.checked = state.sendEnter;
        opacityInput.value = String(Math.round(state.opacity * 100));
        save();
        renderTabs();
        renderButtons();
        setStatus('バックアップを読み込んだよ');
      } catch (e) {
        setStatus('このファイルは読み込めなかったよ');
      }
      importInput.value = '';
    };
    reader.readAsText(file);
  });

  renderTabs();
  renderButtons();
  setStatus('チャット欄をクリックしてから押してね');
})();
