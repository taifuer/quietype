/* Enhance article media only after a usable native player is in the DOM. */
(() => {
  'use strict';
  const article = document.querySelector('.article-content');
  if (!article) return;
  const ready = new WeakSet();
  const make = (tag, name, text = '') => {
    const node = document.createElement(tag);
    node.className = name;
    node.textContent = text;
    if (tag === 'button') node.type = 'button';
    return node;
  };

  function player(video) {
    const box = make('span', 'article-player');
    const play = make('button', 'article-play');
    const title = video.getAttribute('aria-label');
    const icon = make('span', 'article-play__icon');
    icon.setAttribute('aria-hidden', 'true');
    play.append(icon);
    play.setAttribute('aria-label', title && title !== '视频播放' ? '播放：' + title : '播放视频');
    if (!video.poster && title && title !== '视频播放') play.append(make('span', 'article-play__title', title));
    if (video.dataset.duration) play.append(make('span', 'article-play__time', video.dataset.duration));
    const failure = make('span', 'article-media-error', '视频未能播放');
    failure.setAttribute('role', 'status');
    const retry = make('button', '', '重试');
    failure.append(retry);
    const file = video.querySelector('source')?.src;
    if (file && /^https?:\/\//i.test(file)) {
      const open = make('a', '', '打开原视频');
      open.href = file;
      open.target = '_blank';
      open.rel = 'noopener noreferrer';
      failure.append(open);
    }
    failure.hidden = true;
    video.before(box);
    box.append(video, play, failure);

    let monitor;
    const fail = () => {
      clearInterval(monitor);
      if (!video.isConnected) return;
      video.pause();
      box.removeAttribute('aria-busy');
      video.controls = false;
      play.hidden = true;
      failure.hidden = false;
    };
    const start = () => {
      if (box.hasAttribute('aria-busy')) return;
      box.setAttribute('aria-busy', 'true');
      if (!failure.hidden) {
        failure.hidden = true;
        play.hidden = false;
        video.load();
      }
      // Chromium may leave play() pending when every <source> failed.
      const started = Date.now();
      monitor = setInterval(() => {
        if (!video.isConnected) clearInterval(monitor);
        else if (video.networkState === video.NETWORK_NO_SOURCE || Date.now() - started > 20000) fail();
      }, 300);
      video.play().catch(error => {
        if (error.name === 'AbortError') {
          clearInterval(monitor);
          box.removeAttribute('aria-busy');
          return;
        }
        fail();
      });
    };
    video.addEventListener('playing', () => {
      clearInterval(monitor);
      box.removeAttribute('aria-busy');
      video.controls = true;
      if (play === document.activeElement) video.focus({ preventScroll: true });
      play.hidden = failure.hidden = true;
    });
    video.addEventListener('error', fail);
    // Some browsers only signal an error on the last <source>.
    const sources = video.querySelectorAll('source');
    sources[sources.length - 1]?.addEventListener('error', fail);
    play.addEventListener('click', start);
    retry.addEventListener('click', start);
    video.controls = false;
  }

  function imageRetry(img) {
    const anchor = img.closest('a, picture')?.closest('a') || img.closest('picture') || img;
    let retry;
    const failed = () => {
      if (!img.isConnected || !img.getAttribute('src') || retry?.isConnected) return;
      retry = make('button', 'article-image-retry', '图片加载失败 · 重试');
      retry.addEventListener('click', () => {
        retry.remove();
        // Keep signed URLs and responsive candidates intact.
        img.loading = 'eager';
        img.src = img.getAttribute('src');
      });
      anchor.after(retry);
    };
    img.addEventListener('error', failed);
    img.addEventListener('load', () => retry?.remove());
    if (img.complete && !img.naturalWidth) failed();
  }

  function tableEdges(table) {
    const update = () => {
      const width = table.scrollWidth - table.clientWidth;
      table.tabIndex = width > 1 ? 0 : -1;
      table.setAttribute('aria-label', width > 1 ? '数据表格，可横向滚动' : '数据表格');
      table.classList.toggle('can-scroll-left', table.scrollLeft > 1);
      table.classList.toggle('can-scroll-right', width - table.scrollLeft > 1);
    };
    table.addEventListener('scroll', update, { passive: true });
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(update);
      observer.observe(table);
      if (table.firstElementChild) observer.observe(table.firstElementChild);
    }
    update();
  }

  const enhance = () => {
    article.querySelectorAll('video.quietype-video, img:not(.emoji):not(.avatar), .article-table').forEach(el => {
      if (ready.has(el)) return;
      ready.add(el);
      if (el.matches('video')) player(el);
      else if (el.matches('img')) imageRetry(el);
      else tableEdges(el);
    });
  };
  enhance();
  article.addEventListener('quietype:preview', enhance);
})();
