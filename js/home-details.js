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

// Curated homepage showcase: four featured artworks, image previews only.
(() => {
  const visual = document.getElementById('visual-strip-track');
  const dialog = document.getElementById('strip-preview');
  if (!visual || !dialog) return;
  const image = document.getElementById('strip-preview-image');
  const title = document.getElementById('strip-preview-title');
  const caption = document.getElementById('strip-preview-caption');
  const close = dialog.querySelector('.strip-preview-close');
  const featuredIds = ['graphics-01', 'graphics-02', 'branding-04', 'branding-02'];
  const items = featuredIds.map(id => (window.GALLERY_ITEMS ?? []).find(item => item.id === id)).filter(Boolean);
  let opener = null;
  function show(item, src, card) {
    opener = card;
    image.src = src; image.alt = item.alt || item.title;
    title.textContent = item.title; caption.textContent = item.caption || '';
    dialog.showModal(); close.focus({preventScroll:true});
  }
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close(); } });
  dialog.addEventListener('close', () => { opener?.focus({preventScroll:true}); opener = null; });
  // Two wide banners alongside two square brand artworks.
  const wide = document.createElement('div'); wide.className = 'editorial-column editorial-column--wide';
  const mixed = document.createElement('div'); mixed.className = 'editorial-column editorial-column--brands';
  visual.append(wide, mixed);
  for (const item of items) {
    const card = document.createElement('button'); card.type = 'button'; card.className = 'strip-card'; card.dataset.category = item.category;
    card.setAttribute('aria-haspopup','dialog'); card.setAttribute('aria-label',`Preview ${item.title}`);
    const img = document.createElement('img'); img.src = new URL(item.image, new URL('pages/gallery.html',document.baseURI)).href; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false;
    const detail = document.createElement('span'); detail.className = 'strip-detail';
    const strong = document.createElement('strong'); strong.textContent = item.title;
    detail.append(strong); card.append(img,detail);
    const destination = item.category === 'branding' ? mixed : wide;
    destination.append(card);
    card.addEventListener('click', () => show(item,img.src,card));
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
