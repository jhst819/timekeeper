// Isolated browser test. All requests are intercepted, including Apps Script. No real users, mail or sheet access.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {map,sent,owner,call}=require('./server.cjs')(),A=require('../core');
const base='https://jhst819.github.io/timekeeper/',root=path.join(__dirname,'..');
const errors=[];let online=true;
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
const ctx=await browser.newContext({viewport:{width:1130,height:730},locale:'ko-KR',timezoneId:'Asia/Seoul'});
await ctx.route('**/*',async route=>{
 const req=route.request();
 if(req.url().startsWith('https://script.google.com/')){
  if(!online)return route.abort();
  const data=call(req.postDataJSON());
  return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:data});
 }
 if(!req.url().startsWith(base))return route.abort();
 let file=new URL(req.url()).pathname.slice('/timekeeper/'.length);if(!file||file.endsWith('/'))file+='index.html';
 return route.fulfill({path:path.join(root,file)});
});
const page=async(url)=>{const p=await ctx.newPage();p.setDefaultTimeout(12000);
 p.on('pageerror',err=>{errors.push(err.message);console.log(err)});
 p.on('console',msg=>{if(msg.type()==='error'&& !msg.text().includes('ERR_FAILED'))console.log(msg.text().slice(0,200))});
 p.on('dialog',dialog=>dialog.accept());await p.goto(base+url);return p};
const click=(p,x)=>p.locator('[data-action="'+x+'"]').first().click();
const shot=(p,name)=>p.screenshot({path:path.join(root,'test-'+name+'.png'),fullPage:true});
const m=await page('manager/');
await m.locator('#email').fill(owner);await m.locator('#loginBtn').click();
await m.locator('#code').waitFor();await m.locator('#code').fill(sent[owner]);await m.locator('#loginBtn').click();
await m.locator('#calendar').waitFor();
const h=await page('teacher/');await h.getByText('담임 전용 링크가 필요해요').waitFor();
await click(m,'share');const link=await m.locator('#shareURL').inputValue();assert.ok(link.startsWith(base+'teacher/#view='));await click(m,'close');
const t=await page(link.slice(base.length));await t.locator('#calendar').waitFor();assert.equal(await t.locator('[data-action="edit"]').count(),0);
const dt=A.shift(A.day(),-1), dt2=A.shift(A.day(),-2),dt3=A.shift(A.day(),-3);
await m.evaluate(([d,d2])=>{
 localStorage.setItem('arrival_records_v1',JSON.stringify([{date:d,time:'08:30:01',late:true,manual:false}]));
 localStorage.setItem('cat_attendance_records_v1',JSON.stringify({[d2]:{date:d2,time:'08:27',status:'normal',note:'자동등록'}}))
},[dt,dt2]);
const csv='"날짜","요일","도착시각","지각여부","입력방식","기준시간"\r\n"'+dt+'","월","08:30:01","지각","자동","08:30:00"\r\n"'+dt2+'","수","08:31:02","지각","자동","08:30:00"\r\n"'+dt3+'","수","08:25:03","제시간","수동","08:30:00"';
await click(m,'import');await m.locator('#csv').setInputFiles({name:'old.csv',mimeType:'text/csv',buffer:Buffer.from('\ufeff'+csv)});
await click(m,'preview');await m.locator('#pick0').waitFor();assert.equal(await m.locator('#pick0').inputValue(),'-1');
assert.match(await m.locator('#modal').innerText(),/동일 기록 1건/);
await m.locator('#pick0').selectOption('0');await click(m,'commit');await m.locator('#modal').waitFor({state:'hidden'});
assert.equal(await m.locator('#grid .cell.late').count(),[dt].filter(x=>x.startsWith(dt.slice(0,7))).length);
await m.locator('.month-grid [data-date="'+dt+'"]').click();await m.locator('#memo').fill('개인 메모');await click(m,'saveEdit');await m.locator('#modal').waitFor({state:'hidden'});
await click(m,'pair');await click(m,'pairNow');const pin=await m.locator('.pin').innerText();await click(m,'close');
const s=await page('');await click(s,'connect');await s.locator('#pairCode').fill(pin);await click(s,'verifyPair');
await s.locator('#modal').waitFor({state:'hidden'});await s.waitForFunction(()=>document.getElementById('connection').textContent.includes('동기화'));
await shot(s,'student');await click(s,'toggleCal');
assert.equal(await s.locator('.cell.late').count(),dt.slice(0,7)===A.day().slice(0,7)?1:0);
await click(s,'toggleCal');
online=false;await click(s,'check');
await s.waitForFunction(()=>document.querySelector('#notice').textContent.includes('연결'));
assert.ok(await s.locator('[data-action="check"]').isDisabled());
online=true;await click(s,'refresh');
await s.waitForFunction(()=>document.getElementById('connection').textContent.includes('동기화'));
await click(t,'refresh');await t.waitForFunction(()=>document.querySelector('#todayState').textContent.match(/정상|지각/));
assert.ok(!(await t.locator('body').innerText()).includes('개인 메모'));
await click(t,'toggleCal');await shot(t,'teacher');
await click(m,'refresh');await m.waitForFunction(()=>document.querySelector('#todayState').textContent.match(/정상|지각/));
await m.locator('summary').click();await shot(m,'manager');
for(const p of [s,m,t]){
 for (const width of [320,375,430,768,820,1024,1280]){
  await p.setViewportSize({width,height:width<600?800:720});
  const drift=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  if(drift>1)throw Error(p.url().split('#')[0]+' overflow '+width+':'+drift);
  if(width===375&&p===t)await shot(t,'phone');
  if(width===820&&p===s)await shot(s,'tablet');
 }
}
await click(m,'share');await click(m,'disable');await m.getByText('현재 조회가 중지되어 있습니다.').waitFor();await click(t,'refresh');await t.getByText(/사용이 중지/).waitFor();
assert.deepEqual(errors,[]);console.log('PASS login, bare URL, teacher, past records, local + CSV collisions, notes, device pairing, offline retry, refresh, revocation, 7 viewport sizes')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
