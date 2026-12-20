import {agg,group,staff,filter,normalize,attendanceCategories,withScheduledShifts,reportedShrinkageRows} from './model.mjs';
import {openAgentDetails,agentLeaveExport} from './agent-details.mjs';
export function initializeDashboard(state = window) {
const lifetime=new AbortController();
const listen=(target,type,handler)=>target.addEventListener(type,handler,{signal:lifetime.signal});
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n==null?'n.a.':Number(n).toLocaleString('en-MY',{maximumFractionDigits:1}),pct=(n,digits=1)=>n==null?'n.a.':n.toFixed(digits)+'%',monthLabel=s=>new Date(s+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'2-digit',timeZone:'UTC'});
const dayLabel=s=>s?new Date(s+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'';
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
// Filters follow the user between Overview and Staff attendance, and end with the browser tab.
const session={get(k){try{return JSON.parse(sessionStorage.getItem(storagePrefix+k));}catch{return null;}},set(k,v){try{sessionStorage.setItem(storagePrefix+k,JSON.stringify(v));}catch{}}};
const filterIds=['team','lead','status','attendance-category'];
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
function toast(text){
    const element=$('toast');
    element.textContent=text;
    element.getAnimations?.().forEach(animation=>animation.cancel());
    element.animate?.([{opacity:0},{opacity:1,offset:.06},{opacity:1,offset:.9},{opacity:0}],{duration:3600});
}
const workbookSignature=()=>[data.source,data.sheet,data.first,data.last,data.rows.length].join('|');
function saveView(){
    if(!data.rows.length)return;
    const values={};
    for(const id of [...filterIds,'month','start','end','basis','search'])values[id]=$(id).value;
    session.set('view-v1',{workbook:workbookSignature(),values,sort});
}
function restoreView(){
    const view=session.get('view-v1');
    if(!data.rows.length||view?.workbook!==workbookSignature())return;
    const has=(id,value)=>[...$(id).options].some(option=>option.value===value);
    for(const id of [...filterIds,'month','basis'])if(view.values[id]&&has(id,view.values[id]))$(id).value=view.values[id];
    for(const id of ['start','end','search'])$(id).value=view.values[id]??'';
    if(view.sort?.k)sort=view.sort;
}
function latestRange(days){
    const start=new Date(Date.parse(data.last)-(days-1)*864e5).toISOString().slice(0,10);
    return {start:start<data.first?data.first:start,end:data.last};
}
function renderFilterState(){
    const chips=[],add=(id,label,value)=>chips.push(`<button type="button" class="filter-chip" data-clear="${id}" aria-label="Remove filter: ${esc(label)} ${esc(value)}"><span>${esc(label)}</span> ${esc(value)}<i aria-hidden="true">×</i></button>`);
    const month=$('month').value,start=$('start').value,end=$('end').value;
    if(month)add('month','Period',monthLabel(month));
    else if(start!==(data.first||'')||end!==(data.last||''))add('month','Dates',(dayLabel(start)||'Start')+' – '+(dayLabel(end)||'End'));
    for(const [id,label] of [['team','Team'],['lead','Lead'],['status','Status']])if($(id).value)add(id,label,$(id).value);
    const category=attendanceCategories[$('attendance-category').value];
    if(category)add('attendance-category','Category',category.label);
    $('active-filters').innerHTML=chips.join('');
    $('active-filters').hidden=!chips.length;
    $('reset').disabled=!chips.length&&!$('search').value;
    $('filter-toggle-count').textContent=chips.length?String(chips.length):'';
    for(const days of [7,30]){
        const range=data.last?latestRange(days):null;
        $('range-'+days).setAttribute('aria-pressed',String(!!range&&!month&&start===range.start&&end===range.end));
    }
}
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
 const latest=data.last,partial=latest&&+latest.slice(-2)<new Date(Date.UTC(+latest.slice(0,4),+latest.slice(5,7),0)).getUTCDate();$('coverage').textContent=latest?'Recorded through '+dayLabel(latest)+(partial?' · Latest month is partial':''):'No usable records';
}
function kpi(label,value,meta='',cls='',view=null,delta=''){return `<article class="kpi"><div class="kpi-label">${label}<span>↗</span></div><div class="kpi-value ${cls}">${value}</div>${meta ? `<div class="kpi-meta">${meta}</div>` : ''}${delta}${view ? `<button type="button" class="kpi-link" data-staff-sort="${view.k}" data-staff-dir="${view.dir}" aria-label="${label}: view staff sorted by ${view.label}" title="View staff sorted by ${view.label}"></button>` : ''}</article>`;}
function kpiDelta(current,previous,month,better=''){
    if(current==null||previous==null)return '';
    const change=Math.round((current-previous)*100)/100;
    const tone=change===0||!better ? '' : (change>0)===(better==='higher') ? ' good' : ' warn';
    return `<div class="kpi-delta${tone}">${change===0 ? 'No change' : `${change>0?'▲':'▼'} ${Math.abs(change).toFixed(2)} pts`} vs ${monthLabel(month)}</div>`;
}
// Round axis limits so gridlines land on readable values.
function axisTicks(limit,count){
    const rough=limit/count,power=10**Math.floor(Math.log10(rough));
    const step=[1,2,2.5,5,10].find(size=>size*power>=rough)*power;
    const intervals=Math.ceil(limit/step-1e-9);
    return Array.from({length:intervals+1},(_,index)=>+(index*step).toFixed(6));
}
function svgTrend(items, selectedMonth, category) {
    if (!items.length) return '<div class="empty">No usable records for this selection.</div>';

    const width=650, height=210, left=37, right=12, top=20, bottom=31;
    const plot=height-top-bottom, step=(width-left-right)/items.length, barWidth=Math.min(34,step*.5);
    const amount=item=>category ? category.amount(item)||0 : item.shrink||0;
    const unit=category?.unit??'day equivalents';
    const primaryColor=category===attendanceCategories.unplanned ? '#ce806f' : '#e7b66c';
    const ticks=axisTicks(category ? Math.max(1,...items.map(amount))*1.1 : Math.max(settings.target*1.1,5,...items.map(amount))*1.08,4);
    const max=ticks.at(-1);
    const y=value=>height-bottom-value/max*plot;
    let content='';
    for (const value of ticks) {
        content+=`<line x1="${left}" x2="${width-right}" y1="${y(value)}" y2="${y(value)}" stroke="#edf0e9"/><text x="${left-7}" y="${y(value)+3}" text-anchor="end">${fmt(value)}${category ? '' : '%'}</text>`;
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
function teamComparison(currentFilters,rateBasis,shrinkageRows,reportRows){
    const byRate=(a,b)=>(b.up||0)-(a.up||0);
    if(!currentFilters.team)return group(shrinkageRows,row=>row.team,rateBasis).sort(byRate);
    // Keep the other teams visible so a selected team can still be compared.
    const allTeams={...currentFilters,team:''};
    const rows=withScheduledShifts(filter(data.rows,allTeams),data.scheduled,allTeams,rateBasis);
    return group(rows,row=>row.team,rateBasis).map(item=>reportRows&&item.k===currentFilters.team?{k:item.k,...agg(reportRows,rateBasis)}:item).sort(byRate);
}
function previousMonth(currentFilters,rateBasis,selectedMonth,reportRows){
    const month=workbookMonths[workbookMonths.indexOf(selectedMonth)-1];
    if(!selectedMonth||!month||currentFilters.category)return null;
    const end=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10);
    const period={...currentFilters,start:month+'-01',end};
    const rows=filter(data.rows,period);
    if(!rows.length)return null;
    const previousReport=reportedShrinkageRows(shrinkageReport,period,rateBasis);
    // Published schedules and workbook records are different sources, so only compare like with like.
    const comparable=Boolean(previousReport)===Boolean(reportRows);
    return {month,actual:agg(rows,rateBasis),shrinkage:comparable?agg(previousReport??withScheduledShifts(rows,data.scheduled,period,rateBasis),rateBasis):null};
}
function weekdayChart(items){if(!items.length)return '<div class="empty">No usable records.</div>';const W=450,H=200,L=25,B=30,T=25,ticks=axisTicks(Math.max(5,...items.map(a=>a.up||0))*1.08,3),mx=ticks.at(-1),ph=H-B-T;let out='';for(const v of ticks){const y=H-B-v/mx*ph;out+=`<line x1="${L}" x2="${W-10}" y1="${y}" y2="${y}" stroke="#edf0e9"/><text x="${L-4}" y="${y+3}" text-anchor="end">${fmt(v)}%</text>`;}dayNames.forEach((d,i)=>{const a=items.find(a=>a.k===d),x=L+30+i*57,v=a?.up||0,y=H-B-v/mx*ph;out+=`<g><title>${d}: ${a?pct(a.up)+'; '+fmt(a.u)+' unplanned days; base '+fmt(a.base):'No recorded work opportunities'}</title><rect x="${x-13}" y="${y}" width="26" height="${v/mx*ph}" rx="3" fill="${v===Math.max(...items.map(a=>a.up||0))?'#d3a258':'#a2b5a4'}"/><text class="value" x="${x}" y="${y-8}" text-anchor="middle">${a?pct(a.up):'n.a.'}</text><text x="${x}" y="${H-9}" text-anchor="middle">${d}</text></g>`;});return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Unplanned absence rate by weekday">${out}</svg>`;}
const textColumns=new Set(['name','team','lead','main']);
function staffTable(list){
    if(!list.length)return '<div class="empty"><p>No staff match this selection.</p><button type="button" class="button secondary" data-reset>Reset filters and search</button></div>';
    const highest=Math.max(1,...list.map(person=>person.up??0));
    const rateCell=value=>`<span class="rate-cell"><span class="rate-bar" aria-hidden="true"><i style="width:${(value??0)/highest*100}%"></i></span><span class="rate-value">${pct(value)}</span></span>`;
    const columns=[
        ['name','Staff member'],['team','Team'],['lead','Reporting lead'],
        ['work','Work opportunities'],['p','Planned days'],['late','Late logs'],
        ['u','Unplanned days'],['up','Unplanned rate'],['shrink','Shrinkage'],['att','Attendance'],['main','Main leave type'],
    ];
    return `<table><thead><tr>${columns.map(([key,label])=>`<th class="${textColumns.has(key)?'':'num'}" aria-sort="${sort.k===key?(sort.dir<0?'descending':'ascending'):'none'}"><button class="sort-button" data-sort="${key}">${label}&nbsp;<span aria-hidden="true">${sort.k===key?(sort.dir<0?'↓':'↑'):'↕'}</span></button></th>`).join('')}</tr></thead><tbody>${list.map(person=>`<tr>${columns.map(([key])=>`<td class="${textColumns.has(key)?'':'num'}">${key==='name'?`<button class="name-button" data-person="${esc(person.nm)}">${esc(person.name)}</button><small>${esc(person.id||'ID unavailable')}${person.small?' · Small sample':''}</small>`:key==='up'?rateCell(person.up):key==='shrink'||key==='att'?pct(person[key]):typeof person[key]==='number'?fmt(person[key]):esc(person[key])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function visiblePeople(){
    const search=$('search').value.toLowerCase();
    const list=people.filter(person=>!search||(person.name+' '+person.id).toLowerCase().includes(search));
    return list.sort((a,b)=>{const x=a[sort.k],y=b[sort.k];if(x==null)return 1;if(y==null)return -1;return sort.dir*(typeof x==='number'?x-y:String(x).localeCompare(String(y)));});
}
function renderPeople(){
    const list=visiblePeople();
    $('people-count').textContent=list.length===people.length?list.length+' staff':list.length+' of '+people.length+' staff';
    $('staff-table').innerHTML=staffTable(list);
}
function render(){
 const rateBasis=basis();
 const currentFilters=filters();
 filtered=filter(data.rows,currentFilters);
 people=staff(filtered,rateBasis);
 $('scope').textContent=`${fmt(people.length)} staff · ${fmt(filtered.length)} measured staff-days · ${dayLabel($('start').value)||'start'} to ${dayLabel($('end').value)||'end'}`;
 renderFilterState();
 saveView();
 if($('start').value&&$('end').value&&$('start').value>$('end').value)message('The start date is after the end date. Adjust the date range.');
 if(page==='people'){renderPeople();return;}
 const category=attendanceCategories[currentFilters.category];
 const selectedMonth=$('month').value;
 const fullPeriod=!selectedMonth&&currentFilters.start===(data.first||'')&&currentFilters.end===(data.last||'');
 $('trend-all').setAttribute('aria-pressed',String(fullPeriod));
 $('trend-all').disabled=workbookMonths.length===0;
 const reportRows=reportedShrinkageRows(shrinkageReport,currentFilters,rateBasis);
 const shrinkageRows=reportRows??withScheduledShifts(filtered,data.scheduled,currentFilters,rateBasis);
 const T=agg(shrinkageRows,rateBasis),teams=teamComparison(currentFilters,rateBasis,shrinkageRows,reportRows),days=group(shrinkageRows,r=>dayNames[(new Date(r.d+'T00:00:00Z').getUTCDay()+6)%7],rateBasis);
 const actual=reportRows?agg(filtered,rateBasis):T;
 const shrinkageTarget=category?'':`${reportRows?'Schedule report · ':''}Target ≤ ${settings.target}%`;
 const before=previousMonth(currentFilters,rateBasis,selectedMonth,reportRows);
 const shrinkageDelta=(field,better='')=>before?.shrinkage?kpiDelta(T[field],before.shrinkage[field],before.month,better):'';
 $('kpis').innerHTML=kpi('Attendance',pct(actual.att),`${fmt(actual.aw)} worked / ${fmt(actual.aw+actual.u)} expected`,'good',{k:'att',dir:1,label:'lowest attendance'},before?kpiDelta(actual.att,before.actual.att,before.month,'higher'):'')+kpi('Unplanned absence',pct(T.up,2),`${fmt(T.u)} day equivalents`,'',{k:'up',dir:-1,label:'highest unplanned rate'},shrinkageDelta('up','lower'))+kpi('Total shrinkage',pct(T.shrink,2),shrinkageTarget,!category&&T.shrink>settings.target?'warn':'',{k:'shrink',dir:-1,label:'highest shrinkage'},shrinkageDelta('shrink','lower'))+kpi('Planned leave',pct(T.pp,2),`${fmt(T.p)} day equivalents`,'',{k:'p',dir:-1,label:'most planned leave'},shrinkageDelta('pp'))+kpi('Staff in selection',fmt(actual.staff),'With measured records','',{k:'name',dir:1,label:'name'})+kpi('Late arrivals logged',fmt(actual.late),'Recorded logs; no completeness claim','',{k:'late',dir:-1,label:'most late logs'});
 $('target-label').textContent=settings.target+'%';
 $('trend-title').textContent=category ? category.label+' by month' : 'Leave & absence trend';
 $('trend-basis').textContent=category ? 'Monthly '+(category.unit??'day equivalents') : rateBasis==='calendar' ? 'Monthly share of source calendar days' : 'Average daily shrinkage by month';
 $('trend-target').hidden=$('trend-legend').hidden=Boolean(category);
 $('trend-chart').innerHTML=svgTrend(monthlyTrend(currentFilters,rateBasis,selectedMonth,shrinkageRows,reportRows),selectedMonth,category);
 const mx=Math.max(1,...teams.map(a=>a.up||0));$('team-chart').innerHTML=teams.length?teams.map(a=>`<button class="hbar${currentFilters.team&&a.k!==currentFilters.team?' is-muted':''}" data-team="${esc(a.k)}" aria-pressed="${a.k===currentFilters.team}"><span>${esc(a.k)}</span><span class="bar-track"><span class="bar-fill" style="display:block;width:${(a.up||0)/mx*100}%"></span></span><span class="bar-value">${pct(a.up)} <small>${fmt(a.u)}d</small></span></button>`).join(''):'<div class="empty">No usable team records.</div>';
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
function clearFilter(id){
    if(id==='month'){selectTrendMonth('');return;}
    $(id).value='';
    render();
}
function resetFilters(){
    for(const id of [...filterIds,'search'])$(id).value='';
    selectTrendMonth('');
}
function selectRange(days){
    if(!data.last)return;
    const range=latestRange(days);
    $('month').value='';$('start').value=range.start;$('end').value=range.end;
    message('');render();
}
function selectTrendMonth(month){
    $('month').value=month;
    $('month').dispatchEvent(new Event('change'));
}
listen(document,'click',e=>{
 const t=e.target.closest('[data-page],[data-month],[data-team],[data-person],[data-sort],[data-settings],[data-clear],[data-range],[data-reset],[data-staff-sort]');
 if(!t)return;
 if(t.dataset.page){showPage(t.dataset.page);window.scrollTo({top:0,behavior:'smooth'});}
 if(t.dataset.month){
     const month=t.dataset.month;
     const restoreFocus=document.activeElement===t;
     selectTrendMonth(month);
     if(restoreFocus)$('trend-chart').querySelector(`[data-month="${month}"]`)?.focus({preventScroll:true});
 }
 if(t.dataset.team){
     const team=t.dataset.team;
     $('team').value=$('team').value===team?'':team;
     render();
     [...$('team-chart').querySelectorAll('[data-team]')].find(button=>button.dataset.team===team)?.focus({preventScroll:true});
 }
 if(t.dataset.clear){clearFilter(t.dataset.clear);($('active-filters').querySelector('button')??$('page-title')).focus({preventScroll:true});}
 if(t.dataset.range)selectRange(+t.dataset.range);
 if(t.hasAttribute('data-reset')){resetFilters();$('search').focus();}
 if(t.dataset.staffSort){
     sort={k:t.dataset.staffSort,dir:+t.dataset.staffDir};
     $('search').value='';
     saveView();
     showPage('people');
 }
 if(t.dataset.person)openPerson(t.dataset.person);
 if(t.dataset.sort){
     const column=t.dataset.sort;
     // Start with A to Z for text and the highest value for numbers.
     sort={k:column,dir:sort.k===column?-sort.dir:textColumns.has(column)?1:-1};
     renderPeople();saveView();
     $('staff-table').querySelector(`[data-sort="${column}"]`)?.focus({preventScroll:true});
 }
 if(t.hasAttribute('data-settings'))openSettings();
});
listen(document,'keydown',e=>{const t=e.target.closest('[data-month]');if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();t.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
for(const id of ['team','lead','status','attendance-category','start','end','basis'])$(id).addEventListener('change',()=>{message('');if(id==='start'||id==='end')$('month').value='';render();});
 $('month').addEventListener('change',()=>{const mo=$('month').value;$('start').value=mo?mo+'-01':data.first||'';$('end').value=mo?[new Date(Date.UTC(+mo.slice(0,4),+mo.slice(5),0)).toISOString().slice(0,10),data.last].sort()[0]:data.last||'';message('');render();});
 $('trend-all').onclick=()=>selectTrendMonth('');
 $('reset').onclick=resetFilters;
 $('search').oninput=()=>{renderPeople();renderFilterState();saveView();};
 $('filter-toggle').onclick=()=>{const open=document.body.dataset.filters!=='open';document.body.dataset.filters=open?'open':'closed';$('filter-toggle').setAttribute('aria-expanded',String(open));};
 $('settings').onclick=openSettings;$('close-settings').onclick=()=>$('settings-dialog').close();$('close-detail').onclick=()=>$('detail').close();$('settings-form').onsubmit=e=>{e.preventDefault();if(!canEdit)return;settings={target:+$('shrink-target').value};const saved=storage.set('sfsn-settings-v1',settings);$('settings-dialog').close();render();toast(saved?`Shrinkage target set to ${settings.target}%`:'Target applied to this page only; browser storage is unavailable.');};
 $('export').onclick=()=>{if(!canEdit)return;const list=visiblePeople(),header=['Staff ID','Name','Team (latest selected row)','Reporting lead (latest selected row)','Status (latest selected row)','Worked days','Off days','Planned days','Unplanned days','Rate base','Unplanned %','Attendance %','Late logs','Period from','Period to','Rate basis'];const records=list.map(a=>[a.id,a.name,a.team,a.lead,a.status,a.aw,a.o,a.p,a.u,a.base,a.up?.toFixed(4),a.att?.toFixed(4),a.late,$('start').value,$('end').value,basis()]);download('SFSN-staff-attendance.csv','\ufeff'+[header,...records].map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');toast(`Exported ${list.length} staff to CSV`);};
function applyWorkbook(raw){const next=normalize(raw);if(!next.rows.length)throw Error('No usable attendance records. Check that actuals and cached numeric count values are present.');next.sourceCount=next.all.length;delete next.all;data=next;}
let startupError=state.SFSN_LOAD_ERROR||'';
if(state.SFSN_WORKBOOK){try{applyWorkbook(state.SFSN_WORKBOOK);}catch(error){startupError='This workbook could not be displayed: '+error.message;}}
populate();
for(const id of ['month','team','lead','status','attendance-category','search'])$(id).value='';
restoreView();
if(location.hash==='#files'){location.replace(workspaceUrl('files.php'));}else{showPage(initialPage);render();}
if(startupError)message(startupError);
listen(window,'hashchange',()=>{const next=location.hash.slice(1);if(['overview','people','files'].includes(next)&&next!==page)showPage(next);});

return ()=>lifetime.abort();
}
