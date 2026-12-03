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

const board = document.querySelector(".personal-layout");
const shuffle = document.querySelector(".personal-shuffle");
shuffle.hidden = false;
shuffle.addEventListener("click", () => {
  const shuffled = board.classList.toggle("is-shuffled");
  shuffle.setAttribute("aria-pressed", String(shuffled));
});

// Two independent collections, powered by the existing shared gallery data.
{
  const items = (window.GALLERY_ITEMS ?? []).filter(item => !["social-01", "social-02"].includes(item.id));
  const descriptions = {"branding-01":"Trading brand identity", "branding-02":"Media brand identity", "branding-03":"Media brand identity", "branding-04":"Football brand identity", "branding-05":"Trading brand identity", "social-03":"Website campaign", "graphics-01":"Jewellery campaign", "graphics-02":"Jewellery campaign", "graphics-03":"Collection campaign", "graphics-04":"Jewellery campaign", "print-01":"Business card design"};
  const collections = [
    { id: "visual-strip-track", items: items.filter(item => item.category !== "branding"), order: ["graphics-01", "print-01", "graphics-02", "graphics-03", "graphics-04", "social-03"] },
    { id: "brand-strip-track", items: items.filter(item => item.category === "branding"), order: ["branding-04", "branding-02", "branding-03", "branding-01", "branding-05"] }
  ];
  const preview = document.getElementById("strip-preview");
  const previewImage = document.getElementById("strip-preview-image");
  const previewCaseLink = document.getElementById("strip-preview-case-link");
  let trigger = null, previousOverflow = "";
  function caseStudyUrl(item) {
    const raw = typeof item.projectUrl === "string" ? item.projectUrl.trim() : "";
    try {
      const url = new URL(raw);
      return url.protocol === "https:" && ["behance.net", "www.behance.net"].includes(url.hostname) && /^\/gallery\/\d+(?:\/|$)/.test(url.pathname) ? url.href : null;
    } catch { return null; }
  }
  const imageUrl = item => new URL(item.image, new URL("pages/gallery.html", document.baseURI)).href;
  function openPreview(item, card) {
    trigger = card;
    previewImage.src = imageUrl(item);
    previewImage.alt = item.alt || item.title;
    document.getElementById("strip-preview-title").textContent = item.title;
    document.getElementById("strip-preview-caption").textContent = descriptions[item.id] || item.caption;
    const destination = item.category === "branding" ? caseStudyUrl(item) : null;
    previewCaseLink.hidden = !destination;
    if (destination) {
      previewCaseLink.href = destination;
      previewCaseLink.setAttribute("aria-label", `View ${item.title} case study on Behance (opens in a new tab)`);
    } else {
      previewCaseLink.removeAttribute("href");
      previewCaseLink.removeAttribute("aria-label");
    }
    previousOverflow = document.body.style.overflow;
    preview.showModal();
    document.body.style.overflow = "hidden";
  }
  preview.querySelector(".strip-preview-close").addEventListener("click", () => preview.close());
  preview.addEventListener("click", event => { if (event.target === preview) preview.close(); });
  preview.addEventListener("close", () => {
    document.body.style.overflow = previousOverflow;
    previewImage.removeAttribute("src");
    previewCaseLink.hidden = true;
    previewCaseLink.removeAttribute("href");
    previewCaseLink.removeAttribute("aria-label");
    trigger?.focus({preventScroll:true});
    trigger = null;
  });
  collections.forEach(collection => {
    const track = document.getElementById(collection.id);
    const ordered = [...collection.order.map(id => collection.items.find(item => item.id === id)).filter(Boolean), ...collection.items.filter(item => !collection.order.includes(item.id))];
    ordered.forEach(item => {
      // Logos always open the preview; its separate link opens Behance.
      const destination = item.category === "branding" ? null : caseStudyUrl(item);
      const card = document.createElement(destination ? "a" : "button");
      card.className = "strip-card";
      card.dataset.category = item.category;
      card.dataset.itemId = item.id;
      card.setAttribute("aria-label", destination ? `View ${item.title} case study on Behance (opens in a new tab)` : `Preview ${item.title}`);
      if (destination) { card.href = destination; card.target = "_blank"; card.rel = "noopener noreferrer"; }
      else { card.type = "button"; card.setAttribute("aria-haspopup", "dialog"); card.addEventListener("click", () => openPreview(item, card)); }
      const media = document.createElement("span"); media.className = "strip-media";
      const image = document.createElement("img"); image.src = imageUrl(item); image.alt = ""; image.loading = "lazy"; image.decoding = "async";
      const detail = document.createElement("span"); detail.className = "strip-detail";
      const desc = document.createElement("small"); desc.textContent = descriptions[item.id] || item.caption; detail.append(desc); media.append(image, detail);
      const info = document.createElement("span"); info.className = "strip-card-info";
      const title = document.createElement("strong"); title.textContent = item.title.replace(/ Logo$/, "");
      const icon = document.createElement("span"); icon.className = "strip-card-icon"; icon.setAttribute("aria-hidden", "true"); icon.textContent = destination ? "↗" : "+";
      info.append(title, icon); card.append(media, info); track.append(card);
    });
    const controls = [...document.querySelectorAll(`[aria-controls="${collection.id}"][data-strip-scroll]`)];
    const updateControls = () => {
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      controls.forEach(button => { button.disabled = Number(button.dataset.stripScroll) < 0 ? track.scrollLeft <= 2 : track.scrollLeft >= max - 2; });
    };
    controls.forEach(button => button.addEventListener("click", () => track.scrollBy({left: Number(button.dataset.stripScroll) * track.clientWidth * .72, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"})));
    track.addEventListener("scroll", updateControls, {passive:true});
    window.addEventListener("resize", updateControls, {passive:true});
    updateControls();
  });
}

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
