
'use strict';
const API='https://script.google.com/macros/s/AKfycbxxLlVHeorW4N1To3VRE2XeUfErKGeSJGDsXH45vIYos54Nx79Dxv13r-QP8N4f6Kbw/exec', A=Arrival, role=document.body.dataset.role;
const student=role==='student', manager=role==='manager', teacher=role==='teacher';
const $=id=>document.getElementById(id), path='cat.v2.', authKey=path+role+'.session',
      oldKey='arrival_records_v1', catKey='cat_attendance_records_v1', localKey=path+'offline', queueKey=path+'waiting';
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=(key,def)=>{try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}};
const save=(key,val)=>{try{localStorage.setItem(key,JSON.stringify(val));return true}catch{return false}};
const legacySettings=json('cat_attendance_settings_v1',{});
let cutoff=A.validTime(legacySettings.cutoffTime)?legacySettings.cutoffTime.slice(0,5):'08:30';
let mode=legacySettings.renderMode==='svg'?'svg':'image', sound=json(path+'sound',legacySettings.soundEnabled!==false);
let month=A.day().slice(0,7),dayKey=A.day(),expanded=manager,rows={},rev='',lastSync='',remote={},timer,refreshTimer,lastError='',refreshing=false,sending=false,writing=false;
let wait=json(queueKey,[]),token='', importState=null,closing=false, busyLogin=false;
const label={normal:'정상 등교',late:'지각'}, msg={
  expired:teacher?'이 링크는 사용이 중지됐어요. 담당 선생님에게 새 주소를 요청해 주세요.':'인증이 만료되었어요. 다시 연결해 주세요.',
  denied:'이 화면에서는 사용할 수 없는 기능이에요.',code:'번호가 맞지 않거나 만료됐어요. 새 번호를 받아 주세요.',
  input:'날짜와 시각, 입력 내용을 다시 확인해 주세요.',setup:'저장소가 아직 준비되지 않았어요.',clock:'기기 날짜와 시각을 확인해 주세요. 오래된 기록은 관리 화면에서 가져와 주세요.',
  conflict:'그사이 기록이 바뀌었습니다. 창을 닫고 새로고침한 뒤 다시 확인해 주세요.',
  schema:'등교기록 시트의 제목이나 날짜, 시각 형식을 확인해 주세요.',busy:'다른 기기에서 기록을 저장 중입니다. 잠시 후 다시 시도해 주세요.',
  removed:'선생님이 삭제한 기록입니다. 자동으로 덮어쓰지 않았어요.',limit:'저장 가능한 행을 초과했습니다.',quota:'오늘 보낼 수 있는 인증 메일 수를 넘었어요.',
  internal:'구글 시트의 응답을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',network:'서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'
};
function error(key){return Object.assign(new Error(msg[key]||msg.internal),{key})}
const getToken=()=>{try{return sessionStorage.getItem(authKey)||localStorage.getItem(authKey)||''}catch{return ''}};
function setToken(value,keep=false){
  token=value;
  try{
    if(!teacher){sessionStorage.removeItem(authKey);localStorage.removeItem(authKey)}
    if(value&&!teacher)(keep?localStorage:sessionStorage).setItem(authKey,value);
  }catch{if(value)toast('이 브라우저에 연결 정보를 저장하지 못했습니다.')}
}
async function call(op,body={},login=false){
  const ctl=new AbortController(), timeout=setTimeout(()=>ctl.abort(),26000);
  let out;
  try{
    const resp=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'follow',body:JSON.stringify({op,...body,token:login?undefined:token}),signal:ctl.signal});
    if(!resp.ok)throw Error();
    out=await resp.json();
  }catch{throw error('network')}finally{clearTimeout(timeout)}
  if(!out.ok)throw error(out.error);
  if(out.role&&out.role!==role)throw error('denied');
  return out;
}
function toast(s){
  clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,5000);
}
function alertBox(s=''){ $('notice').textContent=s;$('notice').hidden=!s }
function btn(id,text,cls='',extra=''){return `<button type="button" data-action="${id}" class="${cls}" ${extra}>${text}</button>`}
function icon(i){
  const paths={
    refresh:'M20 10A8 8 0 0 0 6.4 6.2L4 9m0-5v5h5m-5 5a8 8 0 0 0 13.6 3.8L20 15m0 5v-5h-5',
    right:'M9 6l6 6-6 6',left:'M15 6l-6 6 6 6',down:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6',
    cal:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1',
    x:'M6 6l12 12M18 6L6 18',check:'M5 12l5 5L20 7',plus:'M12 5v14M5 12h14',
    link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
    upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',copy:'M8 8h12v13H8zM5 16H3V3h12v2',
    sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
    bars:'M5 20V9m7 11V4m7 16v-7',download:'M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4',
    edit:'M4 16L16 4l4 4L8 20H4zM13 7l4 4',
  };
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[i]}"/></svg>`;
}
function cat(status='normal',cls=''){
  const k=status==='late'?'LATE':'NORMAL';
  if(!cls.includes('big')&&!cls.includes('week'))return `<span class="cat ${cls}">${catImg(k)}</span>`;
  return `<span class="cat ${cls}">${mode==='svg'?CHARACTER_ASSETS[k+'_CAT_SVG']:catImg(k)}</span>`;
}
function catImg(k){return `<img draggable="false" alt="" src="${student?'':'../'}${k==='LATE'?'late':'cat'}.png">`}
function dayText(d,full=false){return `${full?d.slice(0,4)+'년 ':''}${+d.slice(5,7)}월 ${+d.slice(8,10)}일 ${A.days[A.dow(d)]}요일`}
const mText=m=>m.slice(0,4)+'년 '+ +m.slice(-2)+'월';
const sorted=()=>Object.values(rows).sort((a,b)=>a.date.localeCompare(b.date));
const byDate=list=>Object.fromEntries(list.map(r=>[r.date,r]));
function getLocal(){
  const now=A.localRows(json(catKey,{})),old=A.localRows(json(oldKey,[]),true),draft=A.localRows(json(localKey,{}));
  const held=A.localRows(json(path+'review',{}));
  draft.list.push(...held.list);
  return {now,old,draft,list:[...now.list,...draft.list,...old.list],errors:[...now.errors,...draft.errors,...old.errors]};
}
function localSnapshot(){
  const {now,draft}=getLocal();
  rows=byDate([...now.list,...draft.list]);
}
function schedule(){
  clearTimeout(refreshTimer);if(!token)return;
  const morning=A.clock()<'11:00:00'&&A.clock()>='06:00:00';
  refreshTimer=setTimeout(()=>sync(),wait.length&&student?20000:morning?30000:90000);
}
function adopt(data){
  if(!data.rows)return;
  const changed=data.rev!==rev||lastError;
  remote=data;rev=data.rev;cutoff=data.cutoff;mode=data.mode;rows=byDate(data.rows);
  lastSync=A.clock();lastError='';
  if(student)save(path+'cache',{rows:data.rows,cutoff,mode,lastSync:A.day()+' '+lastSync});
  if(changed||!$('calendar')||student)render();
  else updateBadge();
}
function expire(){
  setToken('');lastError=msg.expired;rev='';remote={};lastSync='';rows={};
  if(student){save(path+'cache',null);localSnapshot()}
  if($('modal').open)$('modal').close();
  render();
}
async function sync(force=false){
  if(!token||refreshing||writing||sending||closing||(!force&&document.hidden)){schedule();return}
  if(student&&wait.length&&!wait[0].blocked){return flush()}
  const session=token;refreshing=true;
  try{
    const res=await call('read');
    if(token===session&&!writing&&!sending)adopt(res);
  }catch(e){
    if(token!==session)return;
    if(e.key==='expired'||e.key==='denied')expire();
    else{lastError=e.message;if(!rev)render();else updateBadge()}
  }finally{refreshing=false;schedule()}
}
async function flush(){
  if(sending||!student||!token||!wait.length)return;
  const key=token;sending=true;
  try{
    while(wait.length&&token===key&&!wait[0].blocked){
      let data;
      try{data=await call('check',{at:wait[0].at})}
      catch(e){
        if(key!==token)return;
        if(e.key==='expired'){expire();return}
        if(['removed','clock'].includes(e.key)){
          const held=json(path+'review',{});
          held[wait[0].date]=wait[0];
          lastError=e.message;
          if(!save(path+'review',held))break;
          wait.shift();save(queueKey,wait);continue;
        }
        lastError=e.message;break;
      }
      if(key!==token)return;
      wait.shift();save(queueKey,wait);adopt(data);
    }
  }finally{sending=false;render();schedule()}
}
function recordToday(){
  const at=Date.now(), d=A.day(at),t=A.clock(at);
  if(rows[d]||wait.some(v=>v.date===d)||sending)return;
  const r={date:d,time:t,status:A.judge(t,cutoff),manual:false,cutoff,source:'냥이',at};
  if(token){
    if(!save(queueKey,[...wait,r])){toast('이 기기에 저장할 수 없어요. 선생님에게 알려 주세요.');return}
    wait.push(r);
  }else{
    const pending=json(localKey,{});
    pending[d]=r;
    if(!save(localKey,pending)){toast('기록이 저장되지 않았어요. 선생님에게 알려 주세요.');return}
    rows[d]=r;
  }
  month=d.slice(0,7);playFeedbackSound(r.status);render();if(token)flush();
}
function updateBadge(){
  if(!$('connection'))return;
  const queued=student&&wait.length>0;
  let text=token?(queued?'전송 대기 '+wait.length+'건':lastError?'연결 확인 필요':lastSync?'동기화 '+lastSync:'연결 중…'):'이 기기에만 저장';
  $('connection').textContent=text;
  $('connection').className='badge '+(queued||lastError||!token?'warn':'');
  const warn=lastError||(student&&Object.keys(json(path+'review',{})).some(d=>!rows[d])?'자동 전송하지 못한 기록이 있어요. 선생님이 이 기기의 관리 화면에서 확인해 주세요.':'');
  alertBox(warn?(warn+(lastSync?' 마지막 확인 '+lastSync:'')):'');
}
function modal(title,html,wide=false){
  const el=$('modal');
  el.className=wide?'wide':'';
  el.innerHTML=`<div class="dialog-head"><h2 id="dialogTitle">${title}</h2>${btn('close',icon('x'),'round','aria-label="닫기"')}</div><section class="dialog-body">${html}<div id="error" role="alert"></div></section>`;
  if(!el.open)el.showModal();
}
function problem(s){if($('modal').open&&$('error'))$('error').textContent=s;else if($('authError'))$('authError').textContent=s;else toast(s)}
function signIn(){
  $('tools').innerHTML='';$('foot').textContent='';alertBox('');
  if(teacher){
    $('main').innerHTML=`<section class="panel login">${cat('normal','login-cat')}<h2>${token?'등교 기록 확인 중':'담임 전용 링크가 필요해요'}</h2><p>${safe(lastError||(token?'기록을 불러오고 있어요.':'담당 선생님이 보내 주신 주소 전체를 열어 주세요. 별도의 로그인은 필요 없어요.'))}</p>${token?btn('refresh','다시 확인','primary'):''}</section>`;
    return;
  }
  let body=token?`<p>${safe(lastError||'등교 기록을 불러오고 있어요.')}</p>${btn('refresh','다시 확인')}${btn('logout','로그아웃')}`:
    `<form id="auth"><label>소유자 구글 이메일<input id="email" type="email" required autocomplete="email" placeholder="name@gmail.com" maxlength="150"></label>
    <div id="verifyGroup" hidden><label>이메일 인증번호<input id="code" maxlength="8" inputmode="numeric" autocomplete="one-time-code" placeholder="8자리 숫자"></label>
    <p class="hint">등록된 소유자에게만 메일이 발송됩니다. 10분 안에 입력하세요. 수신함에 없으면 스팸함도 확인해 주세요.</p>
    <label class="check"><input type="checkbox" id="keep"> 개인 기기에서 14일간 로그인 유지</label></div>
    <button class="primary block" type="submit" id="loginBtn">인증번호 받기</button><div id="authError" role="alert"></div></form>`;
  $('main').innerHTML=`<section class="panel login">${cat('normal','login-cat')}<h2>선생님 기록 관리</h2>${body}
    ${token?'':'<p class="hint">학생이 쓰는 태블릿에서는 로그인 유지를 선택하지 마세요.</p>'}</section>`;
  if($('auth'))$('auth').onsubmit=authSubmit;
}
async function authSubmit(e){
  e.preventDefault();if(busyLogin)return;
  const email=$('email').value.trim(),code=$('code').value.trim(),first=$('verifyGroup').hidden;
  if(!first&&!/^\d{8}$/.test(code))return problem('인증번호 8자리를 입력하세요.');
  busyLogin=true;$('loginBtn').disabled=true;$('authError').textContent='';$('loginBtn').textContent=first?'요청 중…':'확인 중…';
  try{
    const keep=$('keep').checked;
    const res=await call(first?'request':'verify',{email,role,code,keep},true);
    if(first){
      $('email').readOnly=true;$('verifyGroup').hidden=false;$('code').focus();
      $('auth').insertAdjacentHTML('beforeend',btn('restart','이메일 다시 입력 · 재전송','link block'));
    }else{setToken(res.token,keep);lastError='';signIn();await sync(true)}
  }catch(err){problem(err.message)}finally{busyLogin=false;if($('loginBtn')){$('loginBtn').disabled=false;$('loginBtn').textContent=$('verifyGroup').hidden?'인증번호 받기':'로그인'}}
}

