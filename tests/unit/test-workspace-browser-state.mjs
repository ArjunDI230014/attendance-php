import {projectRoot} from '../helpers/paths.mjs';
process.chdir(projectRoot);
import assert from 'node:assert/strict';
const saved=new Map(),tab=new Map();let elements,pageListeners;
class Element{
 constructor(id){this.id=id;this.value='';this.innerHTML='';this.textContent='';this.options=[];this.dataset={};this.attributes={};this.listeners={};this.classList={toggle(){}};}
 addEventListener(type,fn){this.listeners[type]=fn;}dispatchEvent(event){this.listeners[event.type]?.(event);}add(option){this.options.push(option);}prepend(){}setAttribute(name,value){this.attributes[name]=value;}close(){}showModal(){}
}
globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
// Each tab starts without remembered filters unless a test navigates between pages.
Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:k=>tab.get(k)??null,setItem:(k,v)=>tab.set(k,v)}});
globalThis.Option=class{constructor(text,value){this.text=text;this.value=value;}};
globalThis.location={href:'http://localhost/attendance_php/people.php',hash:'',assign(url){this.last=url;},replace(url){this.last=url;}};
async function open(workspace,account='',canEdit=true,page='people',workbook=null,shrinkageReport=null,keepTab=false){
 if(!keepTab)tab.clear();
 elements=new Map();pageListeners={};globalThis.document={getElementById(id){if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);},createElement:id=>new Element(id),querySelectorAll:()=>[],addEventListener(type,fn){pageListeners[type]=fn;},body:{dataset:{}}};
 globalThis.window={SFSN_WORKSPACE:workspace,SFSN_PAGE:page,SFSN_ACCOUNT_SCOPE:account,SFSN_CAN_EDIT:canEdit,SFSN_WORKBOOK:workbook,SFSN_SHRINKAGE_REPORT:shrinkageReport,addEventListener(){},scrollTo(){}};
 const el=id=>document.getElementById(id);el('basis').value='work';el('productive').value='100';for(const id of ['month','team','lead','status'])el(id).options=[new Option('All','')];
 const {initializeDashboard}=await import(`../../app/public/assets/js/dashboard/app.mjs?workspace=${workspace}&run=${Math.random()}`);initializeDashboard();
 return el;
}
const foodSettings='sfsn:/attendance_php/:food:sfsn-settings-v1';
saved.set(foodSettings,JSON.stringify({threshold:8,target:17}));
let el=await open('food');
el('settings').onclick();
assert.equal(el('shrink-target').value,17,'Keep the target from previously saved settings');
el('shrink-target').value='20';
el('settings-form').onsubmit({preventDefault(){}});
assert.deepEqual(JSON.parse(saved.get(foodSettings)),{target:20});
el=await open('marketplace');
el('settings').onclick();
assert.equal(el('shrink-target').value,15);
el=await open('food');
el('settings').onclick();
assert.equal(el('shrink-target').value,20);
el=await open('food','another-editor');
el('settings').onclick();
assert.equal(el('shrink-target').value,15);
el=await open('food','viewer',false);
el('shrink-target').value='25';
el('settings-form').onsubmit({preventDefault(){}});
assert.equal(saved.has('sfsn:/attendance_php/:account:viewer:food:sfsn-settings-v1'),false);
assert.equal(elements.has('trend-chart'),false,'Staff view should not render overview charts');
el=await open('food','',true,'overview');
assert.equal(elements.has('trend-chart'),true);
assert.equal(elements.has('staff-table'),false,'Overview should not render the hidden staff register');
assert.equal(el('trend-all').disabled,true);
const sample={
 source:'Trend fixture',sheet:'Attendance',headers:['Date','Name','Scheduled Work Count','Actual Work Count','Actual Off Count','Actual Planned Count','Actual Unplanned Count','Actual','Designation'],
 rows:[
  ['2026-01-10','Agent',1,0,0,1,0,'AL','Chat'],
  ['2026-02-12','Agent',1,0,0,0,1,'MC','Chat'],
  ['2026-03-14','Agent',1,1,0,0,0,'Worked','RTM'],
 ],
};
el=await open('food','',true,'overview',sample);
const chart=()=>el('trend-chart').innerHTML;
const clickMonth=month=>pageListeners.click({target:{closest:()=>({dataset:{month},hasAttribute:()=>false})}});
const monthCount=()=>[...chart().matchAll(/data-month="/g)].length;
assert.equal(monthCount(),3);
assert.doesNotMatch(chart(),/is-muted|aria-pressed="true"/);
assert.equal(el('trend-all').attributes['aria-pressed'],'true');
clickMonth('2026-02');
assert.equal(monthCount(),3);
assert.match(chart(),/class="clickable trend-month is-selected"[^>]*data-month="2026-02" aria-pressed="true"/);
assert.match(chart(),/class="clickable trend-month is-muted"[^>]*data-month="2026-01" aria-pressed="false"/);
assert.equal(el('start').value,'2026-02-01');
assert.equal(el('end').value,'2026-02-28');
assert.equal(el('trend-all').attributes['aria-pressed'],'false');
el('team').value='Chat';
el('team').dispatchEvent(new Event('change'));
assert.equal(monthCount(),3,'A month with no matching team records should stay clickable');
clickMonth('2026-03');
assert.equal(el('month').value,'2026-03');
assert.match(chart(),/class="clickable trend-month is-selected"[^>]*data-month="2026-03" aria-pressed="true"/);
assert.match(chart(),/Mar 26: No records for the current filters/);
assert.match(chart(),/class="clickable trend-month is-muted"[^>]*data-month="2026-02" aria-pressed="false"/);
el('trend-all').onclick();
assert.equal(el('month').value,'');
assert.equal(el('start').value,'2026-01-10');
assert.equal(el('end').value,'2026-03-14');
assert.equal(el('team').value,'Chat');
assert.equal(el('trend-all').attributes['aria-pressed'],'true');
assert.equal(monthCount(),2);
assert.doesNotMatch(chart(),/is-muted|aria-pressed="true"/);
el('reset').onclick();
assert.equal(monthCount(),3);
assert.doesNotMatch(chart(),/is-muted|aria-pressed="true"/);

const categoryFixture={
 ...sample,
 rows:[
  ['2026-01-10','Planned Agent',1,0.5,0,0.5,0,'AMAL','Chat'],
  ['2026-02-12','Unplanned Agent',1,0.5,0,0,0.5,'PMMC','Chat'],
  ['2026-03-14','Worked Agent',1,1,0,0,0,'Late','RTM'],
  ['2026-03-15','Off Agent',0,0,1,0,0,'Off','RTM'],
 ],
};
function selectCategory(value){
 el('attendance-category').value=value;
 el('attendance-category').dispatchEvent(new Event('change'));
}

el=await open('food','',true,'overview',categoryFixture);
selectCategory('planned');
assert.equal(el('trend-title').textContent,'Planned leave by month');
assert.equal(el('trend-target').hidden,true);
assert.equal(monthCount(),3);
assert.match(chart(),/Jan 26: 0\.5 day equivalents\./);
assert.match(chart(),/Feb 26: No records for the current filters/);
clickMonth('2026-02');
assert.match(el('scope').textContent,/0 staff · 0 measured staff-days/);
el('trend-all').onclick();
assert.equal(el('attendance-category').value,'planned');
assert.match(el('scope').textContent,/1 staff · 1 measured staff-days/);
selectCategory('unplanned');
assert.match(chart(),/Feb 26: 0\.5 day equivalents\./);
selectCategory('late');
assert.match(chart(),/Mar 26: 1 late logs\./);
el('reset').onclick();
assert.equal(el('attendance-category').value,'');
assert.equal(el('trend-target').hidden,false);

el=await open('food','',true,'people',categoryFixture);
assert.deepEqual(el('attendance-category').options.map(option=>option.value),['leave','planned','unplanned','worked','off','late']);
const table=()=>el('staff-table').innerHTML;
selectCategory('leave');
assert.match(table(),/Planned Agent/);
assert.match(table(),/Unplanned Agent/);
assert.doesNotMatch(table(),/Worked Agent|Off Agent/);
selectCategory('off');
assert.match(table(),/Off Agent/);
assert.doesNotMatch(table(),/Planned Agent|Unplanned Agent|Worked Agent/);
selectCategory('worked');
assert.match(table(),/Planned Agent/,'Keep mixed work and leave days that include work');
assert.match(table(),/Worked Agent/);
assert.doesNotMatch(table(),/Off Agent/);
// Overview and Staff attendance share filters within one browser tab.
el=await open('food','',true,'overview',sample);
assert.equal(el('reset').disabled,true);
clickMonth('2026-02');
el('team').value='Chat';
el('team').dispatchEvent(new Event('change'));
assert.match(el('active-filters').innerHTML,/data-clear="month"[\s\S]*Feb 26[\s\S]*data-clear="team"[\s\S]*Chat/);
assert.match(el('kpis').innerHTML,/100\.00 pts vs Jan 26/);
assert.match(el('team-chart').innerHTML,/data-team="Chat" aria-pressed="true"/);
el=await open('food','',true,'people',sample,null,true);
assert.equal(el('team').value,'Chat');
assert.equal(el('month').value,'2026-02');
assert.equal(el('end').value,'2026-02-28');
assert.match(el('scope').textContent,/1 staff · 1 measured staff-days · 1 Feb 2026 to 28 Feb 2026/);
el=await open('food','another-editor',true,'people',sample,null,true);
assert.equal(el('team').value,'','Filters must not carry over to another account');
el=await open('marketplace','',true,'people',sample,null,true);
assert.equal(el('team').value,'','Filters must not carry over to another workspace');
el=await open('food','',true,'people',{...sample,source:'Replacement'},null,true);
assert.equal(el('team').value,'','A different workbook starts without filters');
assert.equal(el('end').value,'2026-03-14');
// Quick ranges count back from the latest recorded date.
el=await open('food','',true,'overview',sample);
pageListeners.click({target:{closest:()=>({dataset:{range:'30'},hasAttribute:()=>false})}});
assert.equal(el('start').value,'2026-02-13');
assert.equal(el('end').value,'2026-03-14');
assert.equal(el('range-30').attributes['aria-pressed'],'true');
assert.equal(el('range-7').attributes['aria-pressed'],'false');

// Daily Scheduled (worked), Planned and Unplanned counts from the Dec 1–15 comparison.
const decemberCounts=[
 [13,0,0], [15,0,0], [16,0,0], [14,0,2], [11,1,2],
 [14,2,1], [19,2,0], [15.5,1.5,1], [14.5,1,2.5], [14,2,1],
 [14,3,2], [14,2,2], [15,0,0], [12,1,4], [13,3,2],
];
const december={...sample,rows:decemberCounts.flatMap(([worked,planned,unplanned],index)=>{
 const date=`2026-12-${String(index+1).padStart(2,'0')}`;
 const rows=[];
 for(let i=0;i<Math.floor(worked);i++)rows.push([date,`Worked ${i}`,1,1,0,0,0,'Worked','Chat']);
 for(let i=0;i<Math.floor(planned);i++)rows.push([date,`Planned ${i}`,0,0,0,1,0,'AL','Chat']);
 for(let i=0;i<Math.floor(unplanned);i++)rows.push([date,`Unplanned ${i}`,1,0,0,0,1,'MC','Chat']);
 if(planned%1)rows.push([date,'Half planned',0.5,0.5,0,0.5,0,'AMAL','Chat']);
 if(unplanned%1)rows.push([date,'Half unplanned',1,0.5,0,0,0.5,'PMMC','Chat']);
 return rows;
})};
december.rows.push(['2026-12-16','Off Agent',0,0,1,0,0,'Off','Chat']);
el=await open('food','december-editor',true,'overview',december);
const kpis=()=>el('kpis').innerHTML;
assert.match(kpis(),/Total shrinkage<span>↗<\/span><\/div><div class="kpi-value ">14\.52%/);
assert.match(kpis(),/Planned leave<span>↗<\/span><\/div><div class="kpi-value ">6\.90%/);
assert.match(kpis(),/Unplanned absence<span>↗<\/span><\/div><div class="kpi-value ">7\.62%/);
assert.match(chart(),/Dec 26: 14\.52% total/);
el('basis').value='calendar';
el('basis').dispatchEvent(new Event('change'));
assert.match(kpis(),/Total shrinkage<span>↗<\/span><\/div><div class="kpi-value warn">15\.02%/);

const otherFixture={
 ...sample,
 headers:[...sample.headers,'Actual Other Count'],
 rows:[
  ['2026-12-01','Planned Agent',0,0,0,1,0,'AL','Chat',0],
  ['2026-12-01','Other Agent',0,0,0,0,0,'Other','Chat',1],
 ],
};
el=await open('food','',true,'overview',otherFixture);
assert.match(kpis(),/Total shrinkage<span>↗<\/span><\/div><div class="kpi-value warn">50\.00%/,'Include recorded Others in the denominator');

const scheduleFixture={
 ...sample,
 headers:[...sample.headers,'Scheduled','Reporting Ref','Agent Status'],
 rows:[
  ['2026-12-15','Worked',null,null,null,null,null,'15:00:00','Chat','15:00:00',1,'Active'],
  ['2026-12-15','Worked',1,null,null,null,null,'','Chat','15:00:00','-','Active'],
  ['2026-12-15','Unplanned',null,0,0,0,1,'MC','Chat','15:00:00','UNPLANNED','Active'],
  ['2026-12-15','Planned',null,null,0,null,null,'BL','Chat','BL','PLANNED','Active'],
  ['2026-12-15','Pending',null,null,null,null,null,'','Chat','15:00:00','-','Active'],
  ['2026-12-15','Resigned',1,null,null,null,null,'','Chat','13:00:00','-','Resigned'],
  ['2026-12-16','Future shift',1,null,null,null,null,'','Chat','13:00:00','-','Active'],
 ],
};
el=await open('food','',true,'overview',scheduleFixture);
el('status').value='Active';
el('status').dispatchEvent(new Event('change'));
assert.match(el('scope').textContent,/3 staff · 3 measured staff-days/);
assert.match(kpis(),/Attendance<span>↗<\/span><\/div><div class="kpi-value good">50\.0%/);
assert.match(kpis(),/Total shrinkage<span>↗<\/span><\/div><div class="kpi-value warn">50\.00%/);
assert.match(chart(),/Dec 26: 50\.00% total/);
assert.match(el('metric-note').innerHTML,/Pending shifts contribute 1 scheduled day to shrinkage/);
el('basis').value='calendar';
el('basis').dispatchEvent(new Event('change'));
assert.match(kpis(),/Total shrinkage<span>↗<\/span><\/div><div class="kpi-value warn">66\.67%/);
assert.doesNotMatch(el('metric-note').innerHTML,/Pending shifts contribute/);

const reportFixture={
 ...december,
 headers:[...december.headers,'Agent Status'],
 rows:december.rows.filter(row=>row[0]<='2026-12-15').map(row=>{
  if(row[0]==='2026-12-13'&&row[1]==='Worked 0')return [row[0],row[1],1,0,0,0,1,'MC','Chat','Active'];
  return [...row,'Active'];
 }),
};
const scheduleReport={
 source:'December schedule / IH IR Shrinkage',
 team:'Chat',
 days:decemberCounts.map(([scheduled,planned,unplanned],i)=>({
  date:`2026-12-${String(i+1).padStart(2,'0')}`,scheduled,planned,unplanned,other:0,
 })),
};
el=await open('food','',true,'overview',reportFixture,scheduleReport);
el('team').value='Chat';
el('team').dispatchEvent(new Event('change'));
clickMonth('2026-12');
assert.match(kpis(),/Total shrinkage<span>↗<\/span><\/div><div class="kpi-value ">14\.52%/);
assert.match(kpis(),/213 worked \/ 233\.5 expected/,'Attendance uses the detailed workbook');
assert.match(kpis(),/Schedule report · Target/);
assert.match(chart(),/Dec 26: 14\.52% total/);
el('status').value='Active';
el('status').dispatchEvent(new Event('change'));
assert.match(kpis(),/Total shrinkage<span>↗<\/span><\/div><div class="kpi-value ">14\.96%/,'Use detailed data for a status subset');
assert.doesNotMatch(kpis(),/Schedule report/);
console.log('PASS: shrinkage targets stay separate across workspaces and accounts, and Viewers cannot edit them.');
console.log('PASS: months remain selectable and All restores the workbook date range while keeping other filters.');
console.log('PASS: attendance categories filter the register and chart, preserve partial days, and clear with Reset filters.');
console.log('PASS: filters persist between pages in a tab, stay within the account, workspace and workbook, and quick ranges follow the latest record.');
console.log('PASS: work-opportunity shrinkage averages the daily rates for the Dec 1–15 comparison and includes recorded Others.');
console.log('PASS: shrinkage recovers confirmed count categories and includes pending shifts without inflating attendance.');
console.log('PASS: the published schedule supplies shrinkage for its report scope while attendance and status subsets use detail records.');
