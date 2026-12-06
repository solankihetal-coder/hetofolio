/* Configure with your Supabase project URL and public publishable (or legacy anon) key. Never use service_role or secret keys. */
(() => {
  'use strict';
  const PROJECT_URL = 'https://brimdbsdxteqzdxtrjzs.supabase.co';
  const PUBLIC_KEY = 'sb_publishable_KONzuhMMGNaII2qsp_WCbg_YcpI03k5';
  const root = document.getElementById('portfolio-reactions');
  if (!root) return;
  const buttons = [...root.querySelectorAll('[data-reaction]')];
  // Visual-only replacement: keep the original reaction identifiers and handlers.
  const iconNames = { love: 'love', fire: 'fire', 'heart-eyes': 'wow',
    clap: 'applause', 'mind-blown': 'curious', sparkles: 'spark' };
  const iconBase = new URL('../assets/icons/reactions/', document.currentScript.src);
  buttons.forEach(button => {
    const name = iconNames[button.dataset.reaction];
    const slot = button.querySelector('span');
    if (!name || !slot) return;
    const fallback = slot.textContent;
    const image = document.createElement('img');
    image.className = 'reaction-doodle';
    image.alt = '';
    image.draggable = false;
    image.src = new URL(`reaction-${name}.svg`, iconBase).href;
    image.addEventListener('error', () => { slot.textContent = fallback; }, {once:true});
    slot.replaceChildren(image);
  });
  const status = root.querySelector('.reaction-status');
  const privacy = root.querySelector('.reaction-privacy');
  const key = 'hetofolio-reaction-v1';
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(PROJECT_URL) && !!PUBLIC_KEY && !PUBLIC_KEY.startsWith('sb_secret_');
  const valid = new Set(buttons.map(b => b.dataset.reaction));
  let state = {};
  try { state = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (_) {}
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(state.id || '')) {
    state = { id: crypto.randomUUID ? crypto.randomUUID() : ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g,c=>(Number(c)^crypto.getRandomValues(new Uint8Array(1))[0]&15>>Number(c)/4).toString(16)) };
  }
  let selected = valid.has(state.reaction) && state.remote === configured ? state.reaction : '';
  let busy = false;
  const messages = {
    love: 'Love received. My pixels are blushing.',
    fire: 'Okayyy, this portfolio is officially on fire.',
    'heart-eyes': 'Not gonna lie, my ego needed that.',
    clap: 'Applause accepted with full gratitude.',
    'mind-blown': 'Plot twist: the pixels did their job.',
    sparkles: 'The little details feel seen.'
  };
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const particles = new Set();
  function burst(button) {
    if (motion.matches || typeof button.animate !== 'function') return;
    particles.forEach(el => el.remove()); particles.clear();
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    const mobile = window.innerWidth < 600;
    const count = mobile ? 16 : 24;
    for (let i = 0; i < count; i++) {
      const el = document.createElement('span');
      el.className = 'portfolio-reaction-particle';
      el.setAttribute('aria-hidden', 'true');
      // Use the same artwork in the existing celebratory animation.
      const icon = button.querySelector('span');
      if (icon) el.replaceChildren(...Array.from(icon.childNodes, node => node.cloneNode(true)));
      el.style.left = `${x}px`; el.style.top = `${y}px`;
      el.style.fontSize = `${18 + Math.random() * 23}px`;
      document.body.append(el); particles.add(el);
      const a = i / count * Math.PI * 2 + (Math.random() - .5) * .35;
      const r = (mobile ? 85 : 155) + Math.random() * (mobile ? 135 : 260);
      const dx = Math.max(14 - x, Math.min(window.innerWidth - 14 - x, Math.cos(a) * r));
      const dy = Math.max(14 - y, Math.min(window.innerHeight - 14 - y, Math.sin(a) * r - 50));
      const spin = (Math.random() - .5) * 100;
      const duration = 850 + Math.random() * 500;
      const animation = el.animate([
        {transform:'translate(-50%,-50%) scale(.25)',opacity:0},
        {transform:`translate(calc(-50% + ${dx*.7}px),calc(-50% + ${dy*.7}px)) rotate(${spin*.7}deg) scale(1.15)`,opacity:1,offset:.3},
        {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) rotate(${spin}deg) scale(.7)`,opacity:0}
      ],{duration,easing:'cubic-bezier(.16,1,.3,1)'});
      const clean = () => {el.remove(); particles.delete(el);};
      animation.onfinish = clean; animation.oncancel = clean;
      setTimeout(clean,duration+100);
    }
  }
  function showMessage() {
    status.textContent = messages[selected] || 'Your verdict goes here.';
    status.classList.toggle('has-reaction', !!selected);
  }
  function paint() { buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.reaction === selected))); }
  function save() { try { localStorage.setItem(key, JSON.stringify({id:state.id,reaction:selected,remote:configured})); } catch (_) {} }
  if (!configured) { privacy.textContent = 'Preview mode — reactions are saved on this device only.'; }
  showMessage();
  paint();
  buttons.forEach(button => button.addEventListener('click', async () => {
    if (busy) return;
    if (button.dataset.reaction === selected) { burst(button); return; }
    const next = button.dataset.reaction;
    busy = true;
    buttons.forEach(b => b.disabled = true);
    try {
      if (configured) {
        status.textContent = 'Sending your reaction…';
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        try {
          const response = await fetch(PROJECT_URL.replace(/\/$/,'') + '/rest/v1/rpc/submit_portfolio_reaction', {
            method:'POST', headers:{apikey:PUBLIC_KEY,'Content-Type':'application/json'},
            body:JSON.stringify({p_visitor:state.id,p_reaction:next}), signal:controller.signal
          });
          if (!response.ok) throw new Error('Reaction request failed');
        } finally { clearTimeout(timer); }
      }
      selected = next; save(); paint();
      button.classList.remove('reaction-pop'); void button.offsetWidth; button.classList.add('reaction-pop');
      showMessage();
      burst(button);
    } catch (_) { status.classList.remove('has-reaction');
      status.textContent = 'Couldn’t send your reaction. Please try again.'; }
    finally { busy = false; buttons.forEach(b => b.disabled = false); }
  }));
})();
