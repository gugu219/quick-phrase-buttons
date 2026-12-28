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
    pos: null
  };

  var THEMES = {
    pink:      { label: 'ピンク', bg: '#ffd6e8', border: '#f0a0c3', text: '#5a2841', panel: '#fff0f6', accent: '#a0506e' },
    purple:    { label: '紫',     bg: '#e3d7ff', border: '#b79ced', text: '#402a63', panel: '#f3efff', accent: '#6d4fa1' },
    blue:      { label: '青',     bg: '#cfe4ff', border: '#8fb8f5', text: '#24406b', panel: '#eef5ff', accent: '#3d639f' },
    lightblue: { label: '水色',   bg: '#cff3ff', border: '#7fd4ef', text: '#1f4d5f', panel: '#ecfbff', accent: '#2b7d99' },
    green:     { label: '緑',     bg: '#d3f2d8', border: '#8fd19b', text: '#244d2e', panel: '#effaf1', accent: '#3f7d4c' },
    red:       { label: '赤',     bg: '#ffd2d2', border: '#f29a9a', text: '#662626', panel: '#fff1f1', accent: '#a84a4a' },
    yellow:    { label: '黄色',   bg: '#fff0b8', border: '#e8cf6f', text: '#5f4d14', panel: '#fffbe8', accent: '#8a741f' }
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
    if (saved && saved.pos && typeof saved.pos.x === 'number' && typeof saved.pos.y === 'number') state.pos = saved.pos;
  } catch (e) { /* 保存データが読めない場合は初期値を使う */ }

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
    '.panel{width:300px;max-width:92vw;background:var(--panel-bg,#fff0f6);border:2px solid var(--border,#f0a0c3);border-radius:16px;',
    'box-shadow:0 8px 28px rgba(160,80,110,.28);font-family:"Yu Gothic UI","Hiragino Sans",sans-serif;',
    'color:var(--btn-text,#5a2841);padding:10px;box-sizing:border-box}',
    '.header{display:flex;align-items:center;justify-content:space-between;cursor:move;',
    'font-weight:700;font-size:14px;color:var(--accent,#a0506e);padding:2px 2px 8px;user-select:none}',
    '.close,.lock{border:none;background:#fff;color:var(--accent,#a0506e);border-radius:999px;width:26px;height:26px;',
    'cursor:pointer;font-size:14px;line-height:1;padding:0}',
    '.lock.locked{background:var(--btn-bg,#ffb7d5)}',
    '.header-actions{display:flex;gap:6px;align-items:center}',
    '.header.locked{cursor:default}',
    '.hint{font-size:11px;color:var(--accent,#96657c);padding:0 2px 8px}',
    '.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;max-height:46vh;overflow:auto;padding:2px}',
    '.phrase{background:var(--btn-bg,#ffd6e8);border:1px solid var(--border,#f0a0c3);border-radius:12px;color:var(--btn-text,#5a2841);',
    'cursor:grab;padding:10px 6px;word-break:break-word;line-height:1.35}',
    '.phrase:active{cursor:grabbing}',
    '.phrase.dragging{opacity:.45}',
    '.controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-top:10px;font-size:12px}',
    '.controls label{display:flex;align-items:center;gap:4px;cursor:pointer}',
    '.controls input[type=number]{width:52px;padding:3px;border:1px solid var(--border,#f0a0c3);border-radius:8px}',
    '.btn{background:#fff;border:1px solid var(--border,#f0a0c3);border-radius:999px;color:var(--btn-text,#5a2841);',
    'padding:5px 12px;cursor:pointer;font-size:12px}',
    '.btn.primary{background:var(--btn-bg,#ffb7d5);font-weight:700}',
    '.status{font-size:11px;color:var(--accent,#96657c);min-height:16px;padding-top:6px;word-break:break-word}',
    '.edit{display:none;padding-top:8px}',
    '.edit textarea{width:100%;height:150px;box-sizing:border-box;border:1px solid var(--border,#f0a0c3);',
    'border-radius:10px;padding:8px;font-family:inherit;font-size:13px;resize:vertical}',
    '.edit .row{display:flex;gap:8px;justify-content:flex-end;padding-top:8px}',
    '.swatches{display:flex;align-items:center;gap:6px;padding-top:8px;font-size:12px}',
    '.swatch{width:22px;height:22px;border-radius:999px;border:2px solid #fff;cursor:pointer;padding:0;',
    'box-shadow:0 0 0 1px rgba(0,0,0,.15)}',
    '.swatch.selected{box-shadow:0 0 0 2px var(--accent,#a0506e)}'
  ].join('');
  shadow.appendChild(style);

  var panel = document.createElement('div');
  panel.className = 'panel';
  shadow.appendChild(panel);

  var header = document.createElement('div');
  header.className = 'header';
  var title = document.createElement('span');
  title.textContent = '定型文ボタン 🎀';
  var headerActions = document.createElement('div');
  headerActions.className = 'header-actions';
  var lockBtn = document.createElement('button');
  lockBtn.className = 'lock';
  var closeBtn = document.createElement('button');
  closeBtn.className = 'close';
  closeBtn.textContent = '×';
  closeBtn.title = '閉じる（ブックマークをもう一度押すと開く）';
  closeBtn.addEventListener('click', function () { host.style.display = 'none'; });
  headerActions.appendChild(lockBtn);
  headerActions.appendChild(closeBtn);
  header.appendChild(title);
  header.appendChild(headerActions);
  panel.appendChild(header);

  var hint = document.createElement('div');
  hint.className = 'hint';
  hint.textContent = '押すと入力／掴んで動かすと並べ替え';
  panel.appendChild(hint);

  var grid = document.createElement('div');
  grid.className = 'grid';
  panel.appendChild(grid);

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
  panel.appendChild(controls);

  var colorRow = document.createElement('div');
  colorRow.className = 'swatches';
  var colorLabel = document.createElement('span');
  colorLabel.textContent = '色';
  colorRow.appendChild(colorLabel);
  var swatchBtns = {};
  Object.keys(THEMES).forEach(function (key) {
    var sw = document.createElement('button');
    sw.className = 'swatch';
    sw.style.background = THEMES[key].bg;
    sw.title = THEMES[key].label;
    sw.addEventListener('click', function () {
      state.color = key;
      save();
      applyTheme();
      setStatus('色を' + THEMES[key].label + 'にしたよ');
    });
    swatchBtns[key] = sw;
    colorRow.appendChild(sw);
  });
  panel.appendChild(colorRow);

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
  panel.appendChild(editArea);

  var status = document.createElement('div');
  status.className = 'status';
  panel.appendChild(status);

  function setStatus(text) { status.textContent = text; }

  editBtn.addEventListener('click', function () {
    editBox.value = state.phrases.join('\n');
    editArea.style.display = 'block';
    editBox.focus();
  });
  cancelBtn.addEventListener('click', function () { editArea.style.display = 'none'; });
  saveBtn.addEventListener('click', function () {
    var lines = editBox.value.split(/\r?\n/).map(function (s) { return s.trim(); })
      .filter(function (s) { return s; });
    if (!lines.length) { setStatus('文字を1つ以上入れてね'); return; }
    state.phrases = lines;
    save();
    renderButtons();
    editArea.style.display = 'none';
    setStatus('保存したよ');
  });

  function applyTheme() {
    var theme = THEMES[state.color] || THEMES.pink;
    panel.style.setProperty('--btn-bg', theme.bg);
    panel.style.setProperty('--border', theme.border);
    panel.style.setProperty('--btn-text', theme.text);
    panel.style.setProperty('--panel-bg', theme.panel);
    panel.style.setProperty('--accent', theme.accent);
    Object.keys(swatchBtns).forEach(function (key) {
      swatchBtns[key].classList.toggle('selected', key === state.color);
    });
  }

  function applySize() {
    var width = Math.round(Math.max(210, Math.min(360, state.fontSize * 19)));
    panel.style.width = width + 'px';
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
    lockBtn.classList.toggle('locked', state.locked);
    header.classList.toggle('locked', state.locked);
    hint.textContent = state.locked
      ? 'ロック中だよ。押すと入力できるよ'
      : '押すと入力／掴んで動かすと並べ替え';
    Array.prototype.forEach.call(grid.children, function (btn) {
      btn.draggable = !state.locked;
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
    var ordered = [];
    Array.prototype.forEach.call(grid.children, function (btn) {
      ordered.push(btn.dataset.phrase);
    });
    if (ordered.length) {
      state.phrases = ordered;
      save();
    }
  }

  function renderButtons() {
    grid.textContent = '';
    state.phrases.forEach(function (phrase) {
      var btn = document.createElement('button');
      btn.className = 'phrase';
      btn.textContent = phrase;
      btn.dataset.phrase = phrase;
      btn.style.fontSize = state.fontSize + 'px';
      btn.draggable = !state.locked;

      btn.addEventListener('mousedown', captureTarget);
      btn.addEventListener('click', function () {
        if (Date.now() < suppressClickUntil) return;
        insertPhrase(phrase);
      });
      btn.addEventListener('dragstart', function (e) {
        if (state.locked) { e.preventDefault(); return; }
        draggedBtn = btn;
        btn.classList.add('dragging');
        try {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', phrase);
        } catch (err) { /* ドラッグ情報が設定できなくても並べ替えは続ける */ }
      });
      btn.addEventListener('dragend', function () {
        btn.classList.remove('dragging');
        draggedBtn = null;
        suppressClickUntil = Date.now() + 350;
        saveOrderFromButtons();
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
    applyTheme();
  }

  grid.addEventListener('dragover', function (e) {
    if (draggedBtn) e.preventDefault();
  });
  grid.addEventListener('drop', function (e) { e.preventDefault(); });

  // ヘッダーを掴んでパネルを移動
  var moveOffset = null;
  header.addEventListener('pointerdown', function (e) {
    if (state.locked) return;
    if (e.target === closeBtn || e.target === lockBtn) return;
    var rect = host.getBoundingClientRect();
    moveOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    header.setPointerCapture(e.pointerId);
  });
  header.addEventListener('pointermove', function (e) {
    if (!moveOffset) return;
    var x = Math.max(0, Math.min(window.innerWidth - 60, e.clientX - moveOffset.x));
    var y = Math.max(0, Math.min(window.innerHeight - 40, e.clientY - moveOffset.y));
    host.style.left = x + 'px';
    host.style.top = y + 'px';
    host.style.right = 'auto';
    host.style.bottom = 'auto';
    state.pos = { x: x, y: y };
  });
  header.addEventListener('pointerup', function () {
    if (moveOffset) save();
    moveOffset = null;
  });

  renderButtons();
  setStatus('チャット欄をクリックしてから押してね');
})();
