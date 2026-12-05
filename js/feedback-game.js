/* Optional game: no network calls or feedback submission controls. */
(() => {
  'use strict';
  const root = document.getElementById('portfolio-reactions');
  const form = root?.querySelector('#portfolio-note-form');
  if (!form || !('showModal' in HTMLDialogElement.prototype)) return;
  const invite = document.createElement('div');
  invite.className = 'feedback-game-invite'; invite.hidden = true;
  invite.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true" fill="none" stroke="#327342" stroke-width="1.5" stroke-linecap="round"><path d="M20 2L21 58M40 2L39 58M2 20L58 21M2 40L58 39M5 5L15 15M15 5L5 15M25 25L35 35M35 25L25 35"/><circle cx="50" cy="10" r="7" stroke="#65506e"/></svg><div><strong>Fancy a quick game?</strong><small>We've got a few seconds to kill.</small><button type="button" aria-haspopup="dialog" aria-controls="feedback-game-dialog">Challenge me ↗</button></div>`;
  form.append(invite);
  const open = invite.querySelector('button');
  const dialog = document.createElement('dialog');
  dialog.id = 'feedback-game-dialog'; dialog.setAttribute('aria-labelledby','fg-title');
  dialog.innerHTML = `<div class="fg-paper"><div class="fg-celebrate" aria-hidden="true"></div><button class="fg-close" type="button" aria-label="Close game">×</button><h2 id="fg-title">Fancy a quick game?</h2><p>Pick your side!</p><div class="fg-choices"><button type="button" data-side="X" aria-label="Play as X" aria-pressed="false">X</button><button type="button" data-side="O" aria-label="Play as O" aria-pressed="false">O</button></div><div class="fg-board" aria-label="Tic-tac-toe board"><svg viewBox="0 0 180 180" aria-hidden="true"><path d="M60 2Q58 90 62 178M120 2Q122 90 118 178M2 60Q90 62 178 58M2 120Q90 118 178 122" stroke="#51495a" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg><svg class="fg-strike" viewBox="0 0 180 180" aria-hidden="true"><path stroke="#327342" stroke-width="3" fill="none" stroke-linecap="round"/></svg></div><p id="fg-result" role="status">Pick your side!</p><div class="fg-scores" aria-label="Session scoreboard"><div><b id="fg-wins">0</b>You</div><div><b id="fg-draws">0</b>Draws</div><div><b id="fg-losses">0</b>Me</div></div><p id="fg-time">Feedback unlocked.</p><div class="fg-actions"><button type="button" id="fg-again" disabled>One more round?</button><button type="button" id="fg-change">Change side</button><button type="button" id="fg-back">Back to feedback</button></div></div>`;
  document.body.append(dialog);
  const q = s => dialog.querySelector(s), board = q('.fg-board'), cells = [];
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const marks = {X:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 5Q20 20 35 35M35 5Q20 20 5 35" stroke="#327342" stroke-width="3" stroke-linecap="round" fill="none"/></svg>',O:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M21 4C38 3 38 28 27 34C11 43 0 29 5 15C8 7 13 4 23 5" stroke="#65506e" stroke-width="2.8" fill="none" stroke-linecap="round"/></svg>'};
  let player='', bot='', b=Array(9).fill(''), busy=false, over=false, gen=0, remaining=0, opened=false;
  const score={wins:0,draws:0,losses:0};
  const say = text => q('#fg-result').textContent=text;
  function result(){ for(const l of lines) if(b[l[0]] && l.every(i=>b[i]===b[l[0]])) return {m:b[l[0]],l}; return b.every(Boolean)?{m:'draw'}:null; }
  function render(){ cells.forEach((c,i)=>{c.innerHTML=marks[b[i]]||'';c.disabled=!player||busy||over||!!b[i];c.setAttribute('aria-label',`Row ${Math.floor(i/3)+1}, column ${i%3+1}: ${b[i]||'empty'}`);}); q('#fg-again').disabled=!over; dialog.querySelectorAll('[data-side]').forEach(c=>{c.setAttribute('aria-pressed',String(c.dataset.side===player));c.disabled=!!player;});q('#fg-change').disabled=!player; }
  function celebrate(){ if(matchMedia('(prefers-reduced-motion: reduce)').matches || !dialog.open)return;const el=q('.fg-celebrate');el.replaceChildren();for(let i=0;i<18;i++){const s=document.createElement('span');s.textContent=['✧','♡','·'][i%3];s.style.left=Math.random()*100+'%';s.style.color=['#327342','#8f64ab','#a48b47'][i%3];s.style.fontSize=12+Math.random()*15+'px';s.style.setProperty('--drift',(Math.random()*60-30)+'px');el.append(s);}setTimeout(()=>el.replaceChildren(),1400); }
  function check(){const r=result();if(!r)return false;over=true;busy=false;if(r.l){const a=r.l[0],z=r.l[2];q('.fg-strike path').setAttribute('d',`M${30+a%3*60} ${30+Math.floor(a/3)*60}L${30+z%3*60} ${30+Math.floor(z/3)*60}`);}const k=r.m===player?'wins':r.m==='draw'?'draws':'losses';q('#fg-'+k).textContent=++score[k];say(k==='wins'?'You outsmarted a designer!':k==='draws'?'Great minds think alike.':'Finally, something I didn’t overthink.');if(k==='wins')celebrate();render();return true;}
  function opponent(){busy=true;render();say('Let me think...');const g=gen;setTimeout(()=>{if(g!==gen||over)return;const free=b.map((v,i)=>v?-1:i).filter(i=>i>=0);let j;outer:for(const m of [bot,player])for(const i of free){b[i]=m;const r=result();b[i]='';if(r?.m===m){j=i;break outer;}}j??=free[Math.floor(Math.random()*free.length)];if(j!==undefined)b[j]=bot;busy=false;if(!check())say('Your turn!');render();},350);}
  for(let i=0;i<9;i++){const c=document.createElement('button');c.type='button';c.className='fg-cell';c.onclick=()=>{if(c.disabled)return;b[i]=player;if(!check())opponent();render();};cells.push(c);board.append(c);}
  function reset(){gen++;b.fill('');busy=over=false;q('.fg-strike path').removeAttribute('d');say(player?'Your turn!':'Pick your side!');render();if(player==='O')opponent();}
  dialog.querySelectorAll('[data-side]').forEach(c=>c.onclick=()=>{player=c.dataset.side;bot=player==='X'?'O':'X';reset();});
  q('#fg-again').onclick=reset;q('#fg-change').onclick=()=>{player=bot='';reset();q('[data-side=X]').focus();};
  function updateTime(){q('#fg-time').textContent=remaining?`Feedback unlocks in ${remaining}s.`:'Feedback unlocked. Keep playing if you like!';invite.querySelector('small').textContent=remaining?`Another note in ${remaining}s. Play while you wait?`:'Feedback is unlocked. Stay for a round?';}
  open.onclick=()=>{if(!dialog.open){dialog.showModal();opened=true;open.textContent='Resume game ↗';q('.fg-close').focus();}};
  q('.fg-close').onclick=q('#fg-back').onclick=()=>dialog.close();dialog.addEventListener('close',()=>open.focus());
  root.addEventListener('feedback:cooldown',e=>{remaining=e.detail.remaining;updateTime();});
  root.addEventListener('feedback:saved',()=>{invite.hidden=false;open.textContent=opened?'Resume game ↗':'Challenge me ↗';updateTime();});
  render();updateTime();
})();
