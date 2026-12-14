'use strict';
// 创作区保留每个角色、每个事件的独立脚本。舞台表演期间不改写角色的初始属性。
const Workshop=(()=>{
  let index=0, script=0, pane='code';
  let selectedScripts=new WeakMap();
  const sprite=()=>work.sprites[index];
  const current=()=>sprite().scripts[script];
  const buttons=(selector,fn)=>document.querySelectorAll(selector).forEach((b,i)=>b.onclick=()=>fn(b,i));
  const badge=PixelArt.tag;
  const symbol=e=>icon(e==='flag'?'flag':e==='click'?'hand':e.startsWith('msg')?'mail':'keys');
  const numeric=(n,a,b)=>Math.max(a,Math.min(b,Math.round(n)));
  function saveWork(){
    if(work.demo){
      delete work.demo;
      work.id=Projects.id();
      db.active=db.lastProject=work.id;
      db.works.unshift(work);
      title();
    }
    work.updated=Date.now();
    save();
  }
  function title(){
    document.title='哈基米儿童编程 · '+work.name;
    $('#stageHeader').innerHTML=`<button class="stage-title" data-action="rename" title="给作品改名"><span>${esc(work.name)}</span>${icon('penDown')}</button>
      <div class="project-actions">${work.demo?`<button class="icon-btn" data-action="keep" title="保存到我的作品" aria-label="保存到我的作品">${icon('save')}</button>`:''}
      <button class="map-btn" data-action="newWork">${icon('plus')}新建</button></div>`;
  }
  function open(keep){
    if(!keep){
      index=0;script=0;selectedScripts=new WeakMap();
    }
    title();cast();loadScript();switchPane('code');
  }
  function changeBlocks(blocks){
    current().blocks=blocks;
    saveWork();Theater.reset();
  }
  function loadScript(){
    const s=current();
    Editor.load(s.blocks,{creative:true,event:s.event,key:s});
    s.blocks=Editor.blocks;
    selectedScripts.set(sprite(),script);
    drawEvents();
  }
  function drawEvents(){
    const s=sprite();
    $('#scriptStrip').innerHTML=`<div class="event-scroll">${s.scripts.map((ev,j)=>`
      <button class="ev ${ev.event==='flag'?'green-flag':''}" aria-pressed="${j===script}" data-script="${j}" title="${j===script?'修改事件或删除脚本':'切换到此脚本'}">
      ${symbol(ev.event)}${Projects.events[ev.event]}${j===script?icon('down'):''}</button>`).join('')}</div>
      <button class="add-script" title="为${esc(s.name)}添加事件脚本" data-action="addEvent">${icon('plus')}<span>事件</span></button>`;
    buttons('[data-script]',(b,i)=>{
      if(i===script)return eventDialog(true);
      script=i;loadScript();
    });
    const active=$('[data-script][aria-pressed=true]');
    active.parentElement.scrollLeft=Math.max(0,active.offsetLeft-8);
  }
  function eventDialog(edit=false){
    const used=sprite().scripts.map(s=>s.event);
    modal(edit?'修改触发事件':'添加事件脚本',`<p class="subtle">${esc(sprite().name)} · ${edit?'切换触发方式会保留这组积木。':'新脚本可以和已有脚本一起运行。'}</p>
      <div class="event-list">${Object.entries(Projects.events).map(([e,label])=>{
        const selected=edit&&current().event===e;
        const text=e==='flag'?'点击绿旗':e==='click'?'点击角色':e.startsWith('msg')?'收到'+label:'按下'+label;
        return `<button data-ev="${e}" ${used.includes(e)&&!selected?'disabled':''} class="${selected?'selected':''}">${symbol(e)}${text}</button>`;
      }).join('')}</div>
      ${edit?`<div class="row"><button class="secondary" data-action="close">取消</button>
        <button class="secondary red" id="removeScript" ${used.length<2?'disabled title="保留至少一个脚本"':''}>${icon('trash')}删除脚本</button></div>`:''}`);
    buttons('[data-ev]',button=>{
      const event=button.dataset.ev;
      if(edit)current().event=event;
      else script=sprite().scripts.push({event,blocks:[]})-1;
      closeModal();saveWork();loadScript();switchPane('code');Theater.reset();
    });
    if(edit)$('#removeScript').onclick=()=>{
      confirmRemove('删除脚本','这组积木将一起删除。',()=>{
        sprite().scripts.splice(script,1);script=0;saveWork();loadScript();Theater.reset();
      });
    };
  }
  function confirmRemove(name,text,fn){
    modal(name,`<p>${esc(text)}</p><div class="row"><button class="secondary" data-action="close">取消</button><button class="primary danger" id="confirmRemove">确认删除</button></div>`);
    $('#confirmRemove').onclick=()=>{closeModal();fn()};
  }
  function select(i,j){
    if((i===index&&(j===undefined||j===script))||!work.sprites[i])return;
    index=i;script=j??selectedScripts.get(sprite())??0;
    cast();loadScript();switchPane(pane);Theater.markSelected();
  }
  function cast(){
    const s=sprite();
    const num=(key,label,min,max)=>`<label>${label}<input type="number" inputmode="numeric" aria-label="${label}" data-prop="${key}" min="${min}" max="${max}" value="${s[key]}"></label>`;
    $('#inspector').innerHTML=`<button class="role-props" aria-label="角色属性" title="角色改名、复制、翻转和删除" data-action="properties"><span>${esc(s.name)}</span>${icon('down')}</button>
      ${num('x','X',-200,200)}${num('y','Y',-126,108)}${num('size','大小',30,160)}
      <button data-action="visible" class="icon-btn" title="${s.hidden?'显示':'隐藏'}角色">${icon(s.hidden?'hiddenEye':'eye')}</button>`;
    document.querySelectorAll('[data-prop]').forEach(input=>{
      input.onchange=()=>{
        if(!input.value.trim()||!Number.isFinite(input.valueAsNumber))input.value=s[input.dataset.prop];
        const value=numeric(+input.value,+input.min,+input.max);
        input.value=value;
        if(s[input.dataset.prop]===value)return;
        s[input.dataset.prop]=value;saveWork();Theater.reset();
      };
      input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
    });
    const scroll=$('.cast-list')?.scrollLeft||0;
    $('#castRow').innerHTML=`<div class="cast-list">${work.sprites.map((a,i)=>`
      <button class="cast-card" data-role="${i}" aria-pressed="${i===index}" title="${esc(a.name)} · ${a.scripts.length} 个脚本">
      ${badge(a.actor)}<span>${esc(a.name)}</span>${a.hidden?icon('hiddenEye'):''}</button>`).join('')}</div>
      <button class="add-role" title="添加角色" data-action="addRole">${icon('plus')}<span>加角色</span></button>
      <button data-action="scene" class="backdrop"><span class="thumb ${work.scene}"></span><span>背景${icon('down')}</span></button>`;
    buttons('[data-role]',(_,i)=>i===index?properties():select(i));
    const strip=$('.cast-list'),active=$('.cast-card[aria-pressed=true]');
    strip.scrollLeft=scroll;
    if(active.offsetLeft<strip.scrollLeft)strip.scrollLeft=active.offsetLeft;
    else if(active.offsetLeft+active.offsetWidth>strip.scrollLeft+strip.clientWidth)
      strip.scrollLeft=active.offsetLeft+active.offsetWidth-strip.clientWidth+2;
  }
  function coords(s){
    for(const input of document.querySelectorAll('[data-prop]')){
      if(document.activeElement!==input)input.value=s[input.dataset.prop];
    }
  }
  function moveTo(i,x,y){
    const s=work.sprites[i];
    s.x=x;s.y=y;
    if(i!==index)select(i);
    saveWork();Theater.reset();
  }
  function gallery(asCostume=false){
    if(!asCostume&&work.sprites.length>=8)return toast('舞台已放满 8 个角色。');
    const existing=asCostume?sprite().costumes:[];
    modal(asCostume?'添加造型':'添加角色',`<button class="create-art" id="createArt">${icon('penDown')}自己画一个</button><div class="templates three gallery">${Object.entries(actorNames).map(([id,label])=>`
      <button data-character="${id}" ${existing.includes(id)?'disabled':''}>${badge(id)}${label}${existing.includes(id)?' · 已有':''}</button>`).join('')}</div>`);
    $('#createArt').onclick=()=>PixelArt.open(actor=>{
      if(asCostume)applyLook(actor);
      else add(Projects.sprite(actor));
    });
    buttons('[data-character]',b=>{
      const actor=b.dataset.character;closeModal();
      if(asCostume){
        applyLook(actor);return;
      }
      add(Projects.sprite(actor));
    });
  }
  function add(s){
    const names=work.sprites.map(a=>a.name);
    const base=s.name.slice(0,10);
    for(let j=2;names.includes(s.name);j++)s.name=base+j;
    const slots=[[0,-36],[-130,-56],[130,-56],[-60,52],[64,52],[-155,66],[152,64],[0,-117]];
    const pos=slots.find(([x,y])=>work.sprites.every(a=>Math.hypot(a.x-x,a.y-y)>70));
    [s.x,s.y]=pos||slots[work.sprites.length];
    work.sprites.push(s);
    saveWork();select(work.sprites.length-1);switchPane('code');Theater.reset();
  }
  function properties(){
    const s=sprite();
    modal('角色属性',`<form id="roleForm"><label for="roleName">角色名</label>
      <input id="roleName" required maxlength="12" value="${esc(s.name)}">
      <div class="setting"><label for="flipRole">朝向左边</label><input id="flipRole" type="checkbox" ${s.flip?'checked':''}></div>
      <div class="row"><button type="button" class="secondary" id="copyRole" ${work.sprites.length>=8?'disabled':''}>${icon('clone')}复制</button>
      <button class="secondary red" id="deleteRole" type="button" ${work.sprites.length===1?'disabled':''}>${icon('trash')}删除</button>
      <button class="primary" type="submit">保存</button></div></form>`);
    $('#roleForm').onsubmit=e=>{
      e.preventDefault();
      const name=$('#roleName').value.trim();
      if(!name)return;
      s.name=name;s.flip=$('#flipRole').checked;
      closeModal();saveWork();cast();drawEvents();Theater.reset();switchPane(pane);
    };
    $('#copyRole').onclick=()=>{closeModal();add(clone(s))};
    $('#deleteRole').onclick=()=>confirmRemove('删除角色',`删除「${s.name}」和它的全部脚本吗？`,()=>{
      work.sprites.splice(index,1);index=0;script=0;saveWork();open(false);Theater.reset();
    });
  }
  function hideExtra(){
    pane='code';$('.program').classList.remove('alternate');
    $('#editExtras').hidden=true;
    $('#editExtras').replaceChildren();
  }
  function switchPane(next){
    pane=next;
    document.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===pane)));
    $('.program').classList.toggle('alternate',pane!=='code');
    $('#editExtras').hidden=pane==='code';
    if(pane==='looks')looks();
    else if(pane==='sound')sounds();
  }
  function applyLook(actor,i=sprite().costumes.length){
    const s=sprite();
    s.costumes[i]=actor;s.actor=s.costumes[0];
    saveWork();cast();Theater.reset();looks();
  }
  function looks(){
    const s=sprite();
    $('#editExtras').innerHTML=`<h3>${esc(s.name)}的造型</h3>
      <p>点选初始造型，用“下个造型”积木按顺序变身。</p>
      <div class="costumes">${s.costumes.map((a,i)=>`<div>
        <button class="look-card ${i?'':'selected'}" data-look="${i}">${badge(a)}<span>${i?i+1+' · ':'初始 · '}${PixelArt.label(a)}</span></button>
        ${PixelArt.valid(a)?`<button class="icon-btn edit-pixel" data-paint="${i}" title="编辑像素画">${icon('penDown')}</button>`:''}
        ${i?`<button class="icon-btn" data-remove-look="${i}" title="移除造型">${icon('close')}</button>`:''}</div>`).join('')}
        ${s.costumes.length<9?`<button class="look-card add-role" data-action="addCostume">${icon('plus')}加造型</button>`:''}</div>`;
    buttons('[data-look]',(b,i)=>{
      if(i){s.costumes.unshift(...s.costumes.splice(i,1));s.actor=s.costumes[0];saveWork();cast();looks()}
      Theater.reset();
    });
    buttons('[data-paint]',b=>{
      const i=+b.dataset.paint;
      PixelArt.open(actor=>applyLook(actor,i),s.costumes[i]);
    });
    buttons('[data-remove-look]',b=>{
      s.costumes.splice(Number(b.dataset.removeLook),1);saveWork();Theater.reset();looks();
    });
  }
  function sounds(){
    const notes=['哆','来','咪','发','嗦','拉','西','高音哆'];
    $('#editExtras').innerHTML=`<h3>小小钢琴家</h3>
      <p>点琴键试听。打开录入后，每次弹奏都会把音符加进当前脚本。</p>
      <div class="piano">${notes.map((name,i)=>`<button data-note="${name}" style="--key:hsl(${i*39+350} 75% 58%)">${name}</button>`).join('')}</div>
      <label class="record-notes"><input type="checkbox" id="recordNotes">将弹奏的音符加入「${Projects.events[current().event]}」脚本</label>
      <h3>音效</h3>${['叮咚','喵喵','欢呼'].map(v=>`<div class="effect"><button data-listen="${v}">${icon('volume')}${v}</button><button data-insert="${v}">${icon('plus')}加入脚本</button></div>`).join('')}
      <button class="secondary return-code" data-action="code">查看代码 ${icon('next')}</button>`;
    const listen=v=>{if(db.audio)sound(v);else toast('打开右上角的声音开关就能试听啦')};
    buttons('[data-note]',b=>{
      listen(b.dataset.note);
      if($('#recordNotes').checked)Editor.replace([...Editor.blocks,{type:'note',value:b.dataset.note}]);
    });
    buttons('[data-listen]',b=>listen(b.dataset.listen));
    buttons('[data-insert]',b=>{
      Editor.replace([...Editor.blocks,{type:'sound',value:b.dataset.insert}]);toast('已加入脚本');
    });
  }
  function guide(page=0){
    const steps=[
      ['先试试绿旗','点击运行，所有角色的绿旗脚本会一起开始。点击舞台上的角色，看看它们会怎么回应。','cat'],
      ['给角色写程序','在舞台下选一个角色，点或拖积木来拼程序。点脚本里的积木能改参数。拖动舞台角色能改变出发位置。','duck'],
      ['用按键控制角色','点代码上方的“＋事件”，选“按下右键”，再放入“向右走”。按键盘右方向键或舞台下的按键试试。','panda'],
      ['让角色互相配合','给小猫加“广播 消息1”，再给小鸭添加“收到消息1”事件，放入“跳一跳”。运行绿旗，小鸭就能接到通知。','dino'],
      ['给故事配乐','在声音页开启音符录入，点琴键写一段旋律。在造型页添加角色的新样子，用“下个造型”积木切换。','elephant']
    ];
    const [title,text,actor]=steps[page];
    modal(`创作指南 · ${page+1} / ${steps.length}`,`<div class="tip">${badge(actor)}<div><h3>${title}</h3><p>${text}</p></div></div>
      <div class="row"><button class="secondary" id="listen">${icon('volume')}听一听</button><button class="primary" id="more">${page===steps.length-1?'开始创作':'下一步'}</button></div>`);
    $('#listen').onclick=()=>read(text);
    $('#more').onclick=()=>page===steps.length-1?closeModal():guide(page+1);
  }
  function init(){
    buttons('[data-pane]',b=>switchPane(b.dataset.pane));
    $('#library').addEventListener('pointerdown',e=>{
      if(work&&pane!=='code'&&e.target.closest('.piece'))switchPane('code');
    },true);
  }
  const actions={
    addRole:()=>gallery(),addCostume:()=>gallery(true),properties,addEvent:()=>eventDialog(),
    visible:()=>{sprite().hidden=!sprite().hidden;saveWork();cast();Theater.reset()},
    keep:()=>{saveWork();toast('已保存到我的作品')},code:()=>switchPane('code')
  };
  return {init,actions,open,title,cast,saveWork,select,moveTo,coords,eventDialog,guide,changeBlocks,hideExtra,
    get index(){return index},get script(){return script},get event(){return current().event}};
})();
