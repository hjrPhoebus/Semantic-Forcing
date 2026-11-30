
(() => {
  const data=window.SF_RERENDERING,host=document.getElementById('rerendering-preview');
  if(!data||!host)return;
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const cueStarts=data.events.map((event,i)=>i?Number((event.start-(data.cueLead??0)).toFixed(3)):0);
  const grid=el('div','rerender-grid');const captions=[],videos=[];
  for(const key of ['original','rerendered']){
    const card=el('article',`rerender-card ${key}`);
    card.append(el('h3','',key==='original'?'Original Stream':'Re-Rendered Stream'));
    const slot=el('video','rerender-video');slot.src=data.sources[key];slot.poster=data.posters[key];slot.muted=true;slot.playsInline=true;slot.preload='metadata';slot.playbackRate=2;slot.setAttribute('aria-label',key==='original'?'Original stream':'Re-rendered stream');videos.push(slot);
    const caption=el('div','rerender-prompt');const event=el('span','rerender-event');const body=el('p');caption.append(event,body);card.append(slot,caption);grid.append(card);captions.push({key,event,body});
  }
  const switches=el('div','rerender-events');switches.setAttribute('role','group');switches.setAttribute('aria-label','Jump to event');
  const buttons=data.events.map((_,i)=>{const b=el('button','',`Event ${i+1}`);b.type='button';b.addEventListener('click',()=>seek(cueStarts[i]));switches.append(b);return b;});
  function show(index){
    const row=data.events[index];host.dataset.event=String(index+1);
    for(const c of captions){
      c.event.textContent=`Event ${index+1}`;c.body.replaceChildren();
      const text=row[c.key];
      if(c.key==='original'){c.body.textContent=text;continue;}

      let cursor=0;
      while(cursor<text.length){
        let at=-1,phrase='';
        for(const term of row.highlights){const hit=text.indexOf(term,cursor);if(hit>=0&&(at<0||hit<at)){at=hit;phrase=term;}}
        if(at<0){c.body.append(document.createTextNode(text.slice(cursor)));break;}
        c.body.append(document.createTextNode(text.slice(cursor,at)),el('strong','appearance-change',phrase));cursor=at+phrase.length;
      }
    }
    buttons.forEach((b,i)=>{b.classList.toggle('active',i===index);b.setAttribute('aria-pressed',String(i===index));});
  }
  const controls=el('div','rerender-controls');
  function iconButton(label,path){const b=el('button','rerender-control');b.type='button';b.setAttribute('aria-label',label);b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;return b;}
  const playPath='M8 5 L19 12 L8 19 Z',pausePath='M8 5 V19 M16 5 V19';
  const play=iconButton('Pause',pausePath),replay=iconButton('Replay','M4 10 A8 8 0 1 1 5 18 M4 4 V10 H10');
  const speeds=el('div','rerender-speeds');
  let speed=2,wanted=true,visible=false,raf=0,shown=-1,lastSync=0;
  const speedButtons=[1,2].map(rate=>{const b=el('button','',`${rate}×`);b.type='button';b.addEventListener('click',()=>{speed=rate;videos.forEach(v=>v.playbackRate=rate);updateControls();});speeds.append(b);return b;});
  function updateControls(){const running=wanted&&visible&&!document.hidden;play.setAttribute('aria-label',running?'Pause':'Play');play.querySelector('path').setAttribute('d',running?pausePath:playPath);speedButtons.forEach((b,i)=>{b.classList.toggle('active',i+1===speed);b.setAttribute('aria-pressed',String(i+1===speed));});}
  function updateCaption(){const t=videos[0].currentTime;let index=0;data.events.forEach((e,i)=>{if(t>=cueStarts[i])index=i;});if(index!==shown){shown=index;show(index);}}
  function seek(time){videos.forEach(v=>{v.currentTime=Math.min(time,data.duration-.05);});updateCaption();reconcile();}
  function tick(now){raf=0;updateCaption();if(!wanted||!visible||document.hidden)return;
    const master=videos[0],follower=videos[1];
    if(now-lastSync>300&&!master.seeking&&!follower.seeking&&follower.readyState>=3){if(Math.abs(follower.currentTime-master.currentTime)>.22)follower.currentTime=master.currentTime;lastSync=now;}
    raf=requestAnimationFrame(tick);
  }
  function reconcile(){updateControls();const run=wanted&&visible&&!document.hidden&&videos.every(v=>v.readyState>=3);
    if(!run){videos.forEach(v=>v.pause());cancelAnimationFrame(raf);raf=0;return;}
    videos.forEach(v=>{v.playbackRate=speed;if(v.paused)v.play().catch(error=>{if(error.name==='NotAllowedError'){wanted=false;reconcile();}});});
    if(!raf)raf=requestAnimationFrame(tick);
  }
  play.addEventListener('click',()=>{wanted=!wanted;reconcile();});
  replay.addEventListener('click',()=>{wanted=true;seek(0);});
  videos.forEach(v=>{v.addEventListener('canplay',reconcile);v.addEventListener('waiting',reconcile);v.addEventListener('seeked',()=>{updateCaption();reconcile();});v.addEventListener('loadedmetadata',()=>{v.playbackRate=speed;});});
  videos[0].addEventListener('ended',()=>seek(0));
  document.addEventListener('visibilitychange',reconcile);
  controls.append(play,replay,switches,speeds);host.append(grid,controls);show(0);updateControls();

  let captionWidth=-1;
  function reserveCaptions(force=false){
    const width=captions[0].body.getBoundingClientRect().width;
    if(width<=0||(!force&&Math.abs(width-captionWidth)<.5))return;
    captionWidth=width;let maxHeight=0;
    for(const c of captions){
      const probe=c.body.cloneNode(false);probe.setAttribute('aria-hidden','true');
      Object.assign(probe.style,{position:'absolute',visibility:'hidden',pointerEvents:'none',width:`${c.body.getBoundingClientRect().width}px`,minHeight:'0',height:'auto'});
      c.body.parentElement.append(probe);
      for(const row of data.events){
        probe.textContent=row[c.key];
        if(c.key==='rerendered'){

          for(const term of row.highlights){
            const walker=document.createTreeWalker(probe,NodeFilter.SHOW_TEXT);let node;
            while((node=walker.nextNode())){const at=node.textContent.indexOf(term);if(at<0)continue;const tail=node.splitText(at);tail.splitText(term.length);tail.replaceWith(el('strong','appearance-change',term));break;}
          }
        }
        maxHeight=Math.max(maxHeight,probe.getBoundingClientRect().height);
      }
      maxHeight=Math.max(maxHeight,3*parseFloat(getComputedStyle(c.body).lineHeight));probe.remove();
    }
    captions.forEach(c=>c.body.style.minHeight=`${Math.ceil(maxHeight)}px`);
  }
  const captionObserver=new ResizeObserver(()=>requestAnimationFrame(()=>reserveCaptions()));captionObserver.observe(host);
  document.fonts.ready.then(()=>reserveCaptions(true));
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)videos.forEach(v=>{if(v.preload!=='auto'){v.preload='auto';v.load();}});reconcile();},{threshold:.15});observer.observe(host);

})();
