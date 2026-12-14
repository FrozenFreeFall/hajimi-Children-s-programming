'use strict';
// 作品列表、素材选择和旧版文件兼容。
function thumb(w){
  const lineup=w.sprites.filter(s=>!s.hidden).slice(0,3);
  if(!lineup.length)lineup.push(w.sprites[0]);
  return `<span class="thumb ${w.scene} lineup count-${lineup.length}">${lineup.map(s=>PixelArt.tag(s.actor)).join('')}</span>`;
}
function newWork(source){
  const w={...Projects.parse(source),id:Projects.id(),updated:Date.now()};
  db.works.unshift(w);changeWork(w);return w;
}
function create(){
  modal('新建作品',`<p class="subtle">从空白舞台开始，或选一个例子动手改编。</p>
    <div class="templates">
      <button data-sample="-1"><span class="new-file">${icon('plus')}</span>空白作品</button>
      ${Projects.demos.map((s,i)=>`<button data-sample="${i}">${thumb(s)}${s.name}</button>`).join('')}
    </div>
    <div class="row"><button class="secondary" data-action="works">${icon('folder')}打开已有作品</button></div>`,'large');
  dialog.querySelectorAll('[data-sample]').forEach(b=>b.onclick=()=>{
    newWork(Projects.demos[+b.dataset.sample]||{...Projects.empty(),name:`我的新作品 ${db.works.length+1}`});
  });
}
function enterStudio(){
  if(work)return create();
  const last=db.works.find(w=>w.id===db.lastProject);
  changeWork(last||{...clone(Projects.demos[0]),demo:true});
}
function rename(){
  modal('给作品起个名字',`<form id="naming"><input id="workName" autofocus aria-label="作品名称" value="${esc(work.name)}" required maxlength="20">
    <div class="row"><button type="button" data-action="close" class="secondary">取消</button><button type="submit" class="primary">${icon('check')}保存</button></div></form>`);
  $('#workName').select();
  $('#naming').onsubmit=e=>{
    e.preventDefault();
    const value=$('#workName').value.trim();
    if(!value)return;
    work.name=value;Workshop.saveWork();closeModal();Workshop.title();
  };
}
function chooseScene(){
  modal('选择背景',`<div class="templates three backgrounds">
    ${Object.entries(sceneNames).map(([id,name])=>`<button data-asset="${id}" class="${id===work.scene?'selected':''}">
      <span class="thumb ${id}"></span>${name}</button>`).join('')}</div>`,'large');
  dialog.querySelectorAll('[data-asset]').forEach(b=>b.onclick=()=>{
    work.scene=b.dataset.asset;Workshop.saveWork();closeModal();Workshop.cast();Theater.reset();
  });
}
function stars(){
  const picked=new Set(work.stars.map(([x,y])=>y*5+x));
  modal('摆星星',`<p class="subtle">点格子添加或移走星星。角色走到星星旁就能收集它。</p>
    <div class="star-grid thumb ${work.scene}">
      ${Array.from({length:15},(_,i)=>`<button data-cell="${i}" aria-label="第 ${Math.floor(i/5)+1} 行，第 ${i%5+1} 格" aria-pressed="${picked.has(i)}"><i class="sprite star"></i>${icon('plus')}</button>`).join('')}
    </div>
    <div class="row"><button class="secondary" data-action="close">取消</button><button class="primary" id="placeStars">放好了</button></div>`);
  dialog.querySelectorAll('[data-cell]').forEach(b=>b.onclick=()=>{
    const i=Number(b.dataset.cell);
    if(picked.has(i))picked.delete(i);else picked.add(i);
    b.setAttribute('aria-pressed',String(picked.has(i)));
  });
  $('#placeStars').onclick=()=>{
    work.stars=Array.from(picked,i=>[i%5,Math.floor(i/5)]);
    Workshop.saveWork();closeModal();Theater.reset();
  };
}
function exportFile(w){
  if(!db.sharing)return;
  const {name,scene,stars,sprites}=w;
  const blob=new Blob([JSON.stringify({format:'miaomiao/2',name,scene,stars,sprites})],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
async function importFile(file){
  if(!file)return;
  try{
    if(file.size>2*1024*1024)throw Error();
    const data=JSON.parse(await file.text());
    if(!['miaomiao/1','miaomiao/2'].includes(data.format))throw Error();
    newWork(data);toast('作品已导入');
  }catch{
    const error=$('#fileError');if(error)error.textContent='文件无法打开，请选用哈基米儿童编程导出的作品文件。';
  }
}
function works(){
  const items=[...db.works].sort((a,b)=>b.updated-a.updated);
  modal('我的作品',`<div class="catalog-head">
      <button class="secondary" id="import">${icon('upload')}导入作品</button><input type="file" id="file" accept=".json" hidden>
      <button class="primary" data-action="newWork">${icon('plus')}新建作品</button></div><p class="red" id="fileError"></p>
    ${items.length?`<div class="work-list">${items.map((w,i)=>`
      <article><button class="work-title" data-open="${i}">${thumb(w)}<span>${esc(w.name)}</span></button>
      <div class="work-actions">
        <button data-play="${i}" title="回放">${icon('play')}回放</button>
        <button data-copy="${i}" title="复制改编">${icon('clone')}复制</button>
        ${db.sharing?`<button data-export="${i}" aria-label="导出作品" title="导出作品">${icon('export')}</button>`:''}
        <button data-delete="${i}" aria-label="删除作品" title="删除作品">${icon('trash')}</button>
      </div></article>`).join('')}</div>`:
      `<div class="empty"><i class="sprite bunny"></i><h3>来创作第一个作品吧！</h3></div>`}
    <p class="subtle center">作品保存在此浏览器。${db.sharing?'导出的作品可在其他设备上导入。':'家长可在右上角头像菜单中开启作品导出。'}</p>`,'large');
  $('#import').onclick=()=>$('#file').click();
  $('#file').onchange=e=>importFile(e.target.files[0]);
  const ops={
    open:changeWork,
    play:w=>{changeWork(w);start(true)},
    copy:w=>{newWork({...w,name:w.name.slice(0,17)+' 副本'});toast('已创建副本')},
    export:exportFile,
    delete:w=>{
      modal('删除作品',`<p>确定删除《${esc(w.name)}》吗？删除后无法恢复。</p>
        <div class="row"><button id="cancel" class="secondary">取消</button><button class="primary danger" id="delete">确认删除</button></div>`);
      $('#cancel').onclick=works;
      $('#delete').onclick=()=>{
        db.works=db.works.filter(o=>o!==w);
        if(work===w)changeLevel(db.level);save();works();
      };
    }
  };
  Object.entries(ops).forEach(([action,fn])=>dialog.querySelectorAll(`[data-${action}]`).forEach(b=>b.onclick=()=>fn(items[b.dataset[action]])));
}
function minutes(){
  return Math.floor(db.seconds/60);
}
function records(){
  const badges=[
    ['寻宝新星',db.passed.length>0,'通过任意一关','star'],
    ['循环高手',db.passed.includes(4),'通过第 5 关','bunny'],
    ['创作达人',db.works.length>0,'创建一个作品','bear'],
    ['编程大师',db.passed.length===levels.length,'通过全部关卡','opened']
  ];
  modal('学习记录',`
    <div class="stats">
      <div><strong>${db.passed.length} / ${levels.length}</strong>通关数</div><div><strong>${db.passed.length*3}</strong>收集星星</div>
      <div><strong>${db.works.length}</strong>我的作品</div><div><strong>${minutes()} 分钟</strong>今日学习</div>
    </div>
    <h3>我的徽章</h3>
    <div class="badges">${badges.map(([title,on,desc,img])=>`<div class="${on?'':'to-go'}"><i class="sprite ${img}"></i>${title}<small>${on?'已获得':desc}</small></div>`).join('')}</div>
    <h3>学过的知识点</h3><div class="skills">${db.passed.length?db.passed.slice().sort().map(i=>`<button data-level="${i}">${icon('check')}${levels[i].skill}</button>`).join(''):'每通过一关，这里就会记录新的知识点。'}</div>
    <div class="row"><button class="secondary" data-action="map">关卡地图</button><button class="primary" data-level="${db.level}">继续第 ${db.level+1} 关${icon('next')}</button></div>`,'large');
}
function profile(){
  modal('小小编程家',`<div class="tip"><i class="sprite bunny"></i><div><h3>今天已学习 ${minutes()} 分钟</h3>
    <p>已获得 ${db.passed.length*3} 颗星星，创作 ${db.works.length} 个作品</p></div></div>
    <div class="row"><button class="secondary" data-action="records">${icon('trophy')}学习记录</button>
    <button class="primary" data-action="parents">${icon('lock')}家长管理</button></div>`);
}
function parents(){
  const a=18+Math.floor(Math.random()*12),b=3+Math.floor(Math.random()*5);
  modal('请家长操作',`<form id="gate"><label>请计算 ${a} × ${b} 的结果</label><input type="number" inputmode="numeric" required autofocus aria-label="计算结果" placeholder="输入答案" id="answer">
    <p class="red" id="wrong"></p><div class="row"><button class="primary">进入家长管理</button></div></form>`);
  $('#gate').onsubmit=e=>{
    e.preventDefault();
    if(Number($('#answer').value)!==a*b){$('#wrong').textContent='答案不正确，请再试一次。';return}
    settings();
  };
}
function settings(){
  modal('家长管理',`
    <p>今天已学习 ${minutes()} 分钟，通过 ${db.passed.length} 关，保存了 ${db.works.length} 个作品。</p>
    <div class="setting"><label for="limit">每日使用时长</label>
      <select id="limit">${[0,10,15,20,30,45,60,90,120].map(n=>`<option value="${n}"${db.limit===n?' selected':''}>${n?n+' 分钟':'不限时'}</option>`).join('')}</select>
    </div>
    <div class="setting"><label for="sharing">允许导出作品文件</label><input id="sharing" type="checkbox" ${db.sharing?'checked':''}></div>
    <p class="subtle">仅对当前浏览器生效。导出文件包含作品名、场景、角色、造型和脚本，请勿填写个人信息。</p>
    <div class="row"><button class="secondary" data-action="works">查看作品</button><button class="primary" id="apply">保存设置</button></div>`);
  $('#apply').onclick=()=>{
    db.limit=Number($('#limit').value);db.sharing=$('#sharing').checked;save();closeModal();toast('已保存本机设置');
  };
}
function checkLimit(){
  if(db.date!==dateKey()){
    db.date=dateKey();db.seconds=0;save();
    if(dialog.open&&$('#rest'))dialog.close();
  }
  if(db.limit&&db.seconds>=db.limit*60){
    if(!dialog.open||(!$('#rest')&&!$('#gate')&&!$('#limit'))){
      reset();
      modal('休息一下吧',`<div class="empty" id="rest"><i class="sprite bear"></i><p>今天的学习时间已用完，明天再来吧！</p></div>
        <div class="row"><button class="secondary" data-action="parents">${icon('lock')}家长管理</button></div>`,'',false);
    }
    return true;
  }
  return false;
}
const studioActions={create:enterStudio,newWork:create,rename,works,stars,scene:chooseScene,records,profile,parents};
setInterval(()=>{
  if(document.hidden||checkLimit())return;
  db.seconds++;
  if(db.seconds%10===0)save();
  checkLimit();
},1000);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){save();if(isAuto)pause();if(work)Theater.pause()}
  else checkLimit();
});
window.addEventListener('pagehide',save);
init();

