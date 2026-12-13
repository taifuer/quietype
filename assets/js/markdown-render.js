/* Local renderers for saved Markdown HTML, independent of the editing plugin. */
(() => {
  'use strict';
  const article = document.querySelector('.article-content');
  if (!article) return;
  const preview = document.body.classList.contains('quietype-markdown-preview');
  const base = document.currentScript.src;
  const highlighted = new WeakSet();
  // Keep ordinary formulas inline. Only unbreakable runs (e.g. a wide
  // fraction) need their own scroll area on a narrow screen.
  function fitMath() {
    const math = [...article.querySelectorAll('.quietype-math[data-display="false"]')];
    math.forEach(node => node.classList.remove('math-scroll'));
    const wide = math.filter(node => {
      const width = node.parentElement.clientWidth || article.clientWidth;
      return width && [...node.getClientRects()].some(rect => rect.width > width + 1);
    });
    math.forEach(node => node.removeAttribute('tabindex'));
    wide.forEach(node => {
      node.classList.add('math-scroll');
      node.tabIndex = 0;
    });
  }
  let lastWidth;
  if ('ResizeObserver' in window) new ResizeObserver(([entry]) => {
    if (lastWidth === entry.contentRect.width) return;
    lastWidth = entry.contentRect.width;
    if (window.katex) fitMath();
  }).observe(article);
  function render() {
    // A math-only preview has a Prism.manual configuration stub, not the library.
    if (window.Prism && typeof Prism.highlightElement === 'function') {
      if (Prism.plugins?.autoloader) {
        Prism.plugins.autoloader.languages_path = new URL('../vendor/prism/components/', base).href;
      }
      article.querySelectorAll('pre > code[class*="language-"]').forEach((code) => {
        if (code.matches('.language-mermaid, .language-math, .language-latex, .language-katex')) return;
        if (highlighted.has(code)) return;
        highlighted.add(code);
        code.parentElement.classList.add('line-numbers');
        Prism.highlightElement(code);
      });
    }
    if (window.katex) {
      const options = { throwOnError: false, trust: false, strict: 'ignore', maxExpand: 1000, maxSize: 20 };
      article.querySelectorAll('.quietype-math, .katex.math').forEach((node) => {
        if (node.querySelector('.katex-html')) return;
        katex.render(node.textContent, node, {
          ...options,
          displayMode: node.dataset.display === 'true' || node.classList.contains('multi-line')
        });
      });
      fitMath();
      document.fonts?.ready.then(fitMath);
    }
  }
  render();
  if (preview) article.addEventListener('quietype:preview', render);
  if (preview) article.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (link && !link.getAttribute('href')?.startsWith('#')) event.preventDefault();
  });
})();
