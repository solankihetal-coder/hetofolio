/* Reversible scroll reveal; manual layout takes precedence after a drag. */
(() => {
  'use strict';
  const board = document.getElementById('personal-layout');
  const reset = document.querySelector('#beyond-design .personal-reset');
  const hint = document.getElementById('personal-drag-hint');
  const status = document.querySelector('#beyond-design .personal-drag-status');
  if (!board || !reset || !hint || !status) return;
  const skip = hint.querySelector('.personal-unfold-now');
  const intro = hint.querySelector('.personal-unfold-copy');
  const open = hint.querySelector('.personal-open-copy');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const names = ['Fashion design', 'Sketching', 'Poetry', 'Fit check', 'Travelling'];
  const annotations = ['fashion', 'sketch', null, 'outfit', 'travel'];
  const stackAngles = [-8, 5, -3, 7, -5];
  const states = [...board.querySelectorAll(':scope > figure')].map((piece,i) => ({
    piece, name:names[i], x:0, y:0,
    annotation: annotations[i] ? board.querySelector('.scribble-' + annotations[i]) : null
  }));
  if (!states.length) return;
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const smooth = t => t*t*(3-2*t);
  let manual = false, ready = null, active = null, layer = states.length, frame = 0;
  board.classList.add('is-interactive');
  hint.hidden = reset.hidden = false;
  function paint(s) {
    for (const el of [s.piece,s.annotation]) if (el) {
      el.style.setProperty('--drag-x', `${s.x}px`);
      el.style.setProperty('--drag-y', `${s.y}px`);
    }
  }
  function setReady(value) {
    if (ready === value) return;
    ready = value;
    board.classList.toggle('is-unfolding', !value);
    intro.hidden = value; open.hidden = !value;
    skip.hidden = value;
    reset.setAttribute('aria-disabled', String(!value));
    states.forEach(s => { s.handle.disabled = !value; });
  }
  function render() {
    frame = 0;
    const rect = board.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    // Entering the viewport opens the pile; reversing the scroll reverses it.
    const p = manual || reduced.matches ? 1 : clamp((vh*.88-rect.top)/(vh*.72),0,1);
    setReady(p >= 1);
    if (p >= 1) return;
    const width = board.clientWidth;
    const maxH = Math.max(...states.map(s=>s.piece.offsetHeight));
    const centreY = maxH/2 + 14;
    const fan = Math.min(22,width*.038);
    states.forEach((s,i) => {
      const el = s.piece;
      const t = smooth(clamp((p-i*.035)/(1-i*.035),0,1));
      const scale = Math.min(1,(width*.60)/Math.max(1,el.offsetWidth));
      const x = width/2 + (i-2)*fan - (el.offsetLeft+el.offsetWidth/2);
      const y = centreY + (i-2)*5 - (el.offsetTop+el.offsetHeight/2);
      const angle = parseFloat(getComputedStyle(el).getPropertyValue('--angle')) || 0;
      el.style.setProperty('--unfold-x',`${x*(1-t)}px`);
      el.style.setProperty('--unfold-y',`${y*(1-t)}px`);
      el.style.setProperty('--unfold-angle',`${stackAngles[i]*(1-t)+angle*t}deg`);
      el.style.setProperty('--unfold-scale',String(scale+(1-scale)*t));
    });
    board.style.setProperty('--annotation-opacity',String(smooth(clamp((p-.67)/.33,0,1))));
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(render); }
  function lock() { manual = true; setReady(true); }
  function raise(s) { s.piece.style.zIndex = ++layer; if(s.annotation) s.annotation.style.zIndex = layer; }
  function move(s,x,y) {
    const bounds=board.getBoundingClientRect(), rect=s.piece.getBoundingClientRect();
    const cap=s.piece.querySelector('.paper-caption')?.getBoundingClientRect();
    const l=Math.min(rect.left,cap?.left??rect.left)-s.x;
    const r=Math.max(rect.right,cap?.right??rect.right)-s.x;
    const t=Math.min(rect.top,cap?.top??rect.top)-s.y;
    const b=Math.max(rect.bottom,cap?.bottom??rect.bottom)-s.y;
    s.x=clamp(x,Math.min(0,bounds.left-l),Math.max(0,bounds.right-r));
    s.y=clamp(y,Math.min(0,bounds.top-t),Math.max(0,bounds.bottom-b));
    paint(s);
  }
  function finish() {
    if(!active) return;
    const {s,id}=active; active=null;
    s.piece.classList.remove('is-dragging');
    if(s.piece.hasPointerCapture(id)) s.piece.releasePointerCapture(id);
  }
  function restore() {
    if(!ready) return;
    finish(); lock(); layer=states.length;
    states.forEach(s=>{s.x=s.y=0;paint(s);s.piece.style.removeProperty('z-index');s.annotation?.style.removeProperty('z-index');});
    status.textContent='Original spread-out moodboard restored.';
  }
  states.forEach(s=>{
    const h=document.createElement('button'); s.handle=h;
    h.type='button'; h.className='personal-move-handle'; h.textContent='✥';
    h.setAttribute('aria-label',`Move ${s.name}. Use arrow keys to reposition.`);
    h.setAttribute('aria-describedby',hint.id); s.piece.append(h);
    s.piece.addEventListener('dragstart',e=>e.preventDefault());
    s.piece.addEventListener('pointerdown',e=>{
      if(!ready||active||!e.isPrimary||e.button!==0) return;
      if(e.pointerType!=='mouse'&&!h.contains(e.target)) return;
      active={s,id:e.pointerId,sx:e.clientX,sy:e.clientY,x:s.x,y:s.y,moved:false};
      s.piece.setPointerCapture(e.pointerId);
      if(e.pointerType==='mouse') h.focus({preventScroll:true});
      e.preventDefault();
    });
    s.piece.addEventListener('pointermove',e=>{
      if(!active||active.s!==s||active.id!==e.pointerId) return;
      const dx=e.clientX-active.sx,dy=e.clientY-active.sy;
      if(!active.moved&&Math.hypot(dx,dy)<4) return;
      if(!active.moved){active.moved=true;lock();raise(s);s.piece.classList.add('is-dragging');}
      move(s,active.x+dx,active.y+dy);
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture']) s.piece.addEventListener(name,e=>{if(active?.id===e.pointerId)finish();});
    h.addEventListener('keydown',e=>{
      if(e.key==='Escape'){restore();e.preventDefault();return;}
      const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!ready||!d)return;
      e.preventDefault();lock();raise(s);const step=e.shiftKey?40:12;
      move(s,s.x+d[0]*step,s.y+d[1]*step);
      status.textContent=`${s.name} position: ${Math.round(s.x)}, ${Math.round(s.y)}.`;
    });
  });
  skip.addEventListener('click',()=>{lock();status.textContent='Moodboard unfolded.';states[0].handle.focus({preventScroll:true});});
  reset.addEventListener('click',restore);
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',()=>{if(manual&&!active)states.forEach(s=>move(s,s.x,s.y));schedule();},{passive:true});
  reduced.addEventListener?.('change',schedule);
  if(window.ResizeObserver)new ResizeObserver(schedule).observe(board);
  document.fonts?.ready.then(schedule);
  render();
})();
