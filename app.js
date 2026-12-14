'use strict';
const $ = s=>document.querySelector(s);
const btn = a=>$(`[data-action="${a}"]`);
const {levels} = Engine;
const {clone, escape:esc}=Editor;
const sceneNames={forest:'阳光森林',sea:'贝壳海湾',night:'星光草地',candy:'糖果王国',space:'太空星球'};
const actorNames={cat:'小猫',bunny:'小兔',bear:'小熊',panda:'熊猫',fox:'小狐',duck:'小鸭',elephant:'小象',penguin:'企鹅',dino:'恐龙'};
const dateKey=()=>new Date().toLocaleDateString('sv-SE');
const KEY='miao-coding-lab-v2';
const starter=[{type:'right',value:1},{type:'right',value:1}];
const defaults={audio:true,level:0,active:null,drafts:{0:starter},passed:[],works:[],date:dateKey(),seconds:0,limit:0,sharing:false};
let db;
try {
  // 从旧入口首次读取后单独保存，避免旧标签页覆盖多角色脚本。
  const stored=JSON.parse(localStorage.getItem(KEY)??localStorage.getItem('miao-coding-lab-v1'));
  db={...defaults,...stored};
  if(stored && !stored.mode && !stored.active &&
    (stored.level>0 || stored.passed?.length || JSON.stringify(stored.drafts?.[0])!==JSON.stringify(starter)))db.mode='levels';
}catch {db=defaults}
let work=db.works.find(w=>w.id===db.active);
let level=work?null:levels[db.level];
const dialog=$('#modal'),stage=$('#stage'),player=$('#player'),actor=$('#actor'),speech=$('#speech'),feedback=$('#feedback');
let toastTimer,feedbackTimer,expanded,session,loopTimer,sfx;
let isAuto=false,busy=false;
// 关卡草稿和自由作品都只写入当前浏览器。
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(db));$('#saveState').textContent=work?.demo?'编辑后自动保存':'已自动保存'}
  catch{$('#saveState').textContent='未保存';toast('浏览器无法保存，请检查本地存储或导出作品。')}
}
function toast(message){
  clearTimeout(toastTimer);
  const el=$('#toast');
  el.textContent=message;el.hidden=false;toastTimer=setTimeout(()=>el.hidden=true,2400);
}
function message(text){
  clearTimeout(feedbackTimer);
  feedback.textContent=text;feedback.hidden=!text;
  if(text)feedbackTimer=setTimeout(()=>feedback.hidden=true,4200);
}
function modal(title,html,size='',closable=true){
  if(isAuto)pause();
  if(work)Theater.pause();
  $('#toast').hidden=true;
  dialog.className=size;
  dialog.dataset.locked=String(!closable);
  $('#dialogContent').innerHTML=`<div class="dialog-head"><h2 id="dialogTitle">${esc(title)}</h2>${closable?`<button class="icon-btn" title="关闭" aria-label="关闭" data-action="close">${icon('close')}</button>`:''}</div><div class="dialog-body">${html}</div>`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  dialog.querySelector('input[autofocus]')?.focus();
}
function closeModal(){
  dialog.close();
  window.speechSynthesis?.cancel();
  checkLimit();
}
dialog.addEventListener('cancel',e=>{e.preventDefault();if(dialog.dataset.locked!=='true')closeModal()});
dialog.addEventListener('click',e=>{if(e.target===dialog && dialog.dataset.locked!=='true')closeModal()});
function updateButton(b,label,symbol){
  b.setAttribute('aria-label',label);b.title=label;b.innerHTML=icon(symbol);
}
function audioUI(){
  updateButton(btn('audio'),db.audio?'关闭声音':'开启声音',db.audio?'volume':'muted');
}
function unlockAudio(){
  if(!db.audio)return;
  try{
    if(!sfx)sfx=new (window.AudioContext||window.webkitAudioContext)();
    if(sfx.state==='suspended')sfx.resume().catch(()=>{});
  }catch{}
}
document.addEventListener('pointerdown',unlockAudio,{passive:true});
function sound(t){
  if(!db.audio)return;
  unlockAudio();if(!sfx)return;
  const pitched={'哆':523.25,'来':587.33,'咪':659.25,'发':698.46,'嗦':783.99,'拉':880,'西':987.77,'高音哆':1046.5};
  const notes=pitched[t]?[pitched[t]]:({'叮咚':[784,1047],'喵喵':[680,525],'欢呼':[523,659,784,1047,1319],pick:[880,1175],pop:[600]})[t]||[675];
  notes.forEach((f,i)=>{
    const o=sfx.createOscillator(),g=sfx.createGain();
    const start=sfx.currentTime+i*(t==='喵喵'?.27:.105);
    o.frequency.setValueAtTime(f,start);
    if(t==='喵喵'){o.type='triangle';o.frequency.exponentialRampToValueAtTime(f*1.42,start+.1);o.frequency.exponentialRampToValueAtTime(f*.75,start+.29)}
    g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(.088,start+.018);g.gain.exponentialRampToValueAtTime(.0001,start+.36);
    o.connect(g).connect(sfx.destination);o.start(start);o.stop(start+.4);
  });
}
function read(text){
  if(!db.audio){toast('先点右上角的喇叭打开声音吧');return}
  if(!('speechSynthesis' in window)){toast('这个浏览器暂不支持语音朗读');return}
  speechSynthesis.cancel();
  const utter=new SpeechSynthesisUtterance(text);
  utter.lang='zh-CN';utter.rate=.94;utter.pitch=1.15;
  utter.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))toast('当前设备没有可用的中文语音')};
  speechSynthesis.speak(utter);
}
function toggleExpanded(){
  const body=$('#gameBody');
  if(expanded){
    $('#stageHeader').after(body);expanded.remove();expanded=null;document.body.style.overflow='';
  }else{
    expanded=document.createElement('div');expanded.className='expanded';
    document.body.append(expanded);expanded.append(body);document.body.style.overflow='hidden';
  }
  updateButton(btn('expand'),expanded?'缩小舞台':'放大舞台',expanded?'shrink':'expand');
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!dialog.open&&expanded)toggleExpanded();
});
function render(keepProgram=false){
  if(expanded)toggleExpanded();
  document.title='哈基米儿童编程 · '+(level||work).name;
  btn('levels').classList.toggle('active',!!level);
  btn('create').classList.toggle('active',!!work);
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('active'))));
  document.body.classList.toggle('creating',!!work);
  stage.setAttribute('aria-label',work?'作品舞台':'小猫的冒险舞台');
  clearTimeout(loopTimer);session=null;busy=false;pause();
  Theater.stop(true);
  Workshop.hideExtra();
  if(work){
    Workshop.open(keepProgram);
    Theater.reset();
  }else{
    $('#stageHeader').innerHTML=`<div class="stage-title"><span class="level-num">第 ${db.level+1} 关</span><span>${level.name}</span></div>
     <button class="map-btn" data-action="map">${icon('map')}关卡地图</button>`;
    $('#mission').innerHTML=`<button class="mission-text" title="朗读任务" data-action="read">${icon('target')}<span>${level.mission}</span>${icon('volume','read')}</button>
      <button class="hint" data-action="hint">${icon('bulb')}提示</button>`;
    if(!keepProgram)Editor.load(db.drafts[db.level]||[]);
    stage.className='stage '+level.scene;
    actor.className='sprite cat';
    $('#performers').replaceChildren();
    $('#keypad').hidden=true;
    const shine=icon('sparkle','glimmer')+icon('sparkle','glimmer');
    const coins=level.stars.map(([x,y],i)=>`<div class="coin" style="${position(x,y)};--shift:-${i*.53}s"><i class="sprite star"></i>${shine}</div>`).join('');
    $('#land').innerHTML=level.tiles.map(([x,y])=>`<div class="tile" style="${position(x,y)}"></div>`).join('')+
      coins+`<div class="treasure" style="${position(...level.goal)}"><i class="sprite chest"></i>${shine}</div>`;
    reset();
  }
  save();
}
function changeLevel(i){
  if(i<0||i>=levels.length)return;
  work=null;db.active=null;db.mode='levels';db.level=i;level=levels[i];closeModal();render();
}
function changeWork(w){
  work=w;level=null;db.mode='studio';db.active=w.id||null;db.lastProject=db.active;closeModal();render();
}
function modify(blocks){
  if(level)db.drafts[db.level]=blocks;
  else {Workshop.changeBlocks(blocks);sound('pop');return}
  save();reset();sound('pop');
}
// 把 5 × 3 逻辑坐标映射成舞台百分比，放大舞台后仍保持路径一致。
const px=x=>15.6+17.2*x;
const py=y=>level?45.8+17.5*y:41+20*y;
function position(x,y){return `left:${px(x)}%;top:${py(y)}%`}
function place(x,y){
  player.style.left=px(x)+'%';player.style.top=py(y)+'%';
  player.classList.toggle('edge-left',x===0);player.classList.toggle('edge-right',x===4);player.classList.toggle('high',y===0);
}
function count(frame){
  let scoreVisible=['score','all'].includes(level?.rule);
  Editor.walk(Editor.blocks,b=>{if(['set','add'].includes(b.type))scoreVisible=true});
  const stars=level?.stars||work?.stars||[];
  $('#counter').innerHTML=(stars.length?`<i class="sprite star"></i>${frame?.collected.length||0} <small>/ ${stars.length}</small>`:'')+
    (scoreVisible?`<small>分数 ${frame?.score||0}</small>`:'');
  stage.querySelectorAll('.coin').forEach((el,i)=>el.classList.toggle('got',!!frame?.collected.includes(stars[i])));
}
function pause(){
  isAuto=false;
  btn('run').innerHTML=icon('flag')+(session?'继续':'运行');
  btn('run').classList.remove('running');
  btn('step').disabled=busy;
}
function reset(){
  if(work){Theater.reset();return}
  clearTimeout(loopTimer);session=null;busy=false;
  pause();message('');Editor.highlight(null);
  $('#tapCue').hidden=true;stage.classList.remove('waiting');
  actor.getAnimations().filter(a=>!a.animationName).forEach(a=>a.cancel());
  speech.hidden=true;$('#drawing').replaceChildren();
  player.style.transition='none';player.style.opacity=1;
  player.classList.toggle('reverse',level?.start[0]===4);
  place(...(level?.start||[2,1]));
  player.getBoundingClientRect();player.style.transition='';
  stage.querySelector('.opened')?.classList.replace('opened','chest');
  count();
}
function moveFrame(frame,last){
  const {block,x,y}=frame;
  const type=block.type;
  let delay=490;
  Editor.highlight(block,!!frame.error);
  if(frame.error)return 200;
  const [a,b]=last?[last.x,last.y]:level?.start||[2,1];
  const moved=x!==a||y!==b;
  if(x!==a)player.classList.toggle('reverse',x<a);
  if(type!=='tap')speech.hidden=true;
  if(type==='penDown'||type==='penUp')session.pen=type==='penDown';
  if(session.pen&&moved){
    const ns='http://www.w3.org/2000/svg';
    const line=document.createElementNS(ns,'line');
    for(const [k,v] of Object.entries({x1:px(a)*10,y1:py(b)*6,x2:px(x)*10,y2:py(y)*6,stroke:'#8462fa','stroke-width':11,'stroke-linecap':'round'}))line.setAttribute(k,v);
    $('#drawing').append(line);
  }
  place(x,y);
  if(moved)actor.animate([{transform:'translateY(0)'},{transform:'translateY(-16%) rotate(5deg)'},{transform:'translateY(0)'}],{duration:375});
  if(type==='turn')actor.animate([{transform:'rotate(0)'},{transform:'rotate(360deg)'}],{duration:470,easing:'ease-in-out'});
  if(type==='jump')actor.animate([{transform:'translateY(0)'},{transform:'translateY(-50%)'},{transform:'translateY(0)'}],{duration:440,easing:'ease-in-out'});
  if(type==='wait')delay=block.value*1000;
  if(type==='sound')sound(block.value);
  if(type==='say'){speech.hidden=false;speech.textContent=block.value;delay=Math.min(3600,1100+block.value.length*85)}
  if(['loop','ifStar','set','add'].includes(type))delay=360;
  if(frame.collected.length>(last?.collected.length||0))sound('pick');
  count(frame);
  return delay;
}
// 预读一帧，最后一步完成后立即结算，单步模式无需再点一次。
function tick(){
  const cur=session;
  if(!cur||busy)return;
  const frame=cur.next.value;
  const delay=moveFrame(frame,cur.last);
  cur.last=frame;cur.next=cur.it.next();busy=true;btn('step').disabled=true;
  const finish=()=>{
    busy=false;
    if(cur.next.done||frame.error){
      const result=Engine.judge(level,frame,Editor.blocks);
      session=null;pause();
      if(!result.ok){message(result.message);return}
      Editor.highlight(null);
      if(level){
        stage.querySelector('.chest').classList.replace('chest','opened');player.style.opacity=0;
        if(!db.passed.includes(db.level))db.passed.push(db.level);
        save();sound('欢呼');
        loopTimer=setTimeout(()=>{if(!dialog.open)victory()},550);
      }else toast(result.message);
    }else if(isAuto)tick();
    else btn('step').disabled=false;
  };
  // 等待玩家输入的积木没有固定时长。保留下一步，直到舞台收到点击。
  if(frame.block.type==='tap'&&!frame.error){
    cur.onTap=finish;
    $('#tapCue').hidden=false;stage.classList.add('waiting');
  }else loopTimer=setTimeout(finish,delay);
}
stage.addEventListener('click',e=>{
  if(!session?.onTap || e.target.closest('[data-action="expand"]'))return;
  const resume=session.onTap;
  session.onTap=null;
  $('#tapCue').hidden=true;stage.classList.remove('waiting');
  resume();
});
function start(auto){
  if(work){if(auto)Theater.run();else Theater.step();return}
  if(isAuto){reset();return}
  if(!session){
    reset();
    const it=Engine.run(Editor.blocks,level,work?.stars),next=it.next();
    if(next.done){message('先从积木盒里选一块积木吧！');return}
    session={it,next,pen:false};
  }
  isAuto=auto;
  btn('run').innerHTML=isAuto?icon('stop')+'停止':icon('flag')+'继续';
  btn('run').classList.toggle('running',isAuto);
  tick();
}
function victory(){
  const last=db.level===levels.length-1;
  modal('闯关成功！',`<div class="celebrate">${[1,2,3].map(()=>'<i class="sprite star"></i>').join('')}</div>
    <p class="center">集齐 3 颗星星，打开了宝箱！</p>
    <p class="center subtle">本关练习了「${level.skill}」</p>
    <div class="row"><button class="secondary" data-action="again">${icon('reset')}再玩一次</button><button class="primary" data-action="${last?'records':'next'}">${last?'查看成就':'下一关'}${icon('next')}</button></div>`,'success');
}
function map(){
  modal('关卡地图',`<div class="map-progress">已通关 ${db.passed.length} / ${levels.length}<span><i class="sprite star"></i>${db.passed.length*3} / ${levels.length*3}</span></div>
    <div class="levels">${levels.map((l,i)=>`<button class="level-option ${i===db.level&&level?'selected':''}" data-level="${i}">
      <span class="thumb ${l.scene}"><span>${i+1}</span><i class="sprite ${db.passed.includes(i)?'opened':'chest'}"></i></span>
      ${l.name}<small>${db.passed.includes(i)?'已通关 · ':''}${l.skill}</small></button>`).join('')}</div>`,'large');
}
function hints(page=0){
  const tips=level.hints;
  modal(`提示 ${page+1} / ${tips.length}`,`<div class="tip"><i class="sprite cat"></i><p>${tips[page]}</p></div>
    <div class="row"><button class="secondary" data-action="close">我来试试</button><button class="primary" id="more">${page+1===tips.length?'放入参考积木':'再提示一下'}</button></div>`);
  $('#more').onclick=()=>{
    if(page+1<tips.length)hints(page+1);
    else {closeModal();Editor.replace(level.solution);toast('参考积木已放好，可以单步运行或撤销')}
  };
}
function guide(page=0){
  if(work){Workshop.guide(page);return}
  const steps=[
    ['认识舞台','看一看舞台上的小路，帮小猫捡起星星，再停到宝箱上。点击任务文字可以听朗读。','cat'],
    ['拼接积木','点按或把积木拖到编程区。点击拼好的积木，可以改数字、移动、复制或删除。','star'],
    ['试着运行','点击绿色旗子，从上到下运行积木。点击单步，看看哪块积木让小猫动了起来。','chest'],
    ['试试重复动作','加入重复积木后，点击里面的加号再选动作。要跳出循环，就点最外面的加号。','bunny'],
    ['设计小游戏','在自由创作里点“摆星星”，给角色安排一条路线。用“等待点击”让玩家决定什么时候出发。','bear']
  ];
  const [title,text,fig]=steps[page];
  modal(`新手引导 · ${page+1} / ${steps.length}`,`<div class="tip"><i class="sprite ${fig}"></i><div><h3>${title}</h3><p>${text}</p></div></div>
    <div class="row"><button class="secondary" id="listen">${icon('volume')}听一听</button><button class="primary" id="more">${page===steps.length-1?'开始编程':'下一步'}</button></div>`);
  $('#listen').onclick=()=>read(text);
  $('#more').onclick=()=>page===steps.length-1?closeModal():guide(page+1);
}
function init(){
  Projects.normalize();
  Workshop.init();Theater.init();
  Editor.init({modify,toast,modal,close:closeModal,preview:sound,addEvent:()=>Workshop.eventDialog(),
    start:()=>{if(work)Theater.preview();else{reset();start(true)}}});
  document.addEventListener('click',e=>{
    const target=e.target.closest('button');
    if(!target)return;
    if(target.dataset.level!==undefined){changeLevel(+target.dataset.level);return}
    const handlers={
      levels:()=>work?changeLevel(db.level):map(),map,guide:()=>guide(),hint:()=>hints(),close:closeModal,
      read:()=>read(level.mission),step:()=>start(false),run:()=>start(true),reset,
      next:()=>changeLevel(db.level+1),again:()=>{closeModal();reset()},expand:toggleExpanded,
      audio:()=>{db.audio=!db.audio;audioUI();save();if(db.audio)sound('叮咚');else window.speechSynthesis?.cancel()},
      ...studioActions,...Workshop.actions,halt:()=>Theater.stop()
    };
    handlers[target.dataset.action]?.();
  });
  audioUI();render();checkLimit();
}