function playFeedbackSound(type) {
      if (!sound) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;

        if (type === 'normal') {
          // 밝고 경쾌한 도-미-솔-도 차임벨
          const notes = [523.25, 659.25, 783.99, 1046.5];
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + idx * 0.09);
            gain.gain.setValueAtTime(0.18, now + idx * 0.09);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.32);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.09);
            osc.stop(now + idx * 0.09 + 0.34);
          });
        } else if (type === 'late') {
          // 아쉬운 듯 부드러운 하강 음
          const notes = [440, 392, 349.23];
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.14);
            gain.gain.setValueAtTime(0.16, now + idx * 0.14);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.14);
            osc.stop(now + idx * 0.14 + 0.37);
          });
        }
      } catch (e) {
        // 오디오 컨텍스트 제한 시 무시
      }
    }

function weekGrid(all){
  const mon=A.shift(dayKey,-((A.dow(dayKey)+6)%7)),fri=A.shift(mon,4);
  const short=d=>`${+d.slice(5,7)}.${+d.slice(-2)}`;
  return `<section class="panel week-panel"><div class="titleRow"><h2>이번 주 등교 현황</h2><span class="quiet">${short(mon)} – ${short(fri)}</span></div>
    <div class="week">${Array.from({length:5},(_,i)=>{
      const day=A.shift(mon,i),r=all[day],now=day===dayKey;
      const content=`<span class="dayname">${A.days[i+1]}<em>${+day.slice(-2)}</em></span>${r?`${cat(r.status,'weekcat')}<strong>${r.time.slice(0,5)}</strong><small>${r.pending?'전송 대기':label[r.status]}</small>`:`<span class="empty">${now?'· · ·':'–'}</span><small>${now?'기록 대기':day<dayKey?'미등록':'예정'}</small>`}`;
      const cls=`weekday ${r?.status||''} ${now?'today':''}`;
      return manager&&day<=dayKey?btn('edit',content,cls,`data-date="${day}" aria-label="${dayText(day)} 기록 수정"`):`<div class="${cls}">${content}</div>`;
    }).join('')}</div></section>`;
}
function calendar(all){
  const start=month+'-01',front=A.dow(start),total=+A.shift(A.month(month,1)+'-01',-1).slice(-2);
  let list=Object.values(all).filter(r=>r.date.slice(0,7)===month);
  let n=list.length,good=list.filter(r=>r.status==='normal').length,rate=n?Math.round(good/n*100):0;
  let cells='';
  for(let i=1;i<=total;i++){
    const d=month+'-'+A.pad(i),r=all[d],isToday=dayKey===d;
    let cell=`<span>${i}${isToday?'<i></i>':''}</span>${r?`${cat(r.status,'stamp')}<b>${r.time.slice(0,5)}</b><span class="sr">${label[r.status]}</span>`:''}`;
    const cls=`cell ${r?.status||''} ${isToday?'today':''} ${A.dow(d)===0?'sun':A.dow(d)===6?'sat':''}`;
    const desc=dayText(d)+' '+(r?r.time+' '+label[r.status]:'미등록');
    cells+=manager&&d<=dayKey?btn('edit',cell,cls,`data-date="${d}" aria-label="${desc} 수정"`):`<div class="${cls}" title="${desc}">${cell}</div>`;
  }
  return `<section class="panel" id="calendar">
    <div class="titleRow calhead"><h2>${mText(month)}</h2><div class="actions">
      ${btn('this','이번 달','text-btn')}${btn('prev',icon('left'),'round','aria-label="이전 달"')}${btn('next',icon('right'),'round','aria-label="다음 달"')}
      ${btn('toggleCal',`${expanded?'접기':'달력 보기'} ${icon(expanded?'up':'down')}`,'soft',`aria-expanded="${expanded}" aria-controls="grid"`)}
    </div></div>
    <div class="summary"><div><span>기록</span><b>${n}<small>일</small></b></div><div class="ok"><span>정상 등교</span><b>${good}<small>일</small></b></div><div class="bad"><span>지각</span><b>${n-good}<small>일</small></b></div>
    <div class="percent"><div><span>정상 등교율</span><b>${n?rate+'%':'–'}</b></div><div class="progress"><i style="width:${rate}%"></i></div></div></div>
    <div id="grid" ${expanded?'':'hidden'}><div class="month-grid">${[...A.days].map((v,i)=>`<div class="dow ${i===0?'sun':i===6?'sat':''}">${v}</div>`).join('')}${'<div></div>'.repeat(front)}${cells}</div></div>
    <div class="legend">${manager?'날짜를 눌러 기록을 입력하거나 수정하세요.':'기록을 남긴 날만 통계에 포함해요.'}<span>누적 ${Object.keys(all).length}일</span></div></section>`;
}
function mainCard(r){
  const status=r?.status, norm=status==='normal', t=A.clock();
  const active=r?'done':'';
  let result;
  if(student){
    result=`<div class="date">${dayText(dayKey,true)}</div><div class="clock" id="clock">${t}</div><div class="cut">등교 기준 <b>${cutoff}</b>까지</div>
    <div class="stage">${cat(status,'big')}<h2>${!r?'좋은 아침이에요!':norm?'오늘도 제시간에 도착했어요!':'오늘의 도착 시각을 기록했어요.'}</h2></div>
    ${btn('check',r?`${icon('check')} ${r.time.slice(0,5)} · ${label[status]}`:`<span class="paw" aria-hidden="true"><i></i><i></i><i></i><i></i></span> 등교 확인!`,'primary block tap '+active,r?'disabled':'')}
    <p class="caption">${r?r.pending?'선생님에게 전송을 기다리고 있어요.':token?'오늘의 기록을 저장했어요.':'태블릿에 기록을 저장했어요.':'도착하면 버튼을 한 번 눌러 주세요.'}</p>`;
  }else{
    result=`<div class="date">${dayText(dayKey,true)}</div><h2 class="arrivalTitle">오늘의 등교 시각</h2>
    <div class="clock arrival">${r?r.time.slice(0,5):'– – : – –'}</div>
    <div class="state ${status||''}" id="todayState">${r?label[status]:t.slice(0,5)>cutoff?'등교 기록 미확인':'등교 기록 대기 중'}</div>
    ${cat(status,'big teacherCat')}
    <div class="cut">등교 기준 <b>${cutoff}</b>까지</div>
    <p class="caption">${r?'개별학습반에서 확인한 시각입니다.':'아직 도착 시각이 등록되지 않았습니다.'}</p>`;
    if(manager)result+=btn('edit',icon('edit')+(r?'오늘 기록 수정':'기록 직접 입력'),'primary block',`data-date="${dayKey}"`);
  }
  return `<section class="panel maincard ${status||''}">${result}</section>`;
}
function statPanel(){
  const list=sorted().filter(r=>r.date.startsWith(month)),late=list.filter(r=>r.status==='late');
  const avg=list.length?A.pretty(Math.round(list.reduce((s,r)=>s+A.seconds(r.time),0)/list.length/60)*60):'–';
  const deltas=late.filter(r=>r.cutoff).map(r=>Math.max(0,A.seconds(r.time)-A.seconds(r.cutoff)));
  let streak=0;
  for(const r of [...list].reverse()){if(r.status==='late')break;streak++}
  const months=Array.from({length:6},(_,i)=>A.month(month,i-5)),all=sorted();
  const bars=ms=>{
    const max=Math.max(1,...ms.map(r=>r.val));
    return ms.map(r=>`<div class="bar"><span>${r.k}</span><div><i style="width:${r.val/max*100}%"></i></div><strong>${r.any?r.val+'회':'–'}</strong></div>`).join('');
  };
  return `<details id="stats" class="panel more"><summary>${icon('bars')} ${mText(month)} 등교 습관 분석 ${icon('down')}</summary>
  <div class="statnumbers"><div>평균 도착 시각<b>${avg}</b></div><div>평균 지각 시간<b>${deltas.length?(Math.round(deltas.reduce((a,b)=>a+b,0)/deltas.length/6)/10)+'분':'–'}</b></div><div>최근 연속 정상 등교<b>${streak}회</b></div></div>
  <div class="bars"><div><h3>월별 지각 횟수</h3>${bars(months.map(m=>({k:+m.slice(-2)+'월',val:all.filter(r=>r.date.startsWith(m)&&r.status==='late').length,any:all.some(r=>r.date.startsWith(m))})))}</div>
  <div><h3>요일별 지각 횟수</h3>${bars([1,2,3,4,5].map(i=>({k:A.days[i]+'요일',val:late.filter(r=>A.dow(r.date)===i).length,any:list.some(r=>A.dow(r.date)===i)})))}</div></div>
  <p class="hint">평균 지각 시간은 당시 기준을 아는 지각 기록 ${deltas.length}건으로 계산합니다. 연속 횟수는 선택한 달의 마지막 기록부터 세며, 기록이 없는 날은 제외합니다.</p></details>`;
}
function actions(){
  return `<section class="panel management"><div class="titleRow"><h2>기록 관리</h2>${btn('settings','기준 설정','text-btn')}</div>
    <div class="buttonGrid">${btn('share',icon('link')+'담임 링크')}${btn('pair',icon('plus')+'기기 연결')}${btn('import',icon('upload')+'기록 가져오기')}${btn('export',icon('download')+'CSV 저장')}</div>
    <a class="sheetlink" target="_blank" rel="noopener noreferrer" href="${safe(remote.book)}">내 구글 시트 열기 ↗</a></section>`;
}
function render(){
  if(!student&&(!token||!rev)){signIn();return}
  const prevStats=$('stats')?.open;
  let all={...rows};
  if(student)for(const item of wait)if(!item.blocked&&A.validDate(item.date)&&A.validTime(item.time)&&['normal','late'].includes(item.status))all[item.date]={...item,pending:true};
  $('tools').innerHTML=`<span id="connection" aria-live="polite"></span>${token?btn('refresh',icon('refresh'),'round','aria-label="새로고침" title="새로고침"'):''}`+
    (student?btn('sound',icon(sound?'sound':'mute')+`<span>효과음 ${sound?'켜짐':'꺼짐'}</span>`,'soft',`aria-pressed="${sound}" aria-label="효과음 켜기 또는 끄기"`):manager?btn('logout','로그아웃'):btn('exitView','조회 닫기'));
  $('main').innerHTML=`<div id="columns">
    <div class="left">${mainCard(all[dayKey])}${manager?actions():''}</div>
    <div class="right">${weekGrid(all)}${calendar(all)}</div></div>
    ${manager?statPanel():''}`;
  if(prevStats&&$('stats'))$('stats').open=true;
  $('foot').innerHTML=student?`<span>나의 아침 기록</span>${btn('connect',icon('link')+(token?'기기 연결 확인':'기기 연결'),'text-btn')}`:
    manager?`<span>기준 시각은 한국 시간입니다.</span>${btn('info','처음 사용 안내','text-btn')}`:
    '<span>담임교사용 · 조회 전용</span><span>화면을 열어 두면 자동으로 갱신됩니다.</span>';
  updateBadge();
}
function tick(){
  const t=A.clock(),d=A.day();
  if($('clock'))$('clock').textContent=t;
  if($('todayState')&&!rows[d])$('todayState').textContent=t.slice(0,5)>cutoff?'등교 기록 미확인':'등교 기록 대기 중';
  if(d!==dayKey){
    if(month===dayKey.slice(0,7))month=d.slice(0,7);
    dayKey=d;render();sync(true);
  }
}

