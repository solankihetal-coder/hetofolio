"use strict";

const portraitCaption = document.querySelector(".looking-toggle");
const portraitFrame = document.querySelector(".hero-frame");
const front = portraitCaption.querySelector(".looking-front");
const back = portraitCaption.querySelector(".looking-back");
let pinned = false;
let hovering = false;

function updatePortraitCaption() {
  const flipped = pinned || hovering;
  portraitCaption.toggleAttribute("data-flipped", flipped);
  portraitCaption.setAttribute("aria-pressed", String(flipped));
  front.setAttribute("aria-hidden", String(flipped));
  back.setAttribute("aria-hidden", String(!flipped));
}

portraitFrame.addEventListener("pointerenter", event => {
  if (event.pointerType !== "mouse") return;
  hovering = true;
  updatePortraitCaption();
});
portraitFrame.addEventListener("pointerleave", () => {
  hovering = false;
  updatePortraitCaption();
});
function togglePortraitCaption() {
  pinned = !pinned;
  hovering = false;
  updatePortraitCaption();
}
portraitCaption.addEventListener("click", togglePortraitCaption);
portraitFrame.querySelector("img").addEventListener("click", togglePortraitCaption);

// Beyond Design: preserve the responsive grid; move pieces relative to it.
(() => {
  const board = document.getElementById('personal-layout');
  const reset = document.querySelector('.personal-reset');
  const hint = document.getElementById('personal-drag-hint');
  const status = document.querySelector('.personal-drag-status');
  if (!board || !reset || !hint || !status || !window.PointerEvent) return;
  const pieces = [...board.querySelectorAll(':scope > figure')];
  const names = ['Fashion design', 'Sketching', 'Poetry', 'Fit check', 'Travelling'];
  const scribbles = ['fashion', 'sketch', null, 'outfit', 'travel'];
  let layer = 5, active = null;
  const states = pieces.map((piece, i) => ({piece, name: names[i], x: 0, y: 0,
    annotation: scribbles[i] ? board.querySelector('.scribble-' + scribbles[i]) : null}));
  function paint(s) {
    for (const el of [s.piece, s.annotation]) if (el) {
      el.style.setProperty('--drag-x', `${s.x}px`);
      el.style.setProperty('--drag-y', `${s.y}px`);
    }
  }
  function raise(s) { s.piece.style.zIndex = ++layer; }
  function move(s, x, y) {
    const bounds = board.getBoundingClientRect();
    const rect = s.piece.getBoundingClientRect();
    const caption = s.piece.querySelector('.paper-caption')?.getBoundingClientRect();
    const left = Math.min(rect.left, caption?.left ?? rect.left) - s.x;
    const right = Math.max(rect.right, caption?.right ?? rect.right) - s.x;
    const top = Math.min(rect.top, caption?.top ?? rect.top) - s.y;
    const bottom = Math.max(rect.bottom, caption?.bottom ?? rect.bottom) - s.y;
    // Allow the original paper overhang, but never let a piece disappear.
    const minX = Math.min(0, bounds.left - left), maxX = Math.max(0, bounds.right - right);
    const minY = Math.min(0, bounds.top - top), maxY = Math.max(0, bounds.bottom - bottom);
    s.x = Math.max(minX, Math.min(maxX, x));
    s.y = Math.max(minY, Math.min(maxY, y));
    paint(s);
  }
  function finish() {
    if (!active) return;
    const {s, target, id} = active;
    active = null;
    s.piece.classList.remove('is-dragging');
    if (target.hasPointerCapture(id)) target.releasePointerCapture(id);
  }
  function restore(announce = true) {
    finish(); layer = 5;
    states.forEach(s => { s.x = s.y = 0; paint(s); s.piece.style.removeProperty('z-index'); });
    if (announce) status.textContent = 'Original moodboard restored.';
  }
  states.forEach(s => {
    const handle = document.createElement('button');
    handle.type = 'button'; handle.className = 'personal-move-handle';
    handle.textContent = '✥'; handle.setAttribute('aria-label', `Move ${s.name}. Use arrow keys to reposition.`);
    handle.setAttribute('aria-describedby', hint.id);
    s.piece.append(handle);
    s.piece.addEventListener('dragstart', e => e.preventDefault());
    s.piece.addEventListener('pointerdown', e => {
      if (active || !e.isPrimary || e.button !== 0) return;
      if (e.pointerType !== 'mouse' && !handle.contains(e.target)) return;
      if (e.pointerType === 'mouse') handle.focus({preventScroll: true});
      const target = s.piece;
      active = {s, target, id: e.pointerId, startX: e.clientX, startY: e.clientY, x: s.x, y: s.y};
      target.setPointerCapture(e.pointerId); raise(s); target.classList.add('is-dragging');
      e.preventDefault();
    });
    s.piece.addEventListener('pointermove', e => {
      if (!active || active.s !== s || active.id !== e.pointerId) return;
      move(s, active.x + e.clientX - active.startX, active.y + e.clientY - active.startY);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      s.piece.addEventListener(event, e => { if (active?.id === e.pointerId) finish(); });
    }
    handle.addEventListener('keydown', e => {
      const directions = {ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1]};
      if (e.key === 'Escape') { restore(); e.preventDefault(); return; }
      if (!directions[e.key]) return;
      e.preventDefault(); raise(s);
      const [dx,dy] = directions[e.key], step = e.shiftKey ? 40 : 12;
      move(s, s.x + dx * step, s.y + dy * step);
      status.textContent = `${s.name} position: ${Math.round(s.x)}, ${Math.round(s.y)}.`;
    });
  });
  reset.addEventListener('click', () => restore());
  board.classList.add('is-interactive'); hint.hidden = reset.hidden = false;
  // Re-clamp after viewport or font/image-driven grid changes, without resetting the layout.
  if (window.ResizeObserver) new ResizeObserver(() => { if (!active) states.forEach(s => move(s, s.x, s.y)); }).observe(board);
})();


