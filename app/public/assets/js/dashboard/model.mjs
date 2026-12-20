export const num=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
export const key=v=>String(v??'').trim().toLowerCase().replace(/\s+/g,' ');
export const str=v=>String(v??'').trim();
export function date(v){if(typeof v==='number')return new Date(Date.UTC(1899,11,30)+Math.floor(v)*864e5).toISOString().slice(0,10);const s=str(v);return /^\d{4}-\d{2}-\d{2}/.test(s)?s.slice(0,10):null;}
export function reason(v){const s=key(v);if(!s)return 'Not recorded';if(/family|father|mother|child|funeral|passed|parent|wife|husband|personal|emergency/.test(s))return 'Family / personal';if(/fever|flu|cough|cold|pain|medical|hospital|migraine|headache|stomach|diarr|sick|injur|gastric|period|covid|vomit|infection|dizz/.test(s))return 'Health-related';return 'Other recorded';}
const isShiftTime=value=>/^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value);
const reportingCounts=new Map([
    ['1',[1,0,0,0]],
    ['WORK-LATE',[1,0,0,0]],
    ['OFF',[0,1,0,0]],
    ['PLANNED',[0,0,1,0]],
    ['UNPLANNED',[0,0,0,1]],
    ['PLANNED 0.5',[0.5,0,0.5,0]],
    ['UNPLANNED 0.5',[0.5,0,0,0.5]],
]);

function recoverShiftCounts(row){
    if(row.sw===null&&isShiftTime(row.shift))row.sw=1;
    const counts=reportingCounts.get(row.reportingRef.toUpperCase());
    if(!row.actual||!counts)return;
    const fields=['aw','o','p','u'].map((field,index)=>[field,counts[index]]);
    if(fields.some(([field,count])=>row[field]!==null&&row[field]!==count))return;
    for(const [field,count] of fields)row[field]??=count;
    if(row.sw===null&&row.shift===row.actual)row.sw=row.aw;
}

