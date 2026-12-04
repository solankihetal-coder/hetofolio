/* v100: temporary freehand sketching, plus v99 cursor effects. */
(() => {
  'use strict';
  if (document.getElementById('portfolio-pencil-effects')) return;

  const media = matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-reduced-motion: no-preference)');
  const blocked = 'a,button,input,textarea,select,label,summary,[role="button"],[role="textbox"],[contenteditable],h1,h2,h3,h4,h5,h6,p,blockquote,figcaption,li,span,strong,em,small,code,pre,nav,iframe,video,img,svg,[aria-disabled="true"],.is-dragging,.personal-move-handle';

  let canvas, ctx, raf = 0;
  let trails = [];
  let sparkles = [];
  let pointer = null;
  let lastScrollX = window.scrollX;
  let lastScrollY = window.scrollY;
  let pressed = false;
  let pending = null, active = null, drawings = [];
  const HOLD = 3000, FADE = 800, THRESHOLD = 6;
  const drawBlocked = 'a,button,input,textarea,select,label,summary,[role="button"],[role="textbox"],[contenteditable],[draggable="true"],#personal-layout,.hero-frame,nav,iframe,video,img,canvas,svg,[tabindex],.is-dragging,.personal-move-handle';
  function canStart(e) {
    return e.target instanceof Element && !e.target.closest(drawBlocked) && safe(e.clientX,e.clientY);
  }
  function resetDrawing() { pending = active = null; drawings = []; }
  function finish(e, cancelled = false) {
    if (!pending && !active) return;
    if (e && e.pointerId !== (active || pending).id) return;
    if (active) { active.released = performance.now(); active = null; }
    else if (pending && !cancelled && safe(e.clientX,e.clientY)) addSparkleBurst(pending.x,pending.y);
    pending = null; schedule();
  }

  const TRAIL_LIFE = 440;
  const SPARKLE_LIFE = 540;
  const LIMIT = 96;
  const MAX_TRAILS = 48;
  const TRAIL_COLOR = '79,174,98';

  function safe(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el || el.closest(blocked)) return false;
    const caret = document.caretRangeFromPoint?.(x, y);
    if (caret?.startContainer?.nodeType === Node.TEXT_NODE) {
      const r = document.createRange();
      r.selectNodeContents(caret.startContainer);
      if ([...r.getClientRects()].some(b => x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 4 && y <= b.bottom + 4)) {
        return false;
      }
    }
    return true;
  }

  function clearEffects() {
    trails = [];
    sparkles = [];
    resetDrawing();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  function resize() {
    if (!canvas || !ctx) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    clearEffects();
  }

  function sync() {
    clearEffects();
    pointer = null;
    if (!media.matches) {
      canvas?.remove();
      canvas = null;
      ctx = null;
      return;
    }
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'portfolio-pencil-effects';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.append(canvas);
      ctx = canvas.getContext('2d');
      if (!ctx) {
        canvas.remove();
        canvas = null;
        return;
      }
    }
    resize();
  }

  function schedule() {
    if (!raf && ctx) raf = requestAnimationFrame(render);
  }

  function drawSparkle(x, y, size, rotation, alpha, lineWidth) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.strokeStyle = `rgba(${TRAIL_COLOR}, ${alpha})`;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';

    // 8-point sparkle
    ctx.beginPath();
    ctx.moveTo(-size, 0); ctx.lineTo(size, 0);
    ctx.moveTo(0, -size); ctx.lineTo(0, size);
    ctx.moveTo(-size * 0.72, -size * 0.72); ctx.lineTo(size * 0.72, size * 0.72);
    ctx.moveTo(-size * 0.72, size * 0.72); ctx.lineTo(size * 0.72, -size * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  function render(now) {
    raf = 0;
    if (!ctx) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    trails = trails.filter(t => now - t.t < TRAIL_LIFE);
    sparkles = sparkles.filter(s => now - s.t < SPARKLE_LIFE);

    // Trails
    for (const t of trails) {
      const age = Math.max(0, (now - t.t) / TRAIL_LIFE);
      const alpha = Math.max(0, (1 - age)) * 0.72;
      if (!alpha) continue;
      // extra safety
      const midx = (t.sx + t.ex) / 2;
      const midy = (t.sy + t.ey) / 2;
      if (!safe(t.sx, t.sy) || !safe(t.ex, t.ey) || !safe(midx, midy)) continue;
      ctx.strokeStyle = `rgba(${TRAIL_COLOR}, ${alpha})`;
      ctx.lineWidth = 2.6 - age * 0.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(t.sx, t.sy);
      ctx.quadraticCurveTo(t.cx, t.cy, t.ex, t.ey);
      ctx.stroke();
    }

    // Sparkle burst
    for (const s of sparkles) {
      const age = Math.max(0, (now - s.t) / SPARKLE_LIFE);
      const eased = 1 - Math.pow(1 - Math.min(age, 1), 3);
      const x = s.x + s.vx * eased;
      const y = s.y + s.vy * eased;
      const alpha = Math.max(0, 1 - age) * 0.82;
      const size = s.size * (0.55 + eased * 0.8);
      const rotation = s.rot + eased * s.spin;
      drawSparkle(x, y, size, rotation, alpha, Math.max(1.1, 1.7 - age * 0.4));
    }

    drawings = drawings.filter(d => d.released === null || now - d.released < HOLD + FADE);
    for (const d of drawings) {
      const p = d.points;
      if (p.length < 2) continue;
      const alpha = d.released === null ? .85 : .85 * Math.max(0, 1 - Math.max(0, now - d.released - HOLD) / FADE);
      ctx.strokeStyle = `rgba(${TRAIL_COLOR},${alpha})`;
      ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(p[0].x,p[0].y);
      for (let i=1;i<p.length-1;i++) ctx.quadraticCurveTo(p[i].x,p[i].y,(p[i].x+p[i+1].x)/2,(p[i].y+p[i+1].y)/2);
      ctx.lineTo(p[p.length-1].x,p[p.length-1].y); ctx.stroke();
    }
    if (trails.length || sparkles.length || drawings.some(d=>d.released !== null)) schedule();
  }

  function addSparkleBurst(x, y) {
    const now = performance.now();
    const count = 5 + Math.floor(Math.random() * 2); // 5-6 sparkles
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const distance = 10 + Math.random() * 16;
      sparkles.push({
        x,
        y,
        vx: Math.cos(angle) * distance,
        vy: Math.sin(angle) * distance,
        size: 2.5 + Math.random() * 2.6,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 1.8,
        t: now + Math.random() * 40
      });
    }
    schedule();
  }

  function addScrollTrail(dx, dy) {
    if (!ctx || !pointer || pressed || !safe(pointer.x, pointer.y) || document.querySelector('.is-dragging')) {
      clearEffects();
      return;
    }

    const dist = Math.hypot(dx, dy);
    if (!dist) return;

    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;
    const length = Math.min(dist * 1.35, LIMIT);
    const now = performance.now();
    const chunk = 9;
    const curveBase = Math.min(16, Math.max(7, dist * 0.32));

    // Keep older strokes positioned with the viewport and close to pointer.
    trails = trails
      .map(t => ({ ...t, sx: t.sx - dx, sy: t.sy - dy, cx: t.cx - dx, cy: t.cy - dy, ex: t.ex - dx, ey: t.ey - dy }))
      .filter(t => Math.hypot(t.sx - pointer.x, t.sy - pointer.y) <= LIMIT + 12 && Math.hypot(t.ex - pointer.x, t.ey - pointer.y) <= LIMIT + 12);

    let directionFlip = Math.random() > 0.5 ? 1 : -1;
    for (let k = 0; k < length; k += chunk) {
      const startDist = k;
      const endDist = Math.min(k + chunk, length);
      const sx = pointer.x - ux * startDist;
      const sy = pointer.y - uy * startDist;
      const ex = pointer.x - ux * endDist;
      const ey = pointer.y - uy * endDist;
      const mid = (startDist + endDist) / 2;
      const wave = Math.sin((mid / Math.max(length, 1)) * Math.PI) * curveBase * directionFlip;
      const jitter = (Math.random() - 0.5) * 4;
      const cx = (sx + ex) / 2 + nx * (wave + jitter);
      const cy = (sy + ey) / 2 + ny * (wave + jitter);
      trails.push({ sx, sy, cx, cy, ex, ey, t: now + (k * 4) });
      directionFlip *= -1;
    }

    trails = trails.slice(-MAX_TRAILS);
    schedule();
  }

  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !media.matches) return;
    pointer = { x:e.clientX, y:e.clientY };
    if ((pending || active) && !(e.buttons & 1)) { finish(e,true); pressed=false; return; }
    if (pending && pending.id === e.pointerId && Math.hypot(pointer.x-pending.x,pointer.y-pending.y)>=THRESHOLD) {
      if (window.getSelection()?.toString() || document.querySelector('.is-dragging')) { pending=null; return; }
      active={id:pending.id,points:[{x:pending.x,y:pending.y}],released:null};
      drawings.push(active); if(drawings.length>24) drawings.shift(); pending=null;
      trails=[];
    }
    if(active && active.id===e.pointerId){
      const p=active.points, last=p[p.length-1];
      if(Math.hypot(pointer.x-last.x,pointer.y-last.y)>=1){p.push(pointer); if(p.length>6000)p.shift(); schedule();}
    }
  }, {passive:true});
  window.addEventListener('pointerdown', e => {
    if(e.pointerType!=='mouse'||e.button!==0||!ctx||!media.matches)return;
    pressed=true; pending=null; trails=[];
    if(canStart(e)&&!e.defaultPrevented) pending={id:e.pointerId,x:e.clientX,y:e.clientY};
    schedule();
  }, {passive:true});
  window.addEventListener('pointerup', e=>{if(e.pointerType==='mouse'&&e.button===0){finish(e);pressed=false;}}, {passive:true});
  window.addEventListener('pointercancel', e=>{finish(e,true);pressed=false;pointer=null;}, {passive:true});

  window.addEventListener('scroll', () => {
    const dx = window.scrollX - lastScrollX;
    const dy = window.scrollY - lastScrollY;
    lastScrollX = window.scrollX;
    lastScrollY = window.scrollY;
    resetDrawing();
    addScrollTrail(dx, dy);
    schedule();
  }, { passive: true });

  document.addEventListener('scroll', e=>{if(e.target!==document){resetDrawing();schedule();}}, {capture:true,passive:true});
  document.documentElement.addEventListener('pointerleave', () => { pointer = null; pressed = false; clearEffects(); });
  window.addEventListener('blur', () => { pointer = null; pressed = false; clearEffects(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pointer = null; pressed = false; clearEffects(); } });
  window.addEventListener('resize', resize, { passive: true });
  media.addEventListener('change', sync);

  sync();
})();