// Visuals: independently populate both collections and restore image previews.
(() => {
  const visual = document.getElementById('visual-strip-track');
  const brand = document.getElementById('brand-strip-track');
  const dialog = document.getElementById('strip-preview');
  if (!visual || !brand || !dialog) return;
  const image = document.getElementById('strip-preview-image');
  const title = document.getElementById('strip-preview-title');
  const caption = document.getElementById('strip-preview-caption');
  const caseLink = document.getElementById('strip-preview-case-link');
  const close = dialog.querySelector('.strip-preview-close');
  const items = (window.GALLERY_ITEMS ?? []).filter(item => !['social-01','social-02'].includes(item.id));
  const descriptions = {'branding-01':'Trading brand identity','branding-02':'Music & media identity','branding-03':'Film & media identity','branding-04':'Brand identity','branding-05':'Identity for a trading company','social-03':'Website campaign','graphics-01':'Jewellery campaign','graphics-02':'Jewellery campaign','graphics-03':'Collection campaign','graphics-04':'Jewellery banner','print-01':'Business card design'};
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 820px)');
  let opener = null;
  function show(item, src, card) {
    opener = card;
    image.src = src; image.alt = item.alt || item.title;
    title.textContent = item.title; caption.textContent = descriptions[item.id] || item.caption || '';
    const link = item.caseStudyUrl || item.caseStudy || item.case_study_url || item.caseStudyLink;
    caseLink.hidden = true; caseLink.removeAttribute('href');
    if (typeof link === 'string') { try { const url = new URL(link, document.baseURI); if (['http:','https:'].includes(url.protocol)) {caseLink.href = url.href; caseLink.hidden = false;} } catch {} }
    dialog.showModal(); close.focus({preventScroll:true});
  }
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close(); } });
  dialog.addEventListener('close', () => { opener?.focus({preventScroll:true}); opener = null; });
  for (const track of [visual,brand]) {
    const collection = items.filter(item => (item.category === 'branding') === (track === brand));
    for (const item of collection) {
      const card = document.createElement('button'); card.type = 'button'; card.className = 'strip-card'; card.dataset.category = item.category;
      card.setAttribute('aria-haspopup','dialog'); card.setAttribute('aria-label',`Preview ${item.title}`);
      const img = document.createElement('img'); img.src = new URL(item.image, new URL('pages/gallery.html',document.baseURI)).href; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false;
      const detail = document.createElement('span'); detail.className = 'strip-detail';
      const strong = document.createElement('strong'); strong.textContent = item.title;
      const small = document.createElement('small'); small.textContent = descriptions[item.id] || item.caption || '';
      detail.append(strong,small); card.append(img,detail); track.append(card);
      card.addEventListener('click', () => show(item,img.src,card));
    }
    let manual = false, visible = false, previous = null, position = track.scrollLeft;
    const pause = () => {manual = true;};
    track.addEventListener('pointerdown',pause,{passive:true});
    track.addEventListener('wheel',e => {if(e.deltaX || e.shiftKey) pause();},{passive:true});
    track.addEventListener('keydown',e => {if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) pause();});
    for (const button of document.querySelectorAll(`[data-strip-scroll][aria-controls="${track.id}"]`)) {
      button.addEventListener('click', () => {pause(); track.scrollBy({left:Number(button.dataset.stripScroll)*Math.max(180,track.clientWidth*.65),behavior:motion.matches?'instant':'smooth'});});
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {visible = entry.isIntersecting;}).observe(track);
    function advance(now) {
      const max = track.scrollWidth-track.clientWidth;
      const moving = visible && !manual && !motion.matches && !mobile.matches && !dialog.open && !track.matches(':hover,:focus-within') && max > 1;
      if(moving && previous !== null) {if(Math.abs(track.scrollLeft-position)>1) position=track.scrollLeft; position += Math.min(now-previous,50)*.035; if(position>=max) position=0; track.scrollLeft=position;} else position=track.scrollLeft;
      previous=moving?now:null; requestAnimationFrame(advance);
    }
    requestAnimationFrame(advance);
  }
})();

