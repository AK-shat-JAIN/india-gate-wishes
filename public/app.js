
(function(){
  const byId=id=>document.getElementById(id);
  const scene=byId('postcard'),dialog=byId('gratitude'),msg=byId('message'),form=byId('gratitude-form'),error=byId('form-error'),counter=byId('counter'),status=byId('form-status'),submit=byId('submit'),motion=byId('motion');
  const API='/api/wishes';
  const sound=byId('sound'),ambience=byId('ambience'),soundStatus=byId('sound-status');
  ambience.volume=.85;
  let soundRequested=false;
  function soundUI(on){
    sound.setAttribute('aria-pressed',String(on));sound.querySelector('span').textContent=on?'Mute sound':'Sound on';
    sound.querySelector('svg').innerHTML=on?'<path d="M2 7h4l4-4v14l-4-4H2Z"/><path d="M13 6a5 5 0 0 1 0 8m2-10a8 8 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>':'<path d="M2 7h4l4-4v14l-4-4H2Z"/><path d="m13 7 5 6m0-6-5 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>';
  }
  sound.addEventListener('click',async()=>{
    soundStatus.textContent='';
    if(soundRequested){soundRequested=false;ambience.pause();soundUI(false);return;}
    soundRequested=true;soundUI(true);
    try{await ambience.play();if(!soundRequested)ambience.pause();}
    catch{if(!soundRequested)return;soundRequested=false;soundUI(false);soundStatus.textContent='Sound could not start. Tap Sound on to try again.';}
  });
  ambience.addEventListener('error',()=>{if(soundRequested){soundRequested=false;soundUI(false);soundStatus.textContent='Sound is temporarily unavailable.';}});
  // Silent by default; playback starts only after a deliberate click, never autoplay.
  let submitting=false,submitted=false,closed=false,baselineSummary=null,ownId=null,approvedKey='',readPending=false,refreshTimer=null,ownPollDeadline=0,showAfterSubmit=false;
  const slots=[{left:76,top:18,size:40,speed:7},{left:87,top:33,size:33,speed:8},{left:63,top:9,size:28,speed:6},{left:93,top:13,size:27,speed:9},{left:88,top:56,size:39,speed:6.5}];
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduce.matches;
  // Desktop-only decorative response. No pointer data leaves the browser.
  const finePointer=window.matchMedia('(hover: hover) and (pointer: fine)');
  const motes=byId('cursor-motes');
  let pointerFrame=0,pointerSample=null,lastEmber=0,lastEmberX=0,lastEmberY=0,emberIndex=0;
  const embers=Array.from({length:52},()=>{const e=document.createElement('i');e.className='cursor-ember';motes.append(e);return e;});
  function clearPointer(){
    if(pointerFrame)cancelAnimationFrame(pointerFrame);pointerFrame=0;pointerSample=null;
    scene.classList.remove('pointer-live');lastEmber=0;
    for(const e of embers)e.getAnimations?.().forEach(a=>a.cancel());
  }
  function pointerAllowed(){return !paused&&!reduce.matches&&finePointer.matches&&!dialog.open;}
  function drawPointer(now){
    pointerFrame=0;
    if(!pointerAllowed()||!pointerSample)return;
    const r=scene.getBoundingClientRect(),x=Math.max(0,Math.min(r.width,pointerSample.x-r.left)),y=Math.max(0,Math.min(r.height,pointerSample.y-r.top));
    scene.style.setProperty('--parallax-x',((x/r.width-.5)*-17).toFixed(2)+'px');
    scene.style.setProperty('--parallax-y',((y/r.height-.5)*-12).toFixed(2)+'px');
    scene.classList.add('pointer-live');
    const distance=lastEmber?Math.hypot(x-lastEmberX,y-lastEmberY):0;
    if(!lastEmber||(now-lastEmber>30&&distance>8)){
      const count=lastEmber?Math.min(4,Math.max(2,Math.ceil(distance/18))):2;
      const span=Math.min(1,110/Math.max(1,distance));
      for(let i=0;i<count;i++){
        const e=embers[emberIndex++%embers.length];
        e.getAnimations?.().forEach(a=>a.cancel());
        const fraction=lastEmber?1-span*(1-i/Math.max(1,count-1)):1;
        const px=lastEmber?lastEmberX+(x-lastEmberX)*fraction:x;
        const py=lastEmber?lastEmberY+(y-lastEmberY)*fraction:y;
        const spread=(emberIndex%2?1:-1)*(2+emberIndex%7);
        const drift=(emberIndex%2?1:-1)*(8+emberIndex%13);
        const size=.65+(emberIndex%4)*.17;
        const transform=(a,b,k)=>'translate3d('+a+'px,'+b+'px,0) scale('+k+')';
        e.animate?.([
          {opacity:1,transform:transform(px+spread,py,size)},
          {opacity:.86,transform:transform(px+spread+drift*.32,py-11,size*.91),offset:.35},
          {opacity:0,transform:transform(px+spread+drift,py-36-(emberIndex%11),.22)}
        ],{duration:1000+(emberIndex%4)*80,easing:'ease-out'});
      }
      lastEmber=now;lastEmberX=x;lastEmberY=y;
    }
  }
  scene.addEventListener('pointermove',e=>{
    if(!pointerAllowed()||e.pointerType!=='mouse')return;
    pointerSample={x:e.clientX,y:e.clientY};
    if(!pointerFrame)pointerFrame=requestAnimationFrame(drawPointer);
  },{passive:true});
  scene.addEventListener('pointerleave',clearPointer);
  window.addEventListener('blur',clearPointer);
  finePointer.addEventListener?.('change',clearPointer);
  function motionText(){if(paused||reduce.matches)clearPointer();scene.classList.toggle('paused',paused);motion.setAttribute('aria-pressed',String(paused));motion.querySelector('span').textContent=paused?'Resume motion':'Pause motion';motion.querySelector('svg').innerHTML=paused?'<path d="M6 3l11 7-11 7Z"/>':'<rect x="5" y="4" width="3" height="12" rx="1"/><rect x="12" y="4" width="3" height="12" rx="1"/>';}
  motion.addEventListener('click',()=>{paused=!paused;motionText();}); reduce.addEventListener?.('change',e=>{paused=e.matches;motionText();}); motionText();
  for(let i=0;i<22;i++){const s=document.createElement('i');s.className='spark';s.style.left=((i*37+12)%99)+'%';s.style.top=((i*13+7)%55)+'%';s.style.animationDelay=-(i%7)+'s';s.style.animationDuration=(4+i%5)+'s';byId('stars').append(s);}
  // The server returns the featured approval order. Local drag positions never change server state.
  const storageKey='india-gate-wishes-layout-v1';
  let localPositions={};try{const raw=JSON.parse(localStorage.getItem(storageKey)||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))localPositions=raw;}catch{}
  let latestRows=[],adminRows=[],adminPositions=new Map();
  const maxClamp=(n,min,max)=>Math.min(max,Math.max(min,Number(n)));
  const validPosition=p=>p&&Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y));
  const savedPosition=(p,fallback)=>validPosition(p)?{x:maxClamp(p.x,4,94),y:maxClamp(p.y,5,83)}:{x:fallback.left,y:fallback.top};
  function saveLocal(id,pos){if(!id)return;localPositions[id]=pos;const items=Object.entries(localPositions).slice(-80);localPositions=Object.fromEntries(items);try{localStorage.setItem(storageKey,JSON.stringify(localPositions))}catch{}}
  function createLantern(row,slot,{own=false,board=scene,wrap=byId('lanterns'),admin=false,adminRank=0,onMove=()=>{}}={}){
    const b=document.createElement('button');b.type='button';b.className='lantern'+(own?' own':'');
    b.dataset.lanternId=row.id||'own';b.style.left=slot.left+'%';b.style.top=slot.top+'%';b.style.setProperty('--size',(admin?24:slot.size)+'px');b.style.setProperty('--speed',slot.speed+'s');
    b.setAttribute('aria-label',(own?'Your private lantern: ':adminRank?'Featured lantern '+adminRank+': ':'Approved wish: ')+row.message+' — drag or use arrow keys to move');b.setAttribute('aria-expanded','false');
    const note=document.createElement('span');note.className='note';note.textContent=row.message;b.append(note);if(adminRank){const number=document.createElement('span');number.className='admin-lantern-number';number.textContent=adminRank;number.setAttribute('aria-hidden','true');b.append(number);b.title='#'+adminRank+' · '+row.message;}
    let drag=null,suppressClick=false;
    const current=()=>({x:Number.parseFloat(b.style.left),y:Number.parseFloat(b.style.top)});
    function position(p,commit){const v={x:maxClamp(p.x,4,94),y:maxClamp(p.y,5,83)};b.style.left=v.x+'%';b.style.top=v.y+'%';if(commit)onMove(v);return v;}
    b.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:current(),moved:false};try{b.setPointerCapture(e.pointerId)}catch{}});
    b.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<7)return;
      e.preventDefault();drag.moved=true;b.classList.add('dragging');b.classList.remove('open');b.setAttribute('aria-expanded','false');
      const r=board.getBoundingClientRect();if(r.width&&r.height)position({x:drag.start.x+dx/r.width*100,y:drag.start.y+dy/r.height*100},false);
    });
    function finish(e){if(!drag||drag.id!==e.pointerId)return;const moved=drag.moved;drag=null;b.classList.remove('dragging');try{if(b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId)}catch{}if(moved){suppressClick=true;onMove(current());setTimeout(()=>suppressClick=false,350);}}
    b.addEventListener('pointerup',finish);b.addEventListener('pointercancel',finish);
    b.addEventListener('click',e=>{if(suppressClick){e.preventDefault();suppressClick=false;return;}if(admin)return;const open=b.classList.toggle('open');b.setAttribute('aria-expanded',String(open));});
    b.addEventListener('keydown',e=>{const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(dirs[e.key]){e.preventDefault();const [dx,dy]=dirs[e.key],p=current(),step=e.shiftKey?5:1.5;position({x:p.x+dx*step,y:p.y+dy*step},true);}if(e.key==='Escape'){b.classList.remove('open');b.setAttribute('aria-expanded','false');}});
    wrap.append(b);return b;
  }
  function renderLanterns(rows,force=false){
    const clean=(Array.isArray(rows)?rows:[]).filter(r=>r&&typeof r.id==='string'&&typeof r.message==='string'&&r.message.trim()).slice(0,5);
    if(byId('lanterns').querySelector('.dragging'))return;latestRows=clean;const key=JSON.stringify(clean.map(r=>[r.id,r.message,r.x,r.y]));if(!force&&key===approvedKey)return;approvedKey=key;
    const wrap=byId('lanterns');wrap.querySelectorAll('.lantern:not(.own)').forEach(n=>n.remove());
    clean.forEach((row,i)=>{const slot=slots[i],position=savedPosition(localPositions[row.id]||((row.x!=null&&row.y!=null)?{x:row.x,y:row.y}:null),slot);createLantern(row,{...slot,left:position.x,top:position.y},{onMove:p=>saveLocal(row.id,p)});});
    if(ownId&&clean.some(x=>x.id===ownId))wrap.querySelector('.own')?.remove();
  }
  function showOwnLantern(message){byId('lanterns').querySelector('.own')?.remove();createLantern({message,id:ownId||'own'},{left:64,top:25,size:56,speed:6},{own:true,onMove:p=>{}});}
  function showSummary(summary){const v=byId('voices');byId('summary').textContent=summary||'';v.hidden=!summary;}
  function validate(){counter.textContent=msg.value.length+' / 250';const ok=msg.value.trim().length>0&&msg.value.length<=250;submit.disabled=!ok||submitting||submitted;if(ok){error.textContent='';msg.removeAttribute('aria-invalid');}return ok;}
  byId('release').addEventListener('click',()=>{if(submitting||submitted)return;error.textContent='';status.textContent='';clearPointer();dialog.showModal();validate();setTimeout(()=>msg.focus(),0);});
  byId('close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>byId('release').focus());
  msg.addEventListener('input',()=>{validate();status.textContent='';});
  for(const b of document.querySelectorAll('[data-close]'))b.addEventListener('click',()=>byId(b.dataset.close).close());
  for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
  async function jsonFetch(url,opts={}){
    const controller=new AbortController();const t=setTimeout(()=>controller.abort(),15000);
    try{const response=await fetch(url,{cache:'no-store',credentials:'same-origin',...opts,signal:controller.signal,headers:{Accept:'application/json',...(opts.body?{'Content-Type':'application/json'}:{}),...opts.headers}});
      let data;try{data=await response.json()}catch{data={error:'Unexpected response.'}};if(!response.ok){const err=new Error(data.error||'Request failed.');err.status=response.status;throw err;}return data;
    }finally{clearTimeout(t)}
  }
  function post(url,payload,method='POST'){return jsonFetch(url,{method,body:JSON.stringify(payload)});}
  async function refreshPublic(){
    if(closed||readPending||document.hidden)return;readPending=true;
    try{const data=await jsonFetch(API);if(!Array.isArray(data.approvedLanterns))return;renderLanterns(data.approvedLanterns);const newSummary=typeof data.summary==='string'?data.summary:null;
      if(!submitted){baselineSummary=newSummary;return;}
      if(showAfterSubmit&&newSummary&&newSummary!==baselineSummary&&Date.now()<=ownPollDeadline){byId('ack').classList.remove('show');byId('ack').textContent='';showSummary(newSummary);showAfterSubmit=false;}
    }catch{}finally{readPending=false;}
  }
  function scheduleRefresh(){clearTimeout(refreshTimer);if(closed)return;refreshTimer=setTimeout(async()=>{await refreshPublic();scheduleRefresh();},30000);}
  const initialRead=refreshPublic();scheduleRefresh();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshPublic();scheduleRefresh();}});
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(submitting||submitted)return;
    if(!validate()){error.textContent='Enter a message between 1 and 250 characters.';msg.setAttribute('aria-invalid','true');msg.focus();return;}
    const message=msg.value.trim();submitting=true;submit.disabled=true;byId('release').disabled=true;status.textContent='Sending your lantern…';
    await initialRead;
    try{const data=await post(API,{message});if(!data.success)throw Error('Submission could not be confirmed.');
      ownId=data.id;submitted=true;dialog.close();msg.value='';showOwnLantern(message);
      const ack=byId('ack');ack.textContent='Your lantern is lighting up the sky! 🏮 Thank you for sharing a little gratitude. Your heartfelt message is awaiting the card owner’s approval. Once approved, it can become part of our collective holiday story.';ack.classList.add('show');
      showSummary(null);byId('release').textContent='Lantern released';byId('release').disabled=true;ownPollDeadline=Date.now()+600000;showAfterSubmit=true;
    }catch(e){status.textContent=e.status===429?'Please wait a little before releasing another lantern.':e.status===400?'Please check your message and try again.':'We could not confirm your submission. Please do not resend automatically; check with the postcard owner.';}
    finally{submitting=false;byId('release').disabled=submitted;validate();}
  });
  // Public, paginated drawer. Not a moderation surface.
  let wishesOffset=0,wishesBusy=false,wishesSeen=new Set();
  function dateText(d){if(!d)return '';try{return new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(d))}catch{return '';}}
  function wishCard(row,admin=false,rank=0,approvedCount=0){
    const el=document.createElement('article');el.className='wish-card';
    if(admin){const badge=document.createElement('span');badge.className='badge '+row.status;badge.textContent=row.status;el.append(badge);if(rank){const label=document.createElement('span');label.className='rank-badge'+(rank<=5?' featured':'');label.textContent='#'+rank+(rank<=5?' · On postcard':'');el.append(label);}}
    const p=document.createElement('p');p.textContent=row.message;el.append(p);
    const t=document.createElement('time');t.textContent=dateText(row.approved_at||row.created_at);el.append(t);
    if(admin){
      el.dataset.wishId=row.id;
      if(rank){
        el.classList.add('queue-card');el.dataset.rank=rank;
        const handle=document.createElement('button');handle.type='button';handle.className='drag-handle';handle.title='Drag to reorder';handle.setAttribute('aria-label','Reorder wish '+rank+'; drag or use arrow keys');handle.disabled=approvedCount<2;
        handle.innerHTML='<svg viewBox="0 0 20 24" aria-hidden="true"><circle cx="6" cy="5" r="1.8"/><circle cx="14" cy="5" r="1.8"/><circle cx="6" cy="12" r="1.8"/><circle cx="14" cy="12" r="1.8"/><circle cx="6" cy="19" r="1.8"/><circle cx="14" cy="19" r="1.8"/></svg>';
        el.prepend(handle);attachQueueHandle(handle,el,row,rank,approvedCount);
      }
      const actions=document.createElement('div');actions.className='panel-actions';
      const actionButton=(label,cls,task)=>{
        const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.addEventListener('click',()=>{
          if(task.action==='delete'&&!window.confirm('Permanently delete this wish? It will be removed from the postcard, archive and admin list. This cannot be undone.'))return;
          performAdminAction(task);
        });actions.append(b);
      };
      for(const [st,label] of [['approved','Approve'],['rejected','Reject']]){
        if(row.status===st)continue;actionButton(label,st==='approved'?'approve-btn':'reject-btn',{action:'moderate',id:row.id,status:st});
      }
      actionButton('Delete','delete-btn',{action:'delete',id:row.id,confirm:true});el.append(actions);
    }
    return el;
  }
  async function performAdminAction(task,focusId=null){
    if(adminBusy||adminActionBusy)return;
    adminActionBusy=true;const buttons=Array.from(byId('admin-list').querySelectorAll('button'));const prior=buttons.map(x=>x.disabled);buttons.forEach(x=>x.disabled=true);
    const notice=byId('admin-notice');notice.textContent='Saving…';
    const queueAction=task.action==='move'||task.action==='reorder';
    const loaded=adminRows.length,scroller=queueScroller(),scroll=scroller.scrollTop;
    try{
      await post('/api/admin',task,'PATCH');await loadAdmin(true);
      // Keep the loaded queue and scroll position, even when dragged across pages.
      while(queueAction&&adminRows.length<loaded&&!byId('admin-more').hidden){const n=adminRows.length;await loadAdmin(false);if(n===adminRows.length)break;}
      if(queueAction)scroller.scrollTop=scroll;
      await refreshPublic();notice.textContent=task.action==='delete'?'Wish deleted.':queueAction?'Display order saved.':'Wish updated.';
    }catch(e){
      if(queueAction)await loadAdmin(true);else buttons.forEach((x,i)=>x.disabled=prior[i]);
      notice.textContent=e.message;
    }finally{adminActionBusy=false;if(focusId)byId('admin-list').querySelector('[data-wish-id="'+focusId+'"] .drag-handle')?.focus({preventScroll:true});}
  }
  function queueScroller(){return window.matchMedia('(min-width:1101px)').matches?adminPanel.querySelector('.admin-messages'):adminPanel;}
  function attachQueueHandle(handle,card,row,rank,total){
    let drag=null;
    const clearTarget=()=>{if(drag?.target)drag.target.classList.remove('drop-before','drop-after');if(drag){drag.target=null;drag.placement=null;}};
    function locate(x,y){
      if(!drag?.active)return;
      clearTarget();const list=byId('admin-list'),rect=list.getBoundingClientRect();
      if(x<rect.left-30||x>rect.right+30||y<rect.top-30||y>rect.bottom+30)return;
      const cards=[...list.querySelectorAll('.queue-card')].filter(c=>c!==card);
      if(!cards.length)return;
      let next=cards.find(c=>y<c.getBoundingClientRect().top+c.getBoundingClientRect().height/2);
      drag.target=next||cards[cards.length-1];drag.placement=next?'before':'after';drag.target.classList.add('drop-'+drag.placement);
    }
    function autoScroll(){
      if(!drag?.active)return;const scroller=queueScroller(),r=scroller.getBoundingClientRect(),head=(scroller===adminPanel?adminPanel.querySelector('.panel-header'):scroller.querySelector('.queue-toolbar')).getBoundingClientRect();
      const min=Math.max(r.top,head.bottom)+38,max=r.bottom-52;let step=0;
      if(drag.y<min)step=-Math.min(20,Math.ceil((min-drag.y)/4));else if(drag.y>max)step=Math.min(20,Math.ceil((drag.y-max)/4));
      if(step){scroller.scrollTop+=step;locate(drag.x,drag.y);}
      drag.frame=requestAnimationFrame(autoScroll);
    }
    handle.addEventListener('pointerdown',e=>{
      if(adminBusy||adminActionBusy||handle.disabled||(e.pointerType==='mouse'&&e.button!==0))return;
      drag={pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,active:false};handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove',e=>{
      if(!drag||drag.pointer!==e.pointerId)return;drag.x=e.clientX;drag.y=e.clientY;
      if(!drag.active&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5)return;
      e.preventDefault();
      if(!drag.active){
        drag.active=true;card.classList.add('queue-dragging');adminPanel.classList.add('queue-active');
        const ghost=document.createElement('div');ghost.className='queue-ghost';ghost.setAttribute('aria-hidden','true');ghost.textContent=row.message;adminPanel.append(ghost);drag.ghost=ghost;drag.frame=requestAnimationFrame(autoScroll);
      }
      drag.ghost.style.left=Math.min(e.clientX+18,Math.max(8,innerWidth-270))+'px';drag.ghost.style.top=Math.max(8,Math.min(e.clientY-20,innerHeight-90))+'px';
      locate(e.clientX,e.clientY);
    });
    function finish(e,cancelled=false){
      if(!drag||drag.pointer!==e.pointerId)return;
      const {active,target,placement,ghost,frame}=drag;
      clearTarget();drag=null;if(frame)cancelAnimationFrame(frame);ghost?.remove();card.classList.remove('queue-dragging');adminPanel.classList.remove('queue-active');
      if(handle.hasPointerCapture(e.pointerId))handle.releasePointerCapture(e.pointerId);
      if(!cancelled&&active&&target&&placement){
        const same=placement==='before'?card.nextElementSibling===target:card.previousElementSibling===target;
        if(!same)performAdminAction({action:'reorder',id:row.id,targetId:target.dataset.wishId,placement},row.id);
      }
    }
    handle.addEventListener('pointerup',e=>finish(e));handle.addEventListener('pointercancel',e=>finish(e,true));handle.addEventListener('lostpointercapture',e=>finish(e,true));
    handle.addEventListener('keydown',e=>{
      const direction=e.key==='ArrowUp'?'up':e.key==='ArrowDown'?'down':null;if(!direction)return;e.preventDefault();
      if((direction==='up'&&rank===1)||(direction==='down'&&rank===total))return;
      performAdminAction({action:'move',id:row.id,direction},row.id);
    });
  }
  async function loadWishes(reset=false){if(wishesBusy)return;wishesBusy=true;const list=byId('wishes-list'),notice=byId('wishes-notice'),more=byId('wishes-more');if(reset){wishesOffset=0;wishesSeen.clear();list.replaceChildren();}notice.textContent='Loading wishes…';more.disabled=true;
    try{const data=await jsonFetch(API+'?all=1&offset='+wishesOffset);for(const row of data.wishes||[]){if(wishesSeen.has(row.id))continue;wishesSeen.add(row.id);list.append(wishCard(row));}wishesOffset=data.nextOffset??wishesOffset;more.hidden=data.nextOffset==null;byId('wishes-count').textContent=data.total===1?'1 approved wish':data.total+' approved wishes';notice.textContent=wishesSeen.size?'':'No wishes have been approved yet. Be the first to share.';
    }catch(e){notice.textContent='Wishes could not be loaded. Please try again.';more.hidden=false;}finally{wishesBusy=false;more.disabled=false;}
  }
  byId('view-wishes').addEventListener('click',()=>{clearPointer();byId('wishes-panel').showModal();loadWishes(true);});
  byId('wishes-more').addEventListener('click',()=>loadWishes(false));
  byId('reset-local-layout').addEventListener('click',()=>{localPositions={};try{localStorage.removeItem(storageKey)}catch{}renderLanterns(latestRows,true);byId('wishes-notice').textContent='Your local layout was reset.';});
  // The setup token stays in memory, never in storage, queries or repository code.
  let setupToken=null;
  if(location.hash.startsWith('#admin-setup=')){try{setupToken=decodeURIComponent(location.hash.slice(13));}catch{}history.replaceState(null,'',location.pathname+location.search);}
  const login=byId('admin-login'),adminPanel=byId('admin-panel');let adminFilter='pending',adminOffset=0,adminBusy=false,adminActionBusy=false,adminTop=[],adminInitialized=false;
  function openLogin(isSetup){byId('admin-title').textContent=isSetup?'Create admin account':'Welcome back';byId('admin-login-desc').textContent=isSetup?'Choose one username and a strong password. This setup link is single-use.':'Sign in to review and arrange wishes.';byId('login-submit').textContent=isSetup?'Create admin':'Sign in';byId('admin-password').autocomplete=isSetup?'new-password':'current-password';byId('login-status').textContent='';if(!login.open)login.showModal();}
  async function enterAdmin(){
    clearPointer();try{const state=await jsonFetch('/api/admin?mode=status');adminInitialized=state.initialized;if(state.authenticated){if(login.open)login.close();adminPanel.showModal();loadAdmin(true);return;}openLogin(!state.initialized&&!!setupToken);if(!state.initialized&&!setupToken)byId('login-status').textContent='Admin is not set up yet. Use the private one-time setup link.';}catch{openLogin(false);byId('login-status').textContent='Administration is temporarily unavailable.';}
  }
  byId('admin-toggle').addEventListener('click',enterAdmin);
  byId('login-form').addEventListener('submit',async e=>{
    e.preventDefault();const b=byId('login-submit');if(b.disabled)return;b.disabled=true;byId('login-status').textContent='Please wait…';
    let username=byId('admin-username').value,password=byId('admin-password').value;
    try{const isSetup=!adminInitialized&&!!setupToken;await post('/api/admin',{action:isSetup?'setup':'login',username,password,...(isSetup?{setupToken}:{})});setupToken=null;adminInitialized=true;login.close();adminPanel.showModal();loadAdmin(true);}
    catch(e){byId('login-status').textContent=e.message;}finally{byId('admin-password').value='';password='';b.disabled=false;}
  });
  byId('logout').addEventListener('click',async()=>{try{await post('/api/admin',{action:'logout'});adminPanel.close();adminRows=[];adminTop=[];adminPositions.clear();}catch(e){byId('admin-notice').textContent=e.message;}});
  function renderAdminBoard(rows,reset=false){adminTop=rows||[];const wrap=byId('admin-lanterns');wrap.replaceChildren();if(reset)adminPositions.clear();
    adminTop.forEach((row,i)=>{const slot=slots[i],position=adminPositions.get(row.id)||savedPosition(row.x!=null&&row.y!=null?{x:row.x,y:row.y}:null,slot);
      adminPositions.set(row.id,position);createLantern(row,{...slot,left:position.x,top:position.y},{admin:true,adminRank:i+1,board:byId('admin-board'),wrap,onMove:p=>{adminPositions.set(row.id,p);byId('layout-state').textContent='Unsaved changes';}});
    });
    byId('layout-save').disabled=!adminTop.length;byId('layout-reset').disabled=!adminTop.length;byId('layout-state').textContent=adminTop.length?adminTop.length+' featured on postcard':'No approved lanterns';
  }
  function updateCounts(counts){const wrap=byId('admin-counts');wrap.replaceChildren();for(const name of ['pending','approved','rejected']){const card=document.createElement('div');card.className='metric';const n=document.createElement('strong');n.textContent=Number(counts?.[name]||0);const l=document.createElement('span');l.textContent=name[0].toUpperCase()+name.slice(1);card.append(n,l);wrap.append(card);}}
  async function loadAdmin(reset=false){if(adminBusy)return;adminBusy=true;const list=byId('admin-list'),notice=byId('admin-notice'),more=byId('admin-more');if(reset){adminOffset=0;adminRows=[];list.replaceChildren();}notice.textContent='Loading…';more.disabled=true;
    try{const data=await jsonFetch('/api/admin?mode=dashboard&status='+encodeURIComponent(adminFilter)+'&offset='+adminOffset);for(const [i,row] of (data.wishes||[]).entries()){if(adminRows.some(r=>r.id===row.id))continue;adminRows.push(row);list.append(wishCard(row,true,adminFilter==='approved'?adminOffset+i+1:0,Number(data.counts?.approved||0)));}adminOffset=data.nextOffset??adminOffset;more.hidden=data.nextOffset==null;updateCounts(data.counts);if(reset)renderAdminBoard(data.top,true);notice.textContent=adminRows.length?'':'No '+(adminFilter==='all'?'':adminFilter+' ')+'messages.';
    }catch(e){if(e.status===401){adminPanel.close();openLogin(false);}else{notice.textContent=e.message;more.hidden=false;}}finally{adminBusy=false;more.disabled=false;}
  }
  byId('admin-filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b||adminBusy||adminActionBusy)return;adminFilter=b.dataset.filter;byId('order-hint').hidden=adminFilter!=='approved';byId('admin-list-title').textContent=adminFilter==='approved'?'Public display order':'All lantern messages';byId('admin-filters').querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));loadAdmin(true);});
  byId('admin-refresh').addEventListener('click',()=>{if(!adminActionBusy)loadAdmin(true)});byId('admin-more').addEventListener('click',()=>{if(!adminActionBusy)loadAdmin(false)});
  byId('layout-expand').addEventListener('click',()=>{
    const expanded=adminPanel.classList.toggle('layout-expanded'),b=byId('layout-expand');b.setAttribute('aria-pressed',String(expanded));b.querySelector('span').textContent=expanded?'Show wish queue':'Expand preview';byId('admin-board').scrollIntoView({block:'nearest',behavior:'auto'});
  });
  adminPanel.addEventListener('close',()=>{adminPanel.classList.remove('layout-expanded');const b=byId('layout-expand');b.setAttribute('aria-pressed','false');b.querySelector('span').textContent='Expand preview';});
  byId('layout-reset').addEventListener('click',()=>{adminPositions.clear();adminTop.forEach((r,i)=>adminPositions.set(r.id,{x:slots[i].left,y:slots[i].top}));renderAdminBoard(adminTop);byId('layout-state').textContent='Unsaved changes';});
  byId('layout-save').addEventListener('click',async()=>{const b=byId('layout-save');b.disabled=true;const status=byId('layout-status');status.textContent='Saving…';try{const positions=adminTop.map(r=>({id:r.id,...adminPositions.get(r.id)}));await post('/api/admin',{action:'layout',positions},'PATCH');status.textContent='Layout saved for visitors.';byId('layout-state').textContent='Saved';await refreshPublic();}catch(e){status.textContent=e.message;if(e.status===409)await loadAdmin(true);}finally{b.disabled=!adminTop.length;}});
  if(setupToken)enterAdmin();
  window.addEventListener('pagehide',()=>{soundRequested=false;ambience.pause();soundUI(false);clearPointer();closed=true;clearTimeout(refreshTimer);});
  renderLanterns([]);showSummary(null);validate();
})();
