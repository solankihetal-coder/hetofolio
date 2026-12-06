/* Doodle & Destroy: multi-stroke sketches, gravity, impact fragments, and the existing pencil effects. */
(() => {
  'use strict';
  if (!document.body.matches('.home-paper,.play-page,.gallery-pencil-page,.portfolio-inner-page') || document.getElementById('portfolio-pencil-effects')) return;
  const protectedAreas = '.gallery-item,.gallery-lightbox-page.is-open,.project-card,.play-card,.strip-card,.strip-preview,dialog,[role="dialog"],.hero-frame,nav,.dock-nav,.dock-brand-header,#personal-layout > figure,.reaction-note-form,.connect-dock,#page-loader,a[href],button,summary,[role="button"],[role="link"],[onclick],input,textarea,select,label,[contenteditable],[role="textbox"],iframe,video,[draggable="true"],[aria-disabled="true"],.personal-move-handle';

  const media = matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-reduced-motion: no-preference)');
  const blocked = protectedAreas + ',a,button,input,textarea,select,label,summary,[role="button"],[role="textbox"],[contenteditable],h1,h2,h3,h4,h5,h6,p,blockquote,figcaption,li,span,strong,em,small,code,pre,nav,iframe,video,img,svg,[aria-disabled="true"],.is-dragging,.personal-move-handle';

  let canvas, ctx, raf = 0;
  let trails = [];
  let sparkles = [];
  let pointer = null;
  let lastScrollX = window.scrollX;
  let lastScrollY = window.scrollY;
  let pressed = false;
  let pending = null, active = null, drawings = [], fragments = [];
  const HOLD = 450, THRESHOLD = 6;
  const GRAVITY = 4200, FALL_START_SPEED = 400, FLOOR_INSET = 2;
  const MAX_DRAWINGS = 8, MAX_STROKES = 24, MAX_POINTS = 6000, MAX_FRAGMENTS = 360;
  const drawBlocked = protectedAreas + ',a,button,input,textarea,select,label,summary,[role="button"],[role="textbox"],[contenteditable],[draggable="true"],.hero-frame,nav,iframe,video,img,canvas,svg,[tabindex],.is-dragging,.personal-move-handle';
  function canStart(e) {
    return e.target instanceof Element && !e.target.closest(drawBlocked) && safe(e.clientX,e.clientY);
  }
  function resetDrawing() { pending = active = null; drawings = []; fragments = []; }
  // Completed sketches stay in viewport coordinates, independent of document scrolling.
  function onDrawingScroll() {
    hideHint();
    hintQuietUntil = performance.now()+500;
    queueHint();
    if (active || pending) { finish(null, true); pressed = false; }
    const now = performance.now();
    for (const d of drawings) {
      if (d.phase === 'ink' && d.released !== null) detach(d, now);
    }
  }
  function finish(e, cancelled = false) {
    if (!pending && !active) return;
    if (e && e.pointerId !== (active || pending).id) return;
    if (active) {
      const d = active.drawing;
      if (cancelled) {
        d.strokes = d.strokes.filter(stroke => stroke !== active.points);
        d.pointCount = d.strokes.reduce((sum, stroke) => sum + stroke.length, 0);
      }
      if (d.strokes.length) d.released = performance.now();
      else drawings = drawings.filter(item => item !== d);
      active = null;
    }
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
    // The caret API may snap to text in a nearby or underlying card. Only
    // reject text belonging to the actual hit element, not empty board space.
    if (caret?.startContainer?.nodeType === Node.TEXT_NODE && caret.startContainer.parentElement === el) {
      const r = document.createRange();
      r.selectNodeContents(caret.startContainer);
      if ([...r.getClientRects()].some(b => x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 4 && y <= b.bottom + 4)) {
        return false;
      }
    }
    return true;
  }

  // Early, non-blocking onboarding. The first hint does not require pointer movement.
  const HINT_DELAY = 1500, HINT_DURATION = 3500, HINT_INTERVAL = 13500, MAX_HINTS = 2;
  const HINT_KEY = 'hetofolio-doodle-discovered-v1';
  let hint = null, hintTimer = 0, hintOffTimer = 0;
  let hintVisible = false, hintCount = 0, nextHint = null, hasDrawn = false;
  let hintFollowsPointer = false, hintQuietUntil = 0;
  const homeHint = document.body.matches('.home-paper');
  try { hasDrawn = localStorage.getItem(HINT_KEY) === '1'; } catch (_) { /* session fallback */ }
  function hideHint() {
    clearTimeout(hintTimer); hintTimer = 0;
    clearTimeout(hintOffTimer); hintOffTimer = 0;
    hintVisible = false; hintFollowsPointer = false;
    if (hint) hint.style.opacity = '0';
  }
  function hintEligible() {
    return !!ctx && media.matches && !pressed && !pending && !active &&
      !document.hidden && document.hasFocus() && !hasDrawn && hintCount < MAX_HINTS &&
      !document.querySelector('#page-loader, dialog[open], .is-dragging, .gallery-lightbox-page.is-open');
  }
  function createHint() {
    if (hint) return;
    hint = document.createElement('div');
    hint.id = 'portfolio-pencil-hint';
    hint.textContent = 'Draw something. Trust me.';
    hint.setAttribute('aria-hidden', 'true');
    Object.assign(hint.style, {
      position:'fixed', zIndex:'1041', pointerEvents:'none', userSelect:'none',
      boxSizing:'border-box', maxWidth:'calc(100vw - 16px)',
      padding:'7px 11px', borderRadius:'8px', whiteSpace:'nowrap',
      background:'#e6f2e8', color:'#245237', border:'1px solid #b8d9bf',
      boxShadow:'0 3px 12px rgba(0,0,0,.08)',
      fontFamily:'inherit', fontSize:'12px', fontWeight:'600', lineHeight:'1.4',
      opacity:'0', transition:'opacity 160ms ease'
    });
    document.body.append(hint);
  }
  function hintFits(x, y, w, h) {
    if (x < 8 || y < 8 || x + w > innerWidth - 8 || y + h > innerHeight - 80) return false;
    // Sample the entire bubble footprint to avoid placing it on text, cards or controls.
    for (const fx of [0,.25,.5,.75,1]) for (const fy of [0,.5,1]) {
      if (!safe(x+w*fx, y+h*fy)) return false;
    }
    return true;
  }
  function placeHint(x,y) {
    hint.style.left = Math.round(x) + 'px';
    hint.style.top = Math.round(y) + 'px';
  }
  function positionHint(allowFallback = true) {
    if (!hint) return false;
    const w = hint.offsetWidth, h = hint.offsetHeight;
    const hero = homeHint ? document.getElementById('home')?.getBoundingClientRect() : null;
    const heroVisible = hero && hero.bottom > 100 && hero.top < innerHeight - 100;
    const inHero = (x,y) => !heroVisible || (x >= hero.left && x+w <= hero.right && y >= hero.top && y+h <= hero.bottom);
    if (pointer && safe(pointer.x,pointer.y)) {
      for (const [x,y] of [[pointer.x+18,pointer.y-h-12],[pointer.x-w-18,pointer.y-h-12],
        [pointer.x+18,pointer.y+22],[pointer.x-w-18,pointer.y+22]]) {
        if (inHero(x,y) && hintFits(x,y,w,h)) { placeHint(x,y); hintFollowsPointer=true; return true; }
      }
    }
    if (!allowFallback) return false;
    // When the mouse has not moved (or is on a control), use a quiet hero background area.
    const top = heroVisible ? Math.max(8, hero.top+12) : 12;
    const bottom = Math.min(innerHeight-80-h, heroVisible ? hero.bottom-h-12 : innerHeight-80-h);
    const left = heroVisible ? Math.max(8,hero.left+12) : 12;
    const right = Math.min(innerWidth-w-8,heroVisible ? hero.right-w-12 : innerWidth-w-12);
    if (bottom < top || right < left) return false;
    const xs = [.64,.82,.45,.96,.04,.24,.5].map(f=>left+(right-left)*f);
    const ys = [.82,.64,.95,.48,.3,.12,0].map(f=>top+(bottom-top)*f);
    for (const y of ys) for (const x of xs) {
      if (hintFits(x,y,w,h)) { placeHint(x,y); hintFollowsPointer=false; return true; }
    }
    return false;
  }
  function queueHint() {
    if (!ctx || !media.matches || hasDrawn || hintCount >= MAX_HINTS || hintTimer || hintVisible || document.hidden || !document.hasFocus()) return;
    // Start the 1.5s countdown after the real loading overlay has gone away.
    if (document.getElementById('page-loader')) {
      hintTimer = setTimeout(() => { hintTimer=0; queueHint(); }, 150);
      return;
    }
    if (nextHint === null) nextHint = performance.now() + HINT_DELAY;
    hintTimer = setTimeout(() => {
      hintTimer = 0;
      if (hintEligible()) {
        createHint();
        if (positionHint()) {
          hintVisible = true; hintCount++; nextHint = performance.now() + HINT_INTERVAL;
          hint.style.opacity = '1';
          hintOffTimer = setTimeout(() => { hideHint(); queueHint(); }, HINT_DURATION);
          return;
        }
      }
      // Retry briefly if scrolling, a dialog or a protected area prevented the hint.
      hintQuietUntil = performance.now()+500;
      queueHint();
    }, Math.max(0,nextHint-performance.now(),hintQuietUntil-performance.now()));
  }
  function rememberDiscovery() {
    hasDrawn=true;
    try { localStorage.setItem(HINT_KEY,'1'); } catch (_) { /* session fallback */ }
    hideHint();
  }

  function clearEffects() {
    hideHint();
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
    queueHint();
  }

  function sync() {
    clearEffects();
    pointer = null; pressed=false;
    lastScrollX=window.scrollX; lastScrollY=window.scrollY;
    if (!media.matches) {
      canvas?.remove();
      hint?.remove(); hint = null;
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
    if (trails.length || sparkles.length) for (const card of document.querySelectorAll(protectedAreas)) {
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

    // Only cursor trails and click sparkles are clipped around interactive surfaces.
    // A finished sketch and its impact fragments travel above the page content;
    // clipping these to card rectangles made them disappear during the fall.
    ctx.restore();

    // The sketch is a single rigid body, including all its separate pen strokes.
    for (const d of drawings) {
      if (d.phase === 'ink' && d.released !== null && now - d.released >= HOLD && !pending) detach(d, now);
      if (d.phase === 'fall') advanceFall(d, now);
      if (d.phase === 'shattered') continue;
      ctx.save();
      if (d.phase === 'fall') {
        ctx.translate(d.cx, d.cy + d.offset);
        ctx.rotate(d.angle);
        ctx.translate(-d.cx, -d.cy);
      }
      ctx.strokeStyle = `rgba(${TRAIL_COLOR},.85)`;
      ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const stroke of d.strokes) paintStroke(stroke);
      ctx.restore();
    }
    drawings = drawings.filter(d => d.phase !== 'shattered');
    paintFragments(now);
    if (trails.length || sparkles.length || fragments.length || drawings.some(d => d.released !== null)) schedule();
  }

  function paintStroke(p) {
    if (p.length < 2) return;
    ctx.beginPath(); ctx.moveTo(p[0].x,p[0].y);
    for (let i=1;i<p.length-1;i++) ctx.quadraticCurveTo(p[i].x,p[i].y,(p[i].x+p[i+1].x)/2,(p[i].y+p[i+1].y)/2);
    ctx.lineTo(p[p.length-1].x,p[p.length-1].y); ctx.stroke();
  }

  function detach(d, now) {
    let minX=Infinity, minY=Infinity, maxX=-Infinity, maxY=-Infinity;
    for (const stroke of d.strokes) for (const p of stroke) {
      minX=Math.min(minX,p.x); minY=Math.min(minY,p.y);
      maxX=Math.max(maxX,p.x); maxY=Math.max(maxY,p.y);
    }
    d.cx=(minX+maxX)/2; d.cy=(minY+maxY)/2;
    d.phase='fall'; d.offset=0; d.vy=FALL_START_SPEED; d.angle=0;
    d.spin=(Math.random()<.5?-1:1)*(.16+Math.random()*.22);
    d.last=now;
  }

  function advanceFall(d, now) {
    const dt=Math.max(0,(now-d.last)/1000);
    d.last=now;
    d.offset+=d.vy*dt+.5*GRAVITY*dt*dt; d.vy+=GRAVITY*dt;
    d.angle=Math.max(-.28,Math.min(.28,d.angle+d.spin*dt));
    const sin=Math.sin(d.angle), cos=Math.cos(d.angle);
    let bottom=-Infinity;
    for (const stroke of d.strokes) for (const p of stroke) {
      bottom=Math.max(bottom,d.cy+d.offset+(p.x-d.cx)*sin+(p.y-d.cy)*cos+1.25);
    }
    const floor=innerHeight-FLOOR_INSET;
    if (bottom>=floor) {
      d.offset-=bottom-floor;
      shatter(d,now,floor);
      d.phase='shattered';
    }
  }

  function shatter(d, now, floor) {
    const sin=Math.sin(d.angle), cos=Math.cos(d.angle);
    // Sample real ink segments, not arbitrary confetti: fragments inherit the doodle's colour and shape.
    const segments=[];
    let total=0;
    for (const stroke of d.strokes) for (let i=1;i<stroke.length;i++) {
      const a=stroke[i-1], b=stroke[i], length=Math.hypot(b.x-a.x,b.y-a.y);
      if (length<.5) continue;
      total+=length; segments.push({a,b,end:total,length});
    }
    if (!segments.length) return;
    const count=Math.min(100,Math.max(18,Math.round(total/7)));
    let j=0;
    for (let i=0;i<count;i++) {
      const target=(i+.5)*total/count;
      while (j<segments.length-1 && segments[j].end<target) j++;
      const {a,b,end,length}=segments[j];
      const t=(target-(end-length))/length;
      const px=a.x+(b.x-a.x)*t-d.cx, py=a.y+(b.y-a.y)*t-d.cy;
      const x=d.cx+px*cos-py*sin, y=d.cy+d.offset+px*sin+py*cos;
      const spread=(x-d.cx)*.65;
      // Lower fragments launch up from the contact point; upper ink breaks in place.
      fragments.push({x:Math.max(1,Math.min(innerWidth-1,x)),y:Math.min(floor-1,y),
        vx:Math.max(-420,Math.min(420,spread+(Math.random()-.5)*350)),
        vy:y>floor-55?-(100+Math.random()*260):-(40+Math.random()*120),
        angle:Math.atan2(b.y-a.y,b.x-a.x)+d.angle,
        spin:(Math.random()-.5)*15,size:2+Math.random()*7,
        width:1+Math.random()*1.4,born:now,last:now,life:500+Math.random()*350});
    }
    if (fragments.length>MAX_FRAGMENTS) fragments=fragments.slice(-MAX_FRAGMENTS);
  }

  function paintFragments(now) {
    fragments=fragments.filter(f=>now-f.born<f.life);
    const floor=innerHeight-FLOOR_INSET;
    for (const f of fragments) {
      const dt=Math.min(.04,Math.max(0,(now-f.last)/1000)); f.last=now;
      f.vy+=990*dt; f.x+=f.vx*dt; f.y+=f.vy*dt; f.angle+=f.spin*dt;
      if (f.y>floor) { f.y=floor; f.vy=-Math.abs(f.vy)*.38; f.vx*=.72; f.spin*=.7; }
      const alpha=.9*Math.pow(Math.max(0,1-(now-f.born)/f.life),.75);
      ctx.save(); ctx.translate(f.x,f.y); ctx.rotate(f.angle);
      ctx.strokeStyle=`rgba(${TRAIL_COLOR},${alpha})`; ctx.lineWidth=f.width; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(-f.size/2,0); ctx.lineTo(f.size/2,0); ctx.stroke(); ctx.restore();
    }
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
    if (hintVisible) {
      if (hintFollowsPointer && (!hintEligible() || !positionHint(false))) { hideHint(); queueHint(); }
      else if (!hintEligible()) { hideHint(); queueHint(); }
    } else if (!pressed && !hasDrawn && hintCount < MAX_HINTS) queueHint();
    if ((pending || active) && !(e.buttons & 1)) { finish(e,true); pressed=false; return; }
    if (pending && pending.id === e.pointerId && Math.hypot(pointer.x-pending.x,pointer.y-pending.y)>=THRESHOLD) {
      if (document.querySelector('.is-dragging')) { pending=null; return; }
      const now=performance.now();
      let d=drawings[drawings.length-1];
      if (!d || d.phase!=='ink' || d.released===null || now-d.released>HOLD || d.strokes.length>=MAX_STROKES || d.pointCount>=MAX_POINTS) {
        d={phase:'ink',strokes:[],pointCount:0,released:null};
        drawings.push(d); if (drawings.length>MAX_DRAWINGS) drawings.shift();
      }
      d.released=null;
      const points=[{x:pending.x,y:pending.y}];
      d.strokes.push(points); d.pointCount++;
      active={id:pending.id,points,drawing:d}; pending=null;
      rememberDiscovery();
      trails=[];
    }
    if(!pressed) {
      const samples = e.getCoalescedEvents?.() || [];
      for(const sample of samples) addPoint(sample.clientX,sample.clientY);
      addPoint(pointer.x,pointer.y);
    }
    if(active && active.id===e.pointerId){
      const p=active.points, last=p[p.length-1];
      if(Math.hypot(pointer.x-last.x,pointer.y-last.y)>=1){
        if (active.drawing.pointCount<MAX_POINTS) {p.push(pointer); active.drawing.pointCount++;}
        else if (p.length>1) p[p.length-1]=pointer;
        schedule();
      }
    }
  }, {passive:true});
  window.addEventListener('pointerdown', e => {
    if(e.pointerType!=='mouse'||e.button!==0||!ctx||!media.matches)return;
    pressed=true; pending=null; trails=[]; hideHint();
    if (canStart(e) && !e.defaultPrevented) {
      // Only claim a mouse gesture that starts on drawable, non-interactive paper.
      // This prevents the native text-selection drag without affecting text or controls.
      if (e.cancelable) e.preventDefault();
      pending = {id:e.pointerId,x:e.clientX,y:e.clientY};
    }
    schedule();
  }, {passive:false});
  window.addEventListener('pointerup', e=>{if(e.pointerType==='mouse'&&e.button===0){finish(e);pressed=false;trails=[];queueHint();}}, {passive:true});
  window.addEventListener('pointercancel', e=>{finish(e,true);pressed=false;pointer=null;queueHint();}, {passive:true});

  window.addEventListener('scroll', () => {
    const dx = window.scrollX - lastScrollX;
    const dy = window.scrollY - lastScrollY;
    lastScrollX = window.scrollX;
    lastScrollY = window.scrollY;
    onDrawingScroll();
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
    onDrawingScroll();
    if(old && pointer && el.contains(document.elementFromPoint(pointer.x,pointer.y))) addScrollTrail(current.x-old.x,current.y-old.y);
    schedule();
  }, {capture:true,passive:true});
  document.documentElement.addEventListener('pointerleave', () => {
    pointer = null; pressed = false; hideHint();
    if (active || pending) finish(null,true);
    trails=[]; schedule(); queueHint();
  });
  window.addEventListener('blur', () => { pointer = null; pressed = false; clearEffects(); });
  window.addEventListener('focus', queueHint);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pointer = null; pressed = false; clearEffects(); } else queueHint(); });
  window.addEventListener('resize', resize, { passive: true });
  media.addEventListener('change', sync);

  sync();
})();
