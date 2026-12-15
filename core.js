/* 시간은 한국 표준시. 날짜는 키로, 원래 판정과 초 단위 기록은 그대로 보존한다. */
const Arrival = (() => {
  const DAY=86400000, pad=n=>String(n).padStart(2,'0'), days='일월화수목금토';
  const kst=(ms=Date.now())=>new Date(ms+9*3600000).toISOString();
  const day=(ms)=>kst(ms).slice(0,10), clock=(ms)=>kst(ms).slice(11,19);
  const date=d=>new Date(d+'T00:00:00Z'), dow=d=>date(d).getUTCDay();
  const shift=(d,n)=>new Date(date(d).getTime()+DAY*n).toISOString().slice(0,10);
  const month=(m,n)=>{const d=date(m+'-01');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7)};
  const validDate=d=>/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(date(d).getTime())&&date(d).toISOString().slice(0,10)===d&&d<=day();
  const seconds=t=>t.split(':').reduce((s,v,i)=>s+Number(v)*[3600,60,1][i],0);
  const pretty=s=>pad(Math.floor(s/3600))+':'+pad(Math.floor(s%3600/60));
  const validTime=t=>typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(t);
  const judge=(t,c)=>t.slice(0,5)<=c.slice(0,5)?'normal':'late';
  function parseRows(raw){
    const s=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    const sep=s.split('\n')[0].includes('\t')?'\t':',';
    let row=[], list=[], cell='',quoted=false;
    for(let i=0;i<s.length;i++){
      let c=s[i];
      if(c==='"'){
        if(quoted&&s[i+1]==='"'){cell+='"';i++}
        else quoted=!quoted;
      }else if(!quoted&&(c===sep||c==='\n')){
        row.push(cell);cell='';if(c==='\n'){if(row.some(x=>x.trim()))list.push(row);row=[]}
      }else cell+=c;
    }
    if(quoted)throw Error('닫히지 않은 따옴표가 있어요. 원본 CSV를 선택해 주세요.');
    row.push(cell);if(row.some(x=>x.trim()))list.push(row);
    return list;
  }
  function normTime(t){
    let match=String(t||'').trim().match(/^(\d{1,2}):(\d{2})(:\d{2})?$/);
    return match?pad(match[1])+':'+match[2]+(match[3]||''):'';
  }
  function parseCSV(input,tag='CSV'){
    const rows=parseRows(input), h=(rows.shift()||[]).map(v=>v.replace(/\s+/g,''));
    const col=(...names)=>h.findIndex(n=>names.includes(n));
    const id=col('날짜'),it=col('등교시간','도착시각','등교시각'),is=col('지각여부','판정','등교상태'),
          im=col('입력방식','비고'),ic=col('기준시간','당시기준'),imemo=col('교사메모'),iorg=col('출처');
    if(id<0||it<0||is<0)throw Error('날짜, 도착시각 또는 등교시간, 지각여부 열이 있는 CSV를 선택해 주세요.');
    const list=[], errors=[];
    rows.forEach((row,i)=>{
      const get=j=>(row[j]||'').trim();
      const match=get(id).match(/^(\d{4})[.\/-]\s*(\d{1,2})[.\/-]\s*(\d{1,2})\.?$/);
      const d=match?match[1]+'-'+pad(match[2])+'-'+pad(match[3]):'';
      const time=normTime(get(it)),cutoff=normTime(get(ic));
      const status=/^(정상|정상\s?등교|제시간|정시|normal)$/.test(get(is))?'normal':/^(지각|late)$/.test(get(is))?'late':'';
      if(!validDate(d)||!validTime(time)||!status||(get(ic)&&!validTime(cutoff))||get(imemo).length>401||row.length!==h.length){
        errors.push(tag+' '+(i+2)+'행');return;
      }
      const prev=h[it]==='도착시각';
      const source=['냥이','이전 앱','태블릿','교사','오프라인'].includes(get(iorg))?get(iorg):(prev?'이전 앱':'냥이');
      list.push({date:d,time,status,manual:/수동/.test(get(im)),cutoff:cutoff||(prev?'08:30:00':''),source,
        memo:get(imemo).replace(/^'(?=[=+@\-\t\r])/,'')});
    });
    return {list,errors};
  }
  function localRows(obj,prev=false){
    const list=[],errors=[];
    if(prev?!Array.isArray(obj):(!obj||typeof obj!=='object'||Array.isArray(obj)))return {list,errors:['기기 기록 형식']};
    Object.values(obj).forEach((r,i)=>{
      if(!r||!validDate(r.date)||!validTime(r.time)||(prev?typeof r.late!=='boolean':!['normal','late'].includes(r.status))){
        errors.push((prev?'이전 앱':'냥이')+' '+(i+1)+'번째 기록');return;
      }
      list.push({date:r.date,time:r.time,status:prev?(r.late?'late':'normal'):r.status,
        manual:prev?!!r.manual:/수동/.test(r.note)||!!r.manual,cutoff:prev?'08:30:00':(validTime(r.cutoff)?r.cutoff:''),
        source:prev?'이전 앱':'냥이',memo:''});
    });
    return {list,errors};
  }
  function group(rows,server,removed=[]){
    const groups=new Map(),deleted=new Set(removed);
    let duplicate=0;
    for(const r of rows){
      if(!groups.has(r.date))groups.set(r.date,{date:r.date,old:server[r.date],deleted:deleted.has(r.date),options:[]});
      const g=groups.get(r.date);
      const same=x=>x&&x.time===r.time&&x.status===r.status&&!!x.manual===!!r.manual&&(!r.memo||r.memo===x.memo);
      if(same(g.old)||g.options.some(same)){duplicate++;continue;}
      g.options.push(r);
    }
    const items=Array.from(groups.values()).filter(g=>g.options.length).sort((a,b)=>a.date.localeCompare(b.date));
    for(const g of items)g.conflict=!!(g.old||g.deleted||g.options.length>1);
    return {items,duplicate};
  }
  function exportText(rows){
    function quote(v){let s=String(v||'');if(/^[=+@\-\r\t]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
    return '\uFEFF'+[['날짜','요일','등교시간','지각여부','입력방식','당시기준','출처','교사메모'],...rows.map(r=>[r.date,days[dow(r.date)]+'요일',r.time,r.status==='normal'?'정상':'지각',r.manual?'수동':'자동',r.cutoff,r.source,r.memo])].map(a=>a.map(quote).join(',')).join('\r\n');
  }
  return {day,clock,date,dow,days,shift,month,validDate,validTime,pad,seconds,pretty,judge,parseCSV,localRows,group,exportText};
})();
if(typeof module!=='undefined')module.exports=Arrival;
