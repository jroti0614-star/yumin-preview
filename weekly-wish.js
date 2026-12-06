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
      '.ww-picker{margin:0 0 14px;padding:15px;border:1.5px solid #e7defb;border-radius:20px;background:linear-gradient(145deg,#fffdf5,#f6f2ff);box-shadow:0 6px 18px rgba(90,70,160,.07)}.ww-picker[hidden]{display:none}.ww-picker h3{margin:0;color:#493c83;font-size:16px}.ww-picker p{margin:5px 0 12px;color:#82799f;font-size:11px}.ww-options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.ww-option{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;min-width:0;min-height:112px;padding:10px 6px;border:1.5px solid #e8e3f5;border-radius:16px;background:#fff;text-align:center;color:#40385e;box-shadow:0 3px 8px rgba(70,55,120,.05);transition:transform .15s,border-color .15s,background .15s}.ww-option:active{transform:scale(.96)}.ww-option .ww-emoji{font-size:30px;line-height:1.1}.ww-option b{display:block;font-size:12px;line-height:1.35;word-break:keep-all}.ww-option small{display:block;margin-top:2px;color:#8b85a4;font-size:10px}.ww-option.selected{border-color:#8a75ed;background:#f1edff;box-shadow:0 0 0 2px #e2dcff}.ww-option.selected:after{content:"✓";position:absolute;right:6px;top:5px;width:19px;height:19px;border-radius:50%;background:#8068e8;color:white;font-size:13px;line-height:19px}.ww-flight{animation:wwFly .7s cubic-bezier(.2,.8,.2,1) both}@keyframes wwFly{0%{transform:translateY(18px) scale(.8);opacity:0}65%{transform:translateY(-5px) scale(1.06);opacity:1}100%{transform:none;opacity:1}}';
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
    var picker=document.getElementById('weeklyWishPicker');
    if(!picker){
      picker=document.createElement('section');picker.id='weeklyWishPicker';picker.className='ww-picker';picker.hidden=true;
      picker.innerHTML='<h3>🌠 이번 주에는 어떤 소원을 이룰까?</h3><p>마음에 드는 카드 하나를 골라보세요!</p><div class="ww-options" id="wwOptions"></div>';
      var board=document.querySelector('.board-card');
      if(board)board.insertBefore(picker,board.firstChild);
    }
    return {goal:goal,picker:picker};
  }
  function renderGoal(choice){
    var ui=ensureUI();var goal=ui.goal;
    if(!choice){goal.hidden=true;return;}
    goal.hidden=false;ui.picker.hidden=true;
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
        save(choice);selected=choice;renderGoal(choice);
        var goal=ui.goal;goal.classList.remove('ww-flight');void goal.offsetWidth;goal.classList.add('ww-flight');
        speak('좋아! '+choice.title+' 소원을 골랐구나. 별을 모아 보자!');
      });
      box.appendChild(b);
    });
    ui.picker.hidden=false;ui.goal.hidden=true;
  }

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
    if(isBoardOpen()){openPicker(wish.candidates);}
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
      if(t){setTimeout(refresh,180);}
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