export function normalize(input){
 const h=Array.from(input.headers,key),find=t=>h.findIndex(x=>x===t||x.startsWith(t)),ix={d:find('date'),n:find('name'),sw:find('scheduled work count'),aw:find('actual work count'),o:find('actual off count'),p:find('actual planned count'),u:find('actual unplanned count'),actual:find('actual'),scheduled:find('scheduled\n'),ref:find('reporting ref'),type:find('unplanned type'),lead:find('reporting lead'),status:find('agent status'),team:find('designation'),reason:find('unplanned/lateness')};
 // Match the actual-status field separately from ACTUAL WORK COUNT.
 ix.actual=h.findIndex(x=>x.startsWith('actual')&&!x.includes('count'));ix.scheduled=h.findIndex(x=>x.startsWith('scheduled')&&!x.includes('count'));
 const otherIndex=h.findIndex(header=>/^actual others? count\b/.test(header));
 for(const f of ['d','n','sw','aw','o','p','u','actual'])if(ix[f]<0)throw Error('Missing required attendance column: '+f+'. Use the master workbook with its five count columns.');
 let issues=[],eligible=[],all=[],seen=new Map();
 input.rows.forEach((a,i)=>{const d=date(a[ix.d]),name=str(a[ix.n]);if(!d||!name)return;const nm=key(name),m=input.master?.[nm]||{},des=str(a[ix.team]),team=/hybrid/i.test(des)?'Hybrid':/rtm/i.test(des)?'RTM':/chat/i.test(des)?'Chat':des||'Not set';
 const r={d,nm,name,id:m.id||'',team,lead:str(a[ix.lead])||'Not set',status:str(a[ix.status])||'Not set',joined:date(m.joined),sw:num(a[ix.sw]),aw:num(a[ix.aw]),o:num(a[ix.o]),p:num(a[ix.p]),u:num(a[ix.u]),type:str(a[ix.type])||str(a[ix.actual]),actual:str(a[ix.actual]),shift:str(a[ix.scheduled]),late:/late/i.test(str(a[ix.ref])+' '+str(a[ix.actual]))?1:0,reason:reason(a[ix.reason]),rawReason:str(a[ix.reason]),brioStatus:str(a[find('brio status')]),hrUpdate:str(a[find('hr update')]),biShift:str(a[find('bi shift reference')]),reportingRef:str(a[ix.ref]),row:input.rowNumbers?.[i]??i+2};all.push(r);
 const other=a[otherIndex];
 r.other=str(other)===''?0:num(other);
 recoverShiftCounts(r);
 const measured=r.aw+r.o+r.p+r.u+r.other;
 let issue='';if(!r.actual)issue='Actual not recorded';else if([r.sw,r.aw,r.o,r.p,r.u,r.other].some(v=>v===null))issue='Missing / invalid counts';else if(measured===0)issue='Outside measured categories';else if(measured>1.001)issue='Overlapping day counts';
 if(issue){issues.push({...r,issue});return;}
 const k=nm+'|'+d;if(!seen.has(k))seen.set(k,[]);seen.get(k).push(r);
 });
 for(const g of seen.values()){if(g.length===1){eligible.push(g[0]);continue;}const sig=r=>JSON.stringify([r.sw,r.aw,r.o,r.p,r.u,r.other,r.type,r.team,r.lead,r.status,r.shift,r.late,r.reason,r.rawReason,r.brioStatus,r.hrUpdate,r.biShift,r.reportingRef]);if(g.every(r=>sig(r)===sig(g[0]))){eligible.push(g[0]);g.slice(1).forEach(r=>issues.push({...r,issue:'Duplicate measured record'}));}else g.forEach(r=>issues.push({...r,issue:'Conflicting measured records'}));}
 const pendingGroups=new Map();
 const recorded=new Set();
 for(const row of all){
     const id=row.nm+'|'+row.d;
     if(row.actual){recorded.add(id);continue;}
     if(!pendingGroups.has(id))pendingGroups.set(id,[]);
     pendingGroups.get(id).push(row);
 }
 const scheduled=[];
 for(const [id,rows] of pendingGroups){
     const [row]=rows;
     if(recorded.has(id)||!(row.sw>0))continue;
     if(rows.some(r=>r.sw!==row.sw||r.shift!==row.shift||r.team!==row.team||r.lead!==row.lead||r.status!==row.status))continue;
     scheduled.push({...row,pending:row.sw,aw:0,o:0,p:0,u:0,other:0,late:0});
 }
 eligible.sort((a,b)=>a.d.localeCompare(b.d));return {rows:eligible,all,issues,scheduled,source:input.source,sheet:input.sheet,first:eligible[0]?.d,last:eligible.at(-1)?.d};
}
export const rate=(n,d)=>d>0?n/d*100:null;
export function agg(rows,basis='work'){
    const calendar=basis==='calendar';
    const totals={aw:0,o:0,p:0,u:0,other:0,sw:0,late:0,count:0,pending:0};
    const staffNames=new Set();
    const days=new Map();
    for(const row of rows){
        if(row.pending){
            if(calendar)continue;
            totals.pending+=row.pending;
        }else{
            for(const field of ['aw','o','p','u','other','sw','late'])totals[field]+=row[field]??0;
            staffNames.add(row.nm);
            totals.count++;
        }
        // Once an actual is recorded, work and leave supply the daily counts. The roster can already include leave.
        const work=row.aw+row.p+row.u+(row.other??0)+(row.pending??0);
        if(calendar||work<=0)continue;
        if(!days.has(row.d))days.set(row.d,{work:0,p:0,u:0});
        const day=days.get(row.d);
        day.work+=work;
        day.p+=row.p;
        day.u+=row.u;
    }
    totals.staff=staffNames.size;
    totals.work=totals.aw+totals.p+totals.u+totals.other;
    totals.calendar=totals.work+totals.o;
    totals.base=calendar?totals.calendar:totals.work+totals.pending;
    let planned=0,unplanned=0;
    for(const day of days.values()){
        planned+=day.p/day.work;
        unplanned+=day.u/day.work;
    }
    totals.pp=calendar?rate(totals.p,totals.base):rate(planned,days.size);
    totals.up=calendar?rate(totals.u,totals.base):rate(unplanned,days.size);
    totals.shrink=calendar?rate(totals.p+totals.u,totals.base):rate(planned+unplanned,days.size);
    totals.att=rate(totals.aw,totals.aw+totals.u);
    return totals;
}
export function group(rows,fn,basis='work'){const m=new Map();for(const r of rows){const k=fn(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);}return [...m].map(([k,v])=>({k,rows:v,...agg(v,basis)}));}
export function staff(rows,basis='work'){
    return group(rows,row=>row.nm,basis).map(person=>{
        const sorted=[...person.rows].sort((a,b)=>a.d.localeCompare(b.d));
        const latest=sorted.at(-1);
        const types=group(sorted.filter(row=>row.u>0),row=>row.type,basis).sort((a,b)=>b.u-a.u);
        let spells=0,longest=0,run=0,previous=null;
        for(const row of sorted){
            if(row.aw+row.p+row.u===0)continue;
            const gap=previous?(Date.parse(row.d)-Date.parse(previous))/864e5:999;
            if(row.u>0){
                if(run===0||gap>3){spells++;run=0;}
                run++;
                longest=Math.max(longest,run);
            }else run=0;
            previous=row.d;
        }
        return {...person,...latest,rows:sorted,...agg(sorted,basis),main:types[0]?.k||'—',spells,longest,small:person.work<10};
    });
}
export const attendanceCategories = {
    leave: {label:'Any leave', amount:r=>(r.p??0)+(r.u??0)},
    planned: {label:'Planned leave', amount:r=>r.p},
    unplanned: {label:'Unplanned absence', amount:r=>r.u},
    worked: {label:'Worked', amount:r=>r.aw},
    off: {label:'Days off', amount:r=>r.o},
    late: {label:'Late arrivals', amount:r=>r.late, unit:'late logs'},
};

