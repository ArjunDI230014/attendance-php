import {projectRoot,appRoot} from '../helpers/paths.mjs';
process.chdir(projectRoot);
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import {spawn,spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
const JSZip=createRequire(import.meta.url)('../../app/public/assets/vendor/jszip.min.js');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'attendance-isolation-'));
fs.cpSync(appRoot,root,{recursive:true});
const publicRoot=path.join(root,'public');
fs.mkdirSync(path.join(root,'storage'),{recursive:true});
fs.writeFileSync(path.join(root,'storage','.htaccess'),'Require all denied');
const php=process.env.PHP_BINARY||'php';
const accountFile=path.join(root,'storage','accounts.htpasswd');
const password='fixture-operator-password';
function writeAccount(secret){
 const result=spawnSync(php,['-r','echo password_hash($argv[1], PASSWORD_BCRYPT, ["cost" => 5]);',secret],{encoding:'utf8',windowsHide:true});
 assert.equal(result.status,0,result.stderr);
 fs.writeFileSync(accountFile,['operator','LegacyUser','LEGACYUSER'].map(name=>name+':'+result.stdout).join('\n')+'\n');
}
writeAccount(password);
const sessions=path.join(root,'sessions');
fs.mkdirSync(sessions);
const probe=net.createServer();
await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
let log='',cookie='';
function startServer(){const child=spawn(php,['-d','upload_max_filesize=30M','-d','post_max_size=32M','-d','session.save_path='+sessions,'-S',`127.0.0.1:${port}`,'-t',publicRoot],{windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,ATTENDANCE_AUTH_FILE:accountFile}});child.stderr.on('data',b=>log+=b);return child;}
let server=startServer();
const base=`http://127.0.0.1:${port}/`;
async function request(route, options={}){
 const response=await fetch(base+route,{redirect:'manual',...options,headers:{Cookie:cookie,...options.headers}});
 const set=response.headers.get('set-cookie');if(set)cookie=set.split(';')[0];
 const text=await response.text();return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
const api=(section,action='list',values={})=>request(`file-library.php?workspace=${section}&action=${action}&${new URLSearchParams(values)}`);
const post=(section,token,action,values={})=>request(`file-library.php?workspace=${section}`,{method:'POST',headers:{'X-CSRF-Token':token},body:new URLSearchParams({action,...values})});
const formPost=(section,token,action,id='')=>request(`file-action.php?workspace=${section}`,{method:'POST',body:new URLSearchParams({workspace:section,csrf:token,action,id})});
const authToken=page=>page.text.match(/name="csrf" value="([a-f0-9]{64})"/)?.[1];
const signIn=(csrf,secret=password,next='index.php',username='operator')=>request('login.php',{
 method:'POST',body:new URLSearchParams({csrf,username,password:secret,next}),
});
async function logIn(next='index.php',username='operator',secret=password){
 const page=await request('login.php');
 assert.equal(page.status,200,page.text);
 assert.ok(authToken(page));
 const anonymousCookie=cookie;
 const result=await signIn(authToken(page),secret,next,username);
 assert.equal(result.status,303,result.text);
 assert.equal(result.headers.get('location'),next);
 assert.notEqual(cookie,anonymousCookie,'Signing in must rotate the session ID');
}
async function saveAccount(csrf,values,workspaces=[]){
 const body=new URLSearchParams({csrf,status:'active',...values});
 for(const workspace of workspaces)body.append('workspaces[]',workspace);
 return request('accounts.php',{method:'POST',body});
}
async function fixture(person){
 const zip=new JSZip(),ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 zip.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>');
 zip.file('xl/workbook.xml',`<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Attendance" sheetId="1" r:id="rId1"/></sheets></workbook>`);
 zip.file('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>');
 const rows=[['Date','Name','Scheduled Work Count','Actual Work Count','Actual Off Count','Actual Planned Count','Actual Unplanned Count','Actual (Manual Update)','Reporting Ref'],['2026-11-01',person,1,1,0,0,0,'08:00','Worked']];
 zip.file('xl/worksheets/sheet1.xml',`<worksheet xmlns="${ns}"><sheetData>${rows.map((row,n)=>`<row r="${n+1}">${row.map((v,i)=>`<c r="${String.fromCharCode(65+i)}${n+1}"${typeof v==='number'?'':' t="inlineStr"'}>${typeof v==='number'?`<v>${v}</v>`:`<is><t>${v}</t></is>`}</c>`).join('')}</row>`).join('')}</sheetData></worksheet>`);
 return zip.generateAsync({type:'nodebuffer'});
}
async function upload(section,token,person,mode='save',endpoint='files.php'){
 const body=new FormData();body.set('workspace',section);body.set('csrf',token);body.set('mode',mode);body.set('workbook',new Blob([await fixture(person)]),'same-name.xlsx');
 return request(`${endpoint}?workspace=${section}`,{method:'POST',headers:{Accept:'application/json'},body});
}
try{
 let ready=false;for(let i=0;i<60;i++){try{if((await request('login.php')).status===200){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}assert.ok(ready,log);
 assert.equal((await request('')).headers.get('location'),'login.php');
 assert.equal((await request('accounts.php')).status,303);
 const protectedRoutes=['overview.php','people.php','files.php','archive.php','edit-workbook.php','upload-workbook.php'];
 for(const route of protectedRoutes){
  const target=route+'?workspace=food';
  const denied=await request(target);
  assert.equal(denied.status,303,target);
  assert.equal(new URL(denied.headers.get('location'),base).searchParams.get('next'),target);
 }
 assert.equal((await request('file-action.php',{method:'POST'})).status,303);
 for(const route of ['file-library.php?workspace=food','file-library.php?workspace=food&action=download','upload.php?workspace=food']){
  const denied=await request(route);
  assert.equal(denied.status,401,route);
  assert.equal(denied.json().login,'login.php');
  assert.equal(denied.headers.get('www-authenticate'),null,'The login page should replace the browser prompt');
 }
 const login=await request('login.php');
 assert.match(login.text,/autocomplete="current-password"/);
 assert.equal((await request('assets/css/auth/login.css')).status,200);
 for(const asset of ['css/auth/accounts.css','js/auth/accounts.mjs','js/auth/login.mjs','js/auth/password-toggle.mjs'])assert.equal((await request('assets/'+asset)).status,200,asset);
 assert.equal((await signIn('invalid')).status,403);
 assert.equal((await signIn(authToken(login),'wrong-password')).status,401);
 assert.equal((await signIn(authToken(login),password.toUpperCase())).status,401);
 assert.equal((await signIn(authToken(login),password,'index.php','LeGaCyUsEr')).status,401);
 const preLoginCookie=cookie;
 const redirect=await signIn(authToken(login),password,'https://outside.example/','oPeRaToR');
 assert.equal(redirect.headers.get('location'),'index.php');
 assert.notEqual(cookie,preLoginCookie);
 assert.equal((await request('file-library.php?workspace=food',{headers:{Cookie:preLoginCookie}})).status,401);
 const entry=await request('');
 assert.equal(entry.status,303);
 assert.equal(entry.headers.get('location'),'overview.php?workspace=marketplace');
 const home=await request('workspaces.php');assert.equal(home.status,200);assert.match(home.text,/Choose your workspace/);assert.match(home.text,/overview.php\?workspace=food/);assert.match(home.text,/overview.php\?workspace=marketplace/);
 assert.equal((await request('?workspace=food')).headers.get('location'),'overview.php?workspace=food');
 const dashboardEntry=await request('overview.php?workspace=food');
 assert.equal(dashboardEntry.status,200);
 assert.match(dashboardEntry.text,/href="workspaces.php">Switch workspace/);
 assert.match(dashboardEntry.text,/id="trend-all"/);
 assert.match(dashboardEntry.text,/Attendance category<select id="attendance-category"/);
 assert.doesNotMatch(dashboardEntry.text,/Staff to review|review prompts|MANAGER’S FOCUS|review-filter|Action tracker/i);
 assert.equal((await request('')).headers.get('location'),'overview.php?workspace=food');
 for (const route of ['includes/core/library-store.php','views/dashboard.html','storage/.htaccess','storage/accounts.json']) assert.equal((await request(route)).status,404,route);
 const checkedAssets=new Set();
 for(const route of ['people.php','files.php','archive.php','upload-workbook.php','overview.php']){const r=await request(route);assert.equal(r.status,303,route);assert.equal(r.headers.get('location'),'workspaces.php');}
 for(const route of ['file-library.php','file-library.php?workspace=other','file-library.php?workspace[]=food','file-library.php?workspace=..%2Ffood'])assert.equal((await request(route)).status,400,route);
 const food=(await api('food')).json(),market=(await api('marketplace')).json();assert.deepEqual(food.files,[]);assert.deepEqual(market.files,[]);assert.notEqual(food.token,market.token);
 assert.equal((await post('food',market.token,'archive',{id:'a'.repeat(32)})).status,403);
 const foodUpload=await upload('food',food.token,'Food Agent','open','upload-workbook.php');assert.equal(foodUpload.status,201,foodUpload.text);const fid=foodUpload.json().file.id;assert.equal(foodUpload.json().redirect,'overview.php?workspace=food');
 const marketEmpty=await request('people.php?workspace=marketplace');assert.match(marketEmpty.text,/"SFSN_WORKBOOK":null/);assert.ok(!marketEmpty.text.includes('Food Agent'));
 const marketUpload=await upload('marketplace',market.token,'Marketplace Agent','open');assert.equal(marketUpload.status,201,marketUpload.text);const mid=marketUpload.json().file.id;assert.notEqual(fid,mid);
 for(const [section,own,other,token,person] of [['food',fid,mid,food.token,'Food Agent'],['marketplace',mid,fid,market.token,'Marketplace Agent']]){
  const list=(await api(section)).json();assert.deepEqual(list.files.map(f=>f.id),[own]);
  for(const action of ['download','workbook'])assert.equal((await api(section,action,{id:other})).status,404,`${section} ${action}`);
  for(const action of ['rename','archive','restore','delete','select'])assert.equal((await post(section,token,action,{id:other,name:'no.xlsx'})).status,404,`${section} ${action}`);
  assert.equal((await formPost(section,token,'use',other)).status,404);
  assert.equal((await request(`edit-workbook.php?workspace=${section}&id=${other}`)).status,404);
  const dash=await request(`people.php?workspace=${section}`);assert.equal(dash.status,200);assert.ok(dash.text.includes(person));assert.ok(!dash.text.includes(section==='food'?'Marketplace Agent':'Food Agent'));assert.match(dash.text,new RegExp(`"SFSN_WORKSPACE":"${section}"`));
  assert.equal((dash.text.match(/"SFSN_WORKBOOK":/g)??[]).length,1,'Send the workbook once per dashboard response');
  for(const page of ['files.php','archive.php','overview.php','people.php']){
   const r=await request(`${page}?workspace=${section}`);assert.equal(r.status,200,`${section}/${page}`);
   for(const [,asset] of r.text.matchAll(/(?:href|src)="(assets\/[^"#]+)"/g)){
    if(checkedAssets.has(asset))continue;checkedAssets.add(asset);
    const resource=await request(asset);assert.equal(resource.status,200,asset);
    assert.match(resource.headers.get('content-type'),asset.endsWith('.css')?/text\/css/:/javascript/,asset);
   }
   for(const [,link] of r.text.matchAll(/(?:href|action)="([^"#]+\.php[^"#]*)"/g))if(!['index.php','workspaces.php','logout.php','accounts.php'].includes(link))assert.ok(link.includes(`workspace=${section}`),`${page}: unscoped ${link}`);
  }
  const combined=await request(`files.php?workspace=${section}`);
  assert.match(combined.text,/id="workbook-upload-form"/);assert.match(combined.text,/id="upload-workbook"/);assert.match(combined.text,new RegExp(`action="files.php\\?workspace=${section}"`));
  const nav=combined.text.match(/<nav aria-label="Main navigation">([\s\S]*?)<\/nav>/)[1];assert.ok(!nav.includes('Upload workbook'),'Upload must not have a separate navigation item');
  const oldUpload=await request(`upload-workbook.php?workspace=${section}`);assert.equal(oldUpload.status,303);assert.equal(oldUpload.headers.get('location'),`files.php?workspace=${section}#upload-workbook`);
  const noFile=await request(`files.php?workspace=${section}`,{method:'POST',headers:{Accept:'application/json'},body:new URLSearchParams({workspace:section,csrf:token})});assert.equal(noFile.status,400);assert.match(noFile.json().error,/Choose an .xlsx file/);
  const invalidToken=await request(`files.php?workspace=${section}`,{method:'POST',headers:{Accept:'application/json'},body:new URLSearchParams({workspace:section,csrf:'invalid'})});assert.equal(invalidToken.status,403);
  assert.equal((await api(section,'download',{id:own})).status,200);
 }
 const mismatch=await request('file-action.php?workspace=food',{method:'POST',body:new URLSearchParams({workspace:'marketplace',csrf:market.token,action:'unload'})});assert.equal(mismatch.status,400);
 const parsedCache=path.join(root,'storage','food','parsed-workbook.json');
 assert.ok(fs.existsSync(parsedCache),'Selecting a workbook should warm the parsed cache');
 fs.utimesSync(parsedCache,1000,1000);
 const cachedTime=fs.statSync(parsedCache).mtimeMs;
 assert.equal((await api('food','workbook',{id:fid})).status,200);
 assert.equal(fs.statSync(parsedCache).mtimeMs,cachedTime,'Opening the workbook should reuse its cache');
 fs.writeFileSync(parsedCache,'incomplete cache');
 assert.equal((await api('food','workbook',{id:fid})).status,200,'A corrupt cache should be rebuilt');
 assert.ok(JSON.parse(fs.readFileSync(parsedCache,'utf8')).workbook.rows.length);
 const originalPath=path.join(root,'storage','food',fid+'.xlsx');
 const originalFile=fs.readFileSync(originalPath);
 const originalStat=fs.statSync(originalPath);
 fs.writeFileSync(originalPath,await fixture('Updated Food Agent'));
 fs.utimesSync(originalPath,originalStat.atime,originalStat.mtime);
 assert.ok((await api('food','workbook',{id:fid})).json().workbook.rows[0].includes('Updated Food Agent'),'A changed workbook must invalidate its cache');
 fs.writeFileSync(originalPath,originalFile);
 assert.equal((await post('food',food.token,'rename',{id:fid,name:'food-renamed.xlsx'})).status,200);assert.equal((await api('marketplace')).json().files[0].name,'same-name.xlsx');
 assert.equal((await api('food','workbook',{id:fid})).json().workbook.source,'food-renamed.xlsx');
 assert.equal((await post('food',food.token,'archive',{id:fid})).status,200);assert.equal((await api('food','workbook',{id:fid})).status,409);assert.ok((await request('archive.php?workspace=food')).text.includes('food-renamed.xlsx'));assert.ok(!(await request('archive.php?workspace=marketplace')).text.includes('food-renamed.xlsx'));
 assert.match((await request('people.php?workspace=food')).text,/"SFSN_WORKBOOK":null/);assert.ok((await request('people.php?workspace=marketplace')).text.includes('Marketplace Agent'));
 assert.equal((await post('food',food.token,'restore',{id:fid})).status,200);assert.equal((await formPost('food',food.token,'use',fid)).status,303);
 assert.equal((await formPost('food',food.token,'unload')).status,303);assert.ok((await request('people.php?workspace=marketplace')).text.includes('Marketplace Agent'));
 assert.equal((await post('food',food.token,'delete',{id:fid})).status,409);assert.equal((await post('food',food.token,'archive',{id:fid})).status,200);assert.equal((await post('food',food.token,'delete',{id:fid})).status,200);assert.deepEqual((await api('food')).json().files,[]);assert.equal((await api('marketplace')).json().files.length,1);
 assert.ok(!fs.existsSync(parsedCache),'Deleting a workbook removes the workspace’s derived cache');
 assert.equal((await request('upload.php',{method:'POST'})).status,400);assert.equal((await request('upload.php?workspace=food',{method:'POST'})).status,410);
 assert.ok(fs.existsSync(path.join(root,'storage','marketplace',mid+'.xlsx')));assert.ok(!fs.existsSync(path.join(root,'storage','food',mid+'.xlsx')));
 // A fresh browser session sees the saved selection, including an explicit clear.
 cookie='';
 await logIn('people.php?workspace=marketplace');
 assert.ok((await request('people.php?workspace=marketplace')).text.includes('Marketplace Agent'));
 assert.match((await request('people.php?workspace=food')).text,/"SFSN_WORKBOOK":null/);
 let freshFood=(await api('food')).json();
 const first=await upload('food',freshFood.token,'Persistent Food Agent','open');assert.equal(first.status,201,first.text);const firstId=first.json().file.id;
 const second=await upload('food',freshFood.token,'Replacement Food Agent','save');assert.equal(second.status,201,second.text);const secondId=second.json().file.id;
 assert.equal((await api('food','selection')).json().selected,firstId,'Saving another file must not change selection');
 assert.equal((await formPost('food',freshFood.token,'use',secondId)).status,303);
 assert.equal(JSON.parse(fs.readFileSync(path.join(root,'storage','food','selected-workbook.json'))).id,secondId);
 // Restart PHP and discard the session cookie; the selected workbook must survive both.
 server.kill();await new Promise(r=>server.exitCode!==null?r():server.once('exit',r));server=startServer();cookie='';
 let restarted=false;for(let i=0;i<60;i++){try{if((await request('login.php')).status===200){restarted=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}assert.ok(restarted,log);
 await logIn();
 assert.equal((await api('food','selection')).json().selected,secondId);
 assert.ok((await request('people.php?workspace=food')).text.includes('Replacement Food Agent'));
 assert.ok((await request('people.php?workspace=marketplace')).text.includes('Marketplace Agent'));
 freshFood=(await api('food')).json();assert.equal((await formPost('food',freshFood.token,'unload')).status,303);cookie='';
 await logIn();
 assert.equal((await api('food','selection')).json().selected,null,'Explicit clear must persist');
 assert.equal((await api('marketplace','selection')).json().selected,mid);
 // Upgrade an older session once, then never let that session override an explicit clear.
 fs.writeFileSync(path.join(publicRoot,'seed-legacy-session.php'),`<?php require __DIR__ . '/../includes/core/library-store.php'; attendanceRequireLogin(true); attendanceOpenSession(); $_SESSION['workspaces'][workspaceRequire()]['active_workbook'] = '${firstId}'; session_write_close(); http_response_code(204);`);
 fs.unlinkSync(path.join(root,'storage','food','selected-workbook.json'));
 assert.equal((await request('seed-legacy-session.php?workspace=food')).status,204);
 assert.equal((await api('food','selection')).json().selected,firstId);
 freshFood=(await api('food')).json();assert.equal((await formPost('food',freshFood.token,'unload')).status,303);
 assert.equal((await api('food','selection')).json().selected,null,'Old session must not override a saved clear');
 const adminPage=await request('accounts.php');
 assert.equal(adminPage.status,200);
 assert.match(adminPage.text,/Create account/);
 assert.match(adminPage.text,/<strong>operator<\/strong>/);
 const adminCsrf=authToken(adminPage);
 const adminCookie=cookie;
 const rolePassword='temporary-role-fixture-password';
 const accountState=JSON.parse(fs.readFileSync(path.join(root,'storage','accounts.json'),'utf8'));
 assert.equal(accountState.operator.role,'admin');
 assert.equal((await saveAccount('invalid',{action:'create',username:'food-reader',role:'viewer',password:rolePassword},['food'])).status,403);
 const incomplete=await saveAccount(adminCsrf,{action:'create',username:'food-reader',role:'viewer',password:rolePassword});
 assert.equal(incomplete.status,422);
 assert.match(incomplete.text,/id="account-create"[^>]* open>[\s\S]*Choose at least one workspace\.[\s\S]*name="username" value="food-reader"/,'Keep the form open with its values after an error');
 assert.ok(!incomplete.text.includes(rolePassword),'Never send a submitted password back');
 assert.equal((await saveAccount(adminCsrf,{action:'create',username:'food-reader',role:'viewer',password:rolePassword},['food'])).status,303);
 const sameName=await saveAccount(adminCsrf,{action:'create',username:'food-reader',role:'viewer',password:rolePassword},['food']);
 assert.equal(sameName.status,422);
 assert.match(sameName.text,/This username has been taken\./);
 const duplicate=await saveAccount(adminCsrf,{action:'create',username:'FOOD-Reader',role:'editor',password:rolePassword},['marketplace']);
 assert.equal(duplicate.status,422);
 assert.match(duplicate.text,/name="username" value="FOOD-Reader"[^>]*aria-invalid="true" aria-describedby="username-error"/);
 assert.match(duplicate.text,/id="username-error" role="alert">This username has been taken\./);
 assert.ok(!duplicate.text.includes(rolePassword));
 assert.equal((await saveAccount(adminCsrf,{action:'create',username:'market-editor',role:'editor',password:rolePassword},['marketplace'])).status,303);
 const ownChange=await saveAccount(adminCsrf,{action:'update',username:'operator',role:'viewer',status:'disabled'},['food']);
 assert.equal(ownChange.status,422);
 assert.match(ownChange.text,/id="account-edit"[^>]* open data-own>[\s\S]*Ask another Admin to change your role/);
 assert.match((await request('accounts.php?edit=market-editor')).text,/id="account-edit"[^>]* open>[\s\S]*<p id="edit-username">market-editor<\/p>/);
 assert.doesNotMatch((await request('accounts.php?edit=missing')).text,/<dialog[^>]* open/);
 assert.equal((await saveAccount(adminCsrf,{action:'update',username:'missing',role:'viewer'},['food'])).status,422);
 for(const bad of [{role:['admin']},{username:['x']}]){const body=new URLSearchParams({csrf:adminCsrf,action:'create',password:rolePassword});for(const [k,v] of Object.entries(bad))body.append(k+'[]',v[0]);assert.equal((await request('accounts.php',{method:'POST',body})).status,422);}
 assert.equal((await saveAccount(adminCsrf,{action:'create',username:'second-admin',role:'admin',password:rolePassword})).status,303);

 cookie='';
 await logIn('index.php','LegacyUser');
 assert.equal((await api('marketplace')).status,200);
 assert.equal((await request('accounts.php')).status,403);

 cookie='';
 await logIn('index.php','FoOd-ReAdEr',rolePassword);
 const viewerCookie=cookie;
 assert.equal((await request('')).headers.get('location'),'overview.php?workspace=food');
 const viewerHome=await request('workspaces.php');
 assert.match(viewerHome.text,/overview.php\?workspace=food/);
 assert.doesNotMatch(viewerHome.text,/overview.php\?workspace=marketplace|href="accounts.php"/);
 const viewerDashboard=await request('people.php?workspace=food');
 assert.equal(viewerDashboard.status,200);
 assert.match(viewerDashboard.text,/data-read-only/);
 assert.match(viewerDashboard.text,/"SFSN_CAN_EDIT":false/);
 assert.doesNotMatch((await request('files.php?workspace=food')).text,/id="workbook-upload-form"|id="workbook-dialog-form"/);
 assert.equal((await request('overview.php?workspace=marketplace')).status,403);
 assert.equal((await api('marketplace')).status,403);
 assert.equal((await api('food','download',{id:firstId})).status,403);
 const viewerLibrary=(await api('food')).json();
 assert.equal((await post('food',viewerLibrary.token,'archive',{id:firstId})).status,403);
 assert.equal((await upload('food',viewerLibrary.token,'Viewer Cannot Upload')).status,403);
 assert.equal((await formPost('food',viewerLibrary.token,'unload')).status,403);
 assert.equal((await request('accounts.php')).status,403);
 assert.equal((await saveAccount(authToken(viewerHome),{action:'update',username:'food-reader',role:'admin'})).status,403);

 cookie='';
 await logIn('index.php','market-editor',rolePassword);
 const editorCookie=cookie;
 const editorLibrary=(await api('marketplace')).json();
 assert.equal((await api('food')).status,403);
 assert.equal((await api('marketplace','download',{id:mid})).status,200);
 const editorUpload=await upload('marketplace',editorLibrary.token,'Editor Agent');
 assert.equal(editorUpload.status,201,editorUpload.text);
 const editorId=editorUpload.json().file.id;
 assert.equal((await post('marketplace',editorLibrary.token,'archive',{id:editorId})).status,200);
 assert.equal((await post('marketplace',editorLibrary.token,'delete',{id:editorId})).status,403);
 assert.equal((await request(`edit-workbook.php?workspace=marketplace&action=delete&id=${editorId}`)).status,403);
 assert.doesNotMatch((await request('archive.php?workspace=marketplace')).text,/data-workbook-dialog="delete"/);

 cookie='';
 await logIn('index.php','second-admin',rolePassword);
 assert.equal((await api('food')).status,200);
 assert.equal((await api('marketplace')).status,200);
 assert.equal((await request('accounts.php')).status,200);

 cookie=adminCookie;
 assert.equal((await saveAccount(adminCsrf,{action:'update',username:'food-reader',role:'editor'},['marketplace'])).status,303);
 assert.equal((await saveAccount(adminCsrf,{action:'update',username:'market-editor',role:'editor',status:'disabled'},['marketplace'])).status,303);
 cookie=editorCookie;
 assert.equal((await api('marketplace')).status,401);
 cookie=viewerCookie;
 assert.equal((await api('food')).status,403);
 assert.equal((await request('')).headers.get('location'),'overview.php?workspace=marketplace');
 assert.equal((await api('marketplace','download',{id:mid})).status,200);
 cookie=adminCookie;
 assert.equal((await saveAccount(adminCsrf,{action:'update',username:'food-reader',role:'editor',password:'changed-role-fixture-password'},['marketplace'])).status,303);
 cookie=viewerCookie;
 assert.equal((await api('marketplace')).status,401);

 cookie=adminCookie;
 const signedIn=await request('workspaces.php');
 assert.match(signedIn.text,/Sign out/);
 assert.equal((await request('logout.php')).status,405);
 assert.equal((await request('logout.php',{method:'POST',body:new URLSearchParams({csrf:'invalid'})})).status,403);
 const oldCookie=cookie;
 const logout=await request('logout.php',{method:'POST',body:new URLSearchParams({csrf:authToken(signedIn)})});
 assert.equal(logout.headers.get('location'),'login.php');
 assert.equal((await request('file-library.php?workspace=food',{headers:{Cookie:oldCookie}})).status,401);
 await logIn();
 assert.equal((await api('food')).status,200);
 cookie='';
 const retry=authToken(await request('login.php'));
 for(let i=0;i<10;i++) assert.equal((await signIn(retry,'wrong-password')).status,401);
 const limited=await signIn(retry,password);
 assert.equal(limited.status,429);
 assert.ok(Number(limited.headers.get('retry-after'))>0);
 assert.ok(!/Fatal error|Warning:|Parse error/.test(log),log);
 console.log('PASS: persistent selections across new sessions and PHP restart, workbook replacement, explicit clear, legacy-session migration, separate storage, uploads, navigation, download, rename, archive, restore, delete, CSRF and cross-section requests.');
 console.log('PASS: authentication gates, sign-in, sign-out, session rotation, safe return URLs, password changes and sign-in throttling.');
 console.log('PASS: homepage sign-in redirect, dashboard routing, workspace switcher, and fallback after a workspace assignment changes.');
 console.log('PASS: account creation, admin checks, live role and workspace updates, disabling accounts, read-only access and editor limits.');
 console.log('PASS: case-insensitive usernames, case-sensitive passwords, duplicate account protection, and legacy case conflicts.');
}finally{server.kill();await new Promise(r=>server.exitCode!==null?r():server.once('exit',r));fs.rmSync(root,{recursive:true,force:true});}
