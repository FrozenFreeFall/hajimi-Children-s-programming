// 积木编辑器。树中每个节点只记录指令、参数和子积木，便于保存和分享。
const Editor = (() => {
  // 最后一个数组表示仅在自由创作中可用的指令，闯关沿用原来的学习顺序。
  const categories = [
    ['动作', 'motion', ['right','left','up','down'], ['goX','goY','random','flip']],
    ['外观', 'looks', ['say','jump','turn'], ['costume','show','hide','size','scene']],
    ['声音', 'music', ['sound'], ['note']],
    ['事件', 'events', [], ['broadcast']],
    ['控制', 'control', ['loop','wait','tap'], ['forever','stop']],
    ['侦测', 'sense', [], ['ifStar','ifTouch','ifEdge','ifScore']],
    ['变量', 'vars', ['set','add'], []],
    ['画笔', 'draw', ['penDown','penUp'], ['penColor','erase']]
  ];
  const classicOrder = ['motion','control','looks','music','draw','vars'];
  const classic = classicOrder.map(key=>{
    const [title,,types]=categories.find(([,c])=>c===key);
    return [title,key,key==='control'?['loop','wait','ifStar','tap']:types];
  });
  const studio = categories.map(([name,c,common,extra])=>[name,c,[...common,...extra]]);
  const colors = Object.fromEntries(studio.flatMap(([,c,types])=>types.map(type=>[type,c])));
  let creative=false, event='flag', groups=classic;
  const labels = {
    right:['向右走',1,'步'], left:['向左走',1,'步'], up:['向上走',1,'步'], down:['向下走',1,'步'],
    goX:['X 设为',0,''], goY:['Y 设为',-36,''], random:['移到随机位置'], flip:['左右翻转'],
    loop:['重复',2,'次'], wait:['等待',1,'秒'], ifStar:['如果有星星'], tap:['等待点击'],
    forever:['一直重复'], stop:['停止全部'], ifTouch:['如果碰到角色'], ifEdge:['如果碰到边缘'],
    ifScore:['如果分数 ≥',3,''], broadcast:['广播','消息1',''],
    say:['说','你好呀！',''], jump:['跳一跳'], turn:['转一圈'], sound:['播放','叮咚',''],
    note:['弹奏','哆',''], costume:['下个造型'], show:['显示'], hide:['隐藏'],
    size:['大小设为',100,'%'], scene:['换背景','海边',''],
    penDown:['落笔'], penUp:['抬笔'], penColor:['画笔颜色','紫色',''], erase:['擦除画迹'],
    set:['分数设为',0,''], add:['分数加',1,'']
  };
  const choices = {
    loop:[1,2,3,4,5,6,7,8,9,10], wait:[0.5,1,2], sound:['叮咚','喵喵','欢呼'],
    set:[0,1,2,3,4,5,6,7,8,9,10], add:[-1,1,2,3,4,5],
    goX:[-160,-80,0,80,160], goY:[-102,-36,30,96], size:[50,75,100,125,150],
    note:['哆','来','咪','发','嗦','拉','西','高音哆'],
    broadcast:['消息1','消息2','消息3'], scene:['森林','海边','星夜','糖果','太空'],
    penColor:['紫色','粉色','蓝色','绿色','橙色'], ifScore:[1,2,3,4,5,10]
  };
  const options = type => choices[type] || [1,2,3,4,5];
  const hasBody = type => ['loop','ifStar','ifTouch','ifEdge','ifScore','forever'].includes(type);
  const symbols={
    broadcast:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m3 7 9 7 9-7"/>',
    show:'<path d="M2 12Q12-4 22 12 12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    hide:'<path d="M3 3l18 18M3 10l-1 2q5 8 13 6m-5-12q6-2 12 6l-2 3"/>',
    scene:'<rect x="2" y="3" width="20" height="18" rx="3"/><path d="m3 17 6-6 5 5 3-3 5 5M16 8h.1"/>',
    costume:'<path d="m8 3-6 4 2 5 3-1v10h10V11l3 1 2-5-6-4c0 4-8 4-8 0Z"/>',
    flip:'<path d="M12 3v18m-4-3H2L8 6Zm8 0h6L16 6Z"/>',
    random:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1M16 8h.1M12 12h.1M8 16h.1M16 16h.1"/>',
    ifTouch:'<circle cx="8" cy="12" r="6"/><circle cx="16" cy="12" r="6"/>',
    ifScore:'<path d="m5 4 14 6-14 6m0 4h14"/>',
    ifEdge:'<path d="M21 3v18M3 12h13M10 6l6 6-6 6"/>',
    forever:'<path d="M12 12c-13-19-13 19 0 0 13-19 13 19 0 0Z"/>'
  };
  const aliases = {tap:'hand', size:'expand', erase:'penUp', penColor:'palette', note:'sound'};
  function glyph(type){
    if(symbols[type])return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${symbols[type]}</svg>`;
    if(['right','left','up','down','goX','goY'].includes(type))
      return icon('arrow','dir-'+({goX:'right',goY:'up'}[type]||type));
    return icon(aliases[type]||type);
  }
  function hat(){
    const keys = {space:'空格',right:'→',left:'←',up:'↑',down:'↓'};
    if(Object.hasOwn(keys,event))return `当按下 <span class="value">${keys[event]}</span> 键时`;
    if(event==='click')return icon('hand')+'当角色被点击';
    if(/^msg[123]$/.test(event))return `当收到 <span class="value">消息${event.slice(-1)}</span> 时`;
    return '当点击 '+icon('flag')+' 时';
  }
  const clone = value => JSON.parse(JSON.stringify(value));
  const sel = s => document.querySelector(s);
  const board = sel('#board'), stack = sel('#stack'), library = sel('#library');
  const act = a => sel('[data-action="'+a+'"]');
  const escape = v => String(v).replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
  const kind = t => !creative&&t==='ifStar' ? 'control' : colors[t];
  const make = type => {
    const b = {type};
    if(labels[type][1] != null) b.value = labels[type][1];
    if(hasBody(type)) b.body=[];
    return b;
  };
  let blocks=[], undo=[], redo=[], zoom=1, hooks, cursor=null, drag=null;
  let refs=[], nodes=new Map();
  const walk = (arr, fn) => arr.forEach(b=>{fn(b);if(b.body)walk(b.body,fn)});
  function valid(arr,depth=0, budget={n:0}){
    if(!Array.isArray(arr)||depth>12) return false;
    return arr.every(b=>{
      if(!b || typeof b.type!=='string' || !Object.hasOwn(labels,b.type) || ++budget.n>120) return false;
      if(b.type==='say'){
        if(typeof b.value!=='string'||!b.value.trim()||b.value.length>36) return false;
      }else if(labels[b.type][1]!=null && !options(b.type).includes(b.value)) return false;
      else if(labels[b.type][1]==null && b.value!=null) return false;
      return hasBody(b.type)? valid(b.body,depth+1,budget) : b.body===undefined;
    });
  }
  function text(b){
    const [name,,suffix]=labels[b.type];
    return glyph(b.type)+
      '<span>'+name+'</span>'+(b.value!=null?'<span class="value">'+escape(b.value)+'</span>'+suffix:'');
  }
  function piece(b,fromBox=false){
    return '<div class="piece '+kind(b.type)+'" data-type="'+b.type+'" role="button" tabindex="0" title="'+(fromBox?'点击添加，或拖到编程区':b.value!=null?'点击修改参数，拖动调整顺序':'点击编辑，拖动调整顺序')+'">'+text(b)+'</div>';
  }
  function register(value){return refs.push(value)-1}
  function branch(arr){
    const id=register(arr);
    return '<div class="branch" data-ref="'+id+'">'+ arr.map((b,i)=>{
      const ref=register({b,arr,i});
      return '<div class="node '+kind(b.type)+'" data-ref="'+ref+'">'+piece(b)+
        (b.body?'<div class="nested">'+branch(b.body)+'</div><div class="foot"></div>':'')+
        '</div>';
    }).join('')+'<button class="drop-slot'+(arr===cursor?' focused':'')+'" data-ref="'+id+'">'+
      (arr===blocks?icon('plus')+'拖入积木到这里':icon('plus')+(arr.length?'添加':'放入积木'))+'</button></div>';
  }
  function render(){
    // 每次重建可视积木，同时重建索引，保证执行高亮跟随被移动的指令。
    refs=[];nodes=new Map();
    stack.innerHTML='<button class="piece start" title="运行这段脚本">'+hat()+'</button>'+branch(blocks);
    stack.querySelectorAll('.node').forEach(n=>nodes.set(refs[n.dataset.ref].b,n));
    act('undo').disabled=!undo.length;
    act('redo').disabled=!redo.length;
    act('clear').disabled=!blocks.length;
  }
  let sourceNodes=new WeakMap(), historyKey;
  const histories=new WeakMap();
  function load(data, settings={}){
    if(drag)end({type:'pointercancel',pointerId:drag.id});
    const next=!!settings.creative;
    if(next!==creative || !library.children.length){
      creative=next;groups=creative?studio:classic;
      renderLibrary();
    }
    event=creative?settings.event||'flag':'flag';
    // 每个脚本独立撤销/重做。弱引用允许删除角色后自然释放快照。
    if(historyKey)histories.set(historyKey,{undo,redo});
    historyKey=(settings.key && typeof settings.key==='object') ? settings.key : null;
    const saved=histories.get(historyKey);
    blocks=creative?data:clone(data);undo=saved?.undo||[];redo=saved?.redo||[];cursor=null;
    // 运行时可能仍使用刚加载的项目引用，高亮定位同时支持原指令和编辑器副本。
    sourceNodes=new WeakMap();
    const originals=[];
    walk(data,b=>originals.push(b));
    let idx=0;
    walk(blocks,b=>sourceNodes.set(originals[idx++],b));
    render();board.scrollTop=board.scrollLeft=0;
  }
  function edit(change, focus){
    const prev=clone(blocks);
    change();
    if(!valid(blocks)){
      blocks=prev;hooks.modify(blocks);cursor=null;render();hooks.toast('积木太多或套得太深了，试试简化程序吧。');return;
    }
    undo.push(prev);if(undo.length>60)undo.shift();redo=[];
    hooks.modify(blocks);render();
    const node=nodes.get(focus);
    if(node){
      reveal(node.firstElementChild);
      node.firstElementChild.animate([{filter:'brightness(1.28)'},{filter:'brightness(1)'}],{duration:380});
    }
  }
  function reveal(el){
    const pos=el.getBoundingClientRect(), view=board.getBoundingClientRect();
    if(pos.top<view.top+8)board.scrollTop+=pos.top-view.top-20;
    else if(pos.bottom>view.bottom-12)board.scrollTop+=pos.bottom-view.bottom+20;
    if(pos.left<view.left || pos.right>view.right)board.scrollLeft+=pos.left-view.left-20;
  }
  function history(next){
    const a=next?redo:undo,b=next?undo:redo;
    if(!a.length)return;
    b.push(blocks);blocks=a.pop();cursor=null;
    hooks.modify(blocks);render();
  }
  function add(b,arr=cursor||blocks,i=arr.length){
    edit(()=>{
      arr.splice(i,0,b);
      if(b.body)cursor=b.body;
    },b);
  }
  function setZoom(f){
    zoom=Math.min(1.5,Math.max(0.65,f));
    stack.style.zoom=zoom;
    act('zoom').textContent=Math.round(zoom*100)+'%';
  }
  function highlight(b,failed=false){
    stack.querySelector('.current')?.classList.remove('current','problem');
    const el=(nodes.get(b)||nodes.get(sourceNodes.get(b)))?.firstElementChild;
    if(el){
      el.classList.add('current');el.classList.toggle('problem',failed);reveal(el);
    }
  }
  function openPiece({b,i,arr}){
    const controls = b.type==='say'?'<input id="editValue" maxlength="36" value="'+escape(b.value)+'" aria-label="台词">':
      b.value!=null?'<div class="choices">'+options(b.type).map(v=>'<button class="option '+(v===b.value?'chosen':'')+'">'+v+'</button>').join('')+'</div>':'';
    hooks.modal('编辑积木','<div class="demo">'+piece(b)+'</div>'+controls+
      '<div class="arrange">'+
      '<button title="上移" '+(!i?'disabled':'')+'>'+icon('upSmall')+'上移</button>'+
      '<button title="下移" '+(i===arr.length-1?'disabled':'')+'>'+icon('down')+'下移</button>'+
      '<button>'+icon('clone')+'复制</button><button class="red">'+icon('trash')+'删除</button></div>'+
      (b.type==='say'?'<button class="primary wide" id="acceptValue">确定</button>':''));
    const done=(change,focus=b)=>{hooks.close();edit(()=>{cursor=null;change()},focus)};
    const input=sel('#editValue');
    if(input){
      input.select();
      sel('#acceptValue').onclick=()=>{if(input.value.trim())done(()=>b.value=input.value.trim());else input.focus()};
      input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)sel('#acceptValue').click()};
    }
    document.querySelectorAll('dialog .option').forEach((el,index)=>el.onclick=()=>{
      const value=options(b.type)[index];
      done(()=>b.value=value);
      if(b.type==='note')hooks.preview?.(value);
    });
    const actions=[
      ()=>done(()=>arr.splice(i-1,2,b,arr[i-1])),
      ()=>done(()=>arr.splice(i,2,arr[i+1],b)),
      ()=>{hooks.close();cursor=null;add(clone(b),arr,i+1)},
      ()=>done(()=>arr.splice(i,1),null)
    ];
    document.querySelectorAll('dialog .arrange button').forEach((el,j)=>el.onclick=actions[j]);
  }
  function click(e){
    const el=e.target.closest('.piece,.drop-slot');
    if(!el)return;
    if(el.classList.contains('start')){hooks.start();return}
    if(el.classList.contains('drop-slot')){
      cursor=refs[el.dataset.ref];
      stack.querySelectorAll('.focused').forEach(n=>n.classList.remove('focused'));
      el.classList.add('focused');
      hooks.toast('点一下积木盒里的积木，放到这里');return;
    }
    const node=el.closest('.node');
    if(node)openPiece(refs[node.dataset.ref]);else add(make(el.dataset.type));
  }
  // 鼠标和触摸共用拖动逻辑，目标由命中位置和最近一组子积木决定。
  function begin(e){
    const el=e.target.closest('.piece:not(.start)');
    if(!el||e.button!==0||!e.isPrimary||drag)return;
    const node=el.closest('.node');
    drag={el,node,x:e.clientX,y:e.clientY,id:e.pointerId,info:node?refs[node.dataset.ref]:null};
  }
  function dropTarget(x,y){
    const el=document.elementFromPoint(x,y);
    if(!el||!board.contains(el)||drag.node?.contains(el))return null;
    const parent=el.closest('.branch');
    const arr=parent?refs[parent.dataset.ref]:blocks;
    const list=parent||stack.querySelector('.branch');
    const children=[...list.children];
    let i=children.findIndex(n=>{const r=n.getBoundingClientRect();return y<r.top+r.height/2});
    if(i<0||i>arr.length)i=arr.length;
    return {arr,i,marker:children[i]};
  }
  function moving(e){
    if(!drag||drag.id!==e.pointerId)return;
    const x=e.clientX,y=e.clientY;
    if(!drag.el.isConnected){end({type:'pointercancel',pointerId:drag.id});return}
    if(!drag.ghost){
      if(Math.hypot(x-drag.x,y-drag.y)<7)return;
      const ghost=drag.el.cloneNode(true);
      ghost.classList.add('ghost');document.body.append(ghost);drag.ghost=ghost;
      drag.node?.classList.add('moving');board.classList.add('receiving');
      drag.el.setPointerCapture(e.pointerId);
    }
    e.preventDefault();
    drag.ghost.style.left=x-32+'px';drag.ghost.style.top=y-20+'px';
    drag.x=x;drag.y=y;
    cancelAnimationFrame(drag.scrollFrame);
    autoScroll();
  }
  // 指针停在边缘时也要连续滚动，随滚动位置重新计算插入点。
  function autoScroll(){
    if(!drag?.ghost)return;
    const {x,y}=drag;
    const r=board.getBoundingClientRect();
    if(x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom){
      const speed=(pos,start,end)=>Math.round((Math.max(0,pos-end+44)-Math.max(0,start+44-pos))*.32);
      const dx=speed(x,r.left,r.right),dy=speed(y,r.top,r.bottom);
      const left=board.scrollLeft,top=board.scrollTop;
      if(dx)board.scrollLeft+=dx;
      if(dy)board.scrollTop+=dy;
      if(left!==board.scrollLeft||top!==board.scrollTop)
        drag.scrollFrame=requestAnimationFrame(autoScroll);
    }
    const next=dropTarget(x,y);
    if(drag.target?.marker!==next?.marker){
      drag.target?.marker.classList.remove('insert');
      next?.marker.classList.add('insert');
    }
    drag.target=next;
    library.classList.toggle('removeHere',!!drag.node && library.contains(document.elementFromPoint(x,y)));
  }
  function end(e){
    if(!drag||e.pointerId!==drag.id)return;
    const {el,node,ghost,target,info}=drag;
    cancelAnimationFrame(drag.scrollFrame);
    drag=null;
    if(!ghost)return;
    ghost.remove();node?.classList.remove('moving');board.classList.remove('receiving');
    target?.marker.classList.remove('insert');
    const remove=library.classList.contains('removeHere');library.classList.remove('removeHere');
    const suppress=event=>{event.stopImmediatePropagation();event.preventDefault()};
    window.addEventListener('click',suppress,{capture:true,once:true});
    setTimeout(()=>window.removeEventListener('click',suppress,true),60);
    if(e.type==='pointercancel')return;
    cursor=null;
    if(remove&&info){edit(()=>info.arr.splice(info.i,1));return}
    if(!target)return;
    let {arr,i}=target;
    if(!info){add(make(el.dataset.type),arr,i);return}
    if(info.arr===arr && info.i<i)i--;
    if(info.arr===arr&&info.i===i)return;
    edit(()=>{info.arr.splice(info.i,1);arr.splice(i,0,info.b)},info.b);
  }
  const tabs=document.createElement('div');
  tabs.className='category-strip';
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','积木分类');
  let pinnedScroll=-1, activeCategory=-1;
  function selectCategory(i){
    if(activeCategory===i)return;
    activeCategory=i;
    [...tabs.children].forEach((button,index)=>button.setAttribute('aria-pressed',String(index===i)));
    const tab=tabs.children[i];
    if(tab && tabs.scrollWidth>tabs.clientWidth){
      const r=tab.getBoundingClientRect(),view=tabs.getBoundingClientRect();
      if(r.left<view.left+3||r.right>view.right-3)tabs.scrollLeft+=r.left-view.left+(r.width-view.width)/2;
    }
  }
  function goToCategory(i){
    const group=library.children[i];
    if(!group)return;
    const padding=parseFloat(getComputedStyle(library).paddingTop);
    library.scrollTop=group.offsetTop-padding;
    // 列表尾部空间不足时，仍高亮用户刚刚点过的分类。
    pinnedScroll=library.scrollTop;
    selectCategory(i);
    group.firstElementChild.animate([{opacity:.28},{opacity:1}],{duration:350});
  }
  function syncCategory(){
    if(library.scrollTop===pinnedScroll)return;
    pinnedScroll=-1;
    let i=0;
    while(library.children[i+1]?.offsetTop<=library.scrollTop+32)i++;
    if(library.scrollTop>0&&library.scrollTop+library.clientHeight>=library.scrollHeight-2)i=groups.length-1;
    selectCategory(i);
  }
  function renderLibrary(){
    tabs.classList.toggle('studio-groups',creative);
    tabs.innerHTML=groups.map(([name,c])=>`<button class="cat-name ${c}" aria-controls="group-${c}">${name}</button>`).join('');
    const addEvent=`<button class="add-event">${icon('plus')}添加事件</button>`;
    library.innerHTML=groups.map(([title,c,types])=>`<div class="group ${c}" id="group-${c}">
        <div class="cat-name">${title}</div>${c==='events'?addEvent:''}
        ${types.map(t=>piece(make(t),true)).join('')}
      </div>`).join('');
    library.querySelector('.add-event')?.addEventListener('click',()=>hooks.addEvent?.());
    activeCategory=-1;
    library.scrollTop=tabs.scrollLeft=0;
    selectCategory(0);
  }
  function init(callbacks){
    hooks=callbacks;
    library.before(tabs);
    tabs.addEventListener('click',e=>{
      const tab=e.target.closest('button');
      if(tab)goToCategory([...tabs.children].indexOf(tab));
    });
    library.addEventListener('scroll',syncCategory,{passive:true});
    [library,stack].forEach(area=>{
      area.addEventListener('pointerdown',begin);
      area.addEventListener('click',click);
      area.addEventListener('keydown',e=>{
        if(['Enter',' '].includes(e.key)&&e.target.matches('[role=button]')){e.preventDefault();click(e)}
      });
    });
    document.addEventListener('pointermove',moving,{passive:false});
    document.addEventListener('pointerup',end);
    document.addEventListener('pointercancel',end);
    const cancelDrag=()=>{if(drag)end({type:'pointercancel',pointerId:drag.id})};
    window.addEventListener('blur',cancelDrag);
    document.addEventListener('keydown',e=>{if(e.key==='Escape')cancelDrag()});
    act('undo').onclick=()=>history(false);act('redo').onclick=()=>history(true);
    act('clear').onclick=()=>edit(()=>{blocks=[];cursor=null});
    act('plus').onclick=()=>setZoom(zoom+0.1);act('minus').onclick=()=>setZoom(zoom-0.1);act('zoom').onclick=()=>setZoom(1);
    act('categories').onclick=()=>{
      hooks.modal('积木分类','<div class="category-list">'+groups.map(([name,c])=>'<button class="cat-name '+c+'">'+name+'</button>').join('')+'</div>');
      document.querySelectorAll('.category-list button').forEach((el,i)=>el.onclick=()=>{
        hooks.close();goToCategory(i);
      });
    };
    document.addEventListener('keydown',e=>{
      if(sel('dialog').open||e.target.closest('input,textarea,select,[contenteditable]')||(!e.ctrlKey&&!e.metaKey))return;
      const k=e.key.toLowerCase();
      if(['z','y'].includes(k)){e.preventDefault();history(k==='y'||e.shiftKey)}
    });
  }
  function replace(data){edit(()=>{blocks=clone(data);cursor=null});board.scrollTop=0}
  return {init,load,replace,highlight,valid,clone,escape,walk,get blocks(){return blocks}};
})();


