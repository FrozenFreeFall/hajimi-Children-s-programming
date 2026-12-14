'use strict';
// 仅自由创作使用并行执行器。每个输入在同一虚拟时钟上调度，不阻塞其他角色。
const Theater=(()=>{
  const stageActors=$('#performers'), pad=$('#keypad'), pen=$('#drawing'), cue=$('#tapCue');
  let runtime,mode='idle',timer,stamp,drag,displayScore=false,keys=[],highlightTimer;
  const xPct=x=>50+x/4.8;
  const yPct=y=>50-y/3.6;
  const keyCodes={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Space:'space'};
  const clamp=(n,a,b)=>Math.min(Math.max(n,a),b);
  function controls(){
    const active=mode==='auto';
    const next=mode==='paused'||mode==='manual';
    btn('run').innerHTML=icon('flag')+(next?'继续':'运行');
    btn('run').title=active?'重新运行全部绿旗脚本':'运行全部绿旗脚本';
    btn('run').classList.toggle('on',active);
    btn('halt').disabled=mode==='idle';
    btn('step').disabled=mode==='auto';
    const awaiting=!!runtime?.waiting;
    cue.hidden=!awaiting;
    stage.classList.toggle('waiting',awaiting);
  }
  function markSelected(){
    stageActors.querySelectorAll('.performer').forEach((b,i)=>b.classList.toggle('chosen-actor',i===Workshop.index));
  }
  function stop(silent=false){
    clearTimeout(timer);clearTimeout(highlightTimer);runtime?.stop();
    mode='idle';drag=null;cue.hidden=true;stage.classList.remove('waiting');
    btn('run').classList.remove('on');
    btn('run').removeAttribute('title');
    $('.performing')?.classList.remove('performing');
    Editor.highlight(null);
    if(work&&!silent){
      controls();message('');
      stageActors.getAnimations({subtree:true}).filter(a=>!a.animationName).forEach(a=>a.cancel());
      window.speechSynthesis?.cancel();
    }
  }
  function reset(){
    stop(true);message('');
    runtime=PlayRuntime.create(work);
    pen.replaceChildren();
    stage.className='stage '+work.scene;
    $('#land').innerHTML=work.stars.map(([x,y],i)=>`<div class="coin" style="left:${xPct((x-2)*80)}%;top:${yPct((1-y)*66-36)}%;--shift:-${i*.3}s">
      <i class="sprite star"></i>${icon('sparkle','glimmer')}${icon('sparkle','glimmer')}</div>`).join('');
    stageActors.innerHTML=work.sprites.map((s,i)=>`<button class="performer" data-index="${i}" title="${esc(s.name)} · 拖动定位，点击互动" aria-label="${esc(s.name)}">
      ${PixelArt.tag(s.actor)}<span class="dialogue" hidden></span></button>`).join('');
    displayScore=false;
    const used=new Set();
    for(const s of work.sprites)for(const script of s.scripts){
      used.add(script.event);
      Editor.walk(script.blocks,b=>{if(['add','set','ifScore'].includes(b.type))displayScore=true});
    }
    keys=Object.values(keyCodes).filter(key=>used.has(key));
    pad.innerHTML=keys.map(k=>`<button class="key-${k}" data-key="${k}" aria-label="${Projects.events[k]}">${k==='space'?'空格':icon('arrow')}</button>`).join('');
    pad.hidden=!keys.length;
    draw();markSelected();controls();
  }
  function positionActor(el,s){
    const half=s.size*.0985;
    el.style.left=clamp(xPct(s.x),half,100-half)+'%';
    el.style.top='clamp('+half+'cqw,'+yPct(s.y)+'%,calc(100% - '+half+'cqw))';
    el.style.width=(half*2)+'%';el.hidden=s.hidden;
    el.classList.toggle('facing-left',s.flip);
    el.classList.toggle('bubble-below',s.y>10);
    el.classList.toggle('right-edge',s.x>92);
    el.classList.toggle('left-edge',s.x< -92);
  }
  function draw(frame,prev){
    const st=runtime.state;
    stage.className='stage '+st.scene;
    if(frame){
      const s=st.sprites[frame.index], t=frame.block.type, old=prev[frame.index];
      const moved=old.x!==s.x||old.y!==s.y;
      if(moved&&s.pen){
        const line=document.createElementNS('http://www.w3.org/2000/svg','line');
        for(const [name,value] of Object.entries({x1:xPct(old.x)*10,x2:xPct(s.x)*10,y1:yPct(old.y)*6,y2:yPct(s.y)*6,stroke:s.ink,'stroke-width':10,'stroke-linecap':'round'}))line.setAttribute(name,value);
        if(pen.childElementCount>=3000)pen.firstElementChild.remove();
        pen.append(line);
      }
      if(t==='erase')pen.replaceChildren();
      if(t==='sound'||t==='note')sound(frame.block.value);
      if(st.collected.length>prev.collected)sound('pick');
      if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
        const el=stageActors.children[frame.index].firstElementChild;
        const hop=moved?'-13%':'-48%';
        if(moved||t==='jump')el.animate([{transform:'translateY(0)'},{transform:`translateY(${hop}) rotate(5deg)`},{transform:'translateY(0)'}],{duration:moved?355:460,easing:'ease-in-out'});
        if(t==='turn')el.animate([{transform:'rotate(0)'},{transform:'rotate(360deg)'}],{duration:460,easing:'ease-in-out'});
        if(t==='costume')el.animate([{transform:'scale(.5)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:350});
      }
    }
    st.sprites.forEach((s,i)=>{
      const el=stageActors.children[i],bubble=el.lastElementChild;
      positionActor(el,s);
      PixelArt.paint(el.firstElementChild,work.sprites[i].costumes[s.look]);
      bubble.textContent=s.say;bubble.hidden=!s.say;
    });
    Workshop.coords(st.sprites[Workshop.index]);
    $('#counter').innerHTML=(work.stars.length?`<i class="sprite star"></i>${st.collected.length} <small>/ ${work.stars.length}</small>`:'')+
      (displayScore?`<small>分数 ${st.score}</small>`:'');
    stage.querySelectorAll('.coin').forEach((el,i)=>el.classList.toggle('got',st.collected.includes(i)));
  }
  function tick(){
    clearTimeout(timer);
    const prev=runtime.state.sprites.map(s=>({x:s.x,y:s.y}));
    prev.collected=runtime.state.collected.length;
    const frame=runtime.step();
    stamp=performance.now();
    if(frame){
      const {block,index,script,error}=frame;
      $('.performing')?.classList.remove('performing');
      $(`[data-role="${index}"]`)?.classList.add('performing');
      if(mode==='manual'||error)Workshop.select(index,script);
      if(index===Workshop.index&&script===Workshop.script){
        clearTimeout(highlightTimer);
        Editor.highlight(block,!!error);
      }
      if(error){
        message(work.sprites[index].name+' · '+error);
        mode='idle';$('.performing')?.classList.remove('performing');controls();return;
      }
      draw(frame,prev);
    }
    if(mode==='auto'&&runtime.pending)timer=setTimeout(tick,frame.delay);
    if(!runtime.pending&&!runtime.waiting){
      mode='idle';
      clearTimeout(highlightTimer);
      highlightTimer=setTimeout(()=>{
        Editor.highlight(null);
        $('.performing')?.classList.remove('performing');
      },450);
    }
    controls();
  }
  function pause(){
    if(mode!=='auto')return;
    runtime.elapse(performance.now()-stamp);
    clearTimeout(timer);mode='paused';controls();
  }
  function begin(auto,onlyCurrent){
    reset();
    const count=onlyCurrent?runtime.fire(Workshop.event,Workshop.index):runtime.fire('flag');
    if(!count){
      message(onlyCurrent?'给这段脚本加一块积木吧！':'还没有绿旗积木。试试点击角色或按键！');
      return;
    }
    mode=auto?'auto':'manual';tick();
  }
  function run(){
    if(mode==='manual'||mode==='paused'){mode='auto';tick()}
    else begin(true,false);
  }
  function step(){
    if(mode==='idle')begin(false,true);
    else if(runtime.pending){mode='manual';tick()}
    else message('点一下舞台再继续吧！');
  }
  function preview(){begin(true,true)}
  function trigger(event,index){
    if(!work||dialog.open)return;
    if(mode==='auto'){
      const time=performance.now();runtime.elapse(time-stamp);stamp=time;
    }
    const waiting=runtime.waiting;
    const count=event==='tap'?runtime.tap():runtime.fire(event,index);
    if(!count)return;
    message('');
    if(!(waiting&&mode==='manual'&&event==='tap'))mode='auto';
    tick();
  }
  function press(key){
    if(!keys.includes(key))return;
    unlockAudio();
    const button=$(`[data-key="${key}"]`);
    button.animate([{background:'#accaff'},{background:'#edf4ff'}],{duration:260});
    trigger(key);
  }
  function init(){
    document.addEventListener('keydown',e=>{
      if(!work||dialog.open||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,select,textarea,[contenteditable]'))return;
      const key=keyCodes[e.code];
      if(!key||!keys.includes(key))return;
      e.preventDefault();press(key);
    });
    pad.addEventListener('click',e=>{
      const key=e.target.closest('[data-key]')?.dataset.key;
      if(key)press(key);
    });
    stage.addEventListener('pointerdown',e=>{
      const el=e.target.closest('.performer');
      if(!work||expanded||!el||e.button!==0||!e.isPrimary||mode!=='idle')return;
      const i=+el.dataset.index,s=runtime.state.sprites[i];
      drag={el,i,id:e.pointerId,x:e.clientX,y:e.clientY,sx:s.x,sy:s.y};
    });
    stage.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      if(!drag.moved){
        drag.el.setPointerCapture(e.pointerId);drag.el.classList.add('dragging');drag.moved=true;
      }
      const r=stage.getBoundingClientRect();
      const x=clamp(Math.round(drag.sx+dx*480/r.width),-200,200);
      const y=clamp(Math.round(drag.sy-dy*360/r.height),-126,108);
      drag.end={...runtime.state.sprites[drag.i],x,y};
      positionActor(drag.el,drag.end);
      if(drag.i===Workshop.index)Workshop.coords(drag.end);
    });
    function end(e){
      if(!drag||drag.id!==e.pointerId)return;
      const d=drag;drag=null;
      if(!d.moved)return;
      d.el.classList.remove('dragging');
      if(e.type==='pointercancel'){draw();return}
      const suppress=evt=>{evt.stopImmediatePropagation();evt.preventDefault()};
      window.addEventListener('click',suppress,{capture:true,once:true});
      setTimeout(()=>window.removeEventListener('click',suppress,true),90);
      Workshop.moveTo(d.i,d.end.x,d.end.y);
    }
    document.addEventListener('pointerup',end);
    document.addEventListener('pointercancel',end);
    stage.addEventListener('click',e=>{
      if(!work||e.target.closest('.stage-tools'))return;
      if(runtime.waiting){trigger('tap');return}
      const b=e.target.closest('.performer');
      if(!b)return;
      const i=+b.dataset.index;
      if(work.sprites[i].scripts.some(s=>s.event==='click'&&s.blocks.length))trigger('click',i);
      else {Workshop.select(i);Workshop.coords(runtime.state.sprites[i])}
    });
  }
  return {init,reset,run,preview,step,stop,pause,markSelected};
})();
