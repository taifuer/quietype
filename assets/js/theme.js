(() => {
  'use strict';

  const root = document.documentElement;
  const mobile = matchMedia('(max-width: 720px)');
  const nav = document.querySelector('.site-nav');
  const navToggle = document.querySelector('.nav-toggle');
  const navBackdrop = document.querySelector('.nav-backdrop');
  const topButton = document.querySelector('.top-button');
  const bottomButton = document.querySelector('.bottom-button');
  const search = document.querySelector('.site-search');
  const searchToggles = [...document.querySelectorAll('.search-toggle')];
  const backgroundToggle = document.querySelector('.reading-background__toggle');
  const backgroundOptions = document.querySelector('.reading-background__options');
  const backgroundButtons = [...document.querySelectorAll('.reading-background__options [data-reading-bg]')];
  const readingTools = document.querySelector('.reading-tools');
  const readingNavigation = document.querySelector('.reading-tools__navigation');
  const siteFooter = document.querySelector('.site-footer');
  const backgrounds = new Set(['paper', 'warm', 'green']);

  document.querySelectorAll('.book-cover.has-cover img').forEach((cover) => {
    const revealFallback = () => cover.closest('.book-cover')?.classList.add('is-cover-missing');
    cover.addEventListener('error', revealFallback, { once: true });
    if (cover.complete && cover.naturalWidth === 0) revealFallback();
  });

  const viewCount = document.querySelector('[data-quietype-view-count]');
  const stats = viewCount?.closest('.article-meta__stats');
  const discussion = stats?.querySelector('.post-comments');
  // Use the actual line break: digit counts and system font widths vary.
  const fitStats = () => {
    if (!discussion) return;
    stats.classList.remove('is-compact');
    if (mobile.matches && discussion.offsetTop > stats.firstElementChild.offsetTop) {
      stats.classList.add('is-compact');
    }
  };
  if (discussion) {
    fitStats();
    if ('ResizeObserver' in window) new ResizeObserver(fitStats).observe(stats);
    else window.addEventListener('resize', fitStats, { passive: true });
  }
  const viewConfig = window.quietypeViewConfig;
  if (viewCount && viewConfig?.endpoint && viewConfig?.postId && viewConfig?.token) {
    const storageKey = `quietype-viewed-${viewConfig.postId}`;
    const cooldown = Math.max(0, Number(viewConfig.cooldownSeconds) || 21600) * 1000;
    let shouldIncrement = true;
    try {
      const lastViewed = Number(localStorage.getItem(storageKey) || 0);
      shouldIncrement = !lastViewed || Date.now() - lastViewed >= cooldown;
    } catch (error) {}

    fetch(viewConfig.endpoint, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cache-Control': 'no-cache'
      },
      body: new URLSearchParams({
        action: 'quietype_record_view',
        token: viewConfig.token,
        post_id: String(viewConfig.postId),
        increment: shouldIncrement ? '1' : '0'
      })
    })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('View request failed')))
      .then((payload) => {
        if (!payload?.success || !payload.data?.formatted) return;
        viewCount.textContent = payload.data.formatted;
        fitStats();
        if (shouldIncrement) {
          try { localStorage.setItem(storageKey, String(Date.now())); } catch (error) {}
        }
      })
      .catch(() => {});
  }

  const releasePointerFocus = (event) => {
    if (event.detail > 0 && event.currentTarget instanceof HTMLElement) {
      event.currentTarget.blur();
    }
  };

  const setExpanded = (button, expanded) => {
    if (button) button.setAttribute('aria-expanded', String(expanded));
  };

  const setSearchExpanded = (expanded) => searchToggles.forEach((button) => setExpanded(button, expanded));

  const setNav = (open) => {
    if (!nav || !navToggle) return;
    nav.inert = mobile.matches && !open;
    nav.classList.toggle('open', open);
    root.classList.toggle('nav-open', open);
    document.body.classList.toggle('nav-open', open);
    navBackdrop?.toggleAttribute('hidden', !open);
    navToggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    setExpanded(navToggle, open);
    if (open && search) {
      search.toggleAttribute('hidden', true);
      setSearchExpanded(false);
    }
    if (!open) {
      nav.querySelectorAll('.submenu-open').forEach((item) => item.classList.remove('submenu-open'));
      nav.querySelectorAll('.submenu-toggle').forEach((button) => {
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-label', button.getAttribute('aria-label').replace(/^收起/, '展开'));
        button.querySelector('span').textContent = '＋';
      });
    }
  };

  if (navToggle && nav) {
    setNav(false);
    mobile.addEventListener('change', () => setNav(false));
    navToggle.addEventListener('click', (event) => {
      const open = !nav.classList.contains('open');
      setNav(open);
      releasePointerFocus(event);
    });
    navBackdrop?.addEventListener('click', () => setNav(false));
    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setNav(false)));
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !nav.classList.contains('open')) return;
      setNav(false);
      navToggle.focus({ preventScroll: true });
    });
  }

  if (nav) {
    nav.querySelectorAll('.menu-item-has-children').forEach((item) => {
      const submenu = item.querySelector(':scope > .sub-menu');
      const link = item.querySelector(':scope > a');
      if (!submenu || !link) return;
      let button = item.querySelector(':scope > .submenu-toggle');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'submenu-toggle';
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-label', `展开${link.textContent.trim()}子菜单`);
        button.innerHTML = '<span aria-hidden="true">＋</span>';
        item.insertBefore(button, submenu);
      }
      button.addEventListener('click', (event) => {
        const open = !item.classList.contains('submenu-open');
        item.classList.toggle('submenu-open', open);
        button.setAttribute('aria-expanded', String(open));
        button.setAttribute('aria-label', `${open ? '收起' : '展开'}${link.textContent.trim()}子菜单`);
        button.querySelector('span').textContent = open ? '－' : '＋';
        releasePointerFocus(event);
      });
    });
  }

  if (searchToggles.length && search) {
    searchToggles.forEach((searchToggle) => searchToggle.addEventListener('click', (event) => {
      const open = search.hasAttribute('hidden');
      search.toggleAttribute('hidden', !open);
      setSearchExpanded(open);
      if (open) setNav(false);
      if (open) search.querySelector('input')?.focus();
      if (!open) releasePointerFocus(event);
    }));
  }

  const setBackground = (name) => {
    if (!backgrounds.has(name)) name = 'paper';
    root.dataset.readingBg = name;
    try { localStorage.setItem('quietype-reading-bg', name); } catch (error) {}
    backgroundButtons.forEach((button) => {
      button.classList.toggle('active', button.dataset.readingBg === name);
      button.setAttribute('aria-pressed', String(button.dataset.readingBg === name));
    });
  };

  if (backgroundToggle && backgroundOptions) {
    backgroundToggle.addEventListener('click', () => {
      const open = backgroundOptions.hasAttribute('hidden');
      backgroundOptions.toggleAttribute('hidden', !open);
      setExpanded(backgroundToggle, open);
    });
    backgroundToggle.addEventListener('click', releasePointerFocus);
    backgroundButtons.forEach((button) => {
      button.addEventListener('click', () => setBackground(button.dataset.readingBg));
      button.addEventListener('click', () => {
        backgroundOptions.toggleAttribute('hidden', true);
        setExpanded(backgroundToggle, false);
      });
      button.addEventListener('click', releasePointerFocus);
    });
  }
  setBackground(root.dataset.readingBg);

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (backgroundOptions && backgroundToggle && !target?.closest('.reading-background')) {
      backgroundOptions.toggleAttribute('hidden', true);
      setExpanded(backgroundToggle, false);
    }
    if (search && searchToggles.length && !target?.closest('.site-search, .search-toggle')) {
      search.toggleAttribute('hidden', true);
      setSearchExpanded(false);
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (backgroundOptions && !backgroundOptions.hidden) {
      backgroundOptions.hidden = true;
      setExpanded(backgroundToggle, false);
      backgroundToggle?.focus({ preventScroll: true });
    }
    if (search && !search.hidden) {
      search.hidden = true;
      setSearchExpanded(false);
      searchToggles.find((button) => button.getClientRects().length)?.focus({ preventScroll: true });
    }
  });

  const archiveTags = document.querySelector('.archive-tags');
  const tagList = archiveTags?.querySelector('.archive-tags__list');
  if (tagList && tagList.children.length > 6) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'collection-years-toggle archive-tags__toggle';
    tagList.id = 'archive-tag-list';
    toggle.setAttribute('aria-controls', tagList.id);
    const showTags = (expanded) => {
      archiveTags.classList.toggle('is-collapsed', !expanded);
      setExpanded(toggle, expanded);
      toggle.textContent = expanded ? '收起' : '展开全部';
    };
    toggle.addEventListener('click', () => showTags(archiveTags.classList.contains('is-collapsed')));
    archiveTags.querySelector('.archive-tags__heading').append(toggle);
    showTags(false);
  }

  const languageNames = {
    bash: 'Shell', shell: 'Shell', sh: 'Shell', javascript: 'JavaScript', js: 'JavaScript',
    typescript: 'TypeScript', ts: 'TypeScript', html: 'HTML', markup: 'HTML', css: 'CSS',
    php: 'PHP', python: 'Python', py: 'Python', java: 'Java', json: 'JSON', yaml: 'YAML',
    yml: 'YAML', sql: 'SQL', nginx: 'Nginx', docker: 'Dockerfile', markdown: 'Markdown', md: 'Markdown'
  };

  const resizeCodeLines = (pre) => {
    const rows = pre.querySelector('.line-numbers-rows');
    const code = pre.querySelector('code');
    if (!rows || !code) return;
    if (!pre.classList.contains('code-wrap')) {
      [...rows.children].forEach((row) => { row.style.height = ''; });
    } else if (window.Prism?.plugins?.lineNumbers?.resize) {
      window.Prism.plugins.lineNumbers.resize(pre);
    } else {
      // Editor.md bundles an older Prism without a public resize method.
      const lines = code.textContent.split(/\n(?!$)/);
      const sizer = document.createElement('span');
      sizer.className = 'line-numbers-sizer';
      sizer.setAttribute('aria-hidden', 'true');
      code.append(sizer);
      lines.forEach((line, index) => {
        sizer.textContent = line || '\u200b';
        if (rows.children[index]) rows.children[index].style.height = `${sizer.getBoundingClientRect().height}px`;
      });
      sizer.remove();
    }
  };

  const enhanceCodeBlocks = () => document.querySelectorAll('.article-content pre').forEach((pre) => {
    if (pre.matches('.mermaid, .language-mermaid') || pre.querySelector('.language-mermaid') || pre.closest('.mermaid-figure')) return;
    if (!pre.hasAttribute('tabindex')) pre.tabIndex = 0;

    let wrapper = pre.closest('.code-toolbar');
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.className = 'code-toolbar';
      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.append(pre);
    }

    const code = pre.querySelector('code');
    let actions = wrapper.querySelector('.code-actions');
    if (!actions) {
      actions = document.createElement('div');
      actions.className = 'code-actions';
      actions.setAttribute('role', 'group');
      actions.setAttribute('aria-label', '代码操作');
      wrapper.append(actions);
    }
    if (code && !wrapper.querySelector('.wrap-code')) {
      const wrap = document.createElement('button');
      wrap.type = 'button';
      wrap.className = 'wrap-code';
      wrap.textContent = '换行';
      wrap.setAttribute('aria-label', '自动换行代码');
      wrap.setAttribute('aria-pressed', 'false');
      let lastWidth = 0;
      const updateWrap = () => {
        wrap.hidden = !pre.classList.contains('code-wrap') && pre.scrollWidth <= pre.clientWidth + 1;
        if (pre.clientWidth !== lastWidth) { lastWidth = pre.clientWidth; resizeCodeLines(pre); }
      };
      wrap.addEventListener('click', (event) => {
        const enabled = pre.classList.toggle('code-wrap');
        wrap.setAttribute('aria-pressed', String(enabled));
        wrap.textContent = enabled ? '不换行' : '换行';
        resizeCodeLines(pre);
        updateWrap();
        releasePointerFocus(event);
      });
      actions.append(wrap);
      updateWrap();
      if ('ResizeObserver' in window) new ResizeObserver(updateWrap).observe(pre);
      if (document.fonts?.ready) document.fonts.ready.then(updateWrap);
      window.addEventListener('load', updateWrap, { once: true });
    }
    const languageClass = [...new Set([...(pre.classList || []), ...(code?.classList || [])])]
      .find((name) => name.startsWith('language-'));
    const prismLanguagePlugin = document.querySelector('#prism-plugin-show-language-js, script[src*="prism-show-language"]');
    if (languageClass && !prismLanguagePlugin && !wrapper.querySelector('.code-language, .toolbar-item span')) {
      const language = languageClass.replace('language-', '').toLowerCase();
      const label = document.createElement('span');
      label.className = 'code-language';
      label.textContent = languageNames[language] || language.toUpperCase();
      wrapper.classList.add('has-code-label');
      wrapper.prepend(label);
    }

    const prismCopyPlugin = document.querySelector('#prism-plugin-copy-to-clipboard-js, script[src*="prism-copy-to-clipboard"]');
    if (prismCopyPlugin || wrapper.querySelector('.copy-code, .toolbar-item button[data-copy-state], .copy-to-clipboard-button')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy-code';
    button.textContent = '复制';
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code?.textContent || pre.textContent);
        button.textContent = '已复制';
      } catch (error) {
        button.textContent = '复制失败';
      }
      window.setTimeout(() => { button.textContent = '复制'; }, 1500);
    });
    actions.append(button);
  });

  document.querySelector('.article-content')?.addEventListener('quietype:preview', enhanceCodeBlocks);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.setTimeout(enhanceCodeBlocks));
  } else {
    window.setTimeout(enhanceCodeBlocks);
  }

  document.querySelectorAll('[data-heading-permalink]').forEach((link) => {
    const defaultLabel = link.getAttribute('aria-label') || '复制章节链接';
    link.addEventListener('click', async () => {
      const sectionUrl = new URL(link.getAttribute('href'), window.location.href).href;
      try {
        await navigator.clipboard.writeText(sectionUrl);
        link.dataset.copyState = 'success';
        link.setAttribute('aria-label', '章节链接已复制');
        window.setTimeout(() => {
          delete link.dataset.copyState;
          link.setAttribute('aria-label', defaultLabel);
        }, 1500);
      } catch (error) {}
    });
  });

  const progressBars = [...document.querySelectorAll('.site-reading-progress i')];
  const articleContent = document.querySelector('.article-content');
  const articleToc = document.querySelector('.article-toc');
  const toolScrollThreshold = 24;
  let scrollAnchor = window.scrollY;
  const updateToolVisibility = (maxScroll) => {
    if (!readingTools) return;
    const y = Math.max(0, Math.min(window.scrollY, maxScroll));
    const hidden = readingTools.classList.contains('is-reading-down');
    if (!mobile.matches || y <= 96 || maxScroll - y <= 120 ||
        readingTools.matches(':focus-within') || readingTools.querySelector('[aria-expanded="true"]')) {
      scrollAnchor = y;
      readingTools.classList.remove('is-reading-down');
      return;
    }
    // Count from the last direction change, ignoring small finger movements.
    scrollAnchor = hidden ? Math.max(scrollAnchor, y) : Math.min(scrollAnchor, y);
    if (Math.abs(y - scrollAnchor) >= toolScrollThreshold) {
      readingTools.classList.toggle('is-reading-down', !hidden);
      scrollAnchor = y;
    }
  };
  const updateScrollState = () => {
    if (articleContent) {
      const bounds = articleContent.getBoundingClientRect();
      const height = Math.max(1, bounds.height - window.innerHeight * 0.56);
      const percent = Math.min(100, Math.max(0, (window.innerHeight * 0.22 - bounds.top) / height * 100));
      progressBars.forEach((progress) => { progress.style.width = `${percent}%`; });
      articleToc?.classList.toggle('is-past-article', bounds.bottom < window.innerHeight * 0.35);
    }
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    updateToolVisibility(maxScroll);
    const topThreshold = Math.min(560, Math.max(64, maxScroll * 0.35));
    if (topButton) topButton.toggleAttribute('hidden', window.scrollY < topThreshold);
    if (bottomButton) {
      const nearBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 120;
      bottomButton.toggleAttribute('hidden', nearBottom);
    }
    if (readingNavigation) {
      const showBoth = topButton && bottomButton && !topButton.hidden && !bottomButton.hidden;
      readingNavigation.classList.toggle('has-both', Boolean(showBoth));
      const hasVisibleNavigation = (topButton && !topButton.hidden) || (bottomButton && !bottomButton.hidden);
      readingNavigation.toggleAttribute('hidden', !hasVisibleNavigation);
    }
    if (readingTools && siteFooter) {
      const footerOverlap = Math.max(0, window.innerHeight - siteFooter.getBoundingClientRect().top);
      readingTools.style.setProperty('--footer-overlap', `${footerOverlap}px`);
    }
  };
  updateScrollState();
  readingTools?.addEventListener('focusin', () => {
    readingTools.classList.remove('is-reading-down');
    scrollAnchor = window.scrollY;
  });
  requestAnimationFrame(updateScrollState);
  window.addEventListener('load', updateScrollState, { once: true });
  window.addEventListener('resize', updateScrollState, { passive: true });
  window.addEventListener('scroll', updateScrollState, { passive: true });
  topButton?.addEventListener('click', (event) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    releasePointerFocus(event);
  });
  bottomButton?.addEventListener('click', (event) => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    releasePointerFocus(event);
  });

})();
