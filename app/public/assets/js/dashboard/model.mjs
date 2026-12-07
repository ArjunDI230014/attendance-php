export const num=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
export const key=v=>String(v??'').trim().toLowerCase().replace(/\s+/g,' ');
export const str=v=>String(v??'').trim();
export function date(v){if(typeof v==='number')return new Date(Date.UTC(1899,11,30)+Math.floor(v)*864e5).toISOString().slice(0,10);const s=str(v);return /^\d{4}-\d{2}-\d{2}/.test(s)?s.slice(0,10):null;}
export function reason(v){const s=key(v);if(!s)return 'Not recorded';if(/family|father|mother|child|funeral|passed|parent|wife|husband|personal|emergency/.test(s))return 'Family / personal';if(/fever|flu|cough|cold|pain|medical|hospital|migraine|headache|stomach|diarr|sick|injur|gastric|period|covid|vomit|infection|dizz/.test(s))return 'Health-related';return 'Other recorded';}
export function normalize(input){
 const h=Array.from(input.headers,key),find=t=>h.findIndex(x=>x===t||x.startsWith(t)),ix={d:find('date'),n:find('name'),sw:find('scheduled work count'),aw:find('actual work count'),o:find('actual off count'),p:find('actual planned count'),u:find('actual unplanned count'),actual:find('actual'),scheduled:find('scheduled\n'),ref:find('reporting ref'),type:find('unplanned type'),lead:find('reporting lead'),status:find('agent status'),team:find('designation'),reason:find('unplanned/lateness')};
 // Match the actual-status field separately from ACTUAL WORK COUNT.
 ix.actual=h.findIndex(x=>x.startsWith('actual')&&!x.includes('count'));ix.scheduled=h.findIndex(x=>x.startsWith('scheduled')&&!x.includes('count'));
 for(const f of ['d','n','sw','aw','o','p','u','actual'])if(ix[f]<0)throw Error('Missing required attendance column: '+f+'. Use the master workbook with its five count columns.');
 let issues=[],eligible=[],all=[],seen=new Map();
 input.rows.forEach((a,i)=>{const d=date(a[ix.d]),name=str(a[ix.n]);if(!d||!name)return;const nm=key(name),m=input.master?.[nm]||{},des=str(a[ix.team]),team=/hybrid/i.test(des)?'Hybrid':/rtm/i.test(des)?'RTM':/chat/i.test(des)?'Chat':des||'Not set';
 const r={d,nm,name,id:m.id||'',team,lead:str(a[ix.lead])||'Not set',status:str(a[ix.status])||'Not set',joined:date(m.joined),sw:num(a[ix.sw]),aw:num(a[ix.aw]),o:num(a[ix.o]),p:num(a[ix.p]),u:num(a[ix.u]),type:str(a[ix.type])||str(a[ix.actual]),actual:str(a[ix.actual]),shift:str(a[ix.scheduled]),late:/late/i.test(str(a[ix.ref])+' '+str(a[ix.actual]))?1:0,reason:reason(a[ix.reason]),rawReason:str(a[ix.reason]),brioStatus:str(a[find('brio status')]),hrUpdate:str(a[find('hr update')]),biShift:str(a[find('bi shift reference')]),reportingRef:str(a[ix.ref]),row:input.rowNumbers?.[i]??i+2};all.push(r);
 let issue='';if(!r.actual)issue='Actual not recorded';else if([r.sw,r.aw,r.o,r.p,r.u].some(v=>v===null))issue='Missing / invalid counts';else if(r.aw+r.o+r.p+r.u===0)issue='Outside measured categories';else if(r.aw+r.o+r.p+r.u>1.001)issue='Overlapping day counts';
 if(issue){issues.push({...r,issue});return;}
 const k=nm+'|'+d;if(!seen.has(k))seen.set(k,[]);seen.get(k).push(r);
 });
 for(const g of seen.values()){if(g.length===1){eligible.push(g[0]);continue;}const sig=r=>JSON.stringify([r.sw,r.aw,r.o,r.p,r.u,r.type,r.team,r.lead,r.status,r.shift,r.late,r.reason,r.rawReason,r.brioStatus,r.hrUpdate,r.biShift,r.reportingRef]);if(g.every(r=>sig(r)===sig(g[0]))){eligible.push(g[0]);g.slice(1).forEach(r=>issues.push({...r,issue:'Duplicate measured record'}));}else g.forEach(r=>issues.push({...r,issue:'Conflicting measured records'}));}
 eligible.sort((a,b)=>a.d.localeCompare(b.d));return {rows:eligible,all,issues,source:input.source,sheet:input.sheet,first:eligible[0]?.d,last:eligible.at(-1)?.d};
}
export const rate=(n,d)=>d>0?n/d*100:null;
export function agg(rows,basis='work'){let a={aw:0,o:0,p:0,u:0,sw:0,late:0,count:rows.length,staff:new Set(rows.map(r=>r.nm)).size};for(const r of rows)for(const k of ['aw','o','p','u','sw','late'])a[k]+=r[k];a.work=a.aw+a.p+a.u;a.calendar=a.work+a.o;a.base=basis==='calendar'?a.calendar:a.work;a.up=rate(a.u,a.base);a.pp=rate(a.p,a.base);a.shrink=rate(a.u+a.p,a.base);a.att=rate(a.aw,a.aw+a.u);return a;}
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
