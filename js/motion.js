// Interações inspiradas em Scroll Reveal, Scroll Float e Scroll Expand, do React Bits.
// Um único agendador; medidas de layout são lidas apenas quando a geometria muda.
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 800px)');
  const header = document.getElementById('site-header');
  const progressBar = document.getElementById('page-progress');
  const hero = document.getElementById('inicio');
  const expand = document.querySelector('[data-scroll-expand]');
  const frame = expand?.querySelector('.expand-frame');
  const photo = frame?.querySelector('img');
  const photoTitle = frame?.querySelector('figcaption');
  const photoIndex = frame?.querySelector('.image-index');
  const photoCaption = expand?.querySelector('.expand-caption');
  const navLinks = [...document.querySelectorAll('#primary-nav a[href^="#"]:not([data-consulting-topic])')];
  const sections = navLinks.map((link) => ({ link, element: document.querySelector(link.hash), top: 0 })).filter((item) => item.element);
  const effects = [];
  const activeEffects = new Set();
  const effectByElement = new Map();
  const clamp = (value) => Math.min(1, Math.max(0, value));
  let viewport = innerHeight;
  let pageTravel = 1;
  let expandTop = 0;
  let expandTravel = 1;
  let expandNear = !('IntersectionObserver' in window);
  let measureNeeded = true;
  let frameId = 0;
  let lastSection = null;
  let lastScrolled = null;
  let lastPageProgress = -1;
  let lastExpandProgress = -1;
  const readableText = (node) => {
    if (node.nodeType === 3) return node.nodeValue;
    if (node.nodeName === 'BR') return ' ';
    return Array.from(node.childNodes, readableText).join('');
  };

  // Preserva <em>, quebras de linha e uma cópia legível por leitores de tela.
  document.querySelectorAll('[data-scroll-float], [data-scroll-reveal]').forEach((element) => {
    const type = element.hasAttribute('data-scroll-float') ? 'float' : 'reveal';
    const spoken = document.createElement('span');
    spoken.className = 'sr-only';
    spoken.textContent = readableText(element).replace(/\s+/g, ' ').trim();
    const content = document.createElement('span');
    content.className = 'text-effect-content';
    content.setAttribute('aria-hidden', 'true');
    while (element.firstChild) content.append(element.firstChild);
    element.append(spoken, content);
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    const tokens = [];
    textNodes.forEach((node) => {
      const fragment = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).filter(Boolean).forEach((word) => {
        if (/^\s+$/.test(word)) { fragment.append(document.createTextNode(word)); return; }
        const wordSpan = document.createElement('span');
        wordSpan.className = type === 'float' ? 'float-word' : 'reveal-word';
        if (type === 'float') {
          Array.from(word).forEach((character) => {
            const characterSpan = document.createElement('span');
            characterSpan.className = 'float-char';
            characterSpan.textContent = character;
            wordSpan.append(characterSpan);
            tokens.push(characterSpan);
          });
        } else {
          wordSpan.textContent = word;
          tokens.push(wordSpan);
        }
        fragment.append(wordSpan);
      });
      node.replaceWith(fragment);
    });
    const effect = { element, tokens, type, top: 0, height: 1, progress: -1, tokenProgress: new Uint16Array(tokens.length).fill(65535) };
    effects.push(effect);
    effectByElement.set(element, effect);
    element.classList.add('scroll-text', `scroll-text--${type}`);
  });

  const schedule = () => {
    if (!frameId && !document.hidden) frameId = requestAnimationFrame(render);
  };
  const invalidate = () => { measureNeeded = true; schedule(); };
  const measure = (y) => {
    viewport = innerHeight;
    pageTravel = Math.max(1, document.documentElement.scrollHeight - viewport);
    sections.forEach((item) => { item.top = item.element.getBoundingClientRect().top + y; });
    if (expand) {
      const rect = expand.getBoundingClientRect();
      expandTop = rect.top + y;
      expandTravel = Math.max(1, (rect.height - viewport) * 0.85);
    }
    effects.forEach((effect) => {
      const rect = effect.element.getBoundingClientRect();
      effect.top = rect.top + y;
      effect.height = rect.height;
      effect.progress = -1;
      effect.tokenProgress.fill(65535);
    });
    lastExpandProgress = -1;
    measureNeeded = false;
  };

  const renderText = (effect, y) => {
    const p = reduced.matches ? 1 : clamp((y + viewport * 0.9 - effect.top) / (viewport * 0.52 + effect.height));
    if (p === effect.progress || (p > 0 && p < 1 && Math.abs(p - effect.progress) < 0.001)) return;
    effect.progress = p;
    const count = Math.max(1, effect.tokens.length - 1);
    const stagger = effect.type === 'float' ? 0.35 : 0.45;
    const maxBlur = compact.matches ? 2.5 : 4;
    effect.tokens.forEach((token, index) => {
      const local = clamp((p - index / count * stagger) / (1 - stagger));
      const eased = 1 - Math.pow(1 - local, 3);
      // Tokens já estabilizados não precisam receber os mesmos estilos a cada quadro.
      // Um valor distinto no fim garante a remoção completa do filtro de blur.
      const tokenKey = local === 1 ? 65534 : Math.round(eased * 10000);
      if (effect.tokenProgress[index] === tokenKey) return;
      effect.tokenProgress[index] = tokenKey;
      if (effect.type === 'float') {
        token.style.transform = eased === 1 ? 'none' : `translateY(${((1 - eased) * 105).toFixed(2)}%) scale(${(0.82 + eased * 0.18).toFixed(3)},${(1.35 - eased * 0.35).toFixed(3)})`;
        token.style.opacity = String((0.1 + eased * 0.9).toFixed(3));
      } else {
        token.style.opacity = String((0.13 + eased * 0.87).toFixed(3));
        token.style.filter = eased === 1 ? 'none' : `blur(${((1 - eased) * maxBlur).toFixed(2)}px)`;
      }
    });
    if (effect.type === 'reveal') effect.element.style.transform = p === 1 ? 'none' : `rotate(${((1 - p) * 1.5).toFixed(3)}deg)`;
  };

  const renderExpand = (y) => {
    if (!frame || !photo || reduced.matches) return;
    const p = clamp((y - expandTop) / expandTravel);
    if (p === lastExpandProgress || (p > 0 && p < 1 && Math.abs(p - lastExpandProgress) < 0.0005)) return;
    lastExpandProgress = p;
    const remaining = 1 - p * p * (3 - 2 * p);
    const blockInset = (compact.matches ? 17.5 : 16) * remaining;
    const inlineInset = (compact.matches ? 6 : 12) * remaining;
    const radius = (compact.matches ? 24 : 36) * remaining;
    const shift = blockInset / 100 * viewport;
    // A altura do quadro fica fixa; a expansão não recalcula o layout.
    frame.style.clipPath = `inset(${blockInset.toFixed(3)}% ${inlineInset.toFixed(3)}% round ${radius.toFixed(2)}px)`;
    photo.style.transform = p === 1 ? 'none' : `scale(${(1 + 0.15 * remaining).toFixed(4)})`;
    if (photoTitle) photoTitle.style.transform = `translateY(${-shift.toFixed(2)}px)`;
    if (photoIndex) photoIndex.style.transform = `translateY(${shift.toFixed(2)}px)`;
    if (photoCaption) photoCaption.style.opacity = String(1 - clamp(p * 3));
  };

  function render() {
    frameId = 0;
    if (document.hidden) return;
    const y = scrollY;
    // As leituras de geometria terminam antes das alterações de estilo.
    if (measureNeeded) measure(y);
    const scrolled = y > 36;
    if (scrolled !== lastScrolled) { header?.classList.toggle('scrolled', scrolled); lastScrolled = scrolled; }
    const pageProgress = Math.round(clamp(y / pageTravel) * 10000) / 10000;
    if (pageProgress !== lastPageProgress) {
      if (progressBar) progressBar.style.transform = `scaleX(${pageProgress})`;
      lastPageProgress = pageProgress;
    }
    let activeSection = -1;
    sections.forEach((item, index) => { if (item.top <= y + viewport * 0.45) activeSection = index; });
    if (activeSection !== lastSection) {
      sections.forEach((item, index) => {
        if (index === activeSection) item.link.setAttribute('aria-current', 'location');
        else item.link.removeAttribute('aria-current');
      });
      lastSection = activeSection;
    }
    if (expandNear) renderExpand(y);
    activeEffects.forEach((effect) => renderText(effect, y));
  }

  if ('IntersectionObserver' in window) {
    const viewportObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target === expand) {
          expandNear = entry.isIntersecting;
          expand.classList.toggle('is-active', entry.isIntersecting && !reduced.matches);
        } else if (entry.target === hero) {
          hero.classList.toggle('is-offscreen', !entry.isIntersecting);
        } else {
          const effect = effectByElement.get(entry.target);
          if (!effect) return;
          if (entry.isIntersecting) activeEffects.add(effect);
          else activeEffects.delete(effect);
        }
      });
      schedule();
    }, { rootMargin: '20% 0px', threshold: 0 });
    effects.forEach((effect) => viewportObserver.observe(effect.element));
    if (expand) viewportObserver.observe(expand);
    if (hero) viewportObserver.observe(hero);
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        if (!reduced.matches) {
          entry.target.classList.add('is-visible');
          entry.target.addEventListener('animationend', () => entry.target.classList.remove('is-visible'), { once: true });
        }
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));
  } else effects.forEach((effect) => activeEffects.add(effect));

  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', invalidate, { passive: true });
  addEventListener('load', invalidate, { once: true });
  addEventListener('pageshow', invalidate);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && frameId) { cancelAnimationFrame(frameId); frameId = 0; }
    else invalidate();
  });
  document.addEventListener('toggle', invalidate, true);
  document.fonts?.ready.then(invalidate);
  document.fonts?.addEventListener('loadingdone', invalidate);
  if ('ResizeObserver' in window) new ResizeObserver(invalidate).observe(document.body);
  reduced.addEventListener('change', () => {
    [frame, photo, photoTitle, photoIndex, photoCaption].forEach((element) => {
      element?.style.removeProperty('transform');
      element?.style.removeProperty('clip-path');
      element?.style.removeProperty('opacity');
    });
    if (reduced.matches) expand?.classList.remove('is-active');
    effects.forEach((effect) => { effect.progress = -1; });
    invalidate();
  });
  invalidate();
})();
