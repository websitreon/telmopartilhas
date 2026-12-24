(() => {
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ms = n => { if(n==null)return '—'; const x=Number(n),m=Math.floor(x/60000),s=Math.floor(x%60000/1000),z=x%1000;return `${m}:${String(s).padStart(2,'0')}.${String(z).padStart(3,'0')}`; };
  async function api(url, options={}) { const r=await fetch(url,{credentials:'same-origin',cache:'no-store',...options});const d=await r.json();if(!r.ok||d.ok===false)throw new Error(d.error||'Erro na operação.');return d; }
  async function showDashboard() {
    const [me,data]=await Promise.all([api('/api/driver/me'),api('/api/driver/summary')]);
    $('#portal-login').classList.add('hidden');$('#portal-dashboard').classList.remove('hidden');
    $('#driver-name').textContent=me.driver.name;$('#driver-meta').textContent=[me.driver.car_number ? `Nº ${me.driver.car_number}` : '',me.driver.category,me.driver.team].filter(Boolean).join(' · ');
    $('#my-images').innerHTML=(data.images||[]).map(x=>`<a class="photo" href="/api/media/${encodeURIComponent(x.id)}" target="_blank" rel="noopener"><img loading="lazy" src="/api/media/${encodeURIComponent(x.id)}" alt="${esc(x.title||'Fotografia do piloto')}"></a>`).join('')||'<p>Sem fotografias associadas.</p>';
    $('#personal-best').textContent=data.laps.length?'Melhor volta nas últimas '+data.laps.length+' passagens válidas · '+ms(Math.min(...data.laps.map(l=>l.lap_time_ms))):'';
    $('#driver-entries').innerHTML=data.entries.length?data.entries.map(x=>`<article class="portal-event"><b>${esc(x.event_name)}</b><small>${esc(x.car_number)} · ${esc(x.category)} · ${new Date(x.start_date).toLocaleDateString('pt-PT')}</small></article>`).join(''):'<div class="empty-state">Ainda não tens inscrições em provas.</div>';
    $('#driver-laps').innerHTML=data.laps.length?`<table class="data-table"><thead><tr><th>PROVA</th><th>SESSÃO</th><th>VOLTA</th><th>TEMPO</th><th>DATA</th></tr></thead><tbody>${data.laps.map(x=>`<tr><td>${esc(x.event_name)}</td><td>${esc(x.session_name)}</td><td>${x.lap_number}</td><td>${ms(x.lap_time_ms)}</td><td>${new Date(x.passed_at).toLocaleString('pt-PT')}</td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Ainda não tens voltas registadas.</div>';
  }
  $('#driver-login')?.addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.currentTarget),status=$('#login-status');status.textContent='A validar credenciais...';try{await api('/api/driver/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:fd.get('email'),password:fd.get('password')})});await showDashboard();}catch(err){status.textContent=err.message;}});
  $('#driver-logout')?.addEventListener('click',async()=>{try{await api('/api/driver/logout',{method:'POST'});}finally{location.reload();}});
  $('#change-password')?.addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.currentTarget),status=$('#password-status');status.textContent='A atualizar...';try{await api('/api/driver/password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({current_password:fd.get('current_password'),new_password:fd.get('new_password')})});status.textContent='Palavra-passe alterada. Volta a entrar.';setTimeout(()=>location.reload(),1200);}catch(err){status.textContent=err.message;}});
  document.querySelectorAll('[data-year]').forEach(x=>x.textContent=new Date().getFullYear());
  showDashboard().catch(()=>{});
})();
