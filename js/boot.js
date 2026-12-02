// Executado antes do conteúdo para evitar a restauração da rolagem no F5.
(() => {
  const root = document.documentElement;
  root.classList.add('js', 'is-preloading');
  const navigation = performance.getEntriesByType?.('navigation')[0];
  const reload = navigation?.type === 'reload' || (!navigation && performance.navigation?.type === 1);
  if (!reload) return;
  root.classList.add('is-reloading');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  try {
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  } catch {
    // A posição ainda é reiniciada em navegadores que restringem history em file://.
  }
  const resetPosition = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  resetPosition();
  window.addEventListener('pageshow', () => {
    resetPosition();
    requestAnimationFrame(resetPosition);
  }, { once: true });
})();
