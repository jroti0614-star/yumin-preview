/* 별별 탐험대 · 주간 소원 카드 선택(가운데 큰 팝업 · 원클릭 확정) + 테스트 초기화 */
(function(){
  'use strict';
  var KEY='byeol-weekly-wish-choice-v1';
  var selected=null, currentWeek='', pickerShown=false, openToken=0, picking=false, lastCandidates=null, revealing=false, revealTimers=[];

  function weekKey(){
    var d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function settings(){
    try{return window.ByeolFamily&&typeof window.ByeolFamily.settings==='function'?window.ByeolFamily.settings():null;}catch(e){return null;}
  }
  /* alert()는 태블릿 WebView/인앱 브라우저에서 조용히 막혀 '눌러도 무반응'으로 보인다.
     런처 토스트(#toast)로 알려 준다. */
  var noticeTimer=null;
  function notice(text){
    var box=document.getElementById('toast');
    if(!box)return;
    box.textContent=text;
    box.classList.add('show');
    if(noticeTimer)window.clearTimeout(noticeTimer);
    noticeTimer=window.setTimeout(function(){box.classList.remove('show');},3200);
  }
  function isChoice(x){return !!(x&&typeof x==='object'&&x.weekKey===currentWeek&&typeof x.title==='string'&&x.title&&Number(x.selectedAt||0)>0&&!x.clearedAt);}
  /* ── 이번 주 소원 카드 3장 = 부모님이 고른 일반 소원 2장 + '소원 쿠폰 1장 받기' 1장 ──
     · 일반 소원 카드를 고르면 별 지도 14칸 완주 때 소원 쿠폰이 쌓이지 않고 그 소원이 바로 이뤄진다.
     · 소원 쿠폰 카드를 고르면 완주 때 소원 쿠폰 1장이 발급되어 쿠폰함에서 원하는 소원을 고른다. */
  var TICKET_CARD={id:'wish-ticket',kind:'wish-ticket',isTicketCard:true,emoji:'🎟️',
    title:'소원 쿠폰 1장 받기',detail:'별 지도를 다 채우면 소원 쿠폰함에서 원하는 소원을 고를 수 있어요!'};
  function weekSeed(text){
    var h=2166136261,i;text=String(text||'');
    for(i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}
    return h>>>0;
  }
  /* 3장의 자리(순서)는 주마다 정해지되, 같은 주 안에서는 다시 열어도 그대로다 */
  function buildDeck(cands){
    var general=[],seen={};
    (Array.isArray(cands)?cands:[]).forEach(function(c){
      if(!c||typeof c!=='object'||!c.id||!c.title)return;
      if(c.kind==='wish-ticket'||c.isTicketCard||c.id===TICKET_CARD.id)return;
      if(seen[c.id])return;seen[c.id]=1;
      if(general.length>=2)return;
      general.push({id:String(c.id),kind:'wish',emoji:c.emoji||'🌟',title:String(c.title),detail:c.detail||''});
    });
    var deck=general.concat([{id:TICKET_CARD.id,kind:TICKET_CARD.kind,isTicketCard:true,emoji:TICKET_CARD.emoji,title:TICKET_CARD.title,detail:TICKET_CARD.detail}]);
    var seed=weekSeed(currentWeek+'|'+deck.map(function(c){return c.id;}).join(','));
    for(var i=deck.length-1;i>0;i--){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      var j=seed%(i+1),t=deck[i];deck[i]=deck[j];deck[j]=t;
    }
    return deck;
  }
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
    try{
      if(window.ByeolI18n&&typeof ByeolI18n.speakUi==='function'){ByeolI18n.speakUi(text);return;}
      if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;window.speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(text);u.lang='ko-KR';u.rate=.92;window.speechSynthesis.speak(u);
    }catch(e){}
  }
  function ensureStyle(){
    if(document.getElementById('weeklyWishStyle'))return;
    var st=document.createElement('style');st.id='weeklyWishStyle';st.textContent=
      /* ── 목표 카드 ───────────────────────────── */
      '.ww-goal{display:flex;align-items:center;gap:12px;margin:0 0 10px;padding:12px 14px;border:1.5px solid #e8dcff;border-radius:18px;background:linear-gradient(120deg,#fff8dc,#f5f0ff);box-shadow:0 6px 18px rgba(90,70,160,.08)}'+
      '.ww-goal .ww-icon{font-size:30px}.ww-goal-main{flex:1;min-width:0}.ww-goal strong{display:block;font-size:14px;color:#493c83}.ww-goal small{display:block;margin-top:3px;font-size:11px;color:#82799f}'+
      '.ww-goal[hidden],.ww-banner[hidden]{display:none}'+
      /* ── 별 지도 상단 다시 열기 배너 ───────────── */
      '.ww-banner{display:flex;align-items:center;gap:12px;margin:0 0 12px;padding:12px 14px;border:1.5px solid #e8dcff;border-radius:18px;background:linear-gradient(120deg,#fffbe6,#f2ecff);box-shadow:0 6px 18px rgba(90,70,160,.1)}'+
      '.ww-banner .ww-banner-icon{font-size:26px;line-height:1}.ww-banner b{flex:1;min-width:0;font-size:13px;line-height:1.35;color:#493c83}'+
      '.ww-banner button{flex:0 0 auto;border:0;border-radius:13px;padding:11px 15px;background:linear-gradient(100deg,#6c4fc6,#9b6fe0);color:#fffdf7;font-size:12.5px;font-weight:800;box-shadow:0 6px 14px rgba(90,60,160,.3)}'+
      '.ww-banner button:active{transform:translateY(1px) scale(.99)}'+
      /* ── 가운데 큰 팝업(모달) ──────────────────── */
      'body.ww-lock{overflow:hidden}'+
      '.ww-modal{position:fixed;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;padding:clamp(10px,2.4vw,30px);background:rgba(20,16,44,.62);-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px);overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}'+
      '.ww-modal[hidden]{display:none}'+
      '.ww-dialog{position:relative;width:min(960px,100%);max-height:calc(100% - 6px);overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;padding:clamp(20px,2.8vw,34px) clamp(14px,2.4vw,30px) clamp(20px,2.6vw,30px);border:2px solid rgba(255,255,255,.9);border-radius:clamp(20px,2.4vw,32px);background:radial-gradient(ellipse at 50% -12%,#fff7cd 0,#f7f0ff 54%,#ebe4ff 100%);box-shadow:0 34px 80px -26px rgba(24,16,60,.7);animation:wwPop .28s cubic-bezier(.2,.9,.3,1.04) both}'+
      '.ww-dialog:focus{outline:none}'+
      '@keyframes wwPop{from{opacity:0;transform:translateY(16px) scale(.965)}to{opacity:1;transform:none}}'+
      '.ww-dialog h3{margin:0;padding:0 34px;text-align:center;color:#493c83;font-size:clamp(19px,2.1vw,27px);line-height:1.3}'+
      '.ww-lead{margin:8px 0 clamp(14px,1.8vw,22px);text-align:center;color:#7c719c;font-size:clamp(12px,1.35vw,15.5px);line-height:1.45;word-break:keep-all}'+
      '.ww-close{position:absolute;z-index:4;top:clamp(9px,1.2vw,14px);right:clamp(9px,1.2vw,14px);display:grid;place-items:center;width:clamp(34px,3vw,42px);height:clamp(34px,3vw,42px);padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.9);color:#6a5a9c;font-size:23px;line-height:1;box-shadow:0 4px 12px rgba(70,50,130,.18)}'+
      '.ww-close:active{background:#efe9ff}'+
      '.ww-tip{margin:clamp(12px,1.6vw,18px) 0 0;text-align:center;color:#8a80a8;font-size:clamp(11px,1.15vw,13px);line-height:1.4;word-break:keep-all}'+
      /* ── 카드 그리드 ───────────────────────────── */
      '.ww-options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(10px,1.7vw,22px);perspective:1400px;touch-action:manipulation;-webkit-user-select:none;user-select:none}'+
      /* 카드가 순차로 열리는 동안에는 어떤 카드도 눌리지 않게 잠근다(× 닫기만 동작) */
      '.ww-options.is-locked,.ww-options.is-locked .ww-option,.ww-options.is-locked .ww-option *{pointer-events:none!important}'+
      '.ww-options.is-locked .ww-option{cursor:default}'+
      '.ww-option{position:relative;display:block;min-width:0;height:clamp(300px,40vh,420px);padding:0;border:0;border-radius:clamp(16px,1.5vw,22px);background:transparent;color:#40385e;perspective:1200px;box-shadow:0 12px 24px rgba(39,27,86,.24);transition:transform .2s,filter .2s;overflow:visible;-webkit-tap-highlight-color:transparent;touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}'+
      '.ww-option:active{transform:translateY(2px) scale(.985)}'+
      '.ww-card-inner{position:absolute;inset:0;-webkit-transform-style:preserve-3d;transform-style:preserve-3d;transition:transform .78s cubic-bezier(.2,.75,.2,1)}'+
      '.ww-option.is-revealed .ww-card-inner{transform:rotateY(180deg)}'+
      /* 앞뒷면: backface-visibility + opacity/visibility 이중 잠금(iOS WebKit 에서 뒷면 글씨가 비치는 문제) */
      '.ww-card-face{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;border-radius:clamp(16px,1.5vw,22px);-webkit-backface-visibility:hidden;backface-visibility:hidden;-webkit-transform:translateZ(0);transform:translateZ(0);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}'+
      '.ww-card-back{border:2px solid #e9c879;background:radial-gradient(ellipse at 50% 38%,#51408c 0,#29204f 62%,#17132f 100%);color:#f9e7a7;box-shadow:inset 0 0 0 4px rgba(247,218,143,.18),inset 0 0 24px rgba(8,5,28,.7);opacity:1;visibility:visible;transition:opacity .26s ease .1s,visibility 0s linear .1s}'+
      '.ww-card-front{transform:rotateY(180deg);border:2px solid #f2d58b;padding:clamp(10px,1.2vw,18px);color:#fff;text-align:center;box-shadow:inset 0 0 0 4px rgba(255,255,255,.2);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .26s ease .34s,visibility 0s linear .34s}'+
      '.ww-option.is-revealed .ww-card-back{opacity:0;visibility:hidden;pointer-events:none;transition:opacity .26s ease .06s,visibility 0s linear .06s}'+
      '.ww-option.is-revealed .ww-card-front{opacity:1;visibility:visible;pointer-events:auto;transition:opacity .26s ease .38s,visibility 0s linear .38s}'+
      '.ww-card-back:before{content:"✦   ·     ✧    ·   ✦";position:absolute;top:13%;left:0;right:0;text-align:center;color:#f7df9d;font-size:13px;letter-spacing:3px;opacity:.9}'+
      '.ww-card-back:after{content:"✧       ✦       ✧";position:absolute;bottom:13%;left:0;right:0;text-align:center;color:#f7df9d;font-size:13px;letter-spacing:3px}'+
      '.ww-card-logo{z-index:1;display:flex;flex-direction:column;align-items:center;gap:9px;padding:12px 4px;text-shadow:0 2px 9px #100b2c}'+
      '.ww-card-logo-mark{display:grid;place-items:center;width:clamp(56px,5.4vw,80px);height:clamp(56px,5.4vw,80px);border:1.5px solid #f2d58b;border-radius:50%;background:radial-gradient(circle,#7562b3,#34265f);font-size:clamp(28px,2.9vw,42px);box-shadow:0 0 18px rgba(255,222,139,.35)}'+
      '.ww-card-logo strong{font-size:clamp(14px,1.5vw,21px);letter-spacing:1px;color:#ffedbd;word-break:keep-all}'+
      '.ww-card-logo small{font-size:clamp(9px,.85vw,12px);letter-spacing:2px;color:#d9c58f}'+
      '.ww-card-front:after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,rgba(24,16,48,0) 30%,rgba(24,16,48,.2) 58%,rgba(24,16,48,.32) 100%);pointer-events:none;z-index:0}'+
      '.ww-card-front:before{content:"";position:absolute;inset:7px;border:1px solid rgba(255,255,255,.5);border-radius:calc(clamp(16px,1.5vw,22px) - 5px);pointer-events:none}'+
      '.ww-card-front.scene-snack{background:radial-gradient(circle at 50% 36%,#ffe6a6 0,#e89a91 34%,#754d89 100%)}'+
      '.ww-card-front.scene-play{background:radial-gradient(circle at 50% 32%,#fff0a8 0,#8bc9a9 37%,#315f77 100%)}'+
      '.ww-card-front.scene-family{background:radial-gradient(circle at 50% 32%,#fff0c7 0,#d79bb0 40%,#65528f 100%)}'+
      '.ww-card-front.scene-story{background:radial-gradient(circle at 50% 32%,#fff1b5 0,#9d9bd5 40%,#47518b 100%)}'+
      '.ww-card-front.scene-default{background:radial-gradient(circle at 50% 32%,#fff0b2 0,#9b8bd0 40%,#4c477f 100%)}'+
      '.ww-card-art{z-index:1;display:grid;place-items:center;width:clamp(76px,8vw,112px);height:clamp(76px,8vw,112px);margin:0 auto clamp(10px,1.3vw,18px);border:1px solid rgba(255,255,255,.65);border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.9),rgba(255,255,255,.18));font-size:clamp(40px,4.4vw,62px);box-shadow:0 0 22px rgba(255,238,179,.65)}'+
      '.ww-card-front b{z-index:1;display:block;font-size:clamp(15px,1.6vw,23px);line-height:1.32;color:#fffdf5;text-shadow:0 2px 6px rgba(40,25,70,.55);word-break:keep-all}'+
      '.ww-card-front small{z-index:1;display:block;margin-top:clamp(6px,.8vw,10px);font-size:clamp(11px,1.05vw,15px);line-height:1.4;color:#fff8e5;text-shadow:0 1px 4px rgba(40,25,70,.55);word-break:keep-all}'+
      '.ww-card-front .ww-card-number{position:absolute;top:clamp(10px,1.2vw,16px);left:0;right:0;margin:0;font-size:clamp(9px,.9vw,12px);letter-spacing:2px;color:rgba(255,255,255,.85)}'+
      '.ww-option.is-revealed{filter:drop-shadow(0 0 10px rgba(255,215,117,.8))}'+
      '.ww-option:disabled{cursor:default}'+
      '.ww-option.is-auto-revealing{z-index:3;animation:wwCardLift .9s ease both}'+
      '.ww-sparkles{position:absolute;z-index:5;inset:-12px;pointer-events:none;opacity:0}.ww-sparkles i{position:absolute;color:#fff3ad;font-style:normal;font-size:19px;text-shadow:0 0 8px #fff,0 0 16px #ffd45e;animation:wwSparkle .9s ease-out both}.ww-sparkles i:nth-child(1){left:8%;top:22%;animation-delay:0s}.ww-sparkles i:nth-child(2){right:7%;top:34%;font-size:24px;animation-delay:.08s}.ww-sparkles i:nth-child(3){left:20%;bottom:15%;font-size:15px;animation-delay:.16s}.ww-sparkles i:nth-child(4){right:17%;bottom:12%;font-size:17px;animation-delay:.22s}.ww-sparkles i:nth-child(5){left:47%;top:4%;font-size:14px;animation-delay:.12s}.ww-option.is-revealed .ww-sparkles{opacity:1}@keyframes wwSparkle{0%{transform:scale(.2) rotate(0);opacity:0}35%{transform:scale(1.25) rotate(80deg);opacity:1}100%{transform:translateY(-16px) scale(.35) rotate(160deg);opacity:0}}@keyframes wwCardLift{0%{transform:translateY(7px) scale(.97)}45%{transform:translateY(-7px) scale(1.035)}100%{transform:none}}'+
      '.ww-option.is-picked{transform:translateY(-4px) scale(1.03);filter:drop-shadow(0 12px 20px rgba(120,85,20,.45)) drop-shadow(0 0 18px rgba(255,214,128,.9))}'+
      '.ww-option.is-picked::after{content:"";position:absolute;inset:-5px;border:3px solid #f3c95b;border-radius:calc(clamp(16px,1.5vw,22px) + 5px);box-shadow:0 0 20px rgba(255,205,90,.8),inset 0 0 14px rgba(255,232,160,.6);pointer-events:none}'+
      '.ww-option.is-picked::before{content:"✓";position:absolute;z-index:6;top:-10px;right:-7px;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:linear-gradient(140deg,#8a6ad8,#c79a2c);color:#fffdf3;font-size:16px;font-weight:900;box-shadow:0 3px 9px rgba(60,40,120,.45)}'+
      '.ww-option.is-picked .ww-card-front{border-color:#ffe6a2}'+
      '.ww-reset{flex:0 0 auto;border:1px solid #ded5f6;border-radius:11px;background:#fff;color:#65559c;padding:8px 10px;font-size:11px;font-weight:700}.ww-reset:active{background:#f1edff}'+
      '.ww-flight{animation:wwFly .7s cubic-bezier(.2,.8,.2,1) both}@keyframes wwFly{0%{transform:translateY(18px) scale(.8);opacity:0}65%{transform:translateY(-5px) scale(1.06);opacity:1}100%{transform:none;opacity:1}}'+
      /* ── 좁은 화면: 카드를 세로로 쌓고 가로형 큰 카드로 ── */
      '@media(max-width:600px){'+
        /* 타로카드처럼 3장을 항상 가로로 나란히 — 팝업은 좌우 여백을 최소화해 화면을 꽉 쓴다 */
        '.ww-modal{padding:5px}'+
        '.ww-dialog{width:calc(100vw - 10px);padding:15px 9px 14px;border-radius:20px;max-height:calc(100% - 4px)}'+
        '.ww-dialog h3{padding:0 28px;font-size:17.5px}'+
        '.ww-lead{margin:5px 0 11px;font-size:11.5px;padding:0 2px;line-height:1.4}'+
        '.ww-options{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;perspective:900px}'+
        '.ww-option{height:min(232px,58vw);border-radius:14px;box-shadow:0 7px 15px rgba(39,27,86,.22)}'+
        '.ww-card-inner{transition-duration:.64s}'+
        '.ww-card-face{border-radius:14px;padding:8px 4px 10px}'+
        '.ww-card-front:before{inset:5px;border-radius:10px}'+
        '.ww-card-front:after{border-radius:14px}'+
        '.ww-card-art{width:46px;height:46px;margin:0 auto 7px;font-size:24px}'+
        '.ww-card-front b{font-size:12.4px;line-height:1.3;letter-spacing:-.2px}'+
        '.ww-card-front small{margin-top:5px;font-size:9.4px;line-height:1.35}'+
        '.ww-card-front .ww-card-number{display:none}'+
        '.ww-card-back:before{top:9%;font-size:9px;letter-spacing:1.5px}'+
        '.ww-card-back:after{bottom:9%;font-size:9px;letter-spacing:1.5px}'+
        '.ww-card-logo{gap:5px;padding:6px 2px}'+
        '.ww-card-logo-mark{width:36px;height:36px;font-size:19px}'+
        '.ww-card-logo strong{font-size:10.5px;letter-spacing:.4px}'+
        '.ww-card-logo small{display:none}'+
        '.ww-tip{font-size:10.5px;margin-top:10px}'+
        '.ww-option.is-picked::before{top:-8px;right:-5px;width:24px;height:24px;font-size:13px}'+
        '.ww-option.is-picked::after{inset:-4px;border-width:2.5px;border-radius:18px}'+
        '.ww-banner{flex-wrap:wrap;row-gap:9px;padding:11px 12px}'+
        '.ww-banner b{flex:1 1 100%;order:1;font-size:12.5px}'+
        '.ww-banner .ww-banner-icon{order:0}'+
        '.ww-banner button{order:2;width:100%;padding:12px 10px;font-size:13px}'+
        '.ww-goal{gap:9px;padding:11px 12px}'+
        '.ww-goal .ww-icon{font-size:22px}'+
        '.ww-goal strong{font-size:13.5px;line-height:1.3}'+
        '.ww-goal small{font-size:10.5px}'+
        '.ww-reset{padding:7px 9px;font-size:10.5px;white-space:nowrap}'+
      '}'+
      '@media(max-width:380px){.ww-card-art{width:40px;height:40px;font-size:21px}.ww-card-front b{font-size:11.4px}.ww-card-front small{font-size:8.8px}}';
    document.head.appendChild(st);
  }
  function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
  function wwBox(){return document.getElementById('wwOptions');}
  function setLead(text){var lead=document.getElementById('weeklyWishLead');if(lead)lead.textContent=text;}
  function clearRevealTimers(){revealTimers.forEach(function(t){window.clearTimeout(t);});revealTimers=[];}
  /* 열리는 동안 카드 잠금 / 다 열린 뒤 해제 */
  function lockCards(){
    revealing=true;var box=wwBox();
    if(box){box.classList.add('is-locked');box.setAttribute('aria-busy','true');}
  }
  function unlockCards(){
    revealing=false;var box=wwBox();
    if(box){box.classList.remove('is-locked');box.removeAttribute('aria-busy');}
  }
  function ensureUI(){
    ensureStyle();
    var map=document.getElementById('starMap');
    var board=document.querySelector('.board-card')||(map&&map.parentNode);
    var goal=document.getElementById('weeklyWishGoal');
    if(!goal){
      goal=el('div','ww-goal');goal.id='weeklyWishGoal';goal.hidden=true;
      goal.innerHTML='<span class="ww-icon" aria-hidden="true">🌠</span><span class="ww-goal-main"><strong id="weeklyWishGoalTitle">이번 주 소원</strong><small id="weeklyWishGoalProgress">별을 모아 소원을 이루자!</small></span><button type="button" class="ww-reset" id="weeklyWishReset">다시 고르기</button>';
      if(board)board.insertBefore(goal,board.firstChild);
      goal.querySelector('#weeklyWishReset').addEventListener('click',resetChoice);
    }
    var banner=document.getElementById('weeklyWishBanner');
    if(!banner){
      banner=el('div','ww-banner');banner.id='weeklyWishBanner';banner.hidden=true;
      banner.innerHTML='<span class="ww-banner-icon" aria-hidden="true">🌠</span><b data-i18n="kid.wish.bannerTitle">이번 주 소원 카드를 골라 주세요</b><button type="button" id="weeklyWishOpen" data-i18n="kid.wish.bannerBtn">이번 주 소원 카드 고르기</button>';
      if(window.ByeolI18n){try{window.ByeolI18n.applyI18n(banner);}catch(e){}}   /* 2026-12-18(C-1) 영어 모드 */
      if(board)board.insertBefore(banner,goal.nextSibling);
      banner.querySelector('#weeklyWishOpen').addEventListener('click',function(){
        /* 2026-12-19 · 부모님이 이번 주 소원 후보를 아직 고르지 않았어도 멈추지 않는다 —
           후보가 없으면 기본 '소원 쿠폰 1장 받기' 카드만으로 소원 카드를 고를 수 있다. */
        var cfg=settings(),wish=cfg&&cfg.weeklyWish;
        var cands=(wish&&wish.weekKey===currentWeek&&Array.isArray(wish.candidates))?wish.candidates:[];
        var list=lastCandidates||cands;
        openPicker(list||[]);
      });
    }
    var modal=document.getElementById('weeklyWishModal');
    if(!modal){
      modal=el('div','ww-modal');modal.id='weeklyWishModal';modal.hidden=true;
      modal.innerHTML='<div class="ww-dialog" id="weeklyWishDialog" role="dialog" aria-modal="true" aria-labelledby="weeklyWishTitle" tabindex="-1">'+
        '<button type="button" class="ww-close" id="weeklyWishClose" aria-label="닫기">×</button>'+
        '<h3 id="weeklyWishTitle">🌠 별의 소원 카드</h3>'+
        '<p class="ww-lead" id="weeklyWishLead" aria-live="polite">마음에 드는 카드를 한 번 누르면 이번 주 소원으로 바로 정해져요!</p>'+
        '<div class="ww-options" id="wwOptions"></div>'+
        '<p class="ww-tip">카드를 한 번 누르면 바로 정해져요!</p>'+
        '</div>';
      document.body.appendChild(modal);
      modal.querySelector('#weeklyWishClose').addEventListener('click',function(){closePicker();});
      modal.addEventListener('click',function(e){if(e.target===modal&&!revealing)closePicker();});
      document.addEventListener('keydown',function(e){
        if(e.key==='Escape'&&!modal.hidden){e.preventDefault();closePicker();}
      });
    }
    return {goal:goal,banner:banner,modal:modal,dialog:document.getElementById('weeklyWishDialog')};
  }
  function closePicker(){
    var ui=ensureUI();
    openToken++;                       /* 열려 있던 자동 뒤집기 타이머를 멈춘다 */
    clearRevealTimers();unlockCards();
    ui.modal.hidden=true;
    document.body.classList.remove('ww-lock');
    if(!selected&&isBoardOpen()){ui.banner.hidden=false;}
    pickerShown=true;                  /* 확인 없이 닫았을 때 3초마다 다시 열지 않는다 */
  }
  function trNow(el){
    try{if(el&&window.ByeolI18n&&typeof window.ByeolI18n.translateDynamic==='function')window.ByeolI18n.translateDynamic(el);}catch(e){}
  }
  function renderGoal(choice){
    var ui=ensureUI();
    if(!choice){
      ui.goal.hidden=true;
      ui.banner.hidden=!(ui.modal.hidden&&isBoardOpen());
      return;
    }
    ui.goal.hidden=false;ui.modal.hidden=true;ui.banner.hidden=true;
    clearRevealTimers();unlockCards();
    document.body.classList.remove('ww-lock');
    var titleEl=document.getElementById('weeklyWishGoalTitle');
    titleEl.textContent=(choice.emoji||'🌟')+' 이번 주 소원: '+choice.title;
    trNow(titleEl);   /* 영어 모드: 새로 쓴 제목을 바로 번역해 한국어가 잠깐 보이지 않게 */
    var count=document.getElementById('boardCount');
    var progress=count?String(count.textContent||'').trim():'0 / 14칸';
    /* 목표 카드 문구
       · 소원 쿠폰 카드: 별 지도 진행 → 완주로 소원 쿠폰 1장 → 쿠폰함에서 원하는 소원을 고름
       · 일반 소원 카드: 별 지도 진행 → 완주하면 그 소원이 바로 이뤄져 부모님께 전달됨 */
    var isTicket=choice.kind==='wish-ticket'||!!choice.isTicketCard;
    var ticketAt=Number(choice.ticketAt)||0;
    var wishDoneAt=Number(choice.wishDoneAt||choice.completedAt||choice.redeemedAt)||0;
    var text;
    if(isTicket){
      text=ticketAt
        ? '소원 쿠폰 1장을 받았어요! 소원 쿠폰함에서 원하는 소원을 골라 보세요 🎟️'
        : '별 지도 '+progress+' · 다 채우면 소원 쿠폰 1장을 받아요!';
    }else{
      text=wishDoneAt
        ? '이번 주 소원을 이뤘어요! 부모님이 확인해 주세요 🎉'
        : '별 지도 '+progress+' · 다 채우면 이 소원이 바로 이뤄져요!';
    }
    var progEl=document.getElementById('weeklyWishGoalProgress');
    progEl.textContent=text;
    trNow(progEl);
  }
  function sceneFor(c){
    var t=(String(c.title||'')+' '+String(c.detail||'')).toLowerCase();
    if(/간식|아이스크림|디저트|과자|먹|메뉴/.test(t))return 'snack';
    if(/놀이터|놀이|텐트|공원|체험|산책/.test(t))return 'play';
    if(/가족|보드게임|함께|엄마|아빠/.test(t))return 'family';
    if(/책|그림책|동화|읽/.test(t))return 'story';
    return 'default';
  }
  function buildCard(c,index){
    var b=el('button','ww-option');b.type='button';b.setAttribute('aria-label','별별 탐험대 소원 카드 '+(index+1));
    var inner=el('span','ww-card-inner');
    var back=el('span','ww-card-face ww-card-back');
    var logo=el('span','ww-card-logo');
    var mark=el('span','ww-card-logo-mark','✦');
    var brand=el('strong',null,'별별 탐험대');
    var subbrand=el('small',null,'STAR EXPLORERS');
    logo.appendChild(mark);logo.appendChild(brand);logo.appendChild(subbrand);back.appendChild(logo);
    var front=el('span','ww-card-face ww-card-front scene-'+sceneFor(c));
    var number=el('small','ww-card-number','WISH CARD 0'+(index+1));
    var art=el('span','ww-card-art',c.emoji||'🌟');
    var title=el('b',null,c.title);
    var detail=el('small',null,c.detail||'별빛으로 이루는 작은 소원');   /* 금액(예상 1,500원·무료)은 카드에 쓰지 않는다 */
    front.appendChild(number);front.appendChild(art);front.appendChild(title);front.appendChild(detail);
    inner.appendChild(back);inner.appendChild(front);b.appendChild(inner);
    var sparkles=el('span','ww-sparkles');sparkles.setAttribute('aria-hidden','true');
    ['✦','✧','✦','✧','✦'].forEach(function(symbol){var star=el('i',null,symbol);sparkles.appendChild(star);});
    b.appendChild(sparkles);
    b.setAttribute('aria-pressed','false');
    b.__wishCandidate=c;
    return b;
  }
  /* 카드를 한 번 누르면 그 소원으로 바로 확정 (열리는 동안에는 잠겨 있어 눌리지 않는다) */
  function tapCard(card,c){
    if(picking||revealing||card.disabled)return;
    if(!card.classList.contains('is-revealed'))card.classList.add('is-revealed');
    picking=true;
    var ui=ensureUI(),box=document.getElementById('wwOptions');
    openToken++;                                   /* 남아 있는 자동 뒤집기 타이머 정지 */
    clearRevealTimers();unlockCards();
    Array.prototype.forEach.call(box.children,function(other){other.disabled=true;other.classList.remove('is-picked');other.setAttribute('aria-pressed','false');});
    card.classList.add('is-picked','is-revealed');card.setAttribute('aria-pressed','true');
    speak('좋아! '+c.title+' 소원으로 정했어!');
    var choice={weekKey:currentWeek,id:c.id,kind:(c.kind==='wish-ticket'||c.isTicketCard)?'wish-ticket':'wish',
      title:c.title,emoji:c.emoji||'🌟',detail:c.detail||'',selectedAt:Date.now()};
    if(choice.kind==='wish-ticket')choice.isTicketCard=true;
    save(choice);selected=choice;pickerShown=false;          /* 로컬·가족 동기화에 바로 저장 */
    window.setTimeout(function(){
      picking=false;
      clearRevealTimers();unlockCards();
      renderGoal(choice);
      var goal=ui.goal;goal.classList.remove('ww-flight');void goal.offsetWidth;goal.classList.add('ww-flight');
    },620);
  }
  function openPicker(candidates){
    var token=++openToken;   /* 카드를 다시 열거나 탭을 옮기면 이전 자동 뒤집기 타이머는 무효가 된다 */
    var ui=ensureUI(),box=document.getElementById('wwOptions');
    var savedS=settings(),wS=savedS&&savedS.weeklyWish;
    var noParentPick=!(wS&&wS.weekKey===currentWeek&&Array.isArray(wS.candidates)&&wS.candidates.length);
    lastCandidates=buildDeck(candidates);
    var onlyTicket=lastCandidates.length<2||noParentPick;
    pickerShown=true;          /* 3초마다 도는 refresh 가 같은 카드를 새로 열지 않게 */
    box.innerHTML='';
    clearRevealTimers();
    ui.modal.hidden=false;ui.banner.hidden=true;ui.goal.hidden=true;
    document.body.classList.add('ww-lock');
    setLead('카드가 순서대로 열리고 있어요...');
    lastCandidates.forEach(function(c,index){box.appendChild(buildCard(c,index));});
    Array.prototype.forEach.call(box.children,function(card){
      card.addEventListener('click',function(){tapCard(card,card.__wishCandidate);});
    });
    var dlg=ui.dialog;
    if(dlg)window.setTimeout(function(){try{dlg.scrollTop=0;dlg.focus({preventScroll:true});}catch(e){}},30);
    /* 1 → 2 → 3 순서로 뒤집어 열고, 마지막 카드가 다 열릴 때까지 터치를 잠근다 */
    var cards=Array.prototype.slice.call(box.children);
    if(!cards.length){unlockCards();setLead('마음에 드는 카드를 한 번 눌러 정해 주세요!');return;}
    var pickLead=onlyTicket
      ? '부모님이 이번 주 소원 후보를 아직 고르지 않았어요. ‘소원 쿠폰 1장 받기’ 카드를 눌러도 돼요!'
      : '마음에 드는 카드를 한 번 눌러 정해 주세요!';
    var pickLead=onlyTicket
      ? '부모님이 이번 주 소원 후보를 아직 고르지 않았어요. ‘소원 쿠폰 1장 받기’ 카드를 눌러도 돼요!'
      : '마음에 드는 카드를 한 번 눌러 정해 주세요!';
    lockCards();
    var speakNow=isBoardOpen();                  /* 다른 탭에 있으면 소리 없이 열어 둔다 */
    var stepMs=450, gapMs=800, unlockMs=stepMs+(cards.length-1)*gapMs+650;
    cards.forEach(function(card,index){
      revealTimers.push(window.setTimeout(function(){
        if(token!==openToken||ui.modal.hidden||!document.body.contains(card))return;
        card.classList.add('is-auto-revealing','is-revealed');   /* 이전 타이머 취소로 뒷면에 남는 구조 없음 */
        if(speakNow)speak(index===0?'첫 번째 별빛 카드가 열립니다!':index===1?'두 번째 별빛 카드!':'마지막 별빛 카드!');
        window.setTimeout(function(){card.classList.remove('is-auto-revealing');},950);
      }, stepMs+index*gapMs));
    });
    revealTimers.push(window.setTimeout(function(){
      if(token!==openToken||ui.modal.hidden)return;
      /* 마무리 안전장치: 3장 모두 확실히 앞면이 된 뒤에만 잠금을 푼다 */
      Array.prototype.forEach.call(box.children,function(card){card.classList.add('is-revealed');});
      unlockCards();
      setLead(pickLead);
    }, unlockMs));
  }
  function resetChoice(){
    if(!window.confirm((window.ByeolI18n&&ByeolI18n.uiText)?ByeolI18n.uiText('이번 주 소원 선택만 초기화할까요? 별 지도에 모은 별과 부모님이 등록한 후보는 유지됩니다.'):'이번 주 소원 선택만 초기화할까요? 별 지도에 모은 별과 부모님이 등록한 후보는 유지됩니다.'))return;
    /* 지우기만 하면 가족 동기화(mergeBook)가 서버의 예전 선택을 다시 가져온다.
       '지운 시각(clearedAt)'을 남겨, 그 선택을 무료로 되살리지 않게 한다. */
    var cleared={weekKey:currentWeek,clearedAt:Date.now()};
    openToken++;   /* 열려 있던 카드의 자동 뒤집기 타이머를 멈춘다 */
    clearRevealTimers();unlockCards();
    selected=null;save(cleared);pickerShown=false;
    var ui=ensureUI();ui.goal.hidden=true;ui.banner.hidden=true;
    var cfg=settings(),wish=cfg&&cfg.weeklyWish;
    pickerShown=true;
    openPicker((wish&&wish.weekKey===currentWeek&&Array.isArray(wish.candidates))?wish.candidates:[]);
  }
  function maybePrompt(){
    if(picking)return;
    var cfg=settings(),wish=cfg&&cfg.weeklyWish;
    /* 2026-12-19 · 부모 후보가 아직 없어도 소원 카드는 언제든 고를 수 있다(기본 '소원 쿠폰 1장 받기' 카드). */
    var cands=(wish&&wish.weekKey===currentWeek&&Array.isArray(wish.candidates))?wish.candidates:[];
    if(!selected)selected=load();
    if(selected){renderGoal(selected);return;}
    if(!isBoardOpen())return;
    if(!pickerShown){openPicker(cands);pickerShown=true;}   /* 별 지도에 들어오면 가운데 큰 팝업으로 */
    else {var ui=ensureUI();ui.banner.hidden=!ui.modal.hidden;}       /* 닫았으면 배너로 다시 열 수 있게 */
  }
  function refresh(){
    if(picking)return;
    if(currentWeek!==weekKey()){currentWeek=weekKey();selected=load();pickerShown=false;}
    if(selected)renderGoal(selected);
    maybePrompt();
  }
  function start(){
    currentWeek=weekKey();selected=load();ensureUI();if(selected)renderGoal(selected);
    document.addEventListener('click',function(e){
      var t=e.target.closest&&e.target.closest('.tabbar .tab');
      if(!t)return;
      var name=t.getAttribute('data-tab');
      var ui=ensureUI();
      if(name==='board'){
        pickerShown=false;
        window.setTimeout(function(){
          if(!selected&&ui.modal.hidden){var cfg=settings(),wish=cfg&&cfg.weeklyWish;
            var c=(wish&&wish.weekKey===currentWeek&&Array.isArray(wish.candidates))?wish.candidates:[];
            openPicker(c);}
        },180);
      }else if(!ui.modal.hidden){closePicker();ui.banner.hidden=true;}
    });
    var count=document.getElementById('boardCount');
    if(count&&window.MutationObserver)new MutationObserver(function(){if(selected)renderGoal(selected);}).observe(count,{childList:true,characterData:true,subtree:true});
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',function(){if(!document.hidden)refresh();});
    /* 2026-12-18(C-1) · 배너는 한 번만 그리니 언어를 바꾸면 다시 적용한다 */
    document.addEventListener('byeor:langchange',function(){
      var b=document.getElementById('weeklyWishBanner');
      if(b&&window.ByeolI18n){try{window.ByeolI18n.applyI18n(b);}catch(e){}}
    });
    setInterval(refresh,3000);
  }
  window.ByeolWeeklyWish={
    /* 별 지도 14칸 완주 — 고른 카드에 따라 보상이 다르다.
       · '소원 쿠폰 1장 받기' 카드 : 'ticket' → index.html 이 소원 쿠폰 1장을 준다
       · 일반 소원 카드        : 'wish'   → index.html 이 그 소원을 부모님께 바로 전한다(쿠폰은 쌓이지 않는다)
       아직 아무 카드도 고르지 않았거나 이번 주 소원을 이미 이뤘으면 'ticket'(지도 완주 보상은 소원 쿠폰). */
    onBoardComplete:function(){
      if(!selected)return 'ticket';
      var isTicket=selected.kind==='wish-ticket'||!!selected.isTicketCard;
      var now=Date.now();
      if(isTicket){
        if(!Number(selected.ticketAt)){selected.ticketAt=now;save(selected);renderGoal(selected);}
        return 'ticket';
      }
      if(!Number(selected.wishDoneAt)){
        selected.wishDoneAt=now;
        selected.completedAt=now;            /* 부모 앱·가족 동기화가 읽는 완료 시각 */
        save(selected);renderGoal(selected);
        return 'wish';
      }
      return 'ticket';                       /* 같은 주에 지도를 한 번 더 완주하면 소원 쿠폰 */
    },
    /* 소원 쿠폰함에서 이번 주 소원 쿠폰을 열었을 때(옛 흐름 호환) */
    redeem:function(at){
      if(!selected)return null;
      var now=Number(at)||Date.now();
      selected.redeemedAt=now;
      selected.completedAt=now;             /* 부모 앱·가족 동기화가 읽는 완료 시각 */
      if(!Number(selected.ticketAt))selected.ticketAt=now;
      save(selected);renderGoal(selected);
      return selected;
    },
    current:function(){return selected;},
    isTicketChoice:function(x){return !!(x&&(x.kind==='wish-ticket'||x.isTicketCard));},
    open:function(){var cfg=settings(),wish=cfg&&cfg.weeklyWish;openPicker((wish&&wish.weekKey===currentWeek&&Array.isArray(wish.candidates))?wish.candidates:[]);},
    reset:resetChoice
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
