/* v103: scroll-compensated fluid spline trail, temporary sketches and sparkles. */
(() => {
  'use strict';
  if (!document.body.matches('.home-paper,.play-page,.gallery-pencil-page') || document.getElementById('portfolio-pencil-effects')) return;
  const protectedAreas = '.gallery-item,.gallery-lightbox-page.is-open,.project-card,.play-card,.strip-card,.strip-preview,dialog,[role="dialog"],.hero-frame,nav,.dock-nav,.dock-brand-header,#personal-layout,a[href],button,summary,[role="button"],[role="link"],[onclick],input,textarea,select,label,[contenteditable],[role="textbox"],iframe,video,[draggable="true"],[aria-disabled="true"],.personal-move-handle';

  const media = matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-reduced-motion: no-preference)');
  const blocked = protectedAreas + ',a,button,input,textarea,select,label,summary,[role="button"],[role="textbox"],[contenteditable],h1,h2,h3,h4,h5,h6,p,blockquote,figcaption,li,span,strong,em,small,code,pre,nav,iframe,video,img,svg,[aria-disabled="true"],.is-dragging,.personal-move-handle';

  let canvas, ctx, raf = 0;
  let trails = [];
  let sparkles = [];
  let pointer = null;
  let lastScrollX = window.scrollX;
  let lastScrollY = window.scrollY;
  let pressed = false;
  let pending = null, active = null, drawings = [];
  const HOLD = 3000, FADE = 800, THRESHOLD = 6;
  const drawBlocked = protectedAreas + ',a,button,input,textarea,select,label,summary,[role="button"],[role="textbox"],[contenteditable],[draggable="true"],#personal-layout,.hero-frame,nav,iframe,video,img,canvas,svg,[tabindex],.is-dragging,.personal-move-handle';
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

  const TRAIL_LIFE = 620;
  const SPARKLE_LIFE = 540;
  const LIMIT = 240;
  const MAX_TRAILS = 180;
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
    pointer = null; pressed=false;
    lastScrollX=window.scrollX; lastScrollY=window.scrollY;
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

    // Clip decorative effects out of cards, controls and other protected areas.
    ctx.save();
    for (const card of document.querySelectorAll(protectedAreas)) {
      if (card.parentElement?.closest(protectedAreas)) continue;
      const r = card.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0 || r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) continue;
      const left = Math.max(0, r.left), top = Math.max(0, r.top);
      const right = Math.min(innerWidth, r.right), bottom = Math.min(innerHeight, r.bottom);
      ctx.beginPath();
      ctx.rect(0, 0, innerWidth, innerHeight);
      ctx.rect(left, top, right-left, bottom-top);
      ctx.clip('evenodd');
    }

    // Catmull-Rom interpolation through measured pointer positions.
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < trails.length; i++) {
      const a = trails[i-1], b = trails[i];
      if (b.breakBefore) continue;
      const prev = i > 1 && !a.breakBefore ? trails[i-2] : a;
      const next = i+1 < trails.length && !trails[i+1].breakBefore ? trails[i+1] : b;
      const age = Math.max(0, Math.min(1, (now-b.t)/TRAIL_LIFE));
      const strength = Math.pow(1-age, 1.15);
      const width = .6 + 1.8*strength;
      const color = `rgba(${Math.round(79-34*strength)},${Math.round(174-42*strength)},${Math.round(98-29*strength)},${.85*strength})`;
      ctx.strokeStyle = color; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(a.x,a.y);
      ctx.bezierCurveTo(a.x+(b.x-prev.x)/6,a.y+(b.y-prev.y)/6,b.x-(next.x-a.x)/6,b.y-(next.y-a.y)/6,b.x,b.y);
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
    ctx.restore();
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

  // A visual overlay only: never intercept pointer or scrolling events.
  const trailExcluded = protectedAreas + ',.is-dragging';
  function trailAllowed(x,y) {
    const el = document.elementFromPoint(x,y);
    return !!el && !el.closest(trailExcluded) && !document.querySelector('.is-dragging');
  }
  function trimTrail() {
    let distance=0, cut=0;
    for(let i=trails.length-1;i>0;i--) {
      if(trails[i].breakBefore) break;
      distance += Math.hypot(trails[i].x-trails[i-1].x,trails[i].y-trails[i-1].y);
      if(distance>LIMIT){cut=i;break;}
    }
    if(cut) trails=trails.slice(cut);
    trails=trails.slice(-MAX_TRAILS);
  }
  function addPoint(x,y) {
    if(!ctx || pressed || !trailAllowed(x,y)) { trails=[]; schedule(); return; }
    const now=performance.now(), last=trails[trails.length-1];
    if(last && Math.hypot(x-last.x,y-last.y)<1) return;
    const gap=last ? Math.hypot(x-last.x,y-last.y) : 0;
    trails.push({x,y,t:now,breakBefore:!last || now-last.t>TRAIL_LIFE || gap>LIMIT});
    trimTrail(); schedule();
  }
  function addScrollTrail(dx,dy) {
    if(!ctx || !pointer || pressed || !trailAllowed(pointer.x,pointer.y)) {trails=[];schedule();return;}
    if(!dx&&!dy)return;
    if(Math.hypot(dx,dy)>LIMIT){trails=[];addPoint(pointer.x,pointer.y);return;}
    // Old samples move with the paper, while the tip stays at the actual cursor.
    const now=performance.now();
    if(!trails.length || now-trails[trails.length-1].t>TRAIL_LIFE) trails=[{...pointer,t:now,breakBefore:true}];
    else if(Math.hypot(trails[trails.length-1].x-pointer.x,trails[trails.length-1].y-pointer.y)>1) trails.push({...pointer,t:now});
    trails=trails.map(p=>({...p,x:p.x-dx,y:p.y-dy}));
    addPoint(pointer.x,pointer.y);
  }

  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !media.matches || !ctx) return;
    pointer = { x:e.clientX, y:e.clientY };
    if ((pending || active) && !(e.buttons & 1)) { finish(e,true); pressed=false; return; }
    if (pending && pending.id === e.pointerId && Math.hypot(pointer.x-pending.x,pointer.y-pending.y)>=THRESHOLD) {
      if (window.getSelection()?.toString() || document.querySelector('.is-dragging')) { pending=null; return; }
      active={id:pending.id,points:[{x:pending.x,y:pending.y}],released:null};
      drawings.push(active); if(drawings.length>24) drawings.shift(); pending=null;
      trails=[];
    }
    if(!pressed) {
      const samples = e.getCoalescedEvents?.() || [];
      for(const sample of samples) addPoint(sample.clientX,sample.clientY);
      addPoint(pointer.x,pointer.y);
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
  window.addEventListener('pointerup', e=>{if(e.pointerType==='mouse'&&e.button===0){finish(e);pressed=false;trails=[];}}, {passive:true});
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

  const scrollPositions = new WeakMap();
  function rememberScrollAncestors(el) {
    for(let node=el;node instanceof Element;node=node.parentElement) {
      if(node.scrollHeight>node.clientHeight || node.scrollWidth>node.clientWidth) scrollPositions.set(node,{x:node.scrollLeft,y:node.scrollTop});
    }
  }
  window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse' && media.matches) rememberScrollAncestors(e.target);},{passive:true});
  document.addEventListener('scroll', e=>{
    const el=e.target;
    if(!(el instanceof Element) || el===document.scrollingElement)return;
    const old=scrollPositions.get(el), current={x:el.scrollLeft,y:el.scrollTop};
    scrollPositions.set(el,current);
    resetDrawing();
    if(old && pointer && el.contains(document.elementFromPoint(pointer.x,pointer.y))) addScrollTrail(current.x-old.x,current.y-old.y);
    schedule();
  }, {capture:true,passive:true});
  document.documentElement.addEventListener('pointerleave', () => { pointer = null; pressed = false; clearEffects(); });
  window.addEventListener('blur', () => { pointer = null; pressed = false; clearEffects(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pointer = null; pressed = false; clearEffects(); } });
  window.addEventListener('resize', resize, { passive: true });
  media.addEventListener('change', sync);

  sync();
})();
