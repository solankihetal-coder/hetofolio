/* v96: pointer-following tilt, without intercepting existing clicks or scrolling. */
(() => {
  'use strict';
  const stage = document.querySelector('.hero-visual.looking-portrait');
  const frame = stage?.querySelector(':scope > .hero-frame');
  if (!frame || stage.hasAttribute('data-magnetic-ready')) return;
  const eligible = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const props = ['--mag-x', '--mag-y', '--mag-rx', '--mag-ry', '--mag-sx', '--mag-sy', '--mag-blur'];
  let pending = 0;
  let point = null;
  const clamp = n => Math.max(-1, Math.min(1, n));
  function reset() {
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    point = null;
    stage.removeAttribute('data-magnetic-active');
    props.forEach(prop => frame.style.removeProperty(prop));
  }
  function sync() {
    reset();
    stage.toggleAttribute('data-magnetic-ready', eligible.matches);
  }
  function render() {
    pending = 0;
    if (!eligible.matches || !point) return;
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = clamp((point.x - r.left - r.width / 2) / (r.width / 2));
    const y = clamp((point.y - r.top - r.height / 2) / (r.height / 2));
    const values = [`${(x * 13).toFixed(2)}px`, `${(y * 10).toFixed(2)}px`, `${(-y * 10).toFixed(2)}deg`, `${(x * 12).toFixed(2)}deg`, `${(8 - x * 10).toFixed(2)}px`, `${(13 - y * 7).toFixed(2)}px`, '24px'];
    props.forEach((prop, i) => frame.style.setProperty(prop, values[i]));
    stage.setAttribute('data-magnetic-active', '');
  }
  stage.addEventListener('pointermove', e => {
    if (!eligible.matches || e.pointerType === 'touch' || e.buttons) return;
    point = { x: e.clientX, y: e.clientY };
    if (!pending) pending = requestAnimationFrame(render);
  }, { passive: true });
  stage.addEventListener('pointerleave', reset);
  stage.addEventListener('pointercancel', reset);
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  if (eligible.addEventListener) eligible.addEventListener('change', sync);
  else eligible.addListener(sync);
  sync();
})();
