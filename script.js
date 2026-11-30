'use strict';
function lastMatchingIndex(values,predicate){for(let i=values.length-1;i>=0;i--)if(predicate(values[i],i))return i;return -1;}
const D = window.SF_DATA;
const groups = [];
const $ = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; return el; };
const timeText = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

const eventIndex = (t, cueStarts) => Math.max(0, lastMatchingIndex(cueStarts,start => t >= start));
const icons = {
 play:'<path d="m8 5 11 7-11 7Z"/>',
 pause:'<path d="M8 5v14M16 5v14"/>',
 replay:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
 prompt:'<path d="M20 14a3 3 0 0 1-3 3H9l-5 4V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3Z"/><path d="M8 8h8M8 12h5"/>',
 fullscreen:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>'
};
function icon(name){const e=document.createElementNS('http://www.w3.org/2000/svg','svg');e.setAttribute('viewBox','0 0 24 24');e.setAttribute('fill','none');e.setAttribute('stroke','currentColor');e.setAttribute('stroke-width','2');e.setAttribute('stroke-linecap','round');e.setAttribute('stroke-linejoin','round');e.setAttribute('aria-hidden','true');e.innerHTML=icons[name];return e;}
function iconButton(name,label,action){const b=button('',label,action);b.className='icon-button';b.title=label;b.append(icon(name));return b;}
function button(text, label, action) {const b=$('button','',text);b.type='button';b.setAttribute('aria-label',label || text);b.addEventListener('click',action);return b;}
class VideoGroup {
  constructor(host, label, withPrompt=false, caseData=null) {
    const cueLead=withPrompt?D.comparisonCueLead:D.showcaseCueLead;
    this.eventStarts=D.eventStarts.map((start,i)=>i?Number((start-cueLead).toFixed(3)):0);
    this.isComparison=withPrompt;this.host=host;this.label=label;this.cards=[];this.time=0;this.speed=1;this.wanted=true;this.master=null;this.running=false;this.lastEvent=-1;
    this.controls=$('div','playback-controls');
    const main=$('div','control-main');
    this.play=iconButton('pause','Pause',()=>{this.wanted=!this.wanted;this.reconcile();});
    const reset=iconButton('replay','Replay',()=>this.seek(0));
    this.slider=$('input','timeline');this.slider.type='range';this.slider.min=0;this.slider.max=D.duration;this.slider.step=.01;this.slider.value=0;this.slider.setAttribute('aria-label',`${label}: playback progress`);
    this.slider.addEventListener('input',()=>this.seek(Number(this.slider.value)));
    const track=$('div','timeline-track');track.append(this.slider);
    const marks=$('div','timeline-marks');marks.setAttribute('aria-hidden','true');
    this.eventStarts.slice(1).forEach(start=>{const mark=$('i');mark.style.left=`${start/D.duration*100}%`;marks.append(mark);});track.append(marks);
    this.clock=$('output','clock','0:00 / 0:45');
    const speeds=$('div','speed-buttons');speeds.setAttribute('role','group');speeds.setAttribute('aria-label','Playback speed');
    for(const n of [1,2]){const b=button(`${n}×`,`${n}x playback speed`,()=>{const targets=this.isComparison?groups.filter(g=>g.isComparison):[this];targets.forEach(g=>g.setPlaybackSpeed(n));});b.classList.toggle('active',n===1);b.setAttribute('aria-pressed',String(n===1));speeds.append(b);}
    main.append(this.play,reset,track,this.clock,speeds);this.controls.append(main);
    this.eventButtons=$('div','event-jumps');
    this.eventStarts.forEach((start,i)=>{const b=button(`Event ${i+1}`,`${label}: jump to Event ${i+1}`,()=>this.seek(start));if(!withPrompt)b.title=`${D.eventStarts[i]}–${D.eventStarts[i+1]??D.duration}s`;b.style.left=`${start/D.duration*100}%`;this.eventButtons.append(b);});
    this.controls.classList.add('aligned-events');track.append(this.eventButtons);
    host.append(this.controls);
    if(withPrompt){this.prompt=$('div','comparison-prompt');this.prompt.lang=D.language==='en'?'en':'zh-CN';this.caseData=caseData;host.append(this.prompt);this.reservePromptHeight();}
    groups.push(this);
  }

