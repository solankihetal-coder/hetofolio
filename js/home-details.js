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
