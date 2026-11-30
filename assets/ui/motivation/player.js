
(() => {
  'use strict';
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const paths={play:'<path d="m8 5 11 7-11 7Z"/>',pause:'<path d="M8 5v14M16 5v14"/>',replay:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',user:'<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>'};
  const icon=name=>{const n=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const[k,v]of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))n.setAttribute(k,v);n.innerHTML=paths[name];return n;};
  const btn=(name,label,fn)=>{const b=el('button','cross-control');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.append(icon(name));b.addEventListener('click',fn);return b;};
  const logo=()=>{const n=el('img');n.src='assets/ui/mark.svg';n.alt='';n.width=18;n.height=18;return n;};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const configs=[
    {id:'cross-event-demo',kind:'cross',title:'Cross-Event Transition',baseline:'IAMFlow',key:'iamflow',media:{"sources": {"iamflow": "assets/02_motivation/iamflow/iamflow_case20.mp4", "ours": "assets/02_motivation/ours/ours_case20.mp4"}, "posters": {"iamflow": "assets/02_motivation/iamflow/iamflow_case20_poster.jpg", "ours": "assets/02_motivation/ours/ours_case20_poster.jpg"}},duration:10,driver:1,prompt:'Move an apple to the center of the table.',cot:'Lean forward to reach for and move the apple on the table.'},
    {id:'within-event-demo',kind:'within',title:'Within-Event Progression',baseline:'LongLive',key:'longlive',media:{"sources": {"longlive": "assets/02_motivation/longlive/longlive_case21.mp4", "ours": "assets/02_motivation/ours/ours_case21.mp4"}, "posters": {"longlive": "assets/02_motivation/longlive/longlive_case21_poster.jpg", "ours": "assets/02_motivation/ours/ours_case21_poster.jpg"}},duration:11,driver:0,prompt:'A waiter serves her a cup of coffee.'}
  ];
  class MotivationReplay {
    constructor(config){
      this.c=config;this.host=document.getElementById(config.id);this.time=0;this.wanted=true;this.visible=false;this.loaded=false;this.running=false;this.failed=false;this.raf=0;this.items=[];
      const h=this.host;h.classList.add('motivation-demo');h.dataset.kind=config.kind;
      const heading=el('div','cross-heading');heading.append(el('h3','',config.title));const controls=el('div','cross-controls');
      this.play=btn('pause',`Pause ${config.kind}-event comparison`,()=>{this.wanted=!this.wanted;this.refreshControl();this.reconcile();this.schedule();});
      controls.append(this.play,btn('replay',`Replay ${config.kind}-event comparison`,()=>{this.wanted=true;this.seek(0);this.refreshControl();this.schedule();}));heading.append(controls);
      this.input=el('div','cross-input');this.input.setAttribute('aria-label',config.kind==='cross'?'New instruction illustration':'Single instruction throughout this event');const user=el('span','cross-user');user.append(icon('user'));this.input.append(user);
      const draftWrap=el('span','cross-text-run');const full=el('span','cross-text-ghost',config.prompt);full.setAttribute('aria-hidden','true');this.draft=el('span','cross-draft');draftWrap.append(full,this.draft);this.input.append(draftWrap);
      if(config.kind==='cross'){const receipt=el('span','cross-receipt');this.state=el('span','cross-send-state');this.key=el('span','cross-send-key','↵');this.key.setAttribute('aria-hidden','true');receipt.append(this.state,this.key);this.input.append(receipt);}
      if(config.kind==='cross'){
        this.cotBox=el('div','cross-cot');this.cotBox.append(el('strong','cross-cot-label','CoT:'));this.cotBox.setAttribute('aria-label','Illustrative planning summary');
        const textWrap=el('span','cross-text-run');const ghost=el('span','cross-text-ghost',config.cot);ghost.setAttribute('aria-hidden','true');this.cotText=el('span','cross-cot-text');textWrap.append(ghost,this.cotText);this.cotBox.append(textWrap);
      }
      const pair=el('div','cross-pair');
      for(const [index,method]of [config.key,'ours'].entries()){
        const column=el('div','cross-column');const label=el('div',`cross-method${index===1?' cross-ours':''}`);if(index===1)label.append(logo());label.append(el('span','',index===1?'Ours':config.baseline));
        const frame=el('div','cross-frame');const video=el('video');video.muted=true;video.playsInline=true;video.preload='none';video.poster=config.media.posters[method];video.setAttribute('playsinline','');video.setAttribute('disablepictureinpicture','');video.setAttribute('aria-label',`${index===1?'Semantic Forcing':config.baseline} ${config.kind}-event excerpt`);frame.append(video);
        if(index===0){this.box=el('div',`cross-callout${config.kind==='within'?' within-callout':''}`);this.box.setAttribute('aria-hidden','true');this.box.append(el('span','',config.kind==='cross'?'Abrupt object appearance':'Repeated serving'));frame.append(this.box);}
        const error=el('div','cross-error','Video unavailable');error.hidden=true;frame.append(error);const item={video,method,pending:false};this.items.push(item);
        video.addEventListener('loadedmetadata',()=>{video.currentTime=this.mapping(index).time;this.reconcile();this.schedule();});
        video.addEventListener('error',()=>{this.failed=true;error.hidden=false;this.reconcile();});
        for(const event of ['canplay','seeked'])video.addEventListener(event,()=>{this.reconcile();this.schedule();});
        const caption=el('div','motivation-caption');
        if(index===0)this.baselineStatus=caption;else this.oursStatus=caption;
        column.append(label,frame,caption);
        if(index===1&&config.kind==='cross')label.append(this.cotBox);
        pair.append(column);
      }
      h.append(heading,this.input,pair);this.refreshControl();this.render();h._motivationReplay=this;observer.observe(h);
    }


    mapping(index){
      const t=this.time;
      if(this.c.kind==='within')return index===0?{time:t,rate:1}:{time:Math.min(t,9.96),rate:t>=9.96?0:1};
      if(index===1)return {time:t,rate:1};
      const slowStart=4.1,slowEnd=slowStart+.4/.15,holdEnd=slowEnd+.8;
      if(t<slowStart)return {time:t,rate:1};
      if(t<slowEnd)return {time:4.1+(t-slowStart)*.15,rate:.15};
      if(t<holdEnd)return {time:4.5,rate:0};
      return {time:4.5+(t-holdEnd),rate:1};
    }
    refreshControl(){const name=this.wanted?'pause':'play',label=`${this.wanted?'Pause':'Play'} ${this.c.kind}-event comparison`;this.play.replaceChildren(icon(name));this.play.title=label;this.play.setAttribute('aria-label',label);this.play.setAttribute('aria-pressed',String(this.wanted));}
    render(){
      const t=this.time,c=this.c;this.host.classList.toggle('is-restarting',this.running&&t<.18);
      if(c.kind==='cross'){
        const typing=t>=1&&t<4;this.draft.textContent=t<1?'New instruction…':reduced.matches?c.prompt:c.prompt.slice(0,Math.min(c.prompt.length,Math.ceil((t-1)/2.85*c.prompt.length)));
        this.draft.classList.toggle('is-placeholder',t<1);this.draft.classList.toggle('is-typing',typing&&!reduced.matches);this.input.classList.toggle('is-sent',t>=4);
        this.state.textContent=t<1?'':typing?'Typing':t<4.9?'Sent':'';this.key.classList.toggle('is-pressed',t>=4&&t<4.16);this.key.classList.toggle('is-released',t>=4.16&&t<4.3);this.key.textContent=t>=4.9?'✓':'↵';
        this.cotBox.classList.toggle('is-visible',t>=4.05);this.cotBox.setAttribute('aria-hidden',String(t<4.05));this.cotText.textContent=reduced.matches?c.cot:c.cot.slice(0,Math.max(0,Math.min(c.cot.length,Math.ceil((t-4.05)/.75*c.cot.length))));
        const marked=t>=4.1&&t<7.65;this.box.classList.toggle('is-visible',marked);this.box.setAttribute('aria-hidden',String(!marked));
        this.baselineStatus.textContent=t<4.1?'Previous event':'✗ Apple appears from nowhere';
        this.baselineStatus.classList.toggle('is-negative',t>=4.1);
        this.oursStatus.textContent=t<4?'Previous event':t<7.5?'✓ Reaching for the existing apple':'✓ Moving the existing apple';
        this.oursStatus.classList.toggle('is-positive',t>=4);
      }else{
        this.draft.textContent=c.prompt;
        this.baselineStatus.textContent=t<5?'Serving a cup':'✗ Repeated serving';this.baselineStatus.classList.toggle('is-negative',t>=5);
        this.oursStatus.textContent=t<4?'Approaching the table':t<7?'✓ Setting down the cup':'✓ Serving completed';this.oursStatus.classList.toggle('is-positive',t>=4);
        const marked=t>=5&&t<8.8;this.box.classList.toggle('is-visible',marked);this.box.setAttribute('aria-hidden',String(!marked));
      }
    }
    seek(t){this.time=Math.max(0,Math.min(this.c.duration-.02,t));this.running=false;this.items.forEach((item,index)=>{item.video.pause();if(item.video.readyState>=1)item.video.currentTime=this.mapping(index).time;});this.render();this.reconcile();}
    reconcile(){
      const enabled=this.wanted&&this.visible&&!document.hidden&&!this.failed;
      const ready=this.loaded&&this.items.every(({video})=>video.readyState>=3&&!video.seeking);
      if(!enabled||!ready){this.items.forEach(({video})=>video.pause());this.running=false;this.host.classList.remove('is-playing','is-restarting');return;}

      this.running=true;this.host.classList.add('is-playing');
      this.items.forEach((item,index)=>{
        const target=this.mapping(index),v=item.video;
        if(index!==this.c.driver&&Math.abs(v.currentTime-target.time)>.1){v.currentTime=target.time;}
        if(target.rate===0){v.pause();return;}
        v.playbackRate=target.rate;
        if(v.paused&&!item.pending){item.pending=true;v.play().then(()=>{if(!this.wanted||!this.visible||document.hidden||this.failed||this.mapping(index).rate===0)v.pause();}).catch(e=>{if(e.name==='NotAllowedError'){this.wanted=false;this.refreshControl();}}).finally(()=>{item.pending=false;});}
      });
    }
    tick(){this.raf=0;const master=this.items[this.c.driver].video;if(master.readyState>=1&&!master.seeking)this.time=master.currentTime;
      if(this.running&&(master.ended||this.time>=this.c.duration-.035))this.seek(0);
      this.reconcile();this.render();this.schedule();
    }
    schedule(){if(!this.raf&&this.visible&&!document.hidden&&this.wanted&&!this.failed)this.raf=requestAnimationFrame(()=>this.tick());}
  }
  const observer=new IntersectionObserver(entries=>{for(const entry of entries){const p=entry.target._motivationReplay;p.visible=entry.isIntersecting&&entry.intersectionRatio>=.15;if(p.visible&&!p.loaded){p.loaded=true;for(const{video,method}of p.items){video.src=p.c.media.sources[method];video.load();}}p.reconcile();p.schedule();}},{threshold:[0,.15]});
  const players=configs.filter(c=>document.getElementById(c.id)).map(c=>new MotivationReplay(c));
  document.addEventListener('visibilitychange',()=>players.forEach(p=>{p.reconcile();p.schedule();}));const motionChanged=()=>players.forEach(p=>p.render());if(reduced.addEventListener)reduced.addEventListener('change',motionChanged);else reduced.addListener(motionChanged);
})();
