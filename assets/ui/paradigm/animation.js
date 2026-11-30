(() => {
  'use strict';
  const host = document.getElementById('paradigm-animation');
  if (!host) return;
  let visible = false;
  const update = () => host.classList.toggle('is-paused', !visible || document.hidden);
  new IntersectionObserver(entries => {visible = entries[0].isIntersecting; update();}).observe(host);
  document.addEventListener('visibilitychange', update);
  update();
})();
