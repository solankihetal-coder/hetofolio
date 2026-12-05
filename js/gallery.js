/**
 * Hetal Solanki Portfolio — Visual Gallery
 * Phase 5
 *
 * Data source: /data/gallery-data.js
 * Images: /assets/images/gallery/<category>/
 */
"use strict";

const Gallery = {
  state: {
    filter: "all",
    activeIndex: -1,
    items: []
  },

  elements: {},

  init() {
    this.cache();
    if (!this.elements.grid) return;

    // Preserve the previously excluded social pieces.
    const excludedIds = new Set(["social-01", "social-02"]);
    this.state.items = Array.isArray(window.GALLERY_ITEMS)
      ? window.GALLERY_ITEMS.filter(({ id }) => !excludedIds.has(id))
      : [];

    const requestedCategory = new URLSearchParams(window.location.search).get("category");
    const validCategories = new Set(["all", "branding", "social", "graphics", "print", "case-studies"]);
    if (requestedCategory && validCategories.has(requestedCategory)) {
      this.state.filter = requestedCategory;
    }

    this.bindFilters();
    this.syncFilterButtons();
    this.bindLightbox();
    this.render();
  },

  cache() {
    this.elements.grid = document.getElementById("gallery-grid");
    this.elements.empty = document.getElementById("gallery-empty");
    this.elements.count = document.getElementById("gallery-count");
    this.elements.filters = document.querySelectorAll("[data-gallery-filter]");
    this.elements.lightbox = document.getElementById("gallery-lightbox");
    this.elements.lightboxImage = document.getElementById("gallery-lightbox-image");
    this.elements.lightboxTitle = document.getElementById("gallery-lightbox-title");
    this.elements.lightboxCategory = document.getElementById("gallery-lightbox-category");
    this.elements.lightboxCaption = document.getElementById("gallery-lightbox-caption");
    this.elements.previous = document.getElementById("gallery-prev");
    this.elements.next = document.getElementById("gallery-next");
    this.elements.imageStatus = document.getElementById("gallery-image-status");
    this.elements.imageRetry = document.getElementById("gallery-image-retry");
  },

  bindFilters() {
    this.elements.filters.forEach((button) => {
      button.addEventListener("click", () => {
        this.state.filter = button.dataset.galleryFilter || "all";
        this.syncFilterButtons();
        this.render();
      });
    });
  },

  syncFilterButtons() {
    this.elements.filters.forEach((button) => {
      const active = button.dataset.galleryFilter === this.state.filter;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  },

  filteredItems() {
    if (this.state.filter === "all") return this.state.items;
    if (this.state.filter === "case-studies") return this.state.items.filter(item => this.caseStudyUrl(item));
    return this.state.items.filter((item) => item.category === this.state.filter);
  },

  render() {
    const items = this.filteredItems();
    this.elements.grid.innerHTML = "";

    if (this.elements.count) {
      this.elements.count.textContent = `${items.length} ${items.length === 1 ? "piece" : "pieces"}`;
    }

    if (!items.length) {
      this.elements.empty.hidden = false;
      return;
    }

    this.elements.empty.hidden = true;

    items.forEach((item, index) => {
      const card = document.createElement("article");
      card.className = `gallery-item gallery-item--${this.escape(item.category)}`;
      card.dataset.index = String(index);

      card.innerHTML = `
        <button class="gallery-item-button" type="button" aria-label="Open ${this.escape(item.title)}">
          <div class="gallery-item-media">
            <img src="${this.escape(item.image)}" alt="${this.escape(item.alt || item.title)}" loading="lazy">
          </div>
          <div class="gallery-item-info">
            <span>${this.formatCategory(item.category)}</span>
            <h2>${this.escape(item.title)}</h2>
            <span class="gallery-expand-icon" aria-hidden="true">↗</span>
          </div>
        </button>
      `;

      card.querySelector(".gallery-item-button")?.addEventListener("click", () => {
        this.state.trigger = card.querySelector(".gallery-item-button");
        this.open(index, items);
      });

      // The case study is a separate link, never nested in the artwork preview button.
      const projectUrl = this.caseStudyUrl(item);
      if (projectUrl) {
        const link = document.createElement("a");
        link.className = "gallery-case-link btn btn-dark btn-small";
        link.href = projectUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.append(document.createTextNode("View case study "));
        const icon = document.createElement("i");
        icon.className = "fa-solid fa-arrow-up-right-from-square";
        icon.setAttribute("aria-hidden", "true");
        link.appendChild(icon);
        link.setAttribute("aria-label", `View case study for ${item.title} (opens in a new tab)`);
        card.classList.add("has-case-study");
        card.appendChild(link);
      }

      this.elements.grid.appendChild(card);
    });
  },

  bindLightbox() {
    const lightbox = this.elements.lightbox;
    if (!lightbox) return;
    this.elements.imageRetry.addEventListener("click", () => {
      const item = this.state.visibleItems?.[this.state.activeIndex];
      if (item) this.loadPreview(item);
    });

    lightbox.querySelectorAll("[data-gallery-close]").forEach((element) => {
      element.addEventListener("click", () => this.close());
    });

    let start = null;
    const surface = lightbox.querySelector(".gallery-lightbox-image-wrap");
    surface.addEventListener("touchstart", event => {
      if (event.touches.length !== 1 || event.target.closest("button, a")) { start = null; return; }
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }, { passive: true });
    surface.addEventListener("touchcancel", () => { start = null; });
    surface.addEventListener("touchend", event => {
      if (!start || !event.changedTouches.length) return;
      const dx = event.changedTouches[0].clientX - start.x;
      const dy = event.changedTouches[0].clientY - start.y;
      start = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) this.step(dx < 0 ? 1 : -1);
    }, { passive: true });

    this.elements.previous?.addEventListener("click", () => this.step(-1));
    this.elements.next?.addEventListener("click", () => this.step(1));

    document.addEventListener("keydown", (event) => {
      if (!lightbox.classList.contains("is-open")) return;

      if (event.key === "Tab") {
        const controls = Array.from(lightbox.querySelectorAll("button:not([disabled]), a[href]")).filter(button => !button.hidden && button.getClientRects().length);
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
      if (event.key === "Escape") this.close();
      if (event.key === "ArrowLeft") { event.preventDefault(); this.step(-1); }
      if (event.key === "ArrowRight") { event.preventDefault(); this.step(1); }
    });
  },

  open(index, visibleItems) {
    const item = visibleItems[index];
    if (!item || !this.elements.lightbox) return;

    const wasOpen = this.elements.lightbox.classList.contains("is-open");
    this.state.activeIndex = index;
    this.state.visibleItems = visibleItems;

    this.loadPreview(item);
    this.elements.lightboxTitle.textContent = item.title;
    this.elements.lightboxCategory.textContent = this.formatCategory(item.category);
    this.elements.lightboxCaption.textContent = item.caption || "";
    document.getElementById("gallery-preview-count").textContent = `${index + 1} / ${visibleItems.length}`;
    const link = document.getElementById("gallery-preview-case");
    const url = this.caseStudyUrl(item);
    if (!url && document.activeElement === link) this.elements.lightbox.querySelector(".gallery-lightbox-close").focus();
    link.hidden = !url;
    if (url) { link.href = url; link.setAttribute("aria-label", `View case study for ${item.title} (opens in a new tab)`); }
    else link.removeAttribute("href");
    this.elements.previous.hidden = this.elements.next.hidden = visibleItems.length < 2;

    this.elements.lightbox.classList.add("is-open");
    this.elements.lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("lightbox-open");
    if (!wasOpen) {
      this.state.backgroundElements = Array.from(document.body.children)
        .filter((element) => element !== this.elements.lightbox && !element.contains(this.elements.lightbox) && !element.inert);
      this.state.backgroundElements.forEach((element) => { element.inert = true; });
      this.elements.lightbox.querySelector(".gallery-lightbox-close")?.focus();
    }
  },

  loadPreview(item) {
    const image = this.elements.lightboxImage;
    const status = this.elements.imageStatus;
    const retry = this.elements.imageRetry;
    clearTimeout(this.previewTimer);
    image.hidden = true;
    if (document.activeElement === retry) {
      this.elements.lightbox.querySelector(".gallery-lightbox-close")?.focus();
    }
    retry.hidden = true;
    status.textContent = "Loading image…";
    const ready = () => {
      clearTimeout(this.previewTimer);
      image.hidden = false;
      if (document.activeElement === retry) this.elements.lightbox.querySelector(".gallery-lightbox-close").focus();
      retry.hidden = true;
      status.textContent = "";
    };
    const failed = () => {
      clearTimeout(this.previewTimer);
      image.hidden = true;
      status.textContent = "This image couldn’t load. Retry, or use the arrows to view another piece.";
      retry.hidden = false;
    };
    image.onload = ready;
    image.onerror = failed;
    image.alt = item.alt || item.title;
    image.removeAttribute("src");
    image.src = item.image;
    this.previewTimer = setTimeout(() => {
      status.textContent = "This image is taking longer than expected. You can retry or view another piece.";
      retry.hidden = false;
    }, 10000);
    if (image.complete && image.naturalWidth) ready();
  },

  step(direction) {
    const items = this.state.visibleItems || [];
    if (items.length < 2) return;

    const nextIndex =
      (this.state.activeIndex + direction + items.length) % items.length;

    this.open(nextIndex, items);
  },

  close() {
    clearTimeout(this.previewTimer);
    this.elements.lightboxImage.onload = null;
    this.elements.lightboxImage.onerror = null;
    if (!this.elements.lightbox) return;

    this.elements.lightbox.classList.remove("is-open");
    this.elements.lightbox.setAttribute("aria-hidden", "true");
    this.elements.lightboxImage.removeAttribute("src");
    document.body.classList.remove("lightbox-open");
    this.state.backgroundElements?.forEach((element) => { element.inert = false; });
    this.state.backgroundElements = [];
    this.state.trigger?.focus();
  },

  caseStudyUrl(item) {
    if (!item.projectUrl) return null;
    try {
      const url = new URL(item.projectUrl);
      return url.protocol === "https:" && url.hostname === "www.behance.net" ? url.href : null;
    } catch { return null; }
  },

  formatCategory(category = "") {
    return category
      .replace(/-/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  },

  escape(value = "") {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }
};

document.addEventListener("DOMContentLoaded", () => Gallery.init());
