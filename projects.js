'use strict';
// 文件格式 miaomiao/2。导入时只提取白名单字段，旧版单串积木成为绿旗脚本。
const Projects = (() => {
  const events = {
    flag:'绿旗',click:'点击角色',space:'空格键',left:'左键',right:'右键',up:'上键',down:'下键',
    msg1:'消息1',msg2:'消息2',msg3:'消息3'
  };
  function sprite(actor, x=0, y=-36, scripts={flag:[]}, options={}){
    return {
      name:PixelArt.label(actor), actor, x,y, size:100, hidden:false, flip:false, costumes:[actor],
      scripts:Object.entries(scripts).map(([event,blocks])=>({event,blocks})), ...options
    };
  }
  const b=(type,value,body)=>({type,...(value!==undefined?{value}:{}),...(body?{body}:{})});
  const loop=(n,...steps)=>b('loop',n,steps);
  const note=value=>b('note',value);
  const say=value=>b('say',value);
  const tell=n=>b('broadcast','消息'+n);
  const jump=()=>b('jump');
  const dance=[jump(),b('turn'),jump()];
  const music=[note('哆'),note('咪'),note('嗦'),note('高音哆')];
  const demos=[
    {
      name:'森林音乐会',scene:'forest',stars:[],sprites:[
        sprite('cat',0,-52,{
          flag:[say('一起唱歌吧！'),b('sound','叮咚'),jump(),tell(1),b('wait',1),b('turn')],
          click:[b('sound','喵喵'),jump(),tell(1)],
          space:[...music,b('turn'),tell(1)]
        },{size:125}),
        sprite('duck',-129,-66,{
          msg1:[jump(),...music,tell(2)],
          click:[note('嗦'),jump()]
        }),
        sprite('panda',129,-66,{
          msg1:[b('turn'),jump()],msg2:[say('唱得真好！'),b('sound','欢呼')],
          click:[b('sound','欢呼'),b('turn')]
        },{flip:true})
      ]
    },{
      name:'星星收集员',scene:'space',stars:[[0,1],[1,0],[3,2],[4,1]],sprites:[
        sprite('penguin',0,-36,{
          flag:[say('用方向键收集星星吧！')],
          ...Object.fromEntries(['left','right','up','down'].map(key=>[key,[
            b(key,1),b('ifStar',undefined,[jump()]),b('ifEdge',undefined,[b('flip')])
          ]]))
        })
      ]
    },{
      name:'糖果变身秀',scene:'candy',stars:[],sprites:[
        sprite('bunny',-92,-58,{
          flag:[say('点我变身！'),jump()],
          click:[b('costume'),b('sound','叮咚'),jump(),tell(1)]
        },{costumes:['bunny','dino','fox'],size:125}),
        sprite('elephant',98,-58,{msg1:[b('turn'),say('太神奇啦！')],click:dance},{size:125,flip:true})
      ]
    },{
      name:'月光捉迷藏',scene:'night',stars:[],sprites:[
        sprite('fox',-100,-66,{
          flag:[b('set',0),say('点到我就加一分！')],
          click:[b('add',1),note('咪'),b('random'),b('ifScore',5,[tell(1),b('hide')])]
        }),
        sprite('bear',122,-66,{
          flag:[b('hide')],msg1:[b('show'),jump(),b('sound','欢呼'),say('赢啦！再点绿旗玩一次吧！')]
        },{hidden:true,flip:true})
      ]
    },
    ...Engine.samples.map(s=>({name:s.name,scene:s.scene,stars:s.stars||[],sprites:[sprite(s.actor,0,-36,{flag:s.blocks})]}))
  ];
  const empty=()=>({name:'我的新作品',scene:'forest',stars:[],sprites:[sprite('cat')]});
  const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  function validStars(points){
    return Array.isArray(points)&&points.length<=15&&points.every(p=>Array.isArray(p)&&p.length===2&&
      p.every(Number.isInteger)&&p[0]>=0&&p[0]<5&&p[1]>=0&&p[1]<3)&&
      new Set(points.map(p=>p.join(','))).size===points.length;
  }
  function validActor(a){return typeof a==='string'&&(Object.hasOwn(actorNames,a)||PixelArt.valid(a))}
  function assert(ok){if(!ok)throw new Error('作品格式有误')}
  function cleanBlocks(list){
    return list.map(({type,value,body})=>b(type,value,body?cleanBlocks(body):undefined));
  }
  function parse(data){
    assert(data&&typeof data.name==='string'&&data.name.trim()&&typeof data.scene==='string'&&Object.hasOwn(sceneNames,data.scene));
    const stars=data.stars??[];
    assert(validStars(stars));
    let sprites=data.sprites;
    if(data.format==='miaomiao/1'||(!data.format&&!sprites)){
      assert(validActor(data.actor)&&Editor.valid(data.blocks));
      sprites=[sprite(data.actor,0,-36,{flag:data.blocks})];
    }else assert(!data.format||data.format==='miaomiao/2');
    assert(Array.isArray(sprites)&&sprites.length>=1&&sprites.length<=8);
    const checked=sprites.map(s=>{
      assert(s&&validActor(s.actor)&&typeof s.name==='string'&&s.name.trim());
      assert(Number.isInteger(s.x)&&Math.abs(s.x)<=200&&Number.isInteger(s.y)&&s.y>=-126&&s.y<=108);
      assert(Number.isInteger(s.size)&&s.size>=30&&s.size<=160&&typeof s.flip==='boolean'&&typeof s.hidden==='boolean');
      assert(Array.isArray(s.costumes)&&s.costumes.length>=1&&s.costumes.length<=9&&s.costumes.every(validActor)&&s.costumes[0]===s.actor);
      assert(Array.isArray(s.scripts)&&s.scripts.length>=1&&s.scripts.length<=Object.keys(events).length);
      const used=new Set();
      const scripts=s.scripts.map(script=>{
        assert(script&&typeof script.event==='string'&&Object.hasOwn(events,script.event)&&!used.has(script.event)&&Editor.valid(script.blocks));
        used.add(script.event);
        return {event:script.event,blocks:cleanBlocks(script.blocks)};
      });
      const {actor,x,y,size,flip,hidden}=s;
      return {name:s.name.trim().slice(0,12),actor,x,y,size,flip,hidden,costumes:[...s.costumes],scripts};
    });
    return {name:data.name.trim().slice(0,20),scene:data.scene,stars:clone(stars),sprites:checked};
  }
  function normalize(){
    // 旧存档原位升级，保留作品 ID、修改日期和选中状态。
    for(const item of db.works){
      if(!item.sprites&&Array.isArray(item.blocks)){
        item.sprites=[sprite(item.actor,0,-36,{flag:item.blocks})];
        item.stars??=[];
        delete item.actor;delete item.blocks;
      }
    }
    if(!work && db.mode!=='levels'){
      work={...clone(demos[0]),demo:true};level=null;
    }
    if(work){
      db.mode='studio';
      if(work.id)db.lastProject=work.id;
    }
  }
  return {empty,events,sprite,demos,id,parse,normalize};
})();
