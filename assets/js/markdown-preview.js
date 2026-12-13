/* Inside the sandbox: preserve unchanged rendered blocks, including playing media. */
(() => {
  'use strict';
  const article = document.querySelector('.article-content');
  const base = document.currentScript.src;
  const assets = new Map();
  const load = (path, type) => {
    if (assets.has(path)) return assets.get(path);
    const task = new Promise((resolve, reject) => {
      const node = document.createElement(type === 'css' ? 'link' : 'script');
      if (type === 'css') {
        node.rel = 'stylesheet';
        node.href = new URL(path, base);
      } else {
        if (type) node.type = type;
        node.src = new URL(path, base);
      }
      node.onload = resolve;
      node.onerror = () => { assets.delete(path); node.remove(); reject(new Error(path)); };
      document.head.append(node);
    });
    assets.set(path, task);
    return task;
  };
  const render = async () => {
    const needs = [];
    if (article.querySelector('pre code[class*="language-"]')) {
      needs.push(load('../vendor/prism/prism.js').then(() => Promise.all([
        load('../vendor/prism/plugins/autoloader/prism-autoloader.min.js'),
        load('../vendor/prism/plugins/line-numbers/prism-line-numbers.min.js')
      ])));
    }
    if (article.querySelector('.quietype-math')) {
      needs.push(load('../vendor/katex/katex.min.css', 'css'), load('../vendor/katex/katex.min.js'));
    }
    if (document.body.dataset.mermaid === '1' && article.querySelector('pre.mermaid')) {
      needs.push(load('mermaid.js', 'module'));
    }
    await Promise.allSettled(needs);
    article.dispatchEvent(new Event('quietype:preview'));
  };

  // Renderers replace nodes (e.g. pre → figure). Boundaries keep those DOM
  // changes separate from the server markup used for the next comparison.
  const key = node => node.outerHTML ?? node.nodeType + ':' + node.textContent;
  function mark(node) {
    const start = document.createComment('start');
    const end = document.createComment('end');
    node.before(start);
    node.after(end);
    return { start, end, key: key(node) };
  }
  let blocks = Array.from(article.childNodes).map(mark);
  window.quietypeUpdatePreview = html => {
    const template = document.createElement('template');
    template.innerHTML = html;
    const positions = new Map();
    blocks.forEach((block, index) => {
      if (!positions.has(block.key)) positions.set(block.key, []);
      positions.get(block.key).push(index);
    });
    const result = [];
    let cursor = 0;
    const removeUntil = limit => {
      while (cursor < limit) {
        const { start, end } = blocks[cursor++];
        const range = document.createRange();
        range.setStartBefore(start);
        range.setEndAfter(end);
        range.deleteContents();
      }
    };
    for (const node of Array.from(template.content.childNodes)) {
      // A new blank line must not skip an unchanged media block.
      const matches = node.nodeType === 3 && !node.textContent.trim() ? null : positions.get(key(node));
      while (matches?.length && matches[0] < cursor) matches.shift();
      if (matches?.length) {
        removeUntil(matches.shift());
        result.push(blocks[cursor++]);
      } else {
        article.insertBefore(node, blocks[cursor]?.start ?? null);
        result.push(mark(node));
      }
    }
    removeUntil(blocks.length);
    blocks = result;
    render();
  };
  document.addEventListener('DOMContentLoaded', render, { once: true });
})();
