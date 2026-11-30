
(() => {
  'use strict';
  const host = document.querySelector('#flexible-player');
  if (!host || !window.SF_FLEXIBLE) return;
  const el = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls || ''; if (text !== undefined) n.textContent = text; return n; };
  const paths = {play:'<path d="m8 5 11 7-11 7Z"/>',pause:'<path d="M8 5v14M16 5v14"/>',next:'<path d="m5 5 10 7-10 7ZM19 5v14"/>',replay:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',user:'<circle cx="12" cy="8" r="3.5" fill="currentColor" stroke="none"/><path d="M4 21v-1a8 8 0 0 1 16 0v1Z" fill="currentColor" stroke="none"/>',send:'<path d="M20 5v8a3 3 0 0 1-3 3H4m5-5-5 5 5 5"/>',robot:'<rect x="4" y="7" width="16" height="14" rx="4"/><path d="M12 3v4M8 12h.01M16 12h.01M9 17h6M1 12v4m22-4v4"/>',chat:'<path d="M20 14a3 3 0 0 1-3 3H9l-5 4V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3Z"/>'};
  const svg = name => { const n=document.createElementNS('http://www.w3.org/2000/svg','svg'); for (const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) n.setAttribute(k,v); n.innerHTML=paths[name];return n; };
  const btn = (label, action, name) => {const b=el('button',name?'icon-button':'');b.type='button';b.setAttribute('aria-label',label);b.title=label;if(name)b.append(svg(name));else b.textContent=label;b.addEventListener('click',action);return b;};
  const clock = t => `${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
  const INITIAL_TYPING_MS=1200, STARTUP_MS=500;
  const players=[];
  let active=null;
  const select = player => {
    if(player.video.ended)player.seek(0);
    if(player.phase==='idle')player.begin();
    active=player;
    for(const p of players){p.wanted=p===player;if(p!==player){p.commandWrap.classList.remove('prompt-open');p.command.setAttribute('aria-expanded','false');}p.reconcile();p.update();}
  };

  const advance = player => {
    const index=players.indexOf(player);
    const next=Array.from({length:players.length},(_,i)=>players[(index+i+1)%players.length]).find(p=>!p.failed);
    if(!next){player.wanted=false;player.reconcile();return;}
    next.seek(0);select(next);
    const rect=next.frame.getBoundingClientRect();
    if(rect.bottom<=0||rect.top>=innerHeight){
      next.card.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
  };
  class InteractionReplay {
    constructor(data) {
      this.data=data;this.language=data.language||'zh';this.wanted=false;this.visible=false;this.loaded=false;this.pending=false;this.failed=false;this.speed=2;this.time=0;this.lastIndex=-1;this.phase='idle';this.phaseElapsed=0;this.phaseClock=null;
      this.card=el('article','flex-card');this.card.dataset.clip=data.id;
      this.frame=el('div','video-frame flex-frame');this.video=el('video');this.video.muted=true;this.video.playsInline=true;this.video.loop=false;this.video.preload='none';this.video.poster=data.poster;this.video.setAttribute('playsinline','');this.video.setAttribute('disablepictureinpicture','');this.video.setAttribute('aria-label','Semantic Forcing interaction replay');this.frame.append(this.video);
      this.error=el('div','video-error','Video unavailable');this.error.hidden=true;this.frame.append(this.error);
      const overlay=el('div','flex-interaction');
      this.commandWrap=el('div','flex-command-wrap');
      this.command=btn('Show current prompt',()=>{if(this.phase==='idle'){select(this);return;}if(this.phase==='typing')return;this.commandWrap.classList.remove('prompt-dismissed');const open=this.commandWrap.classList.toggle('prompt-open');this.command.setAttribute('aria-expanded',String(open));});
      this.command.className='flex-command';this.command.setAttribute('aria-expanded','false');this.command.setAttribute('aria-controls',`flex-prompt-${data.id}`);this.command.title='Hover or click for the full prompt';
      const avatar=el('span','flex-user-avatar');avatar.append(svg('user'));this.command.replaceChildren(avatar);this.draft=el('span','flex-draft');this.draft.lang=this.language==='en'?'en':'zh-CN';this.state=el('span','flex-state');this.sendKey=el('span','flex-send-key','↵');this.sendKey.setAttribute('aria-hidden','true');const receipt=el('span','flex-receipt');receipt.append(this.state,this.sendKey);this.command.append(this.draft,receipt);
      this.text=el('div','flex-full-prompt');this.text.lang=this.language==='en'?'en':'zh-CN';this.text.id=`flex-prompt-${data.id}`;
      this.commandWrap.append(this.command,this.text);
      this.robot=el('div','flex-system');const mark=el('img','flex-system-mark');mark.src='assets/ui/mark-mono.svg';mark.alt='Semantic Forcing';mark.width=32;mark.height=32;this.robot.append(mark);const status=el('span','flex-system-copy');this.robotState=el('strong');this.robotHint=el('small');status.append(this.robotState,this.robotHint);this.robot.append(status);
      overlay.append(this.commandWrap,this.robot);
      this.activate=btn('Play this video',()=>select(this),'play');this.activate.className='flex-activate';this.activate.append(el('span','','Start'));this.frame.append(this.activate);
      this.launch=el('div','flex-launch-layer');this.launch.append(el('span','flex-launch-spinner'),el('span','flex-launch-label','Starting'));this.launch.setAttribute('aria-hidden','true');this.frame.append(this.launch);
      this.video.addEventListener('click',()=>{if(active!==this||!this.wanted)select(this);else{this.wanted=false;this.reconcile();this.update();}});
      this.command.addEventListener('keydown',e=>{if(e.key==='Escape'){this.commandWrap.classList.remove('prompt-open');this.commandWrap.classList.add('prompt-dismissed');this.command.setAttribute('aria-expanded','false');}});
      const positionPrompt=()=>{this.commandWrap.classList.toggle('prompt-below',this.commandWrap.getBoundingClientRect().top<this.text.scrollHeight+18);};
      this.commandWrap.addEventListener('mouseenter',positionPrompt);this.command.addEventListener('focus',positionPrompt);
      this.commandWrap.addEventListener('mouseleave',()=>this.commandWrap.classList.remove('prompt-dismissed'));
      const controls=el('div','control-main flex-controls');this.play=btn('Play',()=>{if(this.failed)return;if(active!==this||!this.wanted)select(this);else{this.wanted=false;this.reconcile();this.update();}},'play');const reset=btn('Replay',()=>{this.seek(0);select(this);},'replay');
      this.slider=el('input','timeline');this.slider.type='range';this.slider.min='0';this.slider.max=String(data.duration);this.slider.step='.01';this.slider.value='0';this.slider.setAttribute('aria-label','Interaction playback progress');this.slider.addEventListener('input',()=>{const t=Number(this.slider.value);if(active!==this)select(this);this.seek(t);});
      this.clock=el('output','clock');const speeds=el('div','speed-buttons');speeds.setAttribute('role','group');speeds.setAttribute('aria-label','Playback speed');
      [1,2].forEach(rate=>{const b=btn(`${rate}×`,()=>{this.speed=rate;this.video.playbackRate=rate;[...speeds.children].forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});});b.setAttribute('aria-label',`${rate}x playback speed`);b.classList.toggle('active',rate===2);b.setAttribute('aria-pressed',String(rate===2));speeds.append(b);});
      const next=btn('Next video',()=>advance(this),'next');controls.append(this.play,reset,next,this.slider,this.clock,speeds);
      this.card.append(overlay,this.frame,controls);host.append(this.card);
      this.video.addEventListener('loadedmetadata',()=>{this.video.playbackRate=this.speed;this.video.currentTime=Math.min(this.time,this.video.duration-.01);this.reconcile();});
      this.video.addEventListener('error',()=>{this.failed=true;this.error.hidden=false;this.reconcile();});
      this.video.addEventListener('ended',()=>{this.update();if(active===this&&this.wanted&&this.visible&&!document.hidden)advance(this);});
      this.video.addEventListener('timeupdate',()=>this.update());
      this.video.addEventListener('seeked',()=>this.update());
      this.update();this.frame._interaction=this;observer.observe(this.frame);
    }
    begin(){this.phase='typing';this.phaseElapsed=0;this.phaseClock=null;}
    suspendPhase(){if(this.phaseClock!==null){this.phaseElapsed+=performance.now()-this.phaseClock;this.phaseClock=null;}}
    seek(t){
      this.time=Math.max(0,Math.min(this.data.duration-.05,t));this.phase=this.time===0?'idle':'playing';this.phaseElapsed=0;this.phaseClock=null;
      if(this.video.readyState>=1)this.video.currentTime=this.time;this.update(this.time);
    }
    reconcile(){
      this.card.classList.toggle('is-active',active===this);this.activate.hidden=this.wanted||this.failed;
      const action=this.wanted?'Pause':'Play';if(this.play.title!==action){this.play.replaceChildren(svg(this.wanted?'pause':'play'));this.play.title=action;this.play.setAttribute('aria-label',action);}this.play.setAttribute('aria-pressed',String(this.wanted));
      if(!this.visible||document.hidden||!this.wanted||this.failed){this.suspendPhase();this.video.pause();return;}
      if(this.video.ended&&!this.video.seeking){advance(this);return;}
      if(!this.loaded){this.loaded=true;this.video.src=this.data.src;this.video.playbackRate=this.speed;this.video.load();}
      if(this.phase==='idle')this.begin();
      if(this.phase==='typing'||this.phase==='starting'){
        const now=performance.now();if(this.phaseClock!==null)this.phaseElapsed+=now-this.phaseClock;this.phaseClock=now;
        if(this.phase==='typing'&&this.phaseElapsed>=INITIAL_TYPING_MS){this.phase='starting';this.phaseElapsed=0;}
        if(this.phase==='starting'&&this.phaseElapsed>=STARTUP_MS&&this.video.readyState>=3&&!this.video.seeking){this.phase='playing';this.phaseElapsed=0;this.phaseClock=null;}
        else{this.video.pause();return;}
      }
      if(this.video.paused&&!this.pending&&this.video.readyState>=2){this.pending=true;this.video.play().then(()=>{if(active!==this||!this.wanted||!this.visible||document.hidden)this.video.pause();}).catch(e=>{if(e.name==='NotAllowedError'){this.wanted=false;this.reconcile();}}).finally(()=>{this.pending=false;});}
    }
    update(seekTime){
      const t=seekTime??(this.video.readyState>=1?this.video.currentTime:this.time);this.time=t;this.slider.value=String(t);this.clock.textContent=clock(t);
      const index=Math.max(0,lastMatchingIndex(this.data.events,e=>t>=e.displayStart));const current=this.data.events[index];
      const idle=this.phase==='idle', initialTyping=this.phase==='typing', initialStarting=this.phase==='starting';
      this.card.classList.toggle('is-unstarted',idle);this.card.classList.toggle('is-initializing',initialTyping||initialStarting);
      this.text.hidden=idle||initialTyping;this.text.textContent=idle||initialTyping?'':current[this.language];
      this.command.title=idle?'Start this interaction':'Hover or click for the full prompt';this.command.setAttribute('aria-label',idle?'Start interaction':'Show current prompt');
      const next=this.data.events[index+1];const typing=initialTyping||(this.phase==='playing'&&Boolean(next&&t>=next.displayStart-2.4));
      const sent=initialStarting||(this.phase==='playing'&&t-current.displayStart<3.6);
      this.command.classList.toggle('is-typing',typing);this.command.classList.toggle('is-sent',!typing&&sent);this.command.classList.toggle('is-settled',!idle&&!typing&&!sent);this.command.classList.toggle('is-empty',idle);
      if(idle){this.draft.textContent='Start an interaction…';this.draft.lang='en';this.state.textContent='';}
      else if(initialTyping){const letters=Array.from(this.language==='en'?this.data.events[0].short_en:this.data.events[0].short);const count=Math.min(letters.length,Math.floor(letters.length*this.phaseElapsed/INITIAL_TYPING_MS));this.draft.textContent=letters.slice(0,count).join('');this.draft.lang=this.language==='en'?'en':'zh-CN';this.state.textContent='Typing…';}
      else if(typing){const letters=Array.from(this.language==='en'?next.short_en:next.short);const count=Math.max(1,Math.ceil(letters.length*(t-(next.displayStart-2.4))/2.4));this.draft.textContent=letters.slice(0,count).join('');this.draft.lang=this.language==='en'?'en':'zh-CN';this.state.textContent='Typing…';}
      else{this.draft.textContent=this.language==='en'?current.short_en:current.short;this.draft.lang=this.language==='en'?'en':'zh-CN';this.state.textContent=sent?'Sent':'';}
      const pressed=(initialStarting&&this.phaseElapsed<350)||(this.phase==='playing'&&index>0&&t-current.displayStart<.6);
      this.sendKey.classList.toggle('is-pressed',pressed);this.sendKey.classList.toggle('is-confirmed',!idle&&!typing&&!sent);this.sendKey.textContent=!idle&&!typing&&!sent?'✓':'↵';
      const enabled=active===this&&this.wanted&&this.visible&&!document.hidden&&!this.failed;
      const streaming=enabled&&this.phase==='playing'&&!this.video.paused&&!this.video.seeking&&this.video.readyState>=3;
      const starting=enabled&&initialStarting;
      this.card.classList.toggle('is-playing',streaming);this.card.classList.toggle('is-inputting',enabled&&typing);this.card.classList.toggle('is-launching',starting);
      this.launch.setAttribute('aria-hidden',String(!starting));this.robot.classList.toggle('is-starting',starting);this.robot.classList.toggle('is-streaming',streaming);
      this.robotState.textContent=this.failed?'Unavailable':idle?'Ready':!enabled?'Paused':initialTyping?'Ready':initialStarting?'Starting':this.video.readyState<3||this.video.seeking?'Loading video':'Streaming';
      this.robotHint.textContent=enabled&&this.phase==='playing'?'Ready for instructions':'';this.robotHint.hidden=!this.robotHint.textContent;
    }

  }
  const observer=new IntersectionObserver(entries=>{for(const e of entries){const p=e.target._interaction;p.visible=e.isIntersecting&&e.intersectionRatio>.05;p.reconcile();}if(!active){const first=players.find(p=>p.visible);if(first)select(first);}}, {threshold:[0,.05,.1]});
  window.SF_FLEXIBLE.forEach(data=>players.push(new InteractionReplay(data)));
  document.addEventListener('visibilitychange',()=>players.forEach(p=>p.reconcile()));
  setInterval(()=>players.forEach(p=>{p.reconcile();if(p.visible)p.update();}),100);
})();