const copyEmail = document.getElementById("copy-email");
if (copyEmail) {
  const status = document.getElementById("copy-email-status");
  const label = copyEmail.querySelector("span");
  const icon = copyEmail.querySelector("i");
  let resetTimer;
  let attempt = 0;
  function resetCopy() {
    clearTimeout(resetTimer);
    copyEmail.disabled = false;
    copyEmail.removeAttribute("aria-busy");
    copyEmail.dataset.state = "idle";
    label.textContent = "Copy";
    icon.className = "fa-regular fa-copy";
    status.textContent = "";
  }
  copyEmail.addEventListener("click", async () => {
    const current = ++attempt;
    resetCopy();
    copyEmail.disabled = true;
    copyEmail.setAttribute("aria-busy", "true");
    label.textContent = "Copying";
    let timeout;
    try {
      if (!window.isSecureContext || !navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await Promise.race([
        navigator.clipboard.writeText("hetaljsolanki01@gmail.com"),
        new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error("Clipboard timed out")), 5000); })
      ]);
      if (current !== attempt) return;
      copyEmail.dataset.state = "success";
      label.textContent = "Copied";
      icon.className = "fa-solid fa-check";
      status.textContent = "Email address copied.";
      resetTimer = setTimeout(resetCopy, 3000);
    } catch {
      if (current !== attempt) return;
      copyEmail.dataset.state = "error";
      label.textContent = "Retry";
      status.textContent = "Couldn’t copy. Select the address to copy it manually, or tap it to open your email app.";
      resetTimer = setTimeout(resetCopy, 8000);
    } finally {
      clearTimeout(timeout);
      if (current === attempt) {
        copyEmail.disabled = false;
        copyEmail.removeAttribute("aria-busy");
      }
    }
  });
}
