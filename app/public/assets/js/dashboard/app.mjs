import {agg,group,staff,filter,normalize,attendanceCategories,withScheduledShifts,reportedShrinkageRows} from './model.mjs';
import {openAgentDetails,agentLeaveExport} from './agent-details.mjs';
export function initializeDashboard(state = window) {
const lifetime=new AbortController();
const listen=(target,type,handler)=>target.addEventListener(type,handler,{signal:lifetime.signal});
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n==null?'n.a.':Number(n).toLocaleString('en-MY',{maximumFractionDigits:1}),pct=(n,digits=1)=>n==null?'n.a.':n.toFixed(digits)+'%',monthLabel=s=>new Date(s+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'2-digit',timeZone:'UTC'});
const dayNames=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const workspace=state.SFSN_WORKSPACE;
if(!['marketplace','food'].includes(workspace))throw Error('Choose Marketplace or Food from the main page.');
const canEdit=state.SFSN_CAN_EDIT!==false;
const shrinkageReport=state.SFSN_SHRINKAGE_REPORT;
const accountScope=state.SFSN_ACCOUNT_SCOPE ? 'account:'+state.SFSN_ACCOUNT_SCOPE+':' : '';
const workspaceUrl=path=>path+(path.includes('?')?'&':'?')+'workspace='+workspace;
const initialPage=state.SFSN_PAGE==='people'||(!state.SFSN_PAGE&&location.hash==='#people')?'people':'overview';
const storagePrefix='sfsn:'+new URL('.',location.href).pathname+':'+accountScope+workspace+':';
const storage={get(k,f){try{return JSON.parse(localStorage.getItem(storagePrefix+k))??f;}catch{return f;}},set(k,v){try{localStorage.setItem(storagePrefix+k,JSON.stringify(v));return true;}catch{return false;}}};
const emptyWorkbook=()=>({source:'No workbook selected',sheet:'',rows:[],issues:[],scheduled:[],sourceCount:0,first:null,last:null});
let data=emptyWorkbook(),settings=storage.get('sfsn-settings-v1',{target:15}),page=initialPage,sort={k:'u',dir:-1},filtered=[],people=[];
let workbookMonths=[];
const emptyState=document.createElement('section');
emptyState.id='dashboard-empty';
emptyState.className='panel dashboard-empty';
const emptyNote=canEdit
    ? 'Upload an attendance workbook in Excel files, then choose “Use in dashboard” to see your attendance data.'
    : 'Attendance appears here when an Editor or Admin selects a workbook.';
