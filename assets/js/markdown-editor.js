(() => {
  'use strict';
  const settings = window.quietypeMarkdownEditor;
  const root = document.querySelector('.quietype-markdown-editor');
  const textarea = document.querySelector('#content');
  if (!settings || !root || !textarea) return;
  const get = selector => root.querySelector(selector);
  const nativeEditor = document.querySelector('#postdivrich');
  const panes = get('.quietype-markdown-editor__panes');
  const frame = get('iframe');
  const status = get('[role="status"]');
  const save = get('[data-md-save]');
  const outline = get('#quietype-md-outline');
  const divider = get('.md-divider');
  const full = get('[data-md-fullscreen]');
  nativeEditor.before(root);
  panes.prepend(nativeEditor);
  document.body.classList.add('quietype-has-markdown-editor');
  textarea.setAttribute('aria-label', 'Markdown 原文');
  const editor = settings.editor && window.wp?.codeEditor
    ? wp.codeEditor.initialize(textarea, settings.editor).codemirror : null;
  editor?.setOption('extraKeys', { Tab: false, 'Shift-Tab': false });
  editor?.getInputField().setAttribute('aria-label', 'Markdown 原文');
  const input = editor?.getWrapperElement() || textarea;
  const source = () => editor ? editor.getValue() : textarea.value;
  const storageKey = 'quietype-writer:' + settings.userId;
  let preferences = {};
  try { preferences = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
  const remember = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch {}
  };
  let mode = 'write';
  let headings = [];
  let timer, statsTimer, request;
  let revision = 0;
  let renderedSource = null;
  let composing = false;
  const initial = source();

  function measure() {
    const text = source();
    const plain = text.replace(/^\s*\[video\b[^\n]+/gm, '').replace(/!?\[([^\]]*)\]\([^)]+\)/g, '$1').replace(/^```.*$/gm, '');
    const han = (plain.match(/[\u3400-\u9fff\uf900-\ufaff]/g) || []).length;
    const words = (plain.match(/[A-Za-z0-9_]+(?:[-'][A-Za-z0-9_]+)*/g) || []).length;
    get('[data-md-count]').textContent = `${(han + words).toLocaleString('zh-CN')} 字 · 约 ${Math.max(1, Math.ceil(han / 400 + words / 220))} 分钟`;
    const parsed = [];
    let fence;
    const lines = text.split('\n');
    lines.forEach((line, index) => {
      if (fence) {
        if (line.trim().startsWith(fence) && !line.trim().split(fence[0]).join('')) fence = null;
        return;
      }
      fence = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
      if (fence) return;
      const heading = line.match(/^ {0,3}(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/);
      if (heading) parsed.push({ level: heading[1].length, title: heading[2], line: index });
      else if (index && lines[index - 1].trim() && /^ {0,3}(=+|-+)\s*$/.test(line)) {
        parsed.push({ level: line.trim()[0] === '=' ? 1 : 2, title: lines[index - 1], line: index - 1 });
      }
    });
    if (JSON.stringify(parsed) === JSON.stringify(headings) && outline.childNodes.length) return;
    headings = parsed;
    outline.replaceChildren();
    if (!parsed.length) outline.textContent = '添加标题后在这里定位章节。';
    const level = Math.min(...parsed.map(h => h.level));
    parsed.forEach(heading => {
      const button = document.createElement('button');
      button.type = 'button';
      button.title = button.textContent = heading.title;
      button.style.paddingInlineStart = 10 + (heading.level - level) * 12 + 'px';
      button.onclick = () => {
        write();
        if (editor) {
          editor.setCursor(heading.line, 0);
          editor.scrollIntoView({ line: heading.line, ch: 0 }, 60);
          editor.focus();
        } else {
          textarea.focus();
          const offset = source().split('\n').slice(0, heading.line).join('\n').length;
          textarea.setSelectionRange(offset ? offset + 1 : 0, offset ? offset + 1 : 0);
          textarea.scrollTop = textarea.scrollHeight * heading.line / source().split('\n').length;
        }
        if (innerWidth < 783) setOutline(false);
      };
      outline.append(button);
    });
  }

  // Interpolate between nearby section starts rather than assuming equal
  // document heights. Fall back to scroll fraction for unstructured text.
  let ignoreEditor = null, ignorePreview = null;
  const sync = fromPreview => {
    const win = frame.contentWindow;
    if (mode !== 'split' || !win?.document.querySelector('main')) return;
    const left = editor?.getScrollInfo() || { top: textarea.scrollTop, height: textarea.scrollHeight, clientHeight: textarea.clientHeight };
    const end = [left.height - left.clientHeight, win.document.documentElement.scrollHeight - win.innerHeight];
    if (end.some(v => v <= 0)) return;
    const y = fromPreview ? win.scrollY : left.top;
    const ignored = fromPreview ? ignorePreview : ignoreEditor;
    if (ignored !== null && Math.abs(ignored - y) < 2) return;
    ignoreEditor = ignorePreview = null;
    const points = [[0, 0]];
    if (editor && renderedSource === textarea.value) {
      const nodes = win.document.querySelectorAll('main > :is(h1,h2,h3,h4,h5,h6)');
      if (nodes.length === headings.length) nodes.forEach((node, i) => {
        const pair = [editor.heightAtLine(headings[i].line, 'local'), node.getBoundingClientRect().top + win.scrollY];
        if (pair.every((v, k) => v > points[points.length - 1][k] && v < end[k])) points.push(pair);
      });
    }
    points.push(end);
    const a = fromPreview ? 1 : 0, b = 1 - a;
    const i = points.findIndex(p => p[a] >= y);
    const before = points[i - 1] || points[0], after = points[i] || end;
    const next = before[b] + (after[b] - before[b]) * ((y - before[a]) / (after[a] - before[a] || 1));
    if (fromPreview) {
      ignoreEditor = next;
      if (editor) editor.scrollTo(null, next);
      else textarea.scrollTop = next;
    } else {
      ignorePreview = next;
      win.scrollTo({ top: next, behavior: 'instant' });
    }
  };
  if (editor) editor.on('scroll', () => sync(false));
  else textarea.addEventListener('scroll', () => sync(false));
  frame.addEventListener('load', () => {
    frame.contentWindow.addEventListener('scroll', () => sync(true), { passive: true });
    frame.contentDocument.addEventListener('keydown', exitFullscreen);
    sync(false);
  });

  const preview = async () => {
    if (mode === 'write' || composing) return;
    if (source() === renderedSource) {
      status.textContent = '预览已更新';
      return;
    }
    request?.abort();
    request = new AbortController();
    const current = ++revision;
    const text = source();
    const frameReady = typeof frame.contentWindow?.quietypeUpdatePreview === 'function';
    status.textContent = '正在预览…';
    try {
      const response = await fetch(settings.url, {
        method: 'POST', credentials: 'same-origin', signal: request.signal,
        body: new URLSearchParams({
          action: 'quietype_markdown_preview', post_id: settings.postId,
          quietype_markdown_nonce: settings.nonce, content: text, fragment: frameReady ? '1' : '0'
        })
      });
      const result = await response.json();
      if (current !== revision) return;
      if (!response.ok || !result.success) throw new Error(result.data?.message || '预览失败，请重试。');
      if (frameReady) frame.contentWindow.quietypeUpdatePreview(result.data.fragment);
      else frame.srcdoc = result.data.document;
      renderedSource = text;
      if (frameReady) sync(false);
      status.textContent = '预览已更新';
    } catch (error) {
      if (error.name !== 'AbortError' && current === revision) status.textContent = error.message || '预览连接失败，请重试。';
    }
  };
  const changed = () => {
    editor?.save();
    clearTimeout(timer);
    clearTimeout(statsTimer);
    ++revision;
    request?.abort();
    save.textContent = source() === initial ? '原文未改动' : '尚未保存';
    if (composing) return;
    statsTimer = setTimeout(measure, 150);
    if (mode !== 'write') timer = setTimeout(preview, 520);
  };
  if (editor) editor.on('change', changed);
  else textarea.addEventListener('input', changed);
  input.addEventListener('compositionstart', () => { composing = true; clearTimeout(timer); }, true);
  input.addEventListener('compositionend', () => { composing = false; changed(); }, true);

  function setOutline(open) {
    outline.hidden = !open;
    get('[data-md-outline]').setAttribute('aria-expanded', String(open));
    editor?.refresh();
  }
  get('[data-md-outline]').onclick = () => { measure(); setOutline(outline.hidden); };

  function setMode(next) {
    mode = next;
    root.dataset.view = mode;
    nativeEditor.hidden = mode === 'preview';
    frame.hidden = mode === 'write';
    if (frame.hidden) {
      clearTimeout(timer);
      ++revision;
      request?.abort();
      frame.contentDocument?.querySelectorAll('video').forEach(video => video.pause());
      status.textContent = '';
    }
    root.querySelectorAll('[data-md-view]').forEach(btn => btn.setAttribute('aria-pressed', String(mode === btn.dataset.mdView)));
    if (mode !== 'preview') editor?.refresh();
    if (mode === 'split') sync(false);
    preview();
  }
  const write = () => { if (mode === 'preview') setMode('write'); };
  root.querySelectorAll('[data-md-view]').forEach(button => {
    button.onclick = () => { preferences.view = button.dataset.mdView; remember(); setMode(preferences.view); };
  });
  const fullscreen = on => {
    root.classList.toggle('is-fullscreen', on);
    document.documentElement.classList.toggle('md-fullscreen-open', on);
    full.textContent = on ? '退出全屏' : '全屏';
    full.setAttribute('aria-pressed', String(on));
    editor?.refresh();
  };
  full.onclick = () => fullscreen(!root.classList.contains('is-fullscreen'));
  function exitFullscreen(e) {
    if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && root.classList.contains('is-fullscreen') &&
        !document.querySelector('dialog[open], body.modal-open') && !frame.contentDocument?.querySelector('dialog[open]')) fullscreen(false);
  }
  document.addEventListener('keydown', exitFullscreen, true);

  const setRatio = value => {
    preferences.ratio = Math.min(75, Math.max(25, Math.round(value)));
    panes.style.setProperty('--md-ratio', preferences.ratio + '%');
    divider.setAttribute('aria-valuenow', preferences.ratio);
    editor?.refresh();
  };
  setRatio(Number(preferences.ratio) || 50);
  divider.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    divider.setPointerCapture(e.pointerId);
    panes.classList.add('is-dragging');
  });
  divider.addEventListener('pointermove', e => {
    if (!divider.hasPointerCapture(e.pointerId)) return;
    const bounds = panes.getBoundingClientRect();
    setRatio((e.clientX - bounds.left) * 100 / bounds.width);
  });
  divider.addEventListener('lostpointercapture', () => {
    panes.classList.remove('is-dragging');
    remember();
  });
  divider.addEventListener('dblclick', () => { setRatio(50); remember(); });
  divider.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setRatio(preferences.ratio + (e.key === 'ArrowLeft' ? -5 : 5));
    remember();
  });
  if (editor && 'ResizeObserver' in window) new ResizeObserver(() => editor.refresh()).observe(input);
  window.quietypeMarkdownTools({ root, settings, editor, textarea, status, write, input, changed });
  measure();
  setMode(['split', 'preview'].includes(preferences.view) ? preferences.view : 'write');
  save.textContent = '原文未改动';
  let pending;
  window.jQuery(document).on('after-autosave.quietypeMarkdown', (event, data) => {
    if (pending !== source()) return;
    save.textContent = data?.success ? '已自动保存' : '自动保存未确认';
  });
  document.querySelector('#post')?.addEventListener('submit', () => editor?.save());
  // Core restores its textarea with execCommand, which cannot target a hidden
  // CodeMirror textarea. Preserve its title/excerpt/notice handling, then sync.
  document.addEventListener('click', (event) => {
    if (!editor || !event.target.closest('.restore-backup')) return;
    const backup = window.wp?.autosave?.local?.getSavedPostData();
    if (typeof backup?.content !== 'string') return;
    setTimeout(() => { editor.setValue(backup.content); editor.focus(); }, 0);
  }, true);
  // Let WordPress own autosave timing, post locks and draft/revision behavior.
  window.jQuery(document).on('heartbeat-send.quietypeMarkdown', (event, data) => {
    if (data.wp_autosave) {
      pending = source();
      save.textContent = '正在自动保存…';
      data.wp_autosave.content = pending;
      data.wp_autosave.quietype_markdown_nonce = settings.nonce;
    }
  });
})();
