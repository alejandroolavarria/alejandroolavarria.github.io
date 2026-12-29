(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const API = 'https://alejandroolavarria.goatcounter.com/api/v0/';
  const FLAG = 'portfolio-analytics-excluded';
  const SAVED_KEY = 'portfolio-analytics-read-token-v1';
  const fmt = new Intl.NumberFormat('es-ES');
  const projects = [
    ['/v2/uav.html','uias','Cranfield UIAS'],
    ['/v2/job.html','jobuddy','Jobuddy'],
    ['/v2/ma.html','oxford-ma','Oxford M&A'],
    ['/v2/markets.html','bloomberg','Bloomberg']
  ];
  const allPages = [['/','home','Portfolio'],...projects,['/v2/cv.html','cv','CV']];
  let token = '', current = null, generation = 0, pending = false, remember = false;
  const number = x => Math.max(0,Number(x)||0);
  const sum = xs => xs.reduce((a,b)=>a+number(b),0);
  const iso = date => date.toISOString().slice(0,10);
  const offset = (date, days) => {const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return iso(d);};
  const today = () => {const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
  function el(tag, text, cls) {const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
  function replace(id, text) {$(id).replaceChildren(el('span',text,'empty'));}
  function status(text, live=false){$('status').textContent=text;$('status').classList.toggle('live',live);}
  function setDates(days){$('end').value=today();$('start').value=offset($('end').value,1-days);}
  function range(){
    const start=$('start').value,end=$('end').value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end||end>today()) throw new Error('Selecciona un intervalo de fechas válido.');
    const length=Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
    if(length>366)throw new Error('Selecciona como máximo 366 días.');
    return {start,end,length};
  }
  const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
  // One queue for all API reads (including retries and pagination). A browser
  // may also send an OPTIONS preflight, so leave a conservative gap.
  let apiQueue=Promise.resolve();
  function get(path,dates,extra={},key=token){
    const run=generation;
    const job=apiQueue.then(()=>{if(run!==generation)throw new Error('Consulta cancelada.');return requestStats(path,dates,extra,key);});
    apiQueue=job.then(()=>{},()=>{}).then(()=>wait(750));
    return job;
  }
  async function requestStats(path, dates, extra={}, key=token){
    const u=new URL(path,API);
    for(const [k,v] of Object.entries({...dates,...extra})) if(k!=='length') {
      // GoatCounter interprets date-only end values as midnight.
      const dateOnly = typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
      u.searchParams.set(k,dateOnly&&k==='start'?v+'T00:00:00Z':dateOnly&&k==='end'?v+'T23:59:59Z':String(v));
    }
    const request = () => fetch(u,{headers:{Authorization:'Bearer '+key,Accept:'application/json','Content-Type':'application/json'},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
    let r;
    for(let attempt=0;attempt<3;attempt++){
      try{r=await request();}
      catch(error){if(attempt===2)throw error;await wait(1500*(attempt+1));continue;}
      // Retry transient errors, including the first-use 404 and rate limiting.
      if(![404,429,500,502,503,504].includes(r.status)||attempt===2)break;
      const header=r.headers?.get('Retry-After')||r.headers?.get('X-Rate-Limit-Reset');
      const seconds=Number(header);
      const advised=header&&Number.isFinite(seconds)?seconds*1000:header?Date.parse(header)-Date.now():0;
      await wait(Math.min(30000,Math.max(1500*(attempt+1),Number.isFinite(advised)?advised:0)));
    }
    if(!r.ok){const error=new Error(r.status===401||r.status===403?'Clave no válida o sin permiso Read statistics.':r.status===404?'GoatCounter sigue devolviendo HTTP 404 tras reintentar. Comprueba que la clave tenga acceso a alejandroolavarria.goatcounter.com y vuelve a conectar.':'GoatCounter respondió HTTP '+r.status+' ('+path+').');error.httpStatus=r.status;throw error;}
    return r.json();
  }
  function pagePath(s){return String(s||'').split(/[?#]/)[0].replace(/^\/index\.html$/,'/');}
  function counts(hits){return hits.filter(h=>!h.event && allPages.some(p=>p[0]===pagePath(h.path)));}
  function eventCounts(hits){const m=new Map();for(const h of hits)if(h.event)m.set(h.path,(m.get(h.path)||0)+number(h.count));return m;}
  function bars(id,rows,empty='No hay datos en este intervalo.'){
    const box=$(id);box.replaceChildren();box.classList.remove('empty');
    if(!rows.length){box.append(el('span',empty,'empty'));return;}
    const max=Math.max(1,...rows.map(r=>number(r.count)));
    for(const r of rows){
      const wrap=el('div'), head=el('div',null,'bar-top'), label=el('span',r.name), val=el('strong',fmt.format(number(r.count)));
      head.append(label,val);const track=el('div',null,'track'), p=el('progress');
      p.max=max;p.value=number(r.count);p.setAttribute('aria-label',r.name+': '+val.textContent);track.append(p);wrap.append(head,track);box.append(wrap);
    }
  }
  function table(id,headers,rows){const t=el('table'),h=el('thead'),tr=el('tr');headers.forEach(x=>tr.append(el('th',x)));h.append(tr);t.append(h);const b=el('tbody');rows.forEach(row=>{const r=el('tr');row.forEach((v,i)=>r.append(el('td',i&&typeof v==='number'?fmt.format(v):String(v))));b.append(r);});t.append(b);$(id).replaceChildren(t);}
  function daily(hits,r){const m=new Map();for(let i=0;i<r.length;i++)m.set(offset(r.start,i),0);for(const h of hits)for(const d of h.stats||[]){const key=String(d.day).slice(0,10);if(m.has(key))m.set(key,m.get(key)+number(d.daily??sum(d.hourly||[])));}return [...m].map(([day,count])=>({day,count}));}
  function draw(rows){
    const c=el('canvas'),box=$('chart');box.replaceChildren(c);c.setAttribute('role','img');c.setAttribute('aria-label','Gráfico de visitas por día. Datos disponibles en la tabla inferior.');
    const w=Math.max(260,box.clientWidth),h=218,dpr=Math.min(devicePixelRatio||1,2);
    c.width=w*dpr;c.height=h*dpr;const ctx=c.getContext('2d');ctx.scale(dpr,dpr);
    const left=37,right=15,top=12,bottom=28,ww=w-left-right,hh=h-top-bottom;
    const max=Math.max(4,...rows.map(x=>x.count)),step=Math.ceil(max/4),scale=step*4;
    ctx.font='11px system-ui';ctx.textAlign='right';ctx.fillStyle='#68788a';
    for(let i=0;i<=4;i++){const y=top+hh*(1-i/4);ctx.strokeStyle='#e3e9f0';ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();ctx.fillText(String(i*step),left-7,y+4);}
    const x=i=>left+(rows.length===1?ww/2:ww*i/(rows.length-1)), y=v=>top+hh*(1-v/scale);
    if(rows.length){ctx.beginPath();ctx.moveTo(x(0),top+hh);rows.forEach((r,i)=>ctx.lineTo(x(i),y(r.count)));ctx.lineTo(x(rows.length-1),top+hh);ctx.closePath();const grad=ctx.createLinearGradient(0,top,0,top+hh);grad.addColorStop(0,'#d7e5f4');grad.addColorStop(1,'#f8fbff');ctx.fillStyle=grad;ctx.fill();ctx.strokeStyle='#245c9c';ctx.lineWidth=2;ctx.beginPath();rows.forEach((r,i)=>i?ctx.lineTo(x(i),y(r.count)):ctx.moveTo(x(i),y(r.count)));ctx.stroke();if(rows.length===1){ctx.fillStyle='#245c9c';ctx.beginPath();ctx.arc(x(0),y(rows[0].count),3,0,Math.PI*2);ctx.fill();}}
    ctx.fillStyle='#68788a';ctx.textAlign='center';const slots=Math.min(rows.length,Math.max(2,Math.floor(w/90)));for(let i=0;i<slots;i++){const index=slots===1?0:Math.round(i*(rows.length-1)/(slots-1));ctx.fillText(rows[index].day.slice(8,10)+'/'+rows[index].day.slice(5,7),x(index),h-7);}
  }
  function render(data){
    const h=counts(data.hits),e=eventCounts(data.hits),v=path=>sum(h.filter(x=>pagePath(x.path)===path).map(x=>x.count));
    const visit=sum(h.map(x=>x.count)),previous=data.previous?sum(counts(data.previous).map(x=>x.count)):null;
    $('visits').textContent=fmt.format(visit);$('project-visits').textContent=fmt.format(sum(projects.map(p=>v(p[0]))));$('cv').textContent=fmt.format(e.get('cv-download')||0);$('contact').textContent=fmt.format((e.get('contact-linkedin')||0)+(e.get('contact-email')||0));
    $('delta').textContent=previous===null?'Comparación no disponible':previous>0?((visit-previous)/previous*100>=0?'+':'')+Math.round((visit-previous)/previous*100)+'% vs. periodo anterior':previous===0&&visit>0?'Nuevas visitas vs. periodo anterior':'Sin visitas en ambos periodos';
    const rows=daily(h,data.range);draw(rows);table('daily-table',['Fecha','Visitas'],rows.map(r=>[r.day,r.count]));
    bars('project-list',projects.map(p=>({name:p[2],count:v(p[0])})).sort((a,b)=>b.count-a.count));
    bars('pages',allPages.map(p=>({name:p[2],count:v(p[0])})).sort((a,b)=>b.count-a.count));
    for(const name of ['toprefs','locations','campaigns','systems','browsers']){
      const rows=data.dimensions[name];
      bars(name,rows||[],rows===null?'No se pudo consultar: '+(data.dimensionErrors[name]||'error de API')+'. Pulsa Actualizar para reintentar.':'Sin datos en este intervalo.');
    }
    table('engagement-table',['Página','50%','90%','30 s','60 s','180 s'],allPages.map(p=>[p[2],...['scroll-50-','scroll-90-','engaged-30-','engaged-60-','engaged-180-'].map(k=>e.get(k+p[1])||0)]));
    const labels={'cv-download':'Descarga CV','contact-linkedin':'LinkedIn','contact-email':'Correo','gallery-culture':'Galería Deloitte','gallery-nature':'Galería naturaleza','expand-deloitte-culture':'Abrir People & Culture','expand-contributions-lubrizol':'Contribuciones Lubrizol','expand-contributions-deloitte':'Contribuciones Deloitte'};
    table('performance-table',['Página','< 1 s','1–3 s','≥ 3 s','Error JS'],allPages.map(p=>[p[2],...['speed-fast-','speed-medium-','speed-slow-','error-js-'].map(k=>e.get(k+p[1])||0)]));
    bars('languages',[['en','English'],['es','Español'],['fr','Français'],['de','Deutsch'],['zh-CN','简体中文'],['ar','العربية']].map(([key,name])=>({name,count:e.get('language-'+key)||0})));
    const interactions=[...e].filter(([key])=>!['scroll-','engaged-','speed-','error-js-','language-'].some(prefix=>key.startsWith(prefix))).map(([key,count])=>({name:labels[key]||key.replace(/^(view-section|section|project|expand|language|gallery)-/,(_,s)=>({ 'view-section':'Vista: ',section:'Navegación: ',project:'Proyecto: ',expand:'Abrir: ',language:'Idioma: ',gallery:'Galería: '})[s]).replaceAll('-',' '),count})).sort((a,b)=>b.count-a.count);
    bars('interactions',interactions,'Todavía no hay eventos de navegación o contenido registrados en este intervalo. Tus visitas excluidas no generan eventos.');
  }
  async function hitsFor(r,key){
    const collected=[],seen=new Set();let more=true;
    for(let page=0;more&&page<10;page++){
      const extra={limit:100,group:'day'};
      if(seen.size)extra.exclude_paths=[...seen].join(',');
      const response=await get('stats/hits',r,extra,key);
      if(!Array.isArray(response.hits))throw new Error('Respuesta inesperada de GoatCounter.');
      let added=0;
      for(const row of response.hits){const id=row.path_id??row.path;if(!seen.has(id)){seen.add(id);collected.push(row);added++;}}
      more=!!response.more;
      if(more&&!added)throw new Error('El resultado supera el límite de paginación.');
    }
    if(more)throw new Error('Demasiadas rutas para este intervalo. Reduce las fechas.');
    return collected;
  }
  function savedKey(){try{return localStorage.getItem(SAVED_KEY)||'';}catch{return '';}}
  function forgetKey(){try{localStorage.removeItem(SAVED_KEY);return true;}catch{return false;}}
  function savePreference(key){
    try{
      if(remember){localStorage.setItem(SAVED_KEY,key);$('remember-state').textContent='Clave recordada en este navegador.';}
      else{localStorage.removeItem(SAVED_KEY);$('remember-state').textContent='Clave solo en memoria durante esta sesión.';}
    }catch{$('remember-state').textContent='No se pudo actualizar el almacenamiento del navegador. Revisa sus permisos y datos del sitio.';}
  }
  function autoConnect(){const key=savedKey();if(!key||token||pending)return;remember=true;token=key;$('remember').checked=true;$('disconnect').disabled=false;load();}
  async function load(){
    if(!token||pending)return;
    const key=token,run=++generation;pending=true;$('refresh').disabled=true;document.querySelectorAll('[data-days],#start,#end').forEach(x=>x.disabled=true);$('error').textContent='';status('Consultando…');
    try{
      const r=range();
      const p={start:offset(r.start,-r.length),end:offset(r.start,-1)};
      const hits=await hitsFor(r,key);
      const pageIDs=[...new Set(counts(hits).map(h=>h.path_id).filter(x=>Number.isInteger(x)))];
      const kinds=['toprefs','locations','campaigns','systems','browsers'];
      const jobs=[hitsFor(p,key),...kinds.map(k=>pageIDs.length?get('stats/'+k,r,{limit:30,include_paths:pageIDs.join(',')},key).then(response=>{if(response.stats!==null&&!Array.isArray(response.stats))throw new Error('Respuesta inesperada');return {stats:response.stats||[]};}):Promise.resolve({stats:[]}))];
      const results=await Promise.allSettled(jobs);
      if(run!==generation)return;
      const dimensions=Object.fromEntries(kinds.map((k,i)=>[k,results[i+1].status==='fulfilled'?(results[i+1].value.stats||[]):null]));
      const dimensionErrors=Object.fromEntries(kinds.map((k,i)=>{const e=results[i+1].reason;return [k,e?.httpStatus?'HTTP '+e.httpStatus:e instanceof TypeError?'conexión o bloqueo del navegador':e?.name==='TimeoutError'?'tiempo de espera agotado':'respuesta no disponible'];}));
      current={range:r,hits,previous:results[0].status==='fulfilled'?results[0].value:null,dimensions,dimensionErrors};
      render(current);savePreference(key);$('setup').hidden=true;$('token').value='';$('disconnect').disabled=false;$('export').disabled=false;
      $('updated').textContent='Actualizado: '+new Date().toLocaleString('es-ES');status((results[0].status!=='fulfilled'||Object.values(dimensions).some(x=>x===null))?'Conectado · datos parciales':'Conectado',true);
    }catch(error){
      if(run!==generation)return;
      if(error.httpStatus===401||error.httpStatus===403){forgetKey();clear(false);$('remember-state').textContent='La clave anterior ya no es válida.';}
      $('setup').hidden=false;$('error').textContent=error instanceof TypeError?'No se pudo conectar con la API. Comprueba la red, bloqueadores y permisos.':error.message;
      status(current?'Últimos datos · error de actualización':'No conectado');
    }finally{if(run===generation){pending=false;$('refresh').disabled=!token;document.querySelectorAll('[data-days],#start,#end').forEach(x=>x.disabled=false);}}
  }
  function clear(forget=true){
    if(forget){const removed=forgetKey();$('remember-state').textContent=removed?'Clave olvidada en este navegador.':'No se pudo borrar el almacenamiento; borra los datos del sitio desde el navegador.';$('remember').checked=false;}
    remember=false;
    generation++;pending=false;document.querySelectorAll('[data-days],#start,#end').forEach(x=>x.disabled=false);token='';current=null;$('token').value='';$('setup').hidden=false;$('error').textContent='';$('refresh').disabled=true;$('export').disabled=true;$('disconnect').disabled=true;status('Sin conexión');
    for(const id of ['visits','project-visits','cv','contact'])$(id).textContent='—';
    $('delta').textContent='Sin datos conectados';$('updated').textContent='Sin actualización';
    for(const id of ['chart','daily-table','project-list','pages','toprefs','locations','campaigns','systems','browsers','engagement-table','interactions','performance-table','languages'])replace(id,'Sin datos');
  }
  $('connect').addEventListener('submit',e=>{e.preventDefault();if(pending)return;token=$('token').value.trim();if(token){remember=$('remember').checked;$('token').value='';$('disconnect').disabled=false;load();}});
  $('refresh').addEventListener('click',load);$('disconnect').addEventListener('click',()=>clear());
  document.querySelectorAll('[data-days]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-days]').forEach(x=>x.classList.toggle('selected',x===b));setDates(Number(b.dataset.days));load();}));
  for(const id of ['start','end'])$(id).addEventListener('change',()=>document.querySelectorAll('[data-days]').forEach(b=>b.classList.remove('selected')));
  const csvEscape=x=>'"'+String(x??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';
  $('export').addEventListener('click',()=>{if(!current)return;const rows=[['start','end','path','kind','count'],...current.hits.map(h=>[current.range.start,current.range.end,h.path,h.event?'event':'page',h.count])];const blob=new Blob([rows.map(r=>r.map(csvEscape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download='portfolio-analytics-'+current.range.end+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);});
  function exclusion(){try{const off=localStorage.getItem(FLAG)==='1';$('exclude').textContent=off?'Incluir este navegador':'Excluir este navegador';$('exclude-state').textContent=off?'Excluido de las próximas visitas en este navegador.':'Este navegador puede generar visitas.';return off;}catch{$('exclude').disabled=true;$('exclude-state').textContent='El navegador no permite guardar esta preferencia.';return false;}}
  $('exclude').addEventListener('click',()=>{try{if(exclusion())localStorage.removeItem(FLAG);else localStorage.setItem(FLAG,'1');exclusion();}catch{}});
  addEventListener('storage',e=>{if(e.key===FLAG)exclusion();if(e.key===SAVED_KEY&&!e.newValue&&remember)clear(false);});
  addEventListener('resize',()=>{if(current)draw(daily(counts(current.hits),current.range));});
  addEventListener('pagehide',()=>{if(token)clear(false);});
  document.querySelectorAll('.rail nav a').forEach(a=>a.addEventListener('click',()=>document.querySelectorAll('.rail nav a').forEach(x=>x.classList.toggle('selected',x===a))));
  addEventListener('pageshow',e=>{if(e.persisted)autoConnect();});
  setDates(30);exclusion();autoConnect();
})();
