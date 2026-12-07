import {projectRoot} from '../helpers/paths.mjs';
process.chdir(projectRoot);
import assert from 'node:assert/strict';
const saved=new Map();let elements,pageListeners;
class Element{
 constructor(id){this.id=id;this.value='';this.innerHTML='';this.textContent='';this.options=[];this.dataset={};this.attributes={};this.listeners={};this.classList={toggle(){}};}
 addEventListener(type,fn){this.listeners[type]=fn;}dispatchEvent(event){this.listeners[event.type]?.(event);}add(option){this.options.push(option);}prepend(){}setAttribute(name,value){this.attributes[name]=value;}close(){}showModal(){}
}
globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
globalThis.Option=class{constructor(text,value){this.text=text;this.value=value;}};
globalThis.location={href:'http://localhost/attendance_php/people.php',hash:'',assign(url){this.last=url;},replace(url){this.last=url;}};
async function open(workspace,account='',canEdit=true,page='people',workbook=null){
 elements=new Map();pageListeners={};globalThis.document={getElementById(id){if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);},createElement:id=>new Element(id),querySelectorAll:()=>[],addEventListener(type,fn){pageListeners[type]=fn;},body:{dataset:{}}};
 globalThis.window={SFSN_WORKSPACE:workspace,SFSN_PAGE:page,SFSN_ACCOUNT_SCOPE:account,SFSN_CAN_EDIT:canEdit,SFSN_WORKBOOK:workbook,addEventListener(){},scrollTo(){}};
 const el=id=>document.getElementById(id);el('basis').value='work';el('productive').value='100';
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
console.log('PASS: shrinkage targets stay separate across workspaces and accounts, and Viewers cannot edit them.');
console.log('PASS: months remain selectable and All restores the workbook date range while keeping other filters.');
console.log('PASS: attendance categories filter the register and chart, preserve partial days, and clear with Reset filters.');