function connect(){
  if(token){
    modal('기기 연결 확인',`<p>선생님의 구글 시트와 연결되어 있어요.</p><p class="hint">${wait.length?'아직 전송되지 않은 기록 '+wait.length+'건이 있어요.':'연결을 바꾸려면 관리 화면에서 번호를 새로 만드세요.'}</p>${btn('refresh','지금 동기화','primary block')}`);return;
  }
  modal('태블릿 연결',`<p>선생님의 관리 화면에서 <b>기기 연결 → 연결 번호 만들기</b>를 누르세요.</p>
    <label>일회용 연결 번호<input id="pairCode" maxlength="8" inputmode="numeric" autocomplete="off" placeholder="8자리 숫자"></label>
    <p class="hint">연결하면 구글 시트의 달력을 표시합니다. 이 브라우저의 기존 기록은 보존되며, 관리 화면에서 가져올 수 있습니다.</p>
    ${btn('verifyPair','이 태블릿 연결','primary block')}`);
}
async function verifyPair(){
  const code=$('pairCode').value.trim();
  if(!/^\d{8}$/.test(code))return problem('연결 번호 8자리를 입력하세요.');
  const res=await call('verify',{code,role},true);
  setToken(res.token,true);$('modal').close();lastError='';rows={};rev='';render();
  toast('기기를 연결했어요. 이전 기록은 관리 화면에서 가져오세요.');await sync(true);
}
function managerPair(){
  modal('학생 태블릿 연결',`<ol><li>아래에서 <b>연결 번호 만들기</b>를 누르세요.</li>
  <li>학생 태블릿에서 냥이 등교 화면 하단의 <b>기기 연결</b>을 누르고 번호를 입력하세요.</li></ol>
  <p class="hint">10분 동안 한 번만 사용합니다. 새로 연결하면 기존 태블릿의 연결이 해제됩니다. 이 기기의 기록은 관리 화면에서 따로 가져오세요.</p>
  <div id="pairOut"></div>${btn('pairNow','연결 번호 만들기','primary block')}${btn('disconnect','등록된 태블릿 연결 해제','text-btn block danger')}`);
}
function share(){
  const url=remote.viewURL;
  modal('담임 전용 링크',`<p>담임 선생님은 링크를 누르면 <b>로그인 없이</b> 오늘의 도착 시각과 주간·월간 기록을 볼 수 있어요.</p>
    ${url?`<label>담임 선생님에게 전달할 주소<input id="shareURL" readonly value="${safe(url)}"></label>
    ${btn('copy',icon('copy')+'담임 링크 복사','primary block')}`:'<p class="hint">현재 조회가 중지되어 있습니다.</p>'}
    <p class="hint">주소를 가진 사람은 누구나 볼 수 있으니 담임 선생님에게만 보내 주세요. 지도 메모는 보이지 않습니다. 링크를 재발급하거나 중지하면 이전 주소는 더 이상 작동하지 않아요.</p>
    <div class="actions">${btn('rotate',url?'새 링크로 변경':'링크 만들기')}${url?btn('disable','조회 중지','danger'):''}</div>`);
}
function settings(){
  modal('등교 기준 설정',`<label>정상 등교로 인정하는 마지막 시각<input type="time" id="cutoff" value="${cutoff}"></label>
  <p class="hint" id="threshold"></p>
  <label>고양이 모양<select id="catMode"><option value="image">기존 고양이</option><option value="svg">그림 고양이</option></select></label>
  <p class="hint">변경 후 새로 기록한 날짜에 적용되며 이전 판정은 그대로 남습니다.</p>
  ${btn('saveSettings','설정 저장','primary block')}`);
  $('catMode').value=mode;
  $('cutoff').oninput=()=>{const c=$('cutoff').value;$('threshold').textContent=c?`${c}:59까지 정상 등교로 기록합니다.`:''};
  $('cutoff').oninput();$('modal').dataset.rev=rev;
}
function edit(d){
  if(!A.validDate(d))return;
  const r=rows[d];
  modal('등교 기록 관리',`<div class="fieldRow"><label>날짜<input id="editDate" type="date" min="2000-01-01" max="${dayKey}" value="${d}"></label>
  <label>도착 시각<input id="editTime" type="time" step="1" value="${r?.time||cutoff}"></label></div>
  <label>등교 상태<select id="editStatus"><option value="normal">정상 등교</option><option value="late">지각</option></select></label>
  <p class="hint">${r?'출처 '+safe(r.source)+(r.cutoff?' · 당시 기준 '+safe(r.cutoff):' · 당시 기준 미상'):'시간을 입력하면 현재 기준으로 판정합니다.'} <br>필요하면 선생님이 직접 판정을 바꿀 수 있어요.</p>
  <label>교사 메모 · 비공개<textarea id="memo" maxlength="400" rows="3" placeholder="담임 및 학생 화면에는 보이지 않습니다.">${safe(r?.memo)}</textarea></label>
  ${btn('saveEdit','기록 저장','primary block')}${r?btn('delete','이 날짜의 기록 삭제','text-btn danger block'):''}`);
  $('modal').dataset.rev=rev;$('modal').dataset.date=d;
  $('editStatus').value=r?.status||'normal';
  $('editDate').onchange=()=>{const dest=$('editDate').value;if(A.validDate(dest))edit(dest)};
  $('editTime').oninput=()=>{$('editStatus').value=A.judge($('editTime').value,cutoff)};
}
async function change(op,extra,done,revision=$('modal').dataset.rev){
  const res=await call(op,{...extra,rev:revision});
  if(!token)return;
  if(op==='edit')month=extra.row.date.slice(0,7);
  if(op==='import'){month=extra.rows.map(r=>r.date).sort().at(-1).slice(0,7);expanded=true}
  $('modal').close();adopt(res);toast(done);schedule();
}
function backup(){
  if(!sorted().length)return toast('아직 시트에 저장된 기록이 없습니다.');
  const blob=new Blob([A.exportText(sorted())],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='등교기록_'+dayKey+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function importOpen(){
  const data=getLocal(), n=data.now.list.length+data.draft.list.length;
  modal('이전 기록 가져오기',`<p>두 앱을 사용했던 <b>태블릿의 같은 브라우저</b>에서 열면 남아 있는 기록을 찾을 수 있어요. 다른 기기에서는 저장한 CSV를 선택하세요.</p>
    <div class="localLine"><label class="check"><input type="checkbox" id="takeCat" ${n?'checked':'disabled'}> 냥이 등교 습관 매니저</label><b>${n}건</b></div>
    <div class="localLine"><label class="check"><input type="checkbox" id="takeOld" ${data.old.list.length?'checked':'disabled'}> 아침 등교 확인</label><b>${data.old.list.length}건</b></div>
    <label>CSV 파일 추가 · 여러 개 선택 가능<input type="file" id="csv" accept=".csv,text/csv" multiple></label>
    <p class="hint">날짜가 겹치면 저장 전 직접 선택합니다. 기존 기기 기록과 파일은 삭제되지 않아요.${data.errors.length?` 읽을 수 없는 기기 기록 ${data.errors.length}건은 제외합니다.`:''}</p>
    ${btn('preview','기록 미리보기','primary block')}`);
}
async function preview(){
  const local=getLocal(), candidates=[],bad=[];
  if($('takeCat').checked)candidates.push(...local.now.list,...local.draft.list);
  if($('takeOld').checked)candidates.push(...local.old.list);
  const files=Array.from($('csv').files);
  for(const f of files){
    if(f.size>2500000)throw Error('2.5MB 이하의 CSV만 선택해 주세요.');
    const raw=await f.arrayBuffer();let s;
    try{s=new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch{s=new TextDecoder('euc-kr').decode(raw)}
    const parsed=A.parseCSV(s,f.name);candidates.push(...parsed.list);bad.push(...parsed.errors);
  }
  if(!candidates.length)throw Error(bad.length?`날짜 또는 형식을 확인해 주세요. ${bad.slice(0,4).join(', ')}`:'기기 기록 또는 CSV 파일을 선택하세요.');
  const {items,duplicate}=A.group(candidates,rows,remote.deleted);
  const count=items.filter(g=>g.conflict).length;
  items.sort((a,b)=>Number(b.conflict)-Number(a.conflict)||a.date.localeCompare(b.date));
  importState={items,rev};
  const desc=r=>`${r.time} · ${label[r.status]} · ${safe(r.source)} ${r.manual?'수동':'자동'}`;
  modal('가져올 기록 확인',`<p>새 날짜 <b>${items.length-count}일</b> · 선택 필요 <b>${count}일</b> · 동일 기록 ${duplicate}건 제외</p>
    ${bad.length?`<p class="warn note">형식 오류 ${bad.length}건 제외 · ${safe(bad.slice(0,5).join(', '))}</p>`:''}
    ${count?'<p class="hint">겹치는 날짜는 기본적으로 건너뜁니다. 시트의 기존 메모는 유지됩니다.</p>':''}
    <div class="previewList">${items.map((g,i)=>`<div class="pick"><strong>${g.date} ${g.conflict?'<em>중복</em>':''}</strong>
      <select aria-label="${g.date} 선택" id="pick${i}">
      <option value="-1">${g.old?'현재 기록 유지 · '+desc(g.old):g.deleted?'삭제 상태 유지':'건너뛰기'}</option>
      ${g.options.map((r,j)=>`<option value="${j}" ${!g.conflict&&j===0?'selected':''}>${desc(r)}</option>`).join('')}</select></div>`).join('')||'<p>이미 모든 기록이 들어 있어요.</p>'}</div>
    <div class="actions sticky">${btn('import','다시 선택')}${items.length?btn('commit','선택한 기록 저장','primary','id="commit"'):''}</div>`,true);
  const update=()=>{const n=items.filter((_,i)=>$('pick'+i).value!=='-1').length;
    if($('commit')){$('commit').disabled=!n;$('commit').textContent=n+'건 저장하기'}};
  $('modal').querySelectorAll('select').forEach(el=>el.onchange=update);update();
}
async function commit(){
  if(!importState)return;
  const items=importState.items.map((g,i)=>{
    const r=g.options[Number($('pick'+i).value)];
    return r?{...r,replace:!!(g.old||g.deleted)}:null;
  }).filter(Boolean);
  if(!items.length)return;
  const n=items.filter(x=>x.replace).length;
  if(n&&!confirm(`기존 ${n}일의 기록을 선택한 내용으로 바꿉니다. 저장할까요?`))return;
  await change('import',{rows:items},items.length+'일의 기록을 가져왔습니다.',importState.rev);
}
function help(){
  modal('처음 사용 안내',`<ol>
  <li>기존 태블릿의 관리 화면에서 <b>기록 가져오기</b>를 열고 냥이·아침 등교 확인 기록과 CSV를 확인하세요. 중복은 직접 선택하세요.</li>
  <li>관리 화면에서 <b>기기 연결</b>을 눌러 번호를 만드세요. 학생용 화면의 <b>기기 연결</b>에서 입력하세요.</li>
  <li>관리 화면에서 <b>담임 링크</b>를 눌러 전용 주소만 복사해 전달하세요.</li>
  <li>태블릿에서 관리 화면을 썼다면 <b>로그아웃</b>을 누르세요.</li></ol>
  <p class="hint">시트가 비어 있는 동안에도 기존 기기 기록은 보존됩니다. 정정할 때는 관리 달력의 날짜를 선택하세요.</p>`);
}

async function runAction(action,node){
  if(action==='sound'&&student){sound=!sound;save(path+'sound',sound);render();if(sound)playFeedbackSound('normal');return}
  if(action==='close'){$('modal').close();return}
  if(action==='refresh'){if($('modal').open)$('modal').close();node.disabled=true;
    try{await sync(true)}finally{node.disabled=false}return}
  if(action==='exitView'&&teacher){token='';history.replaceState(null,'',location.pathname);location.reload();return}
  if(action==='logout'&&manager){
    closing=true;const job=call('logout').catch(()=>{});setToken('');rev='';rows={};remote={};lastError='';lastSync='';render();
    try{await job}finally{closing=false}return;
  }
  if(action==='restart'&&manager){if(!busyLogin)signIn();return}
  if(action==='check'&&student){recordToday();return}
  if(['this','next','prev','toggleCal'].includes(action)){
    if(action==='toggleCal')expanded=!expanded;
    else{month=action==='this'?A.day().slice(0,7):A.month(month,action==='next'?1:-1);expanded=true}
    render();return;
  }
  if(student&&action==='connect'){connect();return}
  if(teacher||(!student&&!token))return;
  if(student&&action!=='verifyPair')return;
  if(writing)return;
  writing=true;
  const modalEl=$('modal');
  if($('error'))$('error').textContent='';
  const busy=['verifyPair','saveEdit','delete','pairNow','disconnect','commit','rotate','disable','saveSettings','preview'].includes(action);
  const old=node.innerHTML;
  if(busy){node.disabled=true;node.textContent='처리 중…';modalEl.classList.add('saving')}
  try{
    switch(action){
      case 'verifyPair':await verifyPair();break;
      case 'share':share();break;
      case 'copy':{
        const input=$('shareURL');input.focus();input.select();
        try{await navigator.clipboard.writeText(input.value);node.textContent='복사 완료'}catch{node.textContent='선택한 주소를 복사해 주세요.'}break;
      }
      case 'rotate':case 'disable':{
        if(remote.viewURL&&!confirm('이전 링크의 조회 권한이 사라집니다. 계속할까요?'))break;
        const res=await call(action,{viewURL:remote.viewURL});remote.viewURL=res.viewURL;share();break;
      }
      case 'pair':managerPair();break;
      case 'pairNow':{
        const res=await call('pair');$('pairOut').innerHTML=`<div class="pin">${safe(res.code)}</div><p class="hint">발급 후 10분 동안 유효합니다.</p>`;
        node.hidden=true;break;
      }
      case 'disconnect':if(confirm('현재 등록된 태블릿의 연결을 해제할까요?')){await call('unpair');modalEl.close();toast('태블릿 연결을 해제했습니다.')}break;
      case 'info':help();break;
      case 'settings':settings();break;
      case 'saveSettings':await change('config',{cutoff:$('cutoff').value,mode:$('catMode').value},'기준 설정을 저장했습니다.');break;
      case 'edit':edit(node.dataset.date);break;
      case 'saveEdit':{
        const d=$('editDate').value,time=$('editTime').value;
        if(!A.validDate(d)||d!==modalEl.dataset.date||!A.validTime(time))throw Error('오늘까지의 날짜와 시각을 정확히 선택해 주세요.');
        const oldRow=rows[d];
        await change('edit',{row:{date:d,time,status:$('editStatus').value,cutoff:oldRow&&oldRow.time===time?oldRow.cutoff:cutoff,memo:$('memo').value}},'기록을 저장했습니다.');break;
      }
      case 'delete':if(confirm(`${modalEl.dataset.date}의 등교 기록과 메모를 삭제할까요?`))await change('remove',{date:modalEl.dataset.date},'기록을 삭제했습니다.');break;
      case 'import':importOpen();break;
      case 'preview':await preview();break;
      case 'commit':await commit();break;
      case 'export':backup();break;
    }
  }catch(e){if(e.key==='expired')expire();else problem(e.message)}
  finally{writing=false;modalEl.classList.remove('saving');if(busy&&node.isConnected){node.disabled=false;node.innerHTML=old}
    if(student&&token&&!rev)sync(true)}
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button[data-action]');
  if(!b||b.disabled||$('modal').classList.contains('saving'))return;
  runAction(b.dataset.action,b).catch(e=>problem(e.message));
});
$('modal').addEventListener('cancel',e=>{if(writing)e.preventDefault()});
$('modal').addEventListener('close',()=>{if(!$('modal').open){$('modal').innerHTML='';importState=null}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='pairCode')$('modal').querySelector('[data-action="verifyPair"]').click()});
function start(){
  if(teacher){
    token=new URLSearchParams(location.hash.slice(1)).get('view')||'';
    if(!/^[A-Za-z0-9_-]{43}$/.test(token))token='';
    window.addEventListener('hashchange',()=>location.reload());
  }else token=getToken();
  if(student){
    if(token){
      const cache=json(path+'cache',null);
      if(cache?.rows){rows=byDate(A.localRows(cache.rows).list);lastSync=cache.lastSync;if(A.validTime(cache.cutoff))cutoff=cache.cutoff;mode=cache.mode}
    }else localSnapshot();
  }
  render();if(token)sync(true);
  setInterval(tick,1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();sync(true)}});
  window.addEventListener('online',()=>sync(true));
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
  window.addEventListener('storage',e=>{if(e.key===authKey&&(student||manager)&&getToken()!==token)location.reload()});
}
start();
