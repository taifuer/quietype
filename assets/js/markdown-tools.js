/* Editor-only commands. The WordPress form still owns saving and revisions. */
window.quietypeMarkdownTools = ({ root, settings, editor, textarea, status, write, input, changed }) => {
  const commands = [
    [
      ['heading', '标题', 'M4 5v14M4 12h10M14 5v14M18 13l2-1v7'],
      ['bold', '加粗', 'M6 4h7a4 4 0 0 1 0 8H6zm0 8h8a4 4 0 0 1 0 8H6z', 'B'],
      ['italic', '斜体', 'M10 4h8M6 20h8M14 4l-4 16', 'I'],
      ['strike', '删除线', 'M17 7c-1-5-12-4-10 1l1 1m8 6c4 6-9 7-10 2M3 12h18'],
      ['inline', '行内代码', 'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16']
    ],
    [
      ['quote', '引用', 'M10 7H4v6h6v-1c0 4-2 5-5 6M20 7h-6v6h6v-1c0 4-2 5-5 6'],
      ['list', '无序列表', 'M3 6h1M3 12h1M3 18h1M8 6h13M8 12h13M8 18h13'],
      ['ordered', '有序列表', 'M2 5l2-1v5M2 14q3-2 3 1l-3 4h3M9 6h12M9 12h12M9 18h12'],
      ['rule', '分隔线', 'M3 12h18']
    ],
    [
      ['link', '链接', 'M10 13a5 5 0 0 1 0-7l2-2a5 5 0 0 1 7 7l-2 2M14 11a5 5 0 0 1 0 7l-2 2a5 5 0 0 1-7-7l2-2', 'K'],
      ['image', '图片', 'M3 4h18v16H3zM4 17l5-5 4 4 3-3 5 5M15 8a1 1 0 1 0 .1 0'],
      ['video', '视频', 'M3 5h18v14H3zM10 9l5 3-5 3z'],
      ['table', '表格', 'M3 4h18v16H3zM3 9h18M3 14h18M12 9v11']
    ],
    [
      ['code', '代码块', 'M2 4h20v16H2zM6 9l3 3-3 3m6 0h5'],
      ['math', '公式', 'M18 7V4H6l8 8-8 8h12v-3'],
      ['mermaid', 'Mermaid 图表', 'M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4M6 16v-4h12v4']
    ],
    [
      ['undo', '撤销', 'M9 4L3 10l6 6M3 10h11a6 6 0 0 1 6 6v3', 'Z'],
      ['redo', '重做', 'M15 4l6 6-6 6m6-6H10a6 6 0 0 0-6 6v3', 'Shift+Z'],
      ['help', '快捷键', 'M2 5h20v14H2zM6 9h.2M10 9h.2M14 9h.2M18 9h.2M8 15h8']
    ]
  ];
  const toolbar = root.querySelector('.quietype-markdown-editor__toolbar');
  const shortcut = key => (navigator.platform.includes('Mac') ? '⌘' : 'Ctrl+') + key;
  commands.forEach(group => {
    const section = document.createElement('div');
    group.forEach(([id, label, path, key]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.mdCommand = id;
      button.setAttribute('aria-label', label);
      button.title = key ? label + ' · ' + shortcut(key) : label;
      button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
      section.append(button);
    });
    toolbar.append(section);
  });
  const selection = () => editor ? editor.getSelection() : textarea.value.slice(textarea.selectionStart, textarea.selectionEnd);
  const insert = (text) => {
    write();
    if (editor) {
      editor.replaceSelection(text, 'end', '+quietype');
      editor.focus();
    } else {
      textarea.focus();
      if (!document.execCommand('insertText', false, text)) {
        textarea.setRangeText(text, textarea.selectionStart, textarea.selectionEnd, 'end');
        changed();
      }
    }
  };

  const dialog = document.createElement('dialog');
  dialog.className = 'md-prompt';
  dialog.setAttribute('aria-labelledby', 'md-dialog-title');
  document.body.append(dialog);
  const escapeLabel = value => value.replace(/([\\[\]*_`])/g, '\\$1');
  const target = url => url.replace(/\(/g, '%28').replace(/\)/g, '%29');
  const prompt = (kind, picture) => {
    const video = kind === 'video';
    const selected = selection();
    const language = kind === 'code';
    const label = commands.flat().find(c => c[0] === kind)[1];
    const field = (name, title, attrs = '', library = false) => `
      <div><label for="md-${name}">${title}</label><div class="md-input">
        <input id="md-${name}" name="${name}" autocomplete="off" ${attrs.startsWith('type=') ? '' : 'type="text"'} ${attrs}>
        ${library && settings.uploadNonce ? '<button type="button" data-library="' + name + '">媒体库</button>' : ''}
      </div></div>`;
    const url = 'type="url" placeholder="https://example.com/…" pattern="https?://.+"';
    let content = field('src', label + '地址', url + ' required', kind !== 'link');
    if (language) {
      content = field('lang', '代码语言', 'list="md-languages" placeholder="输入或选择语言" pattern="[a-zA-Z0-9_+#.\\-]+"') +
        '<datalist id="md-languages">' + 'text bash shell python c cpp java javascript typescript json yaml php go rust sql css html markdown docker nginx diff toml xml kotlin swift'.split(' ').map(lang => '<option value="' + lang + '">').join('') + '</datalist>';
    } else if (kind === 'link') {
      content += field('text', '链接文字');
    } else {
      content += field('text', video ? '视频标题（可选）' : '替代文字（可选）');
      if (video) {
        content += field('poster', '封面地址（可选）', url, true);
        content += '<div class="md-dimensions">' + field('width', '宽度', 'type="number" min="1" placeholder="自动"') +
          field('height', '高度', 'type="number" min="1" placeholder="自动"') +
          field('duration', '时长', 'placeholder="分:秒" pattern="(?:[0-9]{1,3}:)?[0-5]?[0-9]:[0-5][0-9]"') + '</div>';
      }
      content += field('caption', '题注（可选）');
    }
    if (kind === 'help') {
      content = '<dl>' + commands.flat().filter(c => c[3]).map(([, name, , key]) => `<dt>${name}</dt><dd><kbd>${shortcut(key)}</kbd></dd>`).join('') + '<dt>自动保存</dt><dd><kbd>' + shortcut('S') + '</kbd></dd><dt>退出全屏</dt><dd><kbd>Esc</kbd></dd></dl>';
    }
    dialog.innerHTML = `<form>
      <h2 id="md-dialog-title">${kind === 'help' ? label : '插入' + label}</h2>${content}
      <footer><button type="button" data-cancel>${kind === 'help' ? '关闭' : '取消'}</button>
      ${kind === 'help' ? '' : '<button type="submit">插入</button>'}</footer></form>`;
    const form = dialog.querySelector('form');
    const fields = form.elements;
    const populate = (file, key) => {
      fields[key].value = file.url;
      if (key !== 'src') return;
      if (!fields.text.value) fields.text.value = file.alt || file.title || '';
      if (video) {
        fields.width.value = file.width || '';
        fields.height.value = file.height || '';
        fields.duration.value = file.fileLength || '';
      }
    };
    if (picture) populate(picture, 'src');
    else if (fields.src) {
      if (/^https?:\/\/\S+$/.test(selected.trim())) fields.src.value = selected.trim();
      else fields.text.value = selected;
    }
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    dialog.querySelectorAll('[data-library]').forEach(button => {
      button.onclick = () => {
        const key = button.dataset.library;
        const media = wp.media({ title: '选择媒体', library: { type: key === 'src' && video ? 'video' : 'image' }, multiple: false, button: { text: '使用此文件' } });
        dialog.close();
        media.on('select', () => populate(media.state().get('selection').first().toJSON(), key));
        media.on('close', () => setTimeout(() => { if (!dialog.open) dialog.showModal(); }, 0));
        media.open();
      };
    });
    form.oninput = () => Array.from(fields).forEach(el => el.setCustomValidity(''));
    const reject = (field, message) => {
      field.setCustomValidity(message);
      field.reportValidity();
    };
    form.onsubmit = event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      for (const key of ['src', 'poster']) {
        if (data[key] && /[\s"'<>\\]/.test(data[key])) return reject(fields[key], '请填写有效的 HTTP 或 HTTPS 地址。');
      }
      let result;
      if (language) result = fence(selected, data.lang || 'text');
      else if (kind === 'link') result = `[${escapeLabel(data.text || data.src)}](${target(data.src)})`;
      else {
        if (video) {
          if (!/\.(mp4|m4v|webm|ogv)$/i.test(new URL(data.src).pathname)) return reject(fields.src, '请输入 MP4、M4V、WebM 或 OGV 文件地址。');
          if (!!data.width !== !!data.height) return reject(data.width ? fields.height : fields.width, '宽度和高度需要同时填写或留空。');
          const attrs = { src: data.src, poster: data.poster, title: data.text, width: data.width, height: data.height, duration: data.duration };
          result = '[video' + Object.entries(attrs).filter(([, value]) => value).map(([key, value]) =>
            ` ${key}="${value.replace(/"/g, '”').replace(/\]/g, key === 'title' ? '］' : '%5D')}"`).join('') + ']';
        } else result = `![${escapeLabel(data.text)}](${target(data.src)})`;
        if (data.caption.trim()) result += '\n[!CAPTION] ' + data.caption.trim();
        result = '\n\n' + result + '\n\n';
      }
      dialog.close();
      insert(result);
    };
    dialog.showModal();
  };

  const fence = (text, lang) => {
    const marker = '`'.repeat(Math.max(3, ...(text.match(/`+/g) || []).map(s => s.length + 1)));
    return `\n\n${marker}${lang}\n${text || '代码'}\n${marker}\n\n`;
  };
  const apply = kind => {
    if (['image', 'video', 'link', 'code', 'help'].includes(kind)) return prompt(kind);
    if (kind === 'undo' || kind === 'redo') {
      write();
      if (editor) { editor[kind](); editor.focus(); }
      else { textarea.focus(); document.execCommand(kind); }
      return;
    }
    const text = selection();
    const markers = { bold: '**', italic: '*', strike: '~~', inline: '`' };
    if (markers[kind]) return insert(markers[kind] + (text || '文字') + markers[kind]);
    if (['quote', 'list', 'ordered'].includes(kind)) {
      const lines = (text || (kind === 'quote' ? '引用内容' : '列表项')).split('\n');
      return insert('\n' + lines.map((line, i) => (kind === 'quote' ? '> ' : kind === 'list' ? '- ' : `${i + 1}. `) + line).join('\n') + '\n');
    }
    insert({
      heading: '\n## ' + (text || '标题') + '\n',
      table: '\n\n| 标题 | 标题 |\n| --- | --- |\n| 内容 | 内容 |\n\n',
      rule: '\n\n---\n\n',
      math: '\n\n$$\n' + (text || 'E = mc^2') + '\n$$\n\n',
      mermaid: fence(text || 'flowchart LR\n  A[开始] --> B[结束]', 'mermaid')
    }[kind]);
  };
  toolbar.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) apply(button.dataset.mdCommand);
  });
  input.addEventListener('keydown', event => {
    if (event.isComposing || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    if (editor && event.key.toLowerCase() === 's' && window.wp?.autosave?.server) {
      event.preventDefault();
      event.stopPropagation();
      editor.save();
      wp.autosave.server.triggerSave();
      return;
    }
    const command = { b: 'bold', i: 'italic', k: 'link' }[event.key.toLowerCase()];
    if (!command) return;
    event.preventDefault();
    event.stopPropagation();
    apply(command);
  }, true);

  // WordPress checks the media nonce, upload capability and permitted file types.
  if (settings.uploadNonce) input.addEventListener('paste', async event => {
    const file = [...(event.clipboardData?.files || [])].find(f => f.type.startsWith('image/'));
    if (!file) return;
    event.preventDefault();
    event.stopPropagation();
    if (dialog.open || root.hasAttribute('data-uploading')) return;
    root.dataset.uploading = 'true';
    status.textContent = '正在上传图片到媒体库…';
    const body = new FormData();
    body.append('action', 'upload-attachment');
    body.append('post_id', settings.postId);
    body.append('_wpnonce', settings.uploadNonce);
    body.append('async-upload', file, file.name || 'screenshot.png');
    try {
      const result = await (await fetch(settings.url, { method: 'POST', body })).json();
      if (!result.success) throw new Error(result.data?.message || '图片上传失败，请重试。');
      status.textContent = '图片已上传到媒体库。';
      if (!dialog.open) prompt('image', result.data);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      delete root.dataset.uploading;
    }
  }, true);
};
