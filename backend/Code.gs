// 냥이 등교 습관 매니저 · 단독 Apps Script (V8, 고급 Sheets v4)
// 편집기에서 setup을 한 번 실행한 뒤 웹 앱으로 배포합니다. 인증 정보는 비공개 스크립트 속성에만 저장합니다.
const STUDENT = 'S001';
const TAB = '등교기록';
const TZ = 'Asia/Seoul';
const HEADERS = ['학생 ID', '날짜', '요일', '등교 시각', '판정', '입력 방식', '당시 기준', '출처', '교사 메모 (비공개)', '최근 저장 시각', '상태'];
const OWNER = 'manager', VIEW = 'teacher', TABUSER = 'student';
const HOME = 'https://jhst819.github.io/timekeeper/';
function viewURL_(){
  const key=prop_().getProperty('viewer');
  return key?HOME+'teacher/#view='+key:'';
}
function linkCard_(){
  const p=prop_(), book=p.getProperty('book'), url=viewURL_();
  const info=Sheets.Spreadsheets.get(book,{fields:'sheets(properties(sheetId,title))'});
  let tab=info.sheets.find(function(s){return s.properties.title==='시작하기';});
  const requests=[];
  if(!tab){
    tab={properties:{sheetId:12,title:'시작하기',gridProperties:{rowCount:16,columnCount:1,frozenRowCount:1},tabColor:{red:0.98,green:0.67,blue:0.2}}};
    requests.push({addSheet:tab});
  }
  const id=tab.properties.sheetId;
  requests.push({updateDimensionProperties:{range:{sheetId:id,dimension:'COLUMNS',startIndex:0,endIndex:1},properties:{pixelSize:880},fields:'pixelSize'}});
  requests.push({updateDimensionProperties:{range:{sheetId:id,dimension:'ROWS',startIndex:0,endIndex:12},properties:{pixelSize:46},fields:'pixelSize'}});
  const rows=['냥이 등교 습관 매니저    /    선생님용 연결 안내',
    '이 시트에는 지도 메모도 저장됩니다. 시트는 비공개로 두고 담임 선생님에게는 아래 5행의 주소만 보내 주세요.',
    '담임 선생님 전용 링크   ·   로그인 없이 등교 시각과 달력만 조회',
    '주소를 가진 사람은 누구나 조회할 수 있습니다. 잘못 전달했다면 관리 화면에서 바로 중지하거나 재발급하세요.',
    url||'조회 중지됨  ·  관리 화면에서 새 링크를 만들어 주세요.',
    '특수교사 관리 화면   ·   소유자 이메일로 인증',
    HOME+'manager/',
    '① 관리 화면에서 기기 연결 번호를 발급해 주세요. 번호는 10분 동안 한 번만 쓸 수 있습니다.',
    '② 기존 태블릿에서 아래 주소를 열고 기기 연결을 누르세요. 이 기기의 기록은 별도로 가져와야 합니다.',
    HOME,
    '③ 같은 태블릿의 관리 화면에서 기록 가져오기를 누르고 이전 앱 및 냥이 기록을 확인하세요. CSV도 추가할 수 있습니다.',
    '④ 날짜가 겹치면 남길 기록을 직접 선택하고 저장하세요. 학생에게 돌려주기 전 관리 화면에서 로그아웃하세요.'];
  requests.push({updateCells:{start:{sheetId:id,rowIndex:0,columnIndex:0},rows:rows.map(function(s,i){
    const header=[0,2,5].includes(i), link=s.indexOf('https://')===0;
    const textFormat={fontSize:header?12:10,bold:header,foregroundColor:header?{red:1,green:1,blue:1}:link?{red:0.04,green:0.36,blue:0.68}:{red:0.13,green:0.23,blue:0.29}};
    if(link){textFormat.link={uri:s};textFormat.underline=true;}
    return {values:[{userEnteredValue:{stringValue:s},userEnteredFormat:{verticalAlignment:'MIDDLE',wrapStrategy:'WRAP',textFormat:textFormat,
      backgroundColor:header?{red:0.07,green:0.32,blue:0.31}:link?{red:0.87,green:0.97,blue:0.94}:{red:1,green:0.99,blue:0.95}}}]};
  }),fields:'userEnteredValue,userEnteredFormat'}});
  Sheets.Spreadsheets.batchUpdate({requests:requests},book);
}
function prop_(){ return PropertiesService.getScriptProperties(); }
function fmt_(d, pat){ return Utilities.formatDate(d,TZ,pat); }
function today_(){ return fmt_(new Date(),'yyyy-MM-dd'); }
function hash_(s){ return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s),Utilities.Charset.UTF_8)).replace(/=+$/,''); }
function key_(){ return hash_(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()); }
function fail_(e){ throw new Error('cat:' + e); }
function locked_(fn){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(12000))fail_('busy');
  try{return fn();}finally{lock.releaseLock();}
}
function setup(){
  return locked_(function(){
    const p=prop_(), owner=Session.getEffectiveUser().getEmail().trim().toLowerCase();
    if(!owner)throw new Error('소유자 이메일을 확인할 수 없습니다.');
    let book=p.getProperty('book');
    if(book){
      if(p.getProperty('manager')!==owner)fail_('denied');
      Sheets.Spreadsheets.get(book,{fields:'spreadsheetId'});
    } else {
      const widths=[96,130,72,118,95,132,115,155,330,190,86];
      const tab={properties:{sheetId:1,title:TAB,gridProperties:{rowCount:3000,columnCount:HEADERS.length,frozenRowCount:1,frozenColumnCount:2},tabColor:{red:0.05,green:0.52,blue:0.49}},
        data:[{rowMetadata:[{pixelSize:44}],columnMetadata:widths.map(function(w){return {pixelSize:w};}),
          rowData:[{values:HEADERS.map(function(s){return {userEnteredValue:{stringValue:s},userEnteredFormat:{
            backgroundColor:{red:0.07,green:0.32,blue:0.31},textFormat:{bold:true,foregroundColor:{red:1,green:1,blue:1}},verticalAlignment:'MIDDLE',horizontalAlignment:'CENTER'
          }};})}]}]};
      const file=Sheets.Spreadsheets.create({properties:{title:'냥이 등교 습관 매니저 · 등교 기록',locale:'ko_KR',timeZone:TZ},sheets:[tab]});
      book=file.spreadsheetId;
      p.setProperties({book:book,manager:owner,cutoff:'08:30',mode:'image',pepper:key_()});
    }
    if(!p.getProperty('viewerConfigured'))p.setProperties({viewer:key_(),viewerConfigured:'yes'});
    linkCard_();
    console.log('등교 기록 저장소 준비 완료 · https://docs.google.com/spreadsheets/d/'+book+'/edit#gid=12');
    return '준비 완료';
  });
}
function doGet(){return out_({service:'cat-arrival',version:2});}
function out_(v){return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON);}
function doPost(e){
  try{
    if(!e || !e.postData || !e.postData.contents || e.postData.contents.length>480000)fail_('input');
    const b=JSON.parse(e.postData.contents);
    if(!b||typeof b.op!=='string')fail_('input');
    const result=locked_(function(){ return route_(b); });
    return out_(Object.assign({ok:true},result));
  }catch(err){
    const msg=String(err.message||'');
    if(!/^cat:[a-z]+$/.test(msg)) console.warn('등교 처리 오류 · '+String(err.name||'Error'));
    return out_({ok:false,error:/^cat:[a-z]+$/.test(msg)?msg.slice(4):'internal'});
  }
}
function email_(v){return String(v||'').trim().toLowerCase();}
function otp_(role, send){
  const p=prop_(), k='otp.'+role, now=Date.now(), last=JSON.parse(p.getProperty(k)||'{}');
  const day=today_(), n=last.day===day?last.n:0;
  if(send && (now-last.at<60000||n>=15))return;
  const code=String(parseInt(Utilities.getUuid().replace(/-/g,'').slice(0,12),16)%100000000).padStart(8,'0');
  const info={secret:hash_(p.getProperty('pepper')+role+code),day:day,n:n+1,at:now,left:5};
  if(send){
    if(MailApp.getRemainingDailyQuota()<1)fail_('quota');
    MailApp.sendEmail(p.getProperty(role),'[냥이 등교 습관 매니저] '+(role===OWNER?'관리':'조회')+' 화면 인증번호',
      '인증번호는 '+code+' 입니다.\n10분 안에 요청한 화면에 입력해 주세요. 다른 사람에게 알려주지 마세요.\n직접 요청하지 않았다면 이 메일을 무시해 주세요.');
  }
  p.setProperty(k,JSON.stringify(info));
  return code;
}
function revoke_(role){
  const p=prop_(), values=p.getProperties();
  Object.keys(values).filter(function(k){return k.indexOf('session.')===0;}).forEach(function(k){
    const s=JSON.parse(values[k]);if(s.until<=Date.now()||s.role===role)p.deleteProperty(k);
  });
  if(role)p.deleteProperty('otp.'+role);
}
function login_(b){
  const p=prop_(), role=b.role;
  if(![OWNER,TABUSER].includes(role))fail_('denied');
  const matches=role===TABUSER || (!!p.getProperty(role)&&email_(b.email)===p.getProperty(role));
  if(b.op==='request'){
    if(role===TABUSER)fail_('denied');
    if(matches)otp_(role,true);
    return {requested:true};
  }
  const k='otp.'+role, a=JSON.parse(p.getProperty(k)||'{}');
  if(!matches || !a.secret || Date.now()-a.at>=600000 || a.left<=0)fail_('code');
  const good=/^\d{8}$/.test(String(b.code))&&hash_(p.getProperty('pepper')+role+b.code)===a.secret;
  a.left--;if(good||!a.left)delete a.secret;
  p.setProperty(k,JSON.stringify(a));
  if(!good)fail_('code');
  revoke_(role===TABUSER ? TABUSER : null);
  const token=key_(), hours=role===TABUSER?24*365:(b.keep===true?24*14:10), until=Date.now()+hours*3600000;
  p.setProperty('session.'+hash_(token),JSON.stringify({role:role,until:until}));
  return {token:token,role:role,until:until};
}
function timeOK_(v){return typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(v);}
function dateOK_(v){
  if(typeof v!=='string'||!/^20\d\d-\d\d-\d\d$/.test(v)||v>today_())return false;
  const d=new Date(v+'T12:00:00Z');return isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;
}
function record_(r){
  if(!r||!dateOK_(r.date)||!timeOK_(r.time)||!['normal','late'].includes(r.status))fail_('input');
  if(r.cutoff && !timeOK_(r.cutoff))fail_('input');
  if(r.memo && (typeof r.memo!=='string'||r.memo.length>400))fail_('input');
  return {date:r.date,time:r.time,status:r.status,cutoff:r.cutoff||'',manual:r.manual===true,
    source: ['냥이','이전 앱','CSV','교사','태블릿','오프라인'].includes(r.source)?r.source:'CSV',memo:String(r.memo||'').trim()};
}
function db_(){
  const p=prop_(), id=p.getProperty('book');
  const all=Sheets.Spreadsheets.Values.get(id,TAB+'!A1:K',{valueRenderOption:'FORMATTED_VALUE'}).values||[];
  if(!all.length||all[0].join('|')!==HEADERS.join('|'))fail_('schema');
  const records={}, indexes={}, deleted=[];
  all.slice(1).forEach(function(row,i){
    if(row[0]!==STUDENT)return;
    const d=String(row[1]);
    if(!dateOK_(d)||indexes[d])fail_('schema');
    indexes[d]=i+2;
    if(row[10]==='삭제'){deleted.push(d);return;}
    if(!['정상','지각'].includes(row[4]))fail_('schema');
    records[d]=record_({date:d,time:row[3],status:row[4]==='정상'?'normal':'late',manual:row[5]==='수동',cutoff:row[6],source:row[7],memo:row[8]});
  });
  const cutoff=p.getProperty('cutoff'), mode=p.getProperty('mode');
  return {id:id,records:records,indexes:indexes,deleted:deleted,cutoff:cutoff,mode:mode,next:all.length+1,
    rev:hash_(JSON.stringify([all,cutoff,mode]))};
}
function snapshot_(db,role){
  const p=prop_(), body={rev:db.rev,cutoff:db.cutoff,mode:db.mode,role:role,server:Date.now()};
  if(role===OWNER){
    body.rows=Object.values(db.records);body.viewURL=viewURL_();
    body.book='https://docs.google.com/spreadsheets/d/'+db.id+'/edit';body.deleted=db.deleted;
  }else{
    body.rows=Object.values(db.records).map(function(r){return {date:r.date,time:r.time,status:r.status};});
  }
  return body;
}
function save_(db,items){
  const seen=new Set(), stamp=fmt_(new Date(),'yyyy-MM-dd HH:mm:ss');
  const updates=items.map(function(r){
    const d=r.date;
    if(!dateOK_(d)||seen.has(d))fail_('input');
    seen.add(d);
    const index=db.indexes[d]||db.next++;
    if(index>3000)fail_('limit');
    const day='일월화수목금토'[new Date(d+'T12:00:00Z').getUTCDay()];
    const values=r.remove?[STUDENT,d,day,'','','','','','',stamp,'삭제']:
      [STUDENT,d,day,r.time,r.status==='normal'?'정상':'지각',r.manual?'수동':'자동',r.cutoff,r.source,r.memo,stamp,'사용'];
    return {range:TAB+'!A'+index+':K'+index,values:[values]};
  });
  if(updates.length)Sheets.Spreadsheets.Values.batchUpdate({valueInputOption:'RAW',data:updates},db.id);
}
function route_(b){
  const p=prop_();
  if(!p.getProperty('book'))fail_('setup');
  if(b.op==='request'||b.op==='verify')return login_(b);
  if(typeof b.token!=='string'||b.token.length!==43)fail_('expired');
  if(b.token===p.getProperty('viewer')){
    if(b.op!=='read')fail_('denied');
    return snapshot_(db_(),VIEW);
  }
  const sk='session.'+hash_(b.token), s=JSON.parse(p.getProperty(sk)||'{}');
  if(!s.role||s.until<=Date.now())fail_('expired');
  if(b.op==='logout'){p.deleteProperty(sk);return {};}
  const role=s.role;
  if(![OWNER,TABUSER].includes(role))fail_('denied');
  if(b.op==='read')return snapshot_(db_(),role);
  if(role===TABUSER&&b.op==='check'){
    const db=db_(), now=Date.now(), t=b.at;
    if(typeof t!=='number'||!Number.isSafeInteger(t)||t>now+90000||now-t>7*86400000)fail_('clock');
    const d=fmt_(new Date(t),'yyyy-MM-dd'), clock=fmt_(new Date(t),'HH:mm:ss');
    if(!dateOK_(d))fail_('clock');
    if(db.deleted.includes(d))fail_('removed');
    if(!db.records[d]){
      const r=record_({date:d,time:clock,status:clock.slice(0,5)<=db.cutoff?'normal':'late',
        cutoff:db.cutoff,manual:false,source:now-t>120000?'오프라인':'태블릿'});
      save_(db,[r]);return snapshot_(db_(),role);
    }
    return snapshot_(db,role);
  }
  if(role!==OWNER)fail_('denied');
  if(b.op==='pair'){return {code:otp_(TABUSER,false)};}
  if(b.op==='unpair'){revoke_(TABUSER);return {};}
  if(b.op==='rotate'||b.op==='disable'){
    if(b.viewURL!==viewURL_())fail_('conflict');
    if(b.op==='rotate')p.setProperty('viewer',key_());else p.deleteProperty('viewer');
    linkCard_();
    return {viewURL:viewURL_()};
  }
  const db=db_();
  if(!b.rev||b.rev!==db.rev)fail_('conflict');
  if(b.op==='config'){
    if(!timeOK_(b.cutoff)||b.cutoff.length!==5||!['image','svg'].includes(b.mode))fail_('input');
    p.setProperties({cutoff:b.cutoff,mode:b.mode});
  } else if(b.op==='remove'){
    if(!dateOK_(b.date)||!db.records[b.date])fail_('input');
    save_(db,[{date:b.date,remove:true}]);
  } else if(b.op==='edit'){
    const r=record_(b.row);r.source='교사';r.manual=true;
    save_(db,[r]);
  } else if(b.op==='import'){
    if(!Array.isArray(b.rows)||!b.rows.length||b.rows.length>2000)fail_('input');
    const valid=b.rows.map(function(item){
      const r=record_(item), old=db.records[r.date];
      if(db.indexes[r.date]&&item.replace!==true)fail_('conflict');
      if(old&&old.memo)r.memo=old.memo;
      return r;
    });
    save_(db,valid);
  } else fail_('denied');
  return snapshot_(db_(),role);
}
