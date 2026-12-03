/* Animal motion renderer: visual only; game HP and turn rules remain authoritative. */
(function(){
  if(!window.CR || !window.FX || !window.ATK) return;
  SFX.on=false;
  const M={battle:null,slots:{},canvas:null,last:0,failed:false,busy:false,seen:{}};
  const number=id=>{const m=/^animal(\d{3})$/.exec(id||'');return m && +m[1]<40?'a'+String(+m[1]+1).padStart(2,'0'):null};
  // resolves when f() is true (checked every 50ms) or after max ms
  const until=(f,max)=>new Promise(r=>{const t0=performance.now();(function k(){if(f()||performance.now()-t0>max)return r();setTimeout(k,50)})()});
  // world (motion) point -> page client point, from the mapping of the last drawn frame
  const toClient=p=>M.map?[M.map.left+M.map.ox+p[0]*M.map.scale,M.map.top+M.map.oy+p[1]*M.map.scale]:null;
  function clean(){Object.values(M.slots).forEach(s=>{if(s.img)s.img.style.visibility=''});M.slots={}; if(M.canvas)M.canvas.remove();M.canvas=null;FX.clear();}
  function mount(){
    if(screen!=='battle'||!battle||!battleMotion.enabled()){clean();M.battle=null;return}
    const stage=document.querySelector('.battle-stage');if(!stage)return;
    if(M.battle!==battle){clean();M.battle=battle;M.failed=false;M.seen={}}
    if(!M.canvas){M.canvas=document.createElement('canvas');M.canvas.className='animal-motion-canvas';M.canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';}
    if(M.canvas.parentNode!==stage)stage.insertBefore(M.canvas,stage.querySelector('.battle-status'));
    for(const side of ['player','enemy']){
      const x=side==='player'?battle.p[battle.pi]:battle.e[battle.ei];
      const img=stage.querySelector('.battle-field .fighter.'+side+' .character-art');
      const id=x&&number(x.id);let slot=M.slots[side];
      if(slot&&slot.id!==id){if(slot.img)slot.img.style.visibility='';delete M.slots[side];slot=null}
      if(!id||!img)continue;
      if(!slot){
        slot=M.slots[side]={id,img,ready:false};
        img.style.visibility='hidden';
        slot.loading=CR.load(id,'ltba-animals/chars/').then(rig=>{
          if(M.slots[side]!==slot)return;
          slot.c=new CR.Creature(rig,{x:0,y:0,dir:side==='player'?1:-1,s:1});slot.c.el=x.element;slot.c.hpMax=0;slot.c.qT=3+Math.random()*4;
          // a teammate swapped in mid-battle makes its element entrance (the first pair at battle start just stands there)
          if(M.seen[side]&&RX.enter&&!M.busy)RX.enter(slot.c);M.seen[side]=true;
          slot.ready=true;mount();
        }).catch(e=>{slot.failed=true;if(slot.img)slot.img.style.visibility='';console.warn('동물 모션 불러오기 실패',id,e)});
      }
      if(slot.img!==img){if(slot.img)slot.img.style.visibility='';slot.img=img}
      // a fighter shown lying (K.O.) stands up again if the game says it still has HP
      if(slot.c&&slot.c.ko!=null&&x.current>0){slot.c.ko=null;slot.c.noRevive=false}
      if(!slot.failed&&!M.failed)img.style.visibility='hidden';
    }
    const a=M.slots.player,b=M.slots.enemy;if(a?.ready&&b?.ready){a.c.foe=b.c;b.c.foe=a.c}
    for(const x of [...battle.p,...battle.e]){const id=number(x.id);if(id)CR.load(id,'ltba-animals/chars/').catch(()=>{});}
  }
  function frame(ts){
    requestAnimationFrame(frame);
    if(!M.canvas||!M.canvas.isConnected||screen!=='battle'||!battleMotion.enabled())return;
    try{
      const canvas=M.canvas,stage=canvas.parentNode,rect=stage.getBoundingClientRect();if(!rect.width||!rect.height)return;
      const d=Math.max(1,Math.min(devicePixelRatio||1,3,Math.sqrt(7000000/(rect.width*rect.height)))),w=Math.round(rect.width*d),h=Math.round(rect.height*d);
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      const ctx=canvas.getContext('2d'),dt=Math.min(.05,Math.max(0,(ts-(M.last||ts))/1000));ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';M.last=ts;
      const left=stage.querySelector('.battle-field .fighter.player .character-art')?.getBoundingClientRect(),right=stage.querySelector('.battle-field .fighter.enemy .character-art')?.getBoundingClientRect();
      if(!left||!right)return;
      const lc=left.left+left.width/2,rc=right.left+right.width/2;
      const scale=Math.max(.01,(rc-lc)/600),ox=lc-rect.left-340*scale,oy=(left.bottom+right.bottom)/2-rect.top-625*scale,k=scale*d;
      FX.k=k;FX.offsetX=ox*d;FX.offsetY=oy*d;M.map={left:rect.left,top:rect.top,ox,oy,scale};
      FX.bannerK=Math.min(w/1280,h/720);FX.bannerX=(w-1280*FX.bannerK)/2;FX.bannerY=(h-720*FX.bannerK)/2;
      // hit shake from the motion effects (kept small; the HUD is not shaken)
      const sh=Math.min(12,FX.shakeA||0)*k,sx=sh?(Math.random()-.5)*sh:0,sy=sh?(Math.random()-.5)*sh:0;
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.setTransform(k,0,0,k,FX.offsetX+sx,FX.offsetY+sy);
      for(const slot of Object.values(M.slots))if(slot.ready&&slot.img?.isConnected){
        const r=slot.img.getBoundingClientRect(),rig=slot.c.rig;
        slot.c.x=(r.left+r.width/2-rect.left-ox)/scale;
        slot.c.y=(r.bottom-rect.top-oy)/scale;
        slot.c.s=Math.min(r.height/scale*.87/rig.h,r.width/scale*.87/rig.w);
        // idle personality habit (yawn, sniff, look around...) every few seconds while nobody is acting
        const c=slot.c;if(!M.busy&&!c.act&&c.ko==null&&RX.quirk){c.qT-=dt;if(c.qT<=0){RX.quirk(c);c.qT=6+Math.random()*5}}
        c.update(dt);
      }
      FX.update(dt);FX.draw(ctx,true);
      for(const side of ['enemy','player']){const slot=M.slots[side];if(slot?.ready&&slot.img?.isConnected)slot.c.draw(ctx)}
      FX.draw(ctx);
    }catch(e){console.warn('동물 모션 표시 실패',e);M.failed=true;clean()}
  }
  const originalRender=renderBattle;
  renderBattle=function(){originalRender.apply(this,arguments);try{mount()}catch(e){console.warn(e)}};
  const originalEffect=battleEffect;
  battleEffect=async function(side,result){
    mount();const game=battle,slot=M.slots[side],other=M.slots[side==='player'?'enemy':'player'];
    if(slot?.loading||other?.loading) await Promise.race([Promise.all([slot?.loading,other?.loading]),wait(2000)]);
    if(battle!==game)return;
    if(!slot?.ready||!other?.ready||!battleMotion.enabled()||M.failed)return originalEffect(side,result);
    const normal=ATK[slot.id];if(!normal)return originalEffect(side,result);
    // rule kept: special move only when the effective attack after guard offset (result.net) is 5P or more
    const move=result.net>=5 && normal.sp ? normal.sp : normal;
    const victim=side==='player'?game.e[game.ei]:game.p[game.pi],ko=!!victim&&victim.current<=0;
    M.busy=true;
    try{
    // let an entrance finish first; idle habits are simply interrupted
    const acting=c=>c.act&&!c.act.a.quirk;
    await until(()=>battle!==game||(!acting(slot.c)&&!acting(other.c)),1400);
    if(battle!==game)return;
    for(const c of [slot.c,other.c]){if(c.act&&c.act.a.quirk)c.act=null;c.alpha=1;c.hidden=false}
    FX.clear();slot.c.foe=other.c;other.c.foe=slot.c;
    let resolveImpact;const impact=new Promise(resolve=>resolveImpact=resolve);
    window.LTBA_onMotionHit=c=>{if(c===slot.c)resolveImpact()};
    slot.c.play(move,result.blocked&&!result.actual?{def:'guard'}:{});
    // the damage number waits for the motion's real impact frame; fallback only if the move ends without one (or the tab stalls)
    await Promise.race([impact,until(()=>!slot.c.act||slot.c.act.a!==move,Math.min(7000,move.dur*1000+900))]);
    window.LTBA_onMotionHit=null;
    if(battle!==game)return;
    const effect=originalEffect(side,result);
    // put the game's hit burst on the motion's actual impact point (the target's body), not a random spot
    try{const tSide=side==='player'?'enemy':'player',fig=document.querySelector('.battle-field .fighter.'+tSide+' .figure'),layers=fig&&fig.querySelectorAll('.fx-layer'),layer=layers&&layers[layers.length-1],q=toClient(other.c.center());
      if(layer&&slot.c.el==='earth')layer.style.setProperty('--fx-color','#e6b779');
      if(layer&&q){const fr=fig.getBoundingClientRect();if(fr.width&&fr.height){layer.style.setProperty('--fx-x',Math.max(5,Math.min(95,(q[0]-fr.left)/fr.width*100))+'%');layer.style.setProperty('--fx-y',Math.max(5,Math.min(95,(q[1]-fr.top)/fr.height*100))+'%')}}}catch(e){}
    // a knocked-out fighter falls and stays down until the game swaps in the next one
    if(ko){other.c.act=null;other.c.st=null;other.c.ko=0;other.c.noRevive=true}
    const remain=slot.c.act&&slot.c.act.a===move?Math.max(0,(move.dur-slot.c.act.t)*1000):0;
    await Promise.all([effect,wait(remain)]);
    // let the last hit reaction and the step back to place finish instead of cutting them off
    await until(()=>battle!==game||(!slot.c.act&&!other.c.act),1300);
    if(battle===game){FX.clear();slot.c.act=null;other.c.act=null;
      // last opponent down: the winner does its victory hop (the game's own result screen follows)
      const team=side==='player'?game.e:game.p;
      if(ko&&RX.WIN&&team.every(f=>f.current<=0)){slot.c.play(RX.WIN);await wait(1300)}}
    }finally{window.LTBA_onMotionHit=null;M.busy=false}
  };
  // Expose only visual demonstrations when the isolated in-game lab is active.
  window.LTBA_MOTION_LAB={play:async function(side,kind){
    if(!battle||!battle.motionLab||!battleMotion.enabled())return false;mount();const game=battle,slot=M.slots[side];
    if(slot?.loading)await Promise.race([slot.loading,wait(2000)]);
    if(battle!==game||!slot?.ready||M.failed)return false;
    const c=slot.c;if(c.act&&c.act.a.quirk)c.act=null;
    if(kind==='enter'&&RX.enter){RX.enter(c);return true}
    if(kind==='win'&&RX.WIN){c.play(RX.WIN);return true}
    return false;
  }};
  window.addEventListener('resize',mount);
  requestAnimationFrame(frame);
})();