  reservePromptHeight(){
    let measuredWidth=-1;
    const measure=(force=false)=>{
      const width=this.prompt.getBoundingClientRect().width;
      if(width<=0||(!force&&Math.abs(width-measuredWidth)<.5))return;
      measuredWidth=width;
      const probe=this.prompt.cloneNode(false);
      probe.setAttribute('aria-hidden','true');
      Object.assign(probe.style,{position:'absolute',visibility:'hidden',pointerEvents:'none',width:`${width}px`,height:'auto',minHeight:'0',top:'0',left:'0'});
      this.host.append(probe);
      const lang=this.caseData.language||D.language;let height=0;
      this.caseData.events.forEach((event,i)=>{
        probe.replaceChildren($('strong','',`Event ${i+1} · ${lang==='en'?event.short_en:event.short}`),$('p','',event[lang]));
        height=Math.max(height,probe.getBoundingClientRect().height);
      });
      probe.remove();this.prompt.style.minHeight=`${Math.ceil(height)}px`;
    };
    this.promptSizeObserver=new ResizeObserver(()=>requestAnimationFrame(()=>measure()));this.promptSizeObserver.observe(this.host);
    requestAnimationFrame(()=>measure());document.fonts.ready.then(()=>measure(true));
  }
  addCard(parent, src, caseData, label, showcase=false) {
    const card=$('article',`video-card${showcase?' showcase-card':''}${label.startsWith('Ours')?' ours-card':''}`);
    card.dataset.case=caseData.id;
    const frame=$('div','video-frame');frame.tabIndex=0;frame.setAttribute('aria-label',`${label} video`);
    const video=$('video');video.muted=true;video.playsInline=true;video.preload='none';video.setAttribute('playsinline','');video.setAttribute('disablepictureinpicture','');
    const item={card,frame,video,src,caseData,visible:false,loaded:false,lastEvent:-1,failed:false,playPending:false};
    frame.append(video);
    if(showcase){
      const overlay=$('div','prompt-overlay');overlay.lang=(D.showcaseLanguage||D.language)==='en'?'en':'zh-CN';overlay.id=`prompt-${caseData.id}`;item.overlay=overlay;frame.append(overlay);
      const promptButton=button('Prompt','Show full prompt',()=>{const open=frame.classList.toggle('prompt-open');promptButton.setAttribute('aria-expanded',String(open));});
      promptButton.prepend(icon('prompt'));promptButton.title='Hover or click to show prompt';promptButton.className='prompt-toggle';promptButton.setAttribute('aria-expanded','false');promptButton.setAttribute('aria-controls',overlay.id);frame.append(promptButton);
    }
    if(showcase){
    const full=iconButton('fullscreen',`Fullscreen: ${label}`,()=>{
      if(document.fullscreenElement)document.exitFullscreen?.();else frame.requestFullscreen?.().catch(()=>{});
    });full.className='fullscreen-button';frame.append(full);
    }
    item.error=$('div','video-error','Video unavailable');item.error.hidden=true;frame.append(item.error);
    card.append(frame);
    if(!showcase)card.append($('h4','method-label',label));
    if(showcase){
      item.summary=$('div','event-summary');item.summary.lang=(D.showcaseLanguage||D.language)==='en'?'en':'zh-CN';card.append(item.summary);
      item.dots=$('div','event-dots');
      caseData.events.forEach((event,i)=>{const b=button(String(i+1),`Jump to Event ${i+1}`,()=>this.seek(this.eventStarts[i]));b.title=`Event ${i+1}: ${event.start}s`;item.dots.append(b);});card.append(item.dots);
    }
    const load=()=>{
      if(item.loaded)return;item.loaded=true;video.src=item.src;video.load();
    };item.load=load;
    video.addEventListener('loadedmetadata',()=>{this.align(item);});
    video.addEventListener('error',()=>{item.failed=true;item.error.hidden=false;});

    parent.append(card);this.cards.push(item);this.updateCard(item);
    visibility.observe(frame);frame._media={group:this,item};
    return item;
  }
  setPlaybackSpeed(rate){this.speed=rate;this.cards.forEach(c=>c.video.playbackRate=rate);this.controls.querySelectorAll('.speed-buttons button').forEach((b,i)=>{const active=i+1===rate;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});}
  align(item){const v=item.video;if(v.readyState>=1){const t=Math.min(this.time,Math.max(0,v.duration-.05));if(Math.abs(v.currentTime-t)>.12)v.currentTime=t;v.playbackRate=this.speed;}}
  seek(t){this.time=Math.max(0,Math.min(D.duration-.05,t));this.running=false;this.cards.forEach(c=>{c.video.pause();if(c.visible)this.align(c);});this.update();this.reconcile();}
  switchSource(item,src,label){item.video.pause();item.src=src;item.failed=false;item.error.hidden=true;item.card.querySelector('h4').textContent=label;item.loaded=false;item.video.removeAttribute('src');item.video.load();if(item.visible)item.load();}
  updateCard(c){const i=eventIndex(this.time,this.eventStarts);if(c.lastEvent===i)return;c.lastEvent=i;const e=c.caseData.events[i];if(c.overlay){c.overlay.textContent=`Event ${i+1} · ${e.start}–${e.end}s\n${e[D.showcaseLanguage||D.language]}`;c.summary.textContent=`${String(i+1).padStart(2,'0')}  ${(D.showcaseLanguage||D.language)==='en'?e.short_en:e.short}`;[...c.dots.children].forEach((b,k)=>{b.classList.toggle('active',k===i);b.setAttribute('aria-pressed',String(k===i));});}}
  update(){this.slider.value=this.time;this.clock.textContent=`${timeText(this.time)} / 0:45`;const i=eventIndex(this.time,this.eventStarts);if(i!==this.lastEvent){this.lastEvent=i;[...this.eventButtons.children].forEach((b,k)=>{b.classList.toggle('active',k===i);b.setAttribute('aria-pressed',String(k===i));});if(this.prompt){const e=this.caseData.events[i];this.prompt.replaceChildren($('strong','',`Event ${i+1} · ${D.language==='en'?e.short_en:e.short}`),$('p','',e[D.language]));}}this.cards.forEach(c=>this.updateCard(c));}
  reconcile(){
    const visible=this.cards.filter(c=>c.visible&&!c.failed);
    const enabled=this.wanted&&!document.hidden&&visible.length>0;
    const ready=visible.every(c=>c.loaded&&c.video.readyState>=3&&!c.video.seeking);
    const run=enabled&&ready;
    const action=this.wanted?'Pause':'Play';if(this.play.title!==action){this.play.replaceChildren(icon(this.wanted?'pause':'play'));this.play.title=action;this.play.setAttribute('aria-label',action);}this.play.setAttribute('aria-pressed',String(this.wanted));
    if(!run){this.cards.forEach(c=>c.video.pause());this.running=false;return;}
    if(!this.running||!visible.includes(this.master)){
      this.master=visible.reduce((a,b)=>a.video.duration>=b.video.duration?a:b);visible.forEach(c=>this.align(c));this.running=true;
    }
    for(const c of this.cards){
      if(!c.visible){c.video.pause();continue;}if(c.failed)continue;
      if(c.video.ended&&this.time>=c.video.duration-.1)continue;
      if(c.video.paused&&!c.playPending){c.playPending=true;c.video.play().catch(e=>{if(e.name==='NotAllowedError'){this.wanted=false;}}).finally(()=>{c.playPending=false;});}
    }
  }
  tick(){
    const now=performance.now();const dt=this.lastTick===undefined?0:Math.min(.3,(now-this.lastTick)/1000);this.lastTick=now;
    if(this.running&&this.master){
      const v=this.master.video;
      if(v.ended)this.time=Math.max(this.time,v.duration)+dt*this.speed;
      else if(!v.paused&&!v.seeking)this.time=v.currentTime;
      if(this.time>=D.duration-.02){this.seek(0);return;}
      for(const c of this.cards){if(c.visible&&c!==this.master&&!c.video.seeking&&!c.video.ended&&Math.abs(c.video.currentTime-this.time)>.22)this.align(c);}
    }
    this.reconcile();this.update();
  }

}
const visibility=new IntersectionObserver(entries=>{for(const entry of entries){const data=entry.target._media;if(!data)continue;const {group,item}=data;item.visible=entry.isIntersecting&&entry.intersectionRatio>.05;if(item.visible){item.load();group.align(item);}else item.video.pause();group.reconcile();}}, {threshold:[0,.05,.1]});
const showcaseHost=document.querySelector('#showcase-player');
const showcase=new VideoGroup(showcaseHost,'Showcase');showcase.controls.classList.add('sticky-controls');
const grid=$('div','showcase-grid');showcaseHost.append(grid);
D.showcase.forEach(s=>showcase.addCard(grid,s.src,D.cases[s.case],'Semantic Forcing',true));showcase.update();
const comparisonHost=document.querySelector('#comparison-cases');
const labels={self_forcing:'Self-Forcing',infinity_rope:'Infinity-RoPE',rolling_forcing:'Rolling Forcing',longlive:'LongLive',memflow:'MemFlow',anchor_forcing:'Anchor Forcing',iamflow:'IAMFlow','1.3B':'Ours-1.3B','5B':'Ours-5B'};
const comparisonGroups=[];
const sets=[{id:'a',title:'Group A',keys:['longlive','memflow','iamflow','1.3B','5B']},{id:'b',title:'Group B',keys:['self_forcing','infinity_rope','anchor_forcing','1.3B','5B']}];
for(const set of sets){
 const section=$('div','comparison-set');section.dataset.set=set.id;
 const heading=$('div','group-heading');heading.append($('h3','',set.title));
 section.append(heading);comparisonHost.append(section);
 D.comparisonCaseOrder[set.id].forEach((caseId,i)=>{
  const c=D.comparisons.find(entry=>entry.case===caseId);
  const article=$('article','comparison-case');section.append(article);
  const group=new VideoGroup(article,`${set.title} comparison ${i+1}`,true,D.cases[c.case]);
  const scroller=$('div','comparison-scroller');const row=$('div','comparison-grid');scroller.append(row);article.append(scroller);
  set.keys.forEach(k=>group.addCard(row,c.sources[k],D.cases[c.case],labels[k]));group.update();comparisonGroups.push({group,data:c,set:set.id});
 });
}
document.addEventListener('visibilitychange',()=>groups.forEach(g=>g.reconcile()));
setInterval(()=>groups.forEach(g=>g.tick()),100);
const navLinks=[...document.querySelectorAll('nav a')];
let navPending=false;
function updateNavigation(){
  const sections=[...document.querySelectorAll('main section')];
  const current=sections.filter(s=>s.getBoundingClientRect().top<=innerHeight*.3).pop();
  navLinks.forEach(a=>{const active=current&&a.hash==='#'+current.id;a.classList.toggle('active',Boolean(active));if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
  navPending=false;
}
addEventListener('scroll',()=>{if(!navPending){navPending=true;requestAnimationFrame(updateNavigation);}}, {passive:true});
addEventListener('resize',updateNavigation);updateNavigation();
