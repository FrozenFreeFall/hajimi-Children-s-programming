'use strict';
// 16 × 16 的造型只保存调色板下标，不加载外部文件或执行任何导入的图形代码。
const PixelArt=(()=>{
  const palette=['transparent','#293553','#ffffff','#b7906e','#ff647c','#ff9659','#ffcf36','#61c66f',
    '#19c7af','#4cc5ff','#4977ed','#8151df','#cf81fa','#ff9ccc','#f8dfbc','#684026'];
  const names=['橡皮擦','墨蓝','白色','浅棕','红色','橙色','黄色','草绿','青绿','天蓝','蓝色','紫色','浅紫','粉色','米色','深棕'];
  function valid(value){return typeof value==='string'&&/^px[0-9a-f]{256}$/.test(value)&&/[1-9a-f]/.test(value.slice(2))}
  function label(value){return actorNames[value]||'像素画'}
  const cache=new Map();
  function image(value){
    if(cache.has(value))return cache.get(value);
    const paths=palette.map(()=>'');
    [...value.slice(2)].forEach((c,i)=>{
      if(c!=='0')paths[parseInt(c,16)]+=`M${i%16} ${i>>4}h1v1h-1Z`;
    });
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${paths.map((d,i)=>d?`<path fill="${palette[i]}" d="${d}"/>`:'').join('')}</svg>`;
    const src='data:image/svg+xml;base64,'+btoa(svg);
    if(cache.size>=80)cache.clear();
    cache.set(value,src);return src;
  }
  function paint(node,value){
    if(node.dataset.skin===value)return;
    node.dataset.skin=value;
    node.className='sprite';
    if(valid(value)){
      node.classList.add('pixel-art');
      node.style.backgroundImage=`url("${image(value)}")`;
    }else{
      node.style.removeProperty('background-image');
      node.classList.add(value);
    }
  }
  function tag(value){
    const node=document.createElement('i');
    paint(node,value);
    return node.outerHTML;
  }
  function open(onDone,initial){
    let pixels=valid(initial)?[...initial.slice(2)]:Array(256).fill('0');
    let color='4',mirror=false,drag=null;
    const snapshots=[],future=[];
    modal('像素画板',`<div class="pixel-studio">
      <div class="pixel-tools">
        <button title="撤销" data-pixel="undo">${icon('undo')}</button>
        <button title="重做" data-pixel="redo">${icon('redo')}</button>
        <button data-pixel="mirror" aria-pressed="false">左右对称</button>
        <button data-pixel="heart">爱心</button>
        <button data-pixel="clear" title="清空画板">${icon('trash')}</button>
      </div>
      <canvas id="pixels" width="448" height="448" aria-label="16 乘 16 像素画板"></canvas>
      <div class="swatches">${palette.map((c,i)=>`<button data-color="${i.toString(16)}" title="${names[i]}" aria-label="${names[i]}" aria-pressed="${i===4}" style="--swatch:${c}">${i===0?icon('penUp'):''}</button>`).join('')}</div>
      <div class="row"><button class="secondary" data-action="close">取消</button><button class="primary" data-pixel="save">${icon('check')}画好了</button></div></div>`);
    const canvas=$('#pixels'),ctx=canvas.getContext('2d'),action=k=>$(`[data-pixel="${k}"]`);
    function show(){
      for(let i=0;i<256;i++){
        const x=i%16,y=i>>4,c=parseInt(pixels[i],16);
        ctx.fillStyle=c?palette[c]:((x+y)%2?'#eff4fb':'#fff');
        ctx.fillRect(x*28,y*28,28,28);
        ctx.strokeStyle='#628db01c';ctx.strokeRect(x*28,y*28,28,28);
      }
      action('undo').disabled=!snapshots.length;
      action('redo').disabled=!future.length;
      action('save').disabled=!pixels.some(c=>c!=='0');
    }
    function remember(){
      snapshots.push(pixels.slice());
      if(snapshots.length>80)snapshots.shift();
      future.length=0;
    }
    function point(e){
      const r=canvas.getBoundingClientRect();
      const x=Math.floor((e.clientX-r.left)*16/r.width),y=Math.floor((e.clientY-r.top)*16/r.height);
      if(x<0||x>=16||y<0||y>=16)return;
      const dx=x-(drag.x??x),dy=y-(drag.y??y);
      const n=Math.max(1,Math.abs(dx),Math.abs(dy));
      for(let i=0;i<n;i++){
        const px=Math.round(x-i*dx/n),py=Math.round(y-i*dy/n);
        pixels[py*16+px]=color;
        if(mirror)pixels[py*16+15-px]=color;
      }
      drag.x=x;drag.y=y;show();
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      remember();drag={id:e.pointerId};canvas.setPointerCapture(e.pointerId);point(e);
    };
    canvas.onpointermove=e=>{if(drag?.id===e.pointerId)point(e)};
    canvas.onlostpointercapture=()=>drag=null;
    dialog.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>{
      $('.swatches [aria-pressed=true]').setAttribute('aria-pressed','false');
      color=b.dataset.color;b.setAttribute('aria-pressed','true');
    });
    action('clear').onclick=()=>{remember();pixels.fill('0');show()};
    action('mirror').onclick=()=>{mirror=!mirror;action('mirror').setAttribute('aria-pressed',String(mirror))};
    action('heart').onclick=()=>{
      remember();pixels.fill('0');
      const rows=['004440044400','044444444440','442244444444','442444444444',
        '444444444444','044444444440','004444444400','000444444000','000044440000','000004400000'];
      rows.forEach((row,y)=>[...row].forEach((c,x)=>pixels[(y+3)*16+x+2]=c));show();
    };
    action('undo').onclick=()=>{future.push(pixels);pixels=snapshots.pop();show()};
    action('redo').onclick=()=>{snapshots.push(pixels);pixels=future.pop();show()};
    action('save').onclick=()=>{closeModal();onDone('px'+pixels.join(''))};
    show();
  }
  return {valid,label,tag,paint,open};
})();