export function filter(rows,f){
    const category=attendanceCategories[f.category];
    return rows.filter(r=>(!f.start||r.d>=f.start)&&(!f.end||r.d<=f.end)&&(!f.team||r.team===f.team)&&(!f.lead||r.lead===f.lead)&&(!f.status||r.status===f.status)&&(!category||category.amount(r)>0)&&(!f.search||key(r.name+' '+r.id).includes(key(f.search))));
}

export function withScheduledShifts(measured,scheduled,filters,basis){
    if(basis==='calendar'||filters.category||!scheduled.length)return measured;
    const teamDays=new Set(measured.map(row=>row.team+'|'+row.d));
    const pending=filter(scheduled,filters).filter(row=>teamDays.has(row.team+'|'+row.d));
    return [...measured,...pending];
}

export function reportedShrinkageRows(report,filters,basis){
    if(basis!=='work'||!filters.team||filters.team!==report?.team||filters.status||filters.lead||filters.category)return null;
    if(typeof report.source!=='string'||!Array.isArray(report.days))return null;
    const start=Date.parse(filters.start),end=Date.parse(filters.end);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return null;
    const days=new Map();
    for(const day of report.days){
        if(typeof day?.date!=='string'||day.date<filters.start||day.date>filters.end)continue;
        const timestamp=Date.parse(day.date);
        if(!Number.isFinite(timestamp)||new Date(timestamp).toISOString().slice(0,10)!==day.date)return null;
        const {scheduled,planned,unplanned,other}=day;
        if([scheduled,planned,unplanned,other].some(value=>num(value)===null)||days.has(day.date))return null;
        days.set(day.date,{d:day.date,team:report.team,aw:scheduled,o:0,p:planned,u:unplanned,other});
    }
    return days.size===(end-start)/864e5+1?[...days.values()]:null;
}