emptyState.innerHTML='<h2>No workbook loaded yet</h2><p>'+emptyNote+'</p><a class="button primary" href="'+workspaceUrl('files.php')+'">Open Excel files</a>';
$('overview').prepend(emptyState);
if(!Number.isFinite(settings.target)||settings.target<=0||settings.target>100)settings={target:15};
function message(s){$('message').textContent=s;}
function basis(){return $('basis').value;}
function filters(){return {start:$('start').value,end:$('end').value,team:$('team').value,lead:$('lead').value,status:$('status').value,category:$('attendance-category').value};}
function showPage(p){
 if(!['overview','people','files'].includes(p))p='overview';
 const routes={overview:'overview.php',people:'people.php',files:'files.php'};
 if(p==='files'||(state.SFSN_PAGE&&p!==state.SFSN_PAGE)){if(globalThis.SummitNextLoading?.navigate)void globalThis.SummitNextLoading.navigate(workspaceUrl(routes[p]));else location.assign(workspaceUrl(routes[p]));return;}
 const changed=page!==p;
 page=p;document.body.dataset.page=p;document.querySelectorAll('.page').forEach(e=>e.hidden=e.id!==p);
 document.querySelectorAll('nav button').forEach(e=>e.classList.toggle('active',e.dataset.page===p));
 const titles={overview:['Attendance overview','Attendance, leave and shrinkage by period and team.'],people:['Staff attendance','Attendance and leave records for the selected period.']};
 $('page-title').textContent=titles[p][0];$('page-subtitle').textContent=titles[p][1];if(!state.SFSN_PAGE)location.hash=p;message('');
 if(changed)render();
}
function populate(){
 workbookMonths=[...new Set(data.rows.map(row=>row.d.slice(0,7)))].sort();
 for(const [id,values] of [['month',workbookMonths],['team',[...new Set(data.rows.map(r=>r.team))].sort()],['lead',[...new Set(data.rows.map(r=>r.lead))].sort()],['status',[...new Set(data.rows.map(r=>r.status))].sort()]]){const e=$(id);e.options.length=1;for(const v of values)e.add(new Option(id==='month'?monthLabel(v):v,v));}
 const categorySelect=$('attendance-category');
 for(const [value,category] of Object.entries(attendanceCategories))categorySelect.add(new Option(category.label,value));
 document.body.dataset.workbook=data.rows.length?'loaded':'empty';emptyState.hidden=!!data.rows.length;$('export').disabled=!data.rows.length;
 $('start').value=data.first||'';$('end').value=data.last||'';$('source-label').textContent=data.sheet?data.source+' / '+data.sheet:data.source;
 const latest=data.last,partial=latest&&+latest.slice(-2)<new Date(Date.UTC(+latest.slice(0,4),+latest.slice(5,7),0)).getUTCDate();$('coverage').textContent=latest?'Recorded through '+latest+(partial?' · Latest month is partial':''):'No usable records';
}
function kpi(label,value,meta='',cls=''){return `<article class="kpi"><div class="kpi-label">${label}<span>↗</span></div><div class="kpi-value ${cls}">${value}</div>${meta ? `<div class="kpi-meta">${meta}</div>` : ''}</article>`;}
function svgTrend(items, selectedMonth, category) {
    if (!items.length) return '<div class="empty">No usable records for this selection.</div>';

    const width=650, height=210, left=37, right=12, top=20, bottom=31;
    const plot=height-top-bottom, step=(width-left-right)/items.length, barWidth=Math.min(34,step*.5);
    const amount=item=>category ? category.amount(item)||0 : item.shrink||0;
    const unit=category?.unit??'day equivalents';
    const primaryColor=category===attendanceCategories.unplanned ? '#ce806f' : '#e7b66c';
    const max=category ? Math.max(1,...items.map(amount))*1.2 : Math.max(settings.target*1.2,5,...items.map(amount))*1.12;
    const y=value=>height-bottom-value/max*plot;
    let content='';
    for (let index=0;index<4;index++) {
        const value=max*index/3;
        content+=`<line x1="${left}" x2="${width-right}" y1="${y(value)}" y2="${y(value)}" stroke="#edf0e9"/><text x="${left-7}" y="${y(value)+3}" text-anchor="end">${category ? fmt(value) : value.toFixed(0)+'%'}</text>`;
    }
    if(!category)content+=`<line x1="${left}" x2="${width-right}" y1="${y(settings.target)}" y2="${y(settings.target)}" stroke="#bdc8b9" stroke-dasharray="4 4"/>`;
    for (const [index,item] of items.entries()) {
        const pressed=item.k===selectedMonth;
        const tone=pressed ? ' is-selected' : selectedMonth ? ' is-muted' : '';
        const x=left+index*step+step/2;
        const planned=(category ? amount(item) : item.pp||0)/max*plot;
        const unplanned=(category ? 0 : item.up||0)/max*plot;
        const label=monthLabel(item.k);
        const valueLabel=category ? fmt(amount(item)) : pct(item.shrink,2);
        const details=item.count
            ? category ? `${valueLabel} ${unit}.` : `${valueLabel} total; planned ${fmt(item.p)} days; unplanned ${fmt(item.u)} days; base ${fmt(item.base)}.`
            : 'No records for the current filters.';
        content+=`<g class="clickable trend-month${tone}" role="button" tabindex="0" data-month="${item.k}" aria-pressed="${pressed}" aria-label="Filter to ${label}">
            <title>${label}: ${details}</title>
            <rect class="trend-hit" x="${x-step/2}" y="1" width="${step}" height="${height-2}" rx="4" fill="transparent"/>
            <rect class="trend-planned" x="${x-barWidth/2}" y="${height-bottom-planned}" width="${barWidth}" height="${planned}" rx="2" fill="${primaryColor}"/>
            <rect class="trend-unplanned" x="${x-barWidth/2}" y="${height-bottom-planned-unplanned}" width="${barWidth}" height="${unplanned}" rx="2" fill="#ce806f"/>
            <text class="value" x="${x}" y="${height-bottom-planned-unplanned-7}" text-anchor="middle">${valueLabel}</text>
            <text class="trend-month-label" x="${x}" y="${height-8}" text-anchor="middle">${label.slice(0,3)}</text>
        </g>`;
    }
    const chartLabel=category ? `${category.label} by month in ${unit}` : 'Monthly planned and unplanned shrinkage';
    return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="group" aria-label="${chartLabel}">${content}</svg>`;
}

function monthlyTrend(currentFilters, rateBasis, selectedMonth, shrinkageRows, reportRows) {
    if (!selectedMonth && !currentFilters.category) {
        return group(shrinkageRows,row=>row.d.slice(0,7),rateBasis).sort((a,b)=>a.k.localeCompare(b.k));
    }
    // Keep month navigation available even when the category has no matching records in a month.
    const allDates={...currentFilters,start:'',end:''};
    const comparison=selectedMonth ? withScheduledShifts(filter(data.rows,allDates),data.scheduled,allDates,rateBasis) : shrinkageRows;
    const byMonth=new Map(group(comparison,row=>row.d.slice(0,7),rateBasis).map(item=>[item.k,item]));
    if(selectedMonth&&reportRows)byMonth.set(selectedMonth,{k:selectedMonth,...agg(reportRows,rateBasis)});
    const start=currentFilters.start.slice(0,7),end=currentFilters.end.slice(0,7);
    const months=selectedMonth ? workbookMonths : workbookMonths.filter(month=>(!start||month>=start)&&(!end||month<=end));
    return months.map(k=>byMonth.get(k)??{k});
}
function weekdayChart(items){if(!items.length)return '<div class="empty">No usable records.</div>';const W=450,H=200,L=25,B=30,T=25,mx=Math.max(5,...items.map(a=>a.up||0))*1.2,ph=H-B-T;let out='';for(let i=0;i<3;i++){const v=mx*i/2,y=H-B-v/mx*ph;out+=`<line x1="${L}" x2="${W-10}" y1="${y}" y2="${y}" stroke="#edf0e9"/><text x="${L-4}" y="${y+3}" text-anchor="end">${v.toFixed(0)}%</text>`;}dayNames.forEach((d,i)=>{const a=items.find(a=>a.k===d),x=L+30+i*57,v=a?.up||0,y=H-B-v/mx*ph;out+=`<g><title>${d}: ${a?pct(a.up)+'; '+fmt(a.u)+' unplanned days; base '+fmt(a.base):'No recorded work opportunities'}</title><rect x="${x-13}" y="${y}" width="26" height="${v/mx*ph}" rx="3" fill="${v===Math.max(...items.map(a=>a.up||0))?'#d3a258':'#a2b5a4'}"/><text class="value" x="${x}" y="${y-8}" text-anchor="middle">${a?pct(a.up):'n.a.'}</text><text x="${x}" y="${H-9}" text-anchor="middle">${d}</text></g>`;});return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Unplanned absence rate by weekday">${out}</svg>`;}
function staffTable(list){
    if(!list.length)return '<div class="empty">No staff match this selection.</div>';
    const columns=[
        ['name','Staff member'],['team','Team'],['lead','Reporting lead'],
        ['work','Work opportunities'],['p','Planned days'],['late','Late logs'],
        ['u','Unplanned days'],['up','Unplanned rate'],['att','Attendance'],['main','Main leave type'],
    ];
    return `<table><thead><tr>${columns.map(([key,label])=>`<th><button class="sort-button" data-sort="${key}">${label} ${sort.k===key?(sort.dir<0?'↓':'↑'):'↕'}</button></th>`).join('')}</tr></thead><tbody>${list.map(person=>`<tr>${columns.map(([key])=>`<td>${key==='name'?`<button class="name-button" data-person="${esc(person.nm)}">${esc(person.name)}</button><small>${esc(person.id||'ID unavailable')}${person.small?' · Small sample':''}</small>`:key==='up'||key==='att'?pct(person[key]):typeof person[key]==='number'?fmt(person[key]):esc(person[key])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function visiblePeople(){
    const search=$('search').value.toLowerCase();
    const list=people.filter(person=>!search||(person.name+' '+person.id).toLowerCase().includes(search));
    return list.sort((a,b)=>{const x=a[sort.k],y=b[sort.k];if(x==null)return 1;if(y==null)return -1;return sort.dir*(typeof x==='number'?x-y:String(x).localeCompare(String(y)));});
}
function renderPeople(){
    const list=visiblePeople();
    $('people-count').textContent=list.length+' staff';
    $('staff-table').innerHTML=staffTable(list);
}
function render(){
 const rateBasis=basis();
 const currentFilters=filters();
 filtered=filter(data.rows,currentFilters);
 people=staff(filtered,rateBasis);
 $('scope').textContent=`${fmt(people.length)} staff · ${fmt(filtered.length)} measured staff-days · ${$('start').value||'start'} to ${$('end').value||'end'}`;
 if($('start').value&&$('end').value&&$('start').value>$('end').value)message('The start date is after the end date. Adjust the date range.');
 if(page==='people'){renderPeople();return;}
 const category=attendanceCategories[currentFilters.category];
 const selectedMonth=$('month').value;
 const fullPeriod=!selectedMonth&&currentFilters.start===(data.first||'')&&currentFilters.end===(data.last||'');
 $('trend-all').setAttribute('aria-pressed',String(fullPeriod));
 $('trend-all').disabled=workbookMonths.length===0;
 const reportRows=reportedShrinkageRows(shrinkageReport,currentFilters,rateBasis);
 const shrinkageRows=reportRows??withScheduledShifts(filtered,data.scheduled,currentFilters,rateBasis);
 const T=agg(shrinkageRows,rateBasis),teams=group(shrinkageRows,r=>r.team,rateBasis).sort((a,b)=>(b.up||0)-(a.up||0)),days=group(shrinkageRows,r=>dayNames[(new Date(r.d+'T00:00:00Z').getUTCDay()+6)%7],rateBasis);
 const actual=reportRows?agg(filtered,rateBasis):T;
 const shrinkageTarget=category?'':`${reportRows?'Schedule report · ':''}Target ≤ ${settings.target}%`;
 $('kpis').innerHTML=kpi('Attendance',pct(actual.att),`${fmt(actual.aw)} worked / ${fmt(actual.aw+actual.u)} expected`,'good')+kpi('Unplanned absence',pct(T.up,2),`${fmt(T.u)} day equivalents`)+kpi('Total shrinkage',pct(T.shrink,2),shrinkageTarget,!category&&T.shrink>settings.target?'warn':'')+kpi('Planned leave',pct(T.pp,2),`${fmt(T.p)} day equivalents`)+kpi('Staff in selection',fmt(actual.staff))+kpi('Late arrivals logged',fmt(actual.late),'Recorded logs; no completeness claim');
 $('target-label').textContent=settings.target+'%';
 $('trend-title').textContent=category ? category.label+' by month' : 'Leave & absence trend';
 $('trend-basis').textContent=category ? 'Monthly '+(category.unit??'day equivalents') : rateBasis==='calendar' ? 'Monthly share of source calendar days' : 'Average daily shrinkage by month';
 $('trend-target').hidden=$('trend-legend').hidden=Boolean(category);
 $('trend-chart').innerHTML=svgTrend(monthlyTrend(currentFilters,rateBasis,selectedMonth,shrinkageRows,reportRows),selectedMonth,category);
 const mx=Math.max(1,...teams.map(a=>a.up||0));$('team-chart').innerHTML=teams.length?teams.map(a=>`<button class="hbar" data-team="${esc(a.k)}"><span>${esc(a.k)}</span><span class="bar-track"><span class="bar-fill" style="display:block;width:${(a.up||0)/mx*100}%"></span></span><span class="bar-value">${pct(a.up)} <small>${fmt(a.u)}d</small></span></button>`).join(''):'<div class="empty">No usable team records.</div>';
 $('weekday-chart').innerHTML=weekdayChart(days);
 const rateNote=rateBasis==='calendar'
     ? `Shrinkage rates use the selected calendar total (worked + planned + unplanned + other + off, ${fmt(T.base)} days).`
     : 'Shrinkage averages the daily rates calculated from scheduled + planned + unplanned + other. Dates with work opportunities count equally.';
 const pendingNote=T.pending?` Pending shifts contribute ${fmt(T.pending)} scheduled ${T.pending===1?'day':'days'} to shrinkage.`:'';
 const reportNote=reportRows?` Shrinkage source is ${esc(shrinkageReport.source)}. Attendance uses the selected attendance workbook.`:'';
 $('metric-note').innerHTML=`${category ? 'Rates use the records that match the attendance category. ' : ''}Attendance = worked ÷ (worked + unplanned). ${rateNote}${pendingNote}${reportNote} The latest month may be partial. <button class="text-button" data-settings data-editor-only>Shrinkage target</button>`;
}
function openPerson(nm){openAgentDetails({data,nm,basis:basis(),selectedFilters:filters(),onExport:(profile,rows)=>{if(!canEdit)return;const records=agentLeaveExport(profile,rows),id=String(profile.summary.id||'agent').replace(/[^a-zA-Z0-9_-]/g,'');download('SFSN-'+id+'-leave-details.csv','\ufeff'+records.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');}});}
function download(name,text,type){const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=workspace+'-'+name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function csvCell(v){let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function openSettings(){if(!canEdit)return;$('shrink-target').value=settings.target;$('settings-dialog').showModal();}
function selectTrendMonth(month){
    $('month').value=month;
    $('month').dispatchEvent(new Event('change'));
}
listen(document,'click',e=>{
 const t=e.target.closest('[data-page],[data-month],[data-team],[data-person],[data-sort],[data-settings]');
 if(!t)return;
 if(t.dataset.page){showPage(t.dataset.page);window.scrollTo({top:0,behavior:'smooth'});}
 if(t.dataset.month){
     const month=t.dataset.month;
     const restoreFocus=document.activeElement===t;
     selectTrendMonth(month);
     if(restoreFocus)$('trend-chart').querySelector(`[data-month="${month}"]`)?.focus({preventScroll:true});
 }
 if(t.dataset.team){$('team').value=t.dataset.team;render();}
 if(t.dataset.person)openPerson(t.dataset.person);
 if(t.dataset.sort){sort={k:t.dataset.sort,dir:sort.k===t.dataset.sort?-sort.dir:1};renderPeople();}
 if(t.hasAttribute('data-settings'))openSettings();
});
listen(document,'keydown',e=>{const t=e.target.closest('[data-month]');if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();t.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
for(const id of ['team','lead','status','attendance-category','start','end','basis'])$(id).addEventListener('change',()=>{message('');if(id==='start'||id==='end')$('month').value='';render();});
 $('month').addEventListener('change',()=>{const mo=$('month').value;$('start').value=mo?mo+'-01':data.first||'';$('end').value=mo?[new Date(Date.UTC(+mo.slice(0,4),+mo.slice(5),0)).toISOString().slice(0,10),data.last].sort()[0]:data.last||'';message('');render();});
 $('trend-all').onclick=()=>selectTrendMonth('');
 $('reset').onclick=()=>{for(const id of ['team','lead','status','attendance-category','search'])$(id).value='';selectTrendMonth('');};
 $('search').oninput=renderPeople;
 $('settings').onclick=openSettings;$('close-settings').onclick=()=>$('settings-dialog').close();$('close-detail').onclick=()=>$('detail').close();$('settings-form').onsubmit=e=>{e.preventDefault();if(!canEdit)return;settings={target:+$('shrink-target').value};storage.set('sfsn-settings-v1',settings);$('settings-dialog').close();render();};
 $('export').onclick=()=>{if(!canEdit)return;const list=visiblePeople(),header=['Staff ID','Name','Team (latest selected row)','Reporting lead (latest selected row)','Status (latest selected row)','Worked days','Off days','Planned days','Unplanned days','Rate base','Unplanned %','Attendance %','Late logs','Period from','Period to','Rate basis'];const records=list.map(a=>[a.id,a.name,a.team,a.lead,a.status,a.aw,a.o,a.p,a.u,a.base,a.up?.toFixed(4),a.att?.toFixed(4),a.late,$('start').value,$('end').value,basis()]);download('SFSN-staff-attendance.csv','\ufeff'+[header,...records].map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');};
function applyWorkbook(raw){const next=normalize(raw);if(!next.rows.length)throw Error('No usable attendance records. Check that actuals and cached numeric count values are present.');next.sourceCount=next.all.length;delete next.all;data=next;}
let startupError=state.SFSN_LOAD_ERROR||'';
if(state.SFSN_WORKBOOK){try{applyWorkbook(state.SFSN_WORKBOOK);}catch(error){startupError='This workbook could not be displayed: '+error.message;}}
populate();
for(const id of ['month','team','lead','status','attendance-category','search'])$(id).value='';
if(location.hash==='#files'){location.replace(workspaceUrl('files.php'));}else{showPage(initialPage);render();}
if(startupError)message(startupError);
listen(window,'hashchange',()=>{const next=location.hash.slice(1);if(next&&next!==page)showPage(next);});

return ()=>lifetime.abort();
}
