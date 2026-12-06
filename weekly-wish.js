/* 별별 탐험대 · 주간 소원 선택 (부모가 등록한 후보 중 아이가 직접 선택) */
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
  function save(x){try{localStorage.setItem(KEY,JSON.stringify(x));}catch(e){}try{if(window.ByeolWeeklyWishState&&window.ByeolWeeklyWishState.set)window.ByeolWeeklyWishState.set(x);}catch(e){}}
  function speak(text){
    try{if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;window.speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(text);u.lang='ko-KR';u.rate=.92;window.speechSynthesis.speak(u);}catch(e){}
  }
  function ensureStyle(){
    if(document.getElementById('weeklyWishStyle'))return;
    var st=document.createElement('style');st.id='weeklyWishStyle';st.textContent=
      '.ww-goal{display:flex;align-items:center;gap:12px;margin:0 0 14px;padding:12px 14px;border:1.5px solid #e8dcff;border-radius:18px;background:linear-gradient(120deg,#fff8dc,#f5f0ff);box-shadow:0 6px 18px rgba(90,70,160,.08)}'+
      '.ww-goal .ww-icon{font-size:30px}.ww-goal strong{display:block;font-size:14px;color:#493c83}.ww-goal small{display:block;margin-top:3px;font-size:11px;color:#82799f}'+
      '.ww-modal{position:fixed;inset:0;z-index:1000001;display:grid;place-items:center;padding:20px;background:rgba(24,20,55,.62);backdrop-filter:blur(5px)}.ww-modal[hidden]{display:none}'+
      '.ww-card{width:min(440px,100%);max-height:88vh;overflow:auto;padding:22px;border-radius:26px;background:#fff;text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.25);animation:wwIn .35s cubic-bezier(.2,1.3,.4,1)}'+
      '.ww-bear{font-size:48px;margin-bottom:8px}.ww-card h2{margin:0;color:#443879;font-size:21px}.ww-card p{margin:8px 0 16px;color:#77718f;font-size:13px}'+
      '.ww-options{display:grid;gap:9px}.ww-option{display:flex;align-items:center;gap:12px;width:100%;padding:13px;border:1.5px solid #e8e3f5;border-radius:17px;background:#fbfaff;text-align:left;color:#40385e}.ww-option:active{transform:scale(.98)}.ww-option .ww-emoji{font-size:29px}.ww-option b{display:block;font-size:14px}.ww-option small{display:block;margin-top:3px;color:#8b85a4;font-size:11px}.ww-option.selected{border-color:#8a75ed;background:#f1edff;box-shadow:0 0 0 2px #e2dcff}'+
      '.ww-close{margin-top:13px;border:0;background:transparent;color:#9690aa;font-size:12px;padding:8px}.ww-flight{animation:wwFly .7s cubic-bezier(.2,.8,.2,1) both}@keyframes wwIn{from{opacity:0;transform:translateY(18px) scale(.94)}to{opacity:1;transform:none}}@keyframes wwFly{0%{transform:translateY(18px) scale(.8);opacity:0}65%{transform:translateY(-5px) scale(1.06);opacity:1}100%{transform:none;opacity:1}}';
    document.head.appendChild(st);
  }
  function ensureUI(){
    ensureStyle();
    var goal=document.getElementById('weeklyWishGoal');
    if(!goal){
      goal=document.createElement('div');goal.id='weeklyWishGoal';goal.className='ww-goal';goal.hidden=true;
      goal.innerHTML='<span class="ww-icon" aria-hidden="true">🌠</span><span><strong id="weeklyWishGoalTitle">이번 주 소원</strong><small id="weeklyWishGoalProgress">별을 모아 소원을 이루자!</small></span>';
      var map=document.getElementById('starMap');
      if(map&&map.parentNode)map.parentNode.insertBefore(goal,map);
    }
    var modal=document.getElementById('weeklyWishModal');
    if(!modal){
      modal=document.createElement('div');modal.id='weeklyWishModal';modal.className='ww-modal';modal.hidden=true;
      modal.innerHTML='<div class="ww-card" role="dialog" aria-modal="true" aria-labelledby="wwTitle"><div class="ww-bear" aria-hidden="true">🧸</div><h2 id="wwTitle">유민아, 이번 주 소원을 골라봐!</h2><p>엄마 아빠가 준비한 소원 중 하나를 콕 선택해 줘.</p><div class="ww-options" id="wwOptions"></div><button class="ww-close" id="wwLater" type="button">조금 있다가 고를래</button></div>';
      document.body.appendChild(modal);
      modal.addEventListener('click',function(e){if(e.target===modal)modal.hidden=true;});
      document.getElementById('wwLater').addEventListener('click',function(){modal.hidden=true;});
    }
    return {goal:goal,modal:modal};
  }
  function renderGoal(choice){
    var ui=ensureUI();var goal=ui.goal;
    if(!choice){goal.hidden=true;return;}
    goal.hidden=false;
    document.getElementById('weeklyWishGoalTitle').textContent=choice.emoji+' 이번 주 소원: '+choice.title;
    var count=document.getElementById('boardCount');
    var progress=count?String(count.textContent||'').trim():'0 / 14칸';
    document.getElementById('weeklyWishGoalProgress').textContent=choice.completedAt?'소원 달성! 부모님과 약속을 이뤄 봐요 🎉':'별 지도 '+progress+' · 소원을 향해 출동!';
  }
  function openPicker(candidates){
    var ui=ensureUI(),box=document.getElementById('wwOptions');box.innerHTML='';
    candidates.slice(0,3).forEach(function(c){
      var b=document.createElement('button');b.type='button';b.className='ww-option';
      var emoji=document.createElement('span');emoji.className='ww-emoji';emoji.textContent=c.emoji||'🌟';
      var body=document.createElement('span'),title=document.createElement('b'),sub=document.createElement('small');
      title.textContent=c.title;sub.textContent=(c.detail||'')+' · '+(c.cost||'무료');body.appendChild(title);body.appendChild(sub);b.appendChild(emoji);b.appendChild(body);
      b.addEventListener('click',function(){
        var choice={weekKey:currentWeek,id:c.id,title:c.title,emoji:c.emoji||'🌟',detail:c.detail||'',cost:c.cost||'무료',selectedAt:Date.now()};
        save(choice);selected=choice;ui.modal.hidden=true;renderGoal(choice);
        var goal=ui.goal;goal.classList.remove('ww-flight');void goal.offsetWidth;goal.classList.add('ww-flight');
        speak('좋아! '+choice.title+' 소원을 골랐구나. 별을 모아 보자!');
      });
      box.appendChild(b);
    });
    ui.modal.hidden=false;
    speak('유민아, 이번 주에 이룰 소원 하나를 골라봐!');
  }
  function maybePrompt(){
    var cfg=settings(),wish=cfg&&cfg.weeklyWish;
    if(!wish||wish.weekKey!==currentWeek||!Array.isArray(wish.candidates)||!wish.candidates.length)return;
    if(!selected)selected=load();
    if(selected){renderGoal(selected);return;}
    if(isBoardOpen()&&!pickerShown){pickerShown=true;openPicker(wish.candidates);}
  }
  function refresh(){
    if(currentWeek!==weekKey()){currentWeek=weekKey();selected=load();}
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
  window.ByeolWeeklyWish = {
    onBoardComplete:function(){if(!selected)return false;selected.completedAt=Date.now();save(selected);renderGoal(selected);return true;},
    current:function(){return selected;}
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
