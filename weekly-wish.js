/* 별별 탐험대 · 주간 소원 카드 선택 + 테스트 초기화 */
(function(){
  'use strict';
  var KEY='byeol-weekly-wish-choice-v1';
  var selected=null, currentWeek='', pickerShown=false;

  function weekKey(){
    var d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function settings(){
    try{return window.ByeolFamily&&typeof window.ByeolFamily.settings==='function'?window.ByeolFamily.settings():null;}catch(e){return null;}
  }
  function isChoice(x){return !!(x&&typeof x==='object'&&x.weekKey===currentWeek&&typeof x.title==='string'&&x.title&&Number(x.selectedAt||0)>0);}
  function load(){
    try{var shared=window.ByeolWeeklyWishState&&window.ByeolWeeklyWishState.get();if(isChoice(shared))return shared;}catch(e){}
    try{var x=JSON.parse(localStorage.getItem(KEY)||'null');return isChoice(x)?x:null;}catch(e){return null;}
  }
  function isBoardOpen(){return document.body.getAttribute('data-tab')==='board'||!!document.querySelector('.tabbar .tab.on[data-tab="board"]');}
  function save(x){
    try{if(x)localStorage.setItem(KEY,JSON.stringify(x));else localStorage.removeItem(KEY);}catch(e){}
    try{if(window.ByeolWeeklyWishState&&window.ByeolWeeklyWishState.set)window.ByeolWeeklyWishState.set(x);}catch(e){}
  }
  function speak(text){
    try{if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;window.speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(text);u.lang='ko-KR';u.rate=.92;window.speechSynthesis.speak(u);}catch(e){}
  }
  function ensureStyle(){
    if(document.getElementById('weeklyWishStyle'))return;
    var st=document.createElement('style');st.id='weeklyWishStyle';st.textContent=
      '.ww-goal{display:flex;align-items:center;gap:12px;margin:0 0 10px;padding:12px 14px;border:1.5px solid #e8dcff;border-radius:18px;background:linear-gradient(120deg,#fff8dc,#f5f0ff);box-shadow:0 6px 18px rgba(90,70,160,.08)}'+
      '.ww-goal .ww-icon{font-size:30px}.ww-goal-main{flex:1;min-width:0}.ww-goal strong{display:block;font-size:14px;color:#493c83}.ww-goal small{display:block;margin-top:3px;font-size:11px;color:#82799f}'+
      '.ww-picker{margin:0 0 14px;padding:17px 13px 18px;border:1.5px solid #e7defb;border-radius:22px;background:radial-gradient(ellipse at 50% -20%,#fff8d9 0,#f5efff 48%,#eee8ff 100%);box-shadow:0 8px 24px rgba(74,53,132,.12);overflow:hidden}.ww-picker[hidden],.ww-goal[hidden]{display:none}.ww-picker h3{margin:0;color:#493c83;font-size:17px;text-align:center}.ww-picker p{margin:6px 0 15px;color:#82799f;font-size:11px;text-align:center}.ww-options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(7px,2vw,14px);perspective:1100px}.ww-option{position:relative;display:block;min-width:0;height:clamp(190px,29vw,270px);padding:0;border:0;border-radius:17px;background:transparent;color:#40385e;perspective:1000px;box-shadow:0 9px 18px rgba(39,27,86,.2);transition:transform .2s,filter .2s;overflow:visible}.ww-option:active{transform:translateY(2px) scale(.98)}.ww-card-inner{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .78s cubic-bezier(.2,.75,.2,1)}.ww-option.is-revealed .ww-card-inner{transform:rotateY(180deg)}.ww-card-face{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;border-radius:17px;backface-visibility:hidden;-webkit-backface-visibility:hidden}.ww-card-back{border:2px solid #e9c879;background:radial-gradient(ellipse at 50% 38%,#51408c 0,#29204f 62%,#17132f 100%);color:#f9e7a7;box-shadow:inset 0 0 0 4px rgba(247,218,143,.18),inset 0 0 24px rgba(8,5,28,.7)}.ww-card-back:before{content:"✦   ·     ✧    ·   ✦";position:absolute;top:13%;left:0;right:0;text-align:center;color:#f7df9d;font-size:13px;letter-spacing:3px;opacity:.9}.ww-card-back:after{content:"✧       ✦       ✧";position:absolute;bottom:13%;left:0;right:0;text-align:center;color:#f7df9d;font-size:13px;letter-spacing:3px}.ww-card-logo{z-index:1;display:flex;flex-direction:column;align-items:center;gap:7px;padding:12px 4px;text-shadow:0 2px 9px #100b2c}.ww-card-logo-mark{display:grid;place-items:center;width:52px;height:52px;border:1.5px solid #f2d58b;border-radius:50%;background:radial-gradient(circle,#7562b3,#34265f);font-size:28px;box-shadow:0 0 18px rgba(255,222,139,.35)}.ww-card-logo strong{font-size:clamp(12px,2vw,17px);letter-spacing:1px;color:#ffedbd;word-break:keep-all}.ww-card-logo small{font-size:9px;letter-spacing:2px;color:#d9c58f}.ww-card-front{transform:rotateY(180deg);border:2px solid #f2d58b;padding:10px 7px 12px;color:#fff;text-align:center;box-shadow:inset 0 0 0 4px rgba(255,255,255,.2)}.ww-card-front:before{content:"";position:absolute;inset:6px;border:1px solid rgba(255,255,255,.5);border-radius:11px;pointer-events:none}.ww-card-front.scene-snack{background:radial-gradient(circle at 50% 36%,#ffe6a6 0,#e89a91 34%,#754d89 100%)}.ww-card-front.scene-play{background:radial-gradient(circle at 50% 32%,#fff0a8 0,#8bc9a9 37%,#315f77 100%)}.ww-card-front.scene-family{background:radial-gradient(circle at 50% 32%,#fff0c7 0,#d79bb0 40%,#65528f 100%)}.ww-card-front.scene-story{background:radial-gradient(circle at 50% 32%,#fff1b5 0,#9d9bd5 40%,#47518b 100%)}.ww-card-front.scene-default{background:radial-gradient(circle at 50% 32%,#fff0b2 0,#9b8bd0 40%,#4c477f 100%)}.ww-card-art{z-index:1;display:grid;place-items:center;width:clamp(54px,9vw,88px);height:clamp(54px,9vw,88px);margin:0 auto 9px;border:1px solid rgba(255,255,255,.65);border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.9),rgba(255,255,255,.18));font-size:clamp(30px,5vw,49px);box-shadow:0 0 22px rgba(255,238,179,.65)}.ww-card-front b{z-index:1;display:block;font-size:clamp(11px,1.8vw,15px);line-height:1.35;color:#fffdf5;text-shadow:0 2px 5px rgba(40,25,70,.5);word-break:keep-all}.ww-card-front small{z-index:1;display:block;margin-top:6px;font-size:9px;color:#fff8e5;text-shadow:0 1px 4px rgba(40,25,70,.5);word-break:keep-all}.ww-card-front .ww-card-number{position:absolute;top:12px;left:0;right:0;font-size:9px;letter-spacing:2px;color:rgba(255,255,255,.85)}.ww-option.is-revealed{filter:drop-shadow(0 0 9px rgba(255,215,117,.85))}.ww-option:disabled{cursor:default}.ww-reset{flex:0 0 auto;border:1px solid #ded5f6;border-radius:11px;background:#fff;color:#65559c;padding:8px 10px;font-size:11px;font-weight:700}.ww-reset:active{background:#f1edff}.ww-flight{animation:wwFly .7s cubic-bezier(.2,.8,.2,1) both}@keyframes wwFly{0%{transform:translateY(18px) scale(.8);opacity:0}65%{transform:translateY(-5px) scale(1.06);opacity:1}100%{transform:none;opacity:1}}@media(max-width:420px){.ww-option{height:190px}.ww-card-logo-mark{width:42px;height:42px;font-size:23px}.ww-picker{padding-left:9px;padding-right:9px}}';
    document.head.appendChild(st);
  }
  function ensureUI(){
    ensureStyle();
    var map=document.getElementById('starMap');
    var board=document.querySelector('.board-card')||(map&&map.parentNode);
    var goal=document.getElementById('weeklyWishGoal');
    if(!goal){
      goal=document.createElement('div');goal.id='weeklyWishGoal';goal.className='ww-goal';goal.hidden=true;
      goal.innerHTML='<span class="ww-icon" aria-hidden="true">🌠</span><span class="ww-goal-main"><strong id="weeklyWishGoalTitle">이번 주 소원</strong><small id="weeklyWishGoalProgress">별을 모아 소원을 이루자!</small></span><button type="button" class="ww-reset" id="weeklyWishReset">다시 고르기</button>';
      if(board)board.insertBefore(goal,board.firstChild);
      goal.querySelector('#weeklyWishReset').addEventListener('click',resetChoice);
    }
    var picker=document.getElementById('weeklyWishPicker');
    if(!picker){
      picker=document.createElement('section');picker.id='weeklyWishPicker';picker.className='ww-picker';picker.hidden=true;
      picker.innerHTML='<h3>🌠 이번 주에는 어떤 소원을 이룰까?</h3><p>마음에 드는 카드 하나를 골라보세요!</p><div class="ww-options" id="wwOptions"></div>';
      if(board)board.insertBefore(picker,board.firstChild);
    }
    return {goal:goal,picker:picker};
  }
  function renderGoal(choice){
    var ui=ensureUI();
    if(!choice){ui.goal.hidden=true;return;}
    ui.goal.hidden=false;ui.picker.hidden=true;
    document.getElementById('weeklyWishGoalTitle').textContent=(choice.emoji||'🌟')+' 이번 주 소원: '+choice.title;
    var count=document.getElementById('boardCount');
    var progress=count?String(count.textContent||'').trim():'0 / 14칸';
    document.getElementById('weeklyWishGoalProgress').textContent=choice.completedAt?'소원 달성! 부모님과 약속을 이뤄 봐요 🎉':'별 지도 '+progress+' · 소원을 향해 출동!';
  }
  function sceneFor(c){
    var t=(String(c.title||'')+' '+String(c.detail||'')).toLowerCase();
    if(/간식|아이스크림|디저트|과자|먹|메뉴/.test(t))return 'snack';
    if(/놀이터|놀이|텐트|공원|체험|산책/.test(t))return 'play';
    if(/가족|보드게임|함께|엄마|아빠/.test(t))return 'family';
    if(/책|그림책|동화|읽/.test(t))return 'story';
    return 'default';
  }
  function openPicker(candidates){
    var ui=ensureUI(),box=document.getElementById('wwOptions');box.innerHTML='';
    ui.picker.querySelector('h3').textContent='🌠 별의 소원 카드';
    ui.picker.querySelector('p').textContent='카드 한 장을 톡 눌러 숨겨진 소원을 만나보세요!';
    candidates.slice(0,3).forEach(function(c,index){
      var b=document.createElement('button');b.type='button';b.className='ww-option';b.setAttribute('aria-label','별별 탐험대 소원 카드 '+(index+1));
      var inner=document.createElement('span');inner.className='ww-card-inner';
      var back=document.createElement('span');back.className='ww-card-face ww-card-back';
      var logo=document.createElement('span');logo.className='ww-card-logo';
      var mark=document.createElement('span');mark.className='ww-card-logo-mark';mark.textContent='✦';
      var brand=document.createElement('strong');brand.textContent='별별 탐험대';
      var subbrand=document.createElement('small');subbrand.textContent='STAR EXPLORERS';
      logo.appendChild(mark);logo.appendChild(brand);logo.appendChild(subbrand);back.appendChild(logo);
      var front=document.createElement('span');front.className='ww-card-face ww-card-front scene-'+sceneFor(c);
      var number=document.createElement('small');number.className='ww-card-number';number.textContent='WISH CARD 0'+(index+1);
      var art=document.createElement('span');art.className='ww-card-art';art.textContent=c.emoji||'🌟';
      var title=document.createElement('b');title.textContent=c.title;
      var detail=document.createElement('small');detail.textContent=(c.detail||'별빛으로 이루는 작은 소원')+' · '+(c.cost||'무료');
      front.appendChild(number);front.appendChild(art);front.appendChild(title);front.appendChild(detail);
      inner.appendChild(back);inner.appendChild(front);b.appendChild(inner);
      b.addEventListener('click',function(){
        if(b.disabled)return;
        if(!b.classList.contains('is-revealed')){
          b.classList.add('is-revealed');
          speak('짜잔! '+c.title+' 소원 카드야!');
          Array.prototype.forEach.call(box.children,function(other){if(other!==b)other.disabled=true;});
          window.setTimeout(function(){
            var choice={weekKey:currentWeek,id:c.id,title:c.title,emoji:c.emoji||'🌟',detail:c.detail||'',cost:c.cost||'무료',selectedAt:Date.now()};
            save(choice);selected=choice;renderGoal(choice);
            ui.goal.classList.remove('ww-flight');void ui.goal.offsetWidth;ui.goal.classList.add('ww-flight');
            speak('좋아! '+choice.title+' 소원을 골랐구나. 별을 모아 보자!');
          },1050);
        }
      });
      box.appendChild(b);
    });
    ui.goal.hidden=true;ui.picker.hidden=false;
  }
  function resetChoice(){
    if(!window.confirm('이번 주 소원 선택만 초기화할까요? 별 지도에 모은 별과 부모님이 등록한 후보는 유지됩니다.'))return;
    selected=null;save(null);pickerShown=false;
    var cfg=settings(),wish=cfg&&cfg.weeklyWish;
    if(wish&&wish.weekKey===currentWeek&&Array.isArray(wish.candidates)&&wish.candidates.length)openPicker(wish.candidates);
    else {var ui=ensureUI();ui.goal.hidden=true;ui.picker.hidden=true;alert('부모 앱에 이번 주 소원 후보가 저장되어 있지 않아요.');}
  }
  function maybePrompt(){
    var cfg=settings(),wish=cfg&&cfg.weeklyWish;
    if(!wish||wish.weekKey!==currentWeek||!Array.isArray(wish.candidates)||!wish.candidates.length)return;
    if(!selected)selected=load();
    if(selected){renderGoal(selected);return;}
    if(isBoardOpen()&&!pickerShown){openPicker(wish.candidates);pickerShown=true;}
  }
  function refresh(){
    if(currentWeek!==weekKey()){currentWeek=weekKey();selected=load();pickerShown=false;}
    if(selected)renderGoal(selected);
    maybePrompt();
  }
  function start(){
    currentWeek=weekKey();selected=load();ensureUI();if(selected)renderGoal(selected);
    document.addEventListener('click',function(e){
      var t=e.target.closest&&e.target.closest('.tabbar .tab[data-tab="board"]');
      if(t){pickerShown=false;setTimeout(refresh,180);}
    });
    var count=document.getElementById('boardCount');
    if(count&&window.MutationObserver)new MutationObserver(function(){if(selected)renderGoal(selected);}).observe(count,{childList:true,characterData:true,subtree:true});
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',function(){if(!document.hidden)refresh();});
    setInterval(refresh,3000);
  }
  window.ByeolWeeklyWish={
    onBoardComplete:function(){if(!selected)return false;selected.completedAt=Date.now();save(selected);renderGoal(selected);return true;},
    current:function(){return selected;},
    reset:resetChoice
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();