(() => {
  'use strict';
  const dock = document.querySelector('.connect-dock');
  const connect = dock?.querySelector('.dock-connect');
  const menu = dock?.querySelector('.dock-menu');
  if (!connect || !menu) return;
  const label = connect.querySelector('.dock-label');
  const dialogs = [...document.querySelectorAll('.dock-sheet')];
  const inline = document.querySelector('.final-cta .dock-inline-contact') || document.querySelector('.email-copy-row, .gallery-direct-email');
  const contact = document.querySelector('#contact.final-cta');
  const contactHeading = contact?.querySelector('h2') || contact;
  const footer = document.querySelector('.site-footer');
  const sections = [...document.querySelectorAll('main section[id], #contact.final-cta')];
  let trigger = null, timer = null, frame = 0;
  let desired = label.textContent;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const labels = {home:'Say Hi!', investment:'Let’s talk', work:'Like this? Let’s talk', visuals:'Like this? Let’s talk', testimonial:'Let’s work together', about:'Let’s work together', journey:'Let’s work together', skills:'Let’s work together', 'beyond-design':'Let’s work together', contact:'Let’s talk'};
  // Keep hidden controls out of the tab order, and preserve focus when they disappear.
  function focusContactArea() {
    const candidates = [inline, contactHeading, ...(footer?.querySelectorAll('a[href], button') || [])];
    const target = candidates.find(el => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(el).visibility !== 'hidden';
    });
    if (target) {
      if (!target.matches('a[href], button, [tabindex]')) target.setAttribute('tabindex', '-1');
      target.focus({preventScroll:true});
    } else if (dock.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  }
  function setDockHidden(hidden) {
    if (dock.inert === hidden) return;
    if (hidden && dock.contains(document.activeElement)) focusContactArea();
    dock.inert = hidden;
    dock.classList.toggle('is-footer-hidden', hidden);
  }
  function update() {
    frame = 0;
    const mid = innerHeight / 2;
    const active = sections.find(section => { const r = section.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
    const text = active ? (labels[active.id] || 'Say Hi!') : 'Say Hi!';
    if (text !== desired) {
      desired = text; clearTimeout(timer);
      if (reduced.matches) { label.textContent = text; connect.classList.remove('is-swapping'); }
      else { connect.classList.add('is-swapping'); timer = setTimeout(() => { label.textContent = desired; connect.classList.remove('is-swapping'); }, 180); }
    }
    // Hide from the moment the contact heading enters the viewport until
    // the visitor scrolls back above it. Include the footer on short pages.
    const headingRect = contactHeading?.getBoundingClientRect();
    const footerRect = footer?.getBoundingClientRect();
    const atContact = !!((headingRect && headingRect.height > 0 && headingRect.top < innerHeight && (footerRect?.bottom ?? contact.getBoundingClientRect().bottom) > 0) ||
      (footerRect && footerRect.height > 0 && footerRect.top < innerHeight && footerRect.bottom > 0));
    setDockHidden(atContact);
    const r = inline?.getBoundingClientRect();
    // Hide the floating contact action only when its in-page replacement is usable.
    const visible = r && r.top >= 0 && r.bottom <= innerHeight - 84 && r.width > 0 && getComputedStyle(inline).visibility !== "hidden";
    if (visible && document.activeElement === connect) {
      if (atContact) focusContactArea();
      else menu.focus({preventScroll:true});
    }
    connect.hidden = !!visible;
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  addEventListener('scroll', schedule, {passive:true}); addEventListener('resize', schedule); addEventListener('load', schedule); addEventListener('pageshow', schedule);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(schedule);
    if (contactHeading) observer.observe(contactHeading);
    if (footer) observer.observe(footer);
  }
  update();
  document.querySelectorAll('[data-dock-open]').forEach(button => button.addEventListener('click', () => {
    const dialog = document.getElementById(`dock-${button.dataset.dockOpen}-dialog`);
    if (!dialog || dialog.open) return;
    trigger = button; button.setAttribute('aria-expanded','true');
    dialog.showModal(); document.body.classList.add('dock-modal-open');
    dialog.querySelector('.dock-close').focus();
  }));
  dialogs.forEach(dialog => {
    dialog.querySelector('[data-dock-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close(); } });
    dialog.addEventListener('close', () => {
      document.body.classList.remove('dock-modal-open');
      if (trigger) { trigger.setAttribute('aria-expanded','false'); if (dock.inert && dock.contains(trigger)) focusContactArea(); else if (!trigger.hidden) trigger.focus({preventScroll:true}); trigger = null; }
      schedule();
    });
    dialog.querySelectorAll('.dock-nav a').forEach(a => a.addEventListener('click', () => dialog.close()));
  });
  document.querySelector('[data-dock-copy]').addEventListener('click', async () => {
    const status = document.querySelector('.dock-copy-status');
    const email = 'hetaljsolanki01@gmail.com';
    try { await navigator.clipboard.writeText(email); status.textContent = 'Email copied.'; }
    catch { status.textContent = `Couldn’t copy automatically. Email: ${email}`; }
  });
})();
