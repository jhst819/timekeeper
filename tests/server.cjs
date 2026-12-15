const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict'),path=require('node:path')
module.exports=function makeTestScript(){
 const map={},sent={},sheet=[], owner='owner@example.org', teacher='viewer@example.org';
 const store={getProperty:k=>map[k]??null,setProperty:(k,v)=>{map[k]=v},getProperties:()=>({...map}),setProperties:x=>Object.assign(map,x),deleteProperty:k=>{delete map[k]}};
 const ctx={PropertiesService:{getScriptProperties:()=>store},Session:{getEffectiveUser:()=>({getEmail:()=>owner})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},console:{log(){},warn:console.warn},Utilities:{
 formatDate:(d,z,f)=>{const t=new Date(d.getTime()+32400000).toISOString();return (f==='yyyy-MM-dd'?t.slice(0,10):f==='HH:mm:ss'?t.slice(11,19):t.slice(0,19).replace('T',' '))},getUuid:crypto.randomUUID,base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeDigest:(algo,s)=>crypto.createHash('sha256').update(s).digest(),DigestAlgorithm:{},Charset:{}},
 MailApp:{getRemainingDailyQuota:()=>80,sendEmail:(to,subject,body)=>sent[to]=body.match(/\d{8}/)[0]},Sheets:{Spreadsheets:{
 create:req=>{sheet.push(req.sheets[0].data[0].rowData[0].values.map(v=>v.userEnteredValue.stringValue));return {spreadsheetId:'test'}},get:()=>({sheets:[]}),batchUpdate(){},Values:{get:()=>({values:sheet}),batchUpdate:({data})=>data.forEach(v=>sheet[+v.range.match(/!A(\d+)/)[1]-1]=v.values[0])}}},
 ContentService:{MimeType:{},createTextOutput:v=>({setMimeType:()=>JSON.parse(v)})}}
 vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'../backend/Code.gs'),'utf8'),ctx)
 ctx.setup();ctx.setup();
 function call(v){return ctx.doPost({postData:{contents:JSON.stringify(v)}})}
 function login(role,email){call({role,email,op:'request'}); return call({role,email,code:sent[email],op:'verify'}).token}
 return {map,sent,sheet,owner,teacher,call,login};
}
if(require.main===module){
 const {map,sent,sheet,owner,teacher,call,login}=module.exports()
 assert.equal(sheet.length,1);assert.equal(call({op:'read'}).error,'expired')
 call({op:'request',role:'teacher',email:'other@example.org'});assert.equal(Object.keys(sent).length,0)
 const m=login('manager',owner);assert.equal(m.length,43)
 assert.equal(call({op:'verify',role:'manager',email:owner,code:sent[owner]}).error,'code')
 const cmd=(token,op,extra)=>call({token,op,...extra})
 const viewURL=cmd(m,'read').viewURL
 const t=viewURL.split('view=')[1]
 assert.equal(cmd(t,'read').role,'teacher')
 const pin=cmd(m,'pair').code,s=call({op:'verify',role:'student',code:pin}).token
 assert.equal(call({op:'verify',role:'student',code:pin}).error,'code')
 for(const x of ['teacher','pair','config','edit','remove','import','check','unpair']){
  assert.equal(cmd(t,x,{role:'manager'}).error,'denied')
  if(x!=='check')assert.equal(cmd(s,x,{role:'manager'}).error,'denied')
 }
 const a=cmd(s,'check',{at:Date.now()}),b=cmd(s,'check',{at:Date.now()})
 assert.equal(a.rows.length,1);assert.equal(b.rev,a.rev)
 const row={date:'2025-10-10',time:'08:30:01',status:'late',source:'이전 앱',memo:'=PRIVATE()'}
 const c=cmd(m,'import',{rev:a.rev,rows:[row]});assert.equal(c.rows.length,2)
 assert.equal(cmd(m,'import',{rev:a.rev,rows:[row]}).error,'conflict')
 assert.equal(cmd(m,'import',{rev:c.rev,rows:[row]}).error,'conflict')
 for(const token of [s,t]){const res=cmd(token,'read');assert.deepEqual(Object.keys(res.rows[1]),['date','time','status']);assert.ok(!res.book&&!res.teacher);assert.ok(!JSON.stringify(res).includes('PRIVATE'))}
 assert.equal(cmd(m,'import',{rev:c.rev,rows:[{...row,date:'2025-02-30'}]}).error,'input')
 const d=cmd(m,'remove',{date:a.rows[0].date,rev:c.rev});assert.equal(d.rows.length,1)
 assert.equal(cmd(s,'check',{at:Date.now()}).error,'removed')
 assert.equal(cmd(m,'config',{cutoff:'08:28',mode:'image',rev:d.rev}).cutoff,'08:28')
 cmd(m,'unpair')
 const rotated=cmd(m,'rotate',{viewURL}).viewURL
 assert.notEqual(rotated,viewURL)
 assert.equal(cmd(rotated.split('view=')[1],'read').role,'teacher')
 assert.equal(cmd(m,'disable',{viewURL:rotated}).viewURL,'')
 assert.equal(cmd(rotated.split('view=')[1],'read').error,'expired')
 assert.equal(cmd(t,'read').error,'expired');assert.equal(cmd(s,'read').error,'expired')
 console.log('PASS roles, code use, revocation, repeats, clock, private memo, migration, optimistic lock, stale queue, settings')
}
