/* In-game motion lab: temporary visual battle; never modifies player progress. */
(function(){
  const gameRender=renderBattle;
  const gameMotionEnabled=battleMotion.enabled;
  battleMotion.enabled=function(){return battle&&battle.motionLab?true:gameMotionEnabled.call(this)};
  let selectedSide='player';
  window.openMotionLab=function(){
    clearAutoConfirm();stopTurnClock();hide();
    const arena=scenes.find(x=>x.element==='grass')||scenes[0];
    const player=roster.find(x=>x.id===(state.team[0]||'animal000'))||roster[0];
    const enemy=roster.find(x=>x.id!==player.id)||roster[1];
    battle={motionLab:true,scene:arena,p:[make(player.id,true,arena)],e:[make(enemy.id,false,arena)],pi:0,ei:0,turn:1,base:1,bank:0,ap:1,alloc:{a:0,d:0,s:0},switchUsed:false,busy:false,over:false};
    screen='battle';document.body.classList.add('battle-mode');renderBattle();
  };
  function pick(side){
    const b=battle;if(!b||!b.motionLab||b.busy)return;selectedSide=side;
    const title=side==='player'?'확인할 캐릭터':'상대 캐릭터';
    show(`<div class="eyebrow">40 CHARACTERS</div><h2>${title} 선택</h2><p>보유 여부와 관계없이 모두 선택할 수 있어요.</p><input id="labSearch" type="search" placeholder="이름 또는 속성 검색" aria-label="캐릭터 검색"><div class="starter-grid lab-roster">${roster.map(x=>`<button class="starter-card" data-lab-pick="${x.id}" data-search="${x.name} ${elements[x.element].name}"><span class="starter-art"><img class="character-art" loading="lazy" alt="${x.name}" src="ltba-animals/chars/a${String(Number(x.id.slice(6))+1).padStart(2,'0')}/art.webp"></span><strong>${x.name}</strong><small>${elements[x.element].name} · ${x.rarity}</small></button>`).join('')}</div><button class="subbtn" id="labClose">닫기</button>`,()=>{
      document.querySelector('#modal .modal').classList.add('motion-lab-picker');
      $('labSearch').oninput=e=>{const q=e.target.value.trim().toLowerCase();document.querySelectorAll('[data-lab-pick]').forEach(el=>el.hidden=!el.dataset.search.toLowerCase().includes(q))};
      document.querySelectorAll('[data-lab-pick]').forEach(el=>el.onclick=()=>{if(battle!==b)return;const x=make(el.dataset.labPick,selectedSide==='player',b.scene);if(selectedSide==='player')b.p[0]=x;else b.e[0]=x;hide();renderBattle()});$('labClose').onclick=hide;
    });
  }
  async function demonstrate(kind){
    const b=battle;if(!b||!b.motionLab||b.busy)return;b.busy=true;
    document.querySelectorAll('.motion-lab-panel button,.motion-lab-exit').forEach(x=>x.disabled=true);
    try{
      if(kind==='enter'||kind==='win'){
        if(window.LTBA_MOTION_LAB&&await window.LTBA_MOTION_LAB.play('player',kind))await wait(2100);
      }else{
        const defense=kind==='guard',hit=kind==='hit',side=(defense||hit)?'enemy':'player';
        const a=side==='player'?b.p[0]:b.e[0],target=side==='player'?b.e[0]:b.p[0],net=kind==='special'?5:defense?0:1;
        const result={guard:defense?1:0,blocked:defense?1:0,net,dmg:damage(a,net,target),actual:damage(a,net,target)};
        await battleEffect(side,result);
      }
    }finally{if(battle===b){b.busy=false;renderBattle()}}
  }
  renderBattle=function(){
    gameRender.apply(this,arguments);const b=battle;if(!b||!b.motionLab)return;
    const stage=document.querySelector('.battle-stage'),dock=stage&&stage.querySelector('.action-dock');if(!stage)return;
    stage.classList.add('motion-lab-stage');if(dock)dock.remove();
    let exit=document.createElement('button');exit.className='subbtn motion-lab-exit';exit.id='labExit';exit.textContent='메인으로';stage.appendChild(exit);
    let panel=document.createElement('div');panel.className='motion-lab-panel';panel.innerHTML=`<div class="motion-lab-title"><strong>모션 확인 · ${b.p[0].name}</strong><span>무료 · 보상 및 기록 없음</span></div><div class="motion-lab-controls"><button class="subbtn" id="labCharacter">캐릭터 선택</button><button class="subbtn" id="labOpponent">상대 선택</button><button class="subbtn" id="labEnter">등장</button><button class="primary" id="labAttack">일반 공격</button><button class="primary" id="labSpecial">필살기</button><button class="subbtn" id="labGuard">방어</button><button class="subbtn" id="labHit">피격</button><button class="subbtn" id="labWin">승리</button></div>`;stage.appendChild(panel);
    $('labExit').onclick=()=>{if(b.busy)return;hide();lobby()};$('labCharacter').onclick=()=>pick('player');$('labOpponent').onclick=()=>pick('enemy');
    for(const [id,kind] of [['labEnter','enter'],['labAttack','attack'],['labSpecial','special'],['labGuard','guard'],['labHit','hit'],['labWin','win']])$(id).onclick=()=>demonstrate(kind);
  };
})();
