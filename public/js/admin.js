(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function api(url, options={}) { const r=await fetch(url,{credentials:'same-origin',cache:'no-store',...options}); const type=r.headers.get('content-type')||'';const d=type.includes('json')?await r.json():{error:await r.text()};if(!r.ok||d.ok===false)throw new Error(d.error||`HTTP ${r.status}`);return d; }
  const json = (url, data) => api(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
  const formStatus = (selector, message, error=false) => {const el=$(selector);if(el){el.textContent=message;el.classList.toggle('error',error);}};
  let cache={drivers:[],events:[],sessions:[],media:[]};
  async function refresh() {
    try {
      const health=await api('/api/health');$('#system-health').textContent=health.database&&health.media_storage?'● D1 + R2 ONLINE':'! Verificar bindings D1/R2';$('#system-health').classList.toggle('bad',!health.ok);
      const over=await api('/api/admin/overview');$('#metrics').innerHTML=[['PILOTOS',over.metrics.drivers],['PROVAS',over.metrics.events],['SESSÕES LIVE',over.metrics.live_sessions],['VOLTAS REGISTADAS',over.metrics.laps]].map(x=>`<article><small>${x[0]}</small><b>${x[1]}</b></article>`).join('');
      const [drivers,events,sessions,media]=await Promise.all([api('/api/admin/drivers'),api('/api/admin/events'),api('/api/admin/sessions'),api('/api/admin/media')]);
      cache={drivers:drivers.drivers,events:events.events,sessions:sessions.sessions,media:media.media};
      renderLists();fillSelects();
    } catch (error) { $('#system-health').textContent=error.message.includes('Cloudflare Access')?'Acesso restrito: inicia sessão no Cloudflare Access.':error.message;$('#system-health').classList.add('bad'); }
  }
  function renderLists() {
    $('#drivers-list').innerHTML=cache.drivers.slice(0,8).map(d=>`<div class="list-row"><span><b>${esc(d.car_number||'—')}</b> ${esc(d.name)}<small>${esc(d.category)} · ${esc(d.email)}</small></span><i>${d.active?'ATIVO':'INATIVO'}</i></div>`).join('')||'<p class="list-empty">Ainda sem pilotos.</p>';
    $('#events-list').innerHTML=cache.events.slice(0,6).map(e=>`<div class="list-row"><span><b>${esc(e.name)}</b><small>${esc(e.venue)} · ${new Date(e.start_date).toLocaleDateString('pt-PT')}</small></span><i>${e.entries_count} INSCRITOS</i></div>`).join('')||'<p class="list-empty">Ainda sem provas.</p>';
    $('#sessions-list').innerHTML=cache.sessions.slice(0,8).map(s=>`<div class="list-row"><span><b>${esc(s.event_name)} · ${esc(s.name)}</b><small>${esc(s.session_type)} · ${esc(s.classification_mode)}</small></span><div class="row-actions"><i>${esc(s.status).toUpperCase()}</i>${s.status==='scheduled'?`<button data-session-action="start" data-id="${esc(s.id)}">INICIAR</button>`:s.status==='live'?`<button data-session-action="finish" data-id="${esc(s.id)}">TERMINAR</button>`:''}</div></div>`).join('')||'<p class="list-empty">Ainda sem sessões.</p>';
    $('#media-list').innerHTML=cache.media.slice(0,5).map(m=>`<div class="list-row"><span><b>${esc(m.title||m.filename)}</b><small>${esc(m.event_name||'Sem prova')} · ${m.is_public?'PÚBLICA':'PRIVADA'}</small></span><a href="${esc(m.url)}" target="_blank">ABRIR ↗</a></div>`).join('')||'<p class="list-empty">Ainda sem fotografias.</p>';
    document.querySelectorAll('[data-session-action]').forEach(button=>button.addEventListener('click',async()=>{button.disabled=true;try{await json(`/api/admin/sessions/${button.dataset.id}/${button.dataset.sessionAction}`,{});await refresh();}catch(e){button.disabled=false;alert(e.message);}}));
  }
  function fillSelects() {
    const eventOptions='<option value="">Escolher prova</option>'+cache.events.map(e=>`<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('');
    ['#session-event','#entry-event','#media-event'].forEach(sel=>$(sel).innerHTML=sel==='#media-event'?'<option value="">Sem prova associada</option>'+cache.events.map(e=>`<option value="${esc(e.id)}">${esc(e.name)}</option>`).join(''):eventOptions);
    $('#entry-driver').innerHTML='<option value="">Escolher piloto</option>'+cache.drivers.filter(d=>d.active).map(d=>`<option value="${esc(d.id)}">${esc(d.car_number)} · ${esc(d.name)}</option>`).join('');
    $('#media-driver').innerHTML=$('#entry-driver').innerHTML.replace('Escolher piloto','Sem piloto associado');
    $('#live-session').innerHTML='<option value="">Escolher sessão</option>'+cache.sessions.filter(s=>s.status==='live').map(s=>`<option value="${esc(s.id)}">${esc(s.event_name)} · ${esc(s.name)}</option>`).join('');
  }
  $('#driver-form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget),data=Object.fromEntries(f.entries());formStatus('#driver-status','A criar piloto...');try{await json('/api/admin/drivers',data);e.target.reset();formStatus('#driver-status','Conta criada com sucesso.');await refresh();}catch(err){formStatus('#driver-status',err.message,true);}});
  $('#event-form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget),data=Object.fromEntries(f.entries());if(data.start_date)data.start_date=new Date(data.start_date).toISOString();if(data.end_date)data.end_date=new Date(data.end_date).toISOString();formStatus('#event-status','A criar prova...');try{await json('/api/admin/events',data);e.target.reset();formStatus('#event-status','Prova criada.');await refresh();}catch(err){formStatus('#event-status',err.message,true);}});
  $('#session-form').addEventListener('submit',async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget).entries());formStatus('#session-status','A criar sessão...');try{await json('/api/admin/sessions',data);e.target.reset();formStatus('#session-status','Sessão criada.');await refresh();}catch(err){formStatus('#session-status',err.message,true);}});
  $('#entry-form').addEventListener('submit',async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget).entries());formStatus('#entry-status','A guardar inscrição...');try{await json('/api/admin/entries',data);formStatus('#entry-status','Inscrição criada e transponder associado.');await refresh();}catch(err){formStatus('#entry-status',err.message,true);}});
  $('#session-event').addEventListener('change',async e=>{const target=$('#entries-list');if(!e.target.value){target.innerHTML='';return;}try{const data=await api(`/api/admin/entries?event=${encodeURIComponent(e.target.value)}`);target.innerHTML=data.entries.map(x=>`<div class="list-row"><span><b>${esc(x.car_number)} · ${esc(x.driver_name)}</b><small>${esc(x.transponder_code||'Sem transponder')}</small></span><i>${esc(x.category)}</i></div>`).join('')||'<p class="list-empty">Sem inscrições nesta prova.</p>';}catch(err){target.textContent=err.message;}});
  $('#entry-event').addEventListener('change',async e=>{try{const d=await api(`/api/admin/entries?event=${encodeURIComponent(e.target.value)}`);$('#entries-list').innerHTML=d.entries.map(x=>`<div class="list-row"><span><b>${esc(x.car_number)} · ${esc(x.driver_name)}</b><small>${esc(x.transponder_code||'Sem transponder')}</small></span></div>`).join('')||'<p class="list-empty">Sem inscrições nesta prova.</p>';}catch{}});
  $('#live-session').addEventListener('change',async e=>{const select=$('#lap-entry');select.innerHTML='<option value="">A carregar...</option>';try{const s=cache.sessions.find(x=>x.id===e.target.value);if(!s){select.innerHTML='<option value="">Seleciona primeiro a sessão</option>';return;}const d=await api(`/api/admin/entries?event=${encodeURIComponent(s.event_id)}`);select.innerHTML='<option value="">Selecionar piloto</option>'+d.entries.map(x=>`<option value="${esc(x.id)}">${esc(x.car_number)} · ${esc(x.driver_name)}</option>`).join('');}catch(err){select.innerHTML=`<option value="">${esc(err.message)}</option>`;}});
  $('#manual-lap-form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget),seconds=Number(f.get('lap_seconds'));formStatus('#lap-status','A registar volta...');try{await json('/api/admin/timing/manual-lap',{session_id:f.get('session_id'),entry_id:f.get('entry_id'),lap_time_ms:Math.round(seconds*1000),note:f.get('note')});formStatus('#lap-status','Volta guardada. A classificação pública será atualizada.');await refresh();}catch(err){formStatus('#lap-status',err.message,true);}});
  $('#media-form').addEventListener('submit',async e=>{
    e.preventDefault();
    const form=e.currentTarget, data=new FormData(form), files=data.getAll('file'), btn=form.querySelector('button');
    if(btn.disabled)return;
    const failed=[];
    btn.disabled=true;
    try{
      for(const [i,file] of files.entries()){
        formStatus('#media-status', 'A carregar '+(i+1)+' de '+files.length+'…');
        data.set('file',file);
        try{await api('/api/admin/media',{method:'POST',body:data})}
        catch(error){failed.push(file.name+' — '+error.message)}
      }
      const visibility=data.has('is_public')?'Públicas':'Privadas';
      form.reset();
      await refresh();
      formStatus('#media-status', visibility+' · '+(files.length-failed.length)+' de '+files.length+' guardadas. '+failed.join(' / '),!!failed.length);
    }finally{btn.disabled=false}
  });
  document.querySelectorAll('[data-year]').forEach(x=>x.textContent=new Date().getFullYear());
  refresh();
})();
