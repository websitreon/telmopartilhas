(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date = value => value ? new Date(value).toLocaleDateString('pt-PT', { day:'2-digit', month:'short', year:'numeric' }) : 'Data a anunciar';
  const time = ms => {
    if (ms == null || !Number.isFinite(Number(ms))) return '—';
    const n = Number(ms), m = Math.floor(n / 60000), s = Math.floor((n % 60000) / 1000), milli = n % 1000;
    return `${m}:${String(s).padStart(2,'0')}.${String(milli).padStart(3,'0')}`;
  };
  async function api(url) { const r = await fetch(url, { credentials:'same-origin', cache:'no-store' }); const data = await r.json(); if (!r.ok || data.ok === false) throw new Error(data.error || `HTTP ${r.status}`); return data; }
  function table(rows) {
    return `<div class="live-table-wrap"><table class="data-table"><thead><tr><th>POS.</th><th>Nº</th><th>PILOTO</th><th>VOL.</th><th>TEMPO TOTAL</th><th>MELHOR VOLTA</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.position}</td><td><span class="car-number">${esc(r.car_number)}</span></td><td><b>${esc(r.driver_name)}</b><small style="display:block;color:#80908d">${esc(r.category || r.team || '')}</small></td><td>${r.lap_count}</td><td>${time(r.total_time_ms)}</td><td>${time(r.best_lap_ms)}</td></tr>`).join('') || '<tr><td colspan="6">Ainda sem passagens registadas.</td></tr>'}</tbody></table></div>`;
  }
  function liveCard(snapshot, target) {
    if (!target) return;
    if (!snapshot.live) {
      target.innerHTML = `<div class="live-empty"><span class="live-dot muted"></span><div><b>SEM SESSÕES EM DIRETO</b><small>Quando uma sessão começar, os tempos aparecem aqui automaticamente.</small></div></div><span class="live-watermark">LIVE</span>`;
      return;
    }
    target.innerHTML = `<div class="live-title"><div><p class="eyebrow"><span class="pulse"></span> EM DIRETO · ${esc(snapshot.session.event_name)}</p><h3>${esc(snapshot.session.name)}</h3><small>${esc(snapshot.session.venue || 'Pista')}</small></div><span class="pill-live">● LIVE</span></div>${table(snapshot.standings.slice(0,8))}<span class="live-watermark">LIVE</span>`;
  }
  async function loadHome() {
    try {
      const data = await api('/api/public/home');
      liveCard(data.live, $('#live-card'));
      const events = $('#events-grid');
      if (events) events.innerHTML = data.events.length ? data.events.map((e,i) => `<article class="event-card"><span class="event-index">${String(i+1).padStart(2,'0')}</span><span class="event-status">${e.status === 'live' ? '● EM DIRETO' : e.status === 'completed' ? 'CONCLUÍDA' : 'CALENDÁRIO'}</span><div><h3>${esc(e.name)}</h3><p>${esc(e.championship || '')}</p></div><div class="event-date"><span>${date(e.start_date)}</span><b>${esc(e.venue || e.circuit || 'Portugal')}</b></div></article>`).join('') : '<div class="empty-state">O calendário será anunciado em breve.</div>';
      const gallery = $('#gallery-preview');
      if (data.gallery.length) {
        const firstPhoto = data.gallery[0];
        const heroVisual = $('#hero-visual');
        if (heroVisual && firstPhoto) {
          const image = document.createElement('img');
          image.className = 'hero-photo';
          image.src = `/api/media/${encodeURIComponent(firstPhoto.id)}`;
          image.alt = esc(firstPhoto.title || 'Fotografia de Rallycross');
          image.loading = 'eager';
          heroVisual.prepend(image);
          heroVisual.classList.add('has-photo');
        }
      }
      if (gallery && data.gallery.length) gallery.innerHTML = data.gallery.slice(0,3).map((m,i) => `<a class="gallery-photo" href="/galeria.html"><img src="/api/media/${encodeURIComponent(m.id)}" alt="${esc(m.title || 'Fotografia Rallycross')}" loading="lazy"><figcaption>${esc(m.title || `Fotografia ${String(i+1).padStart(2,'0')}`)}<small>${esc(m.caption || '')}</small></figcaption></a>`).join('');
    } catch { liveCard({live:false}, $('#live-card')); const events=$('#events-grid'); if(events)events.innerHTML='<div class="empty-state">A plataforma está a ser preparada. Volta em breve.</div>'; }
  }
  async function loadDrivers() {
    const grid = $('#drivers-grid'); if (!grid) return;
    try { const data = await api('/api/public/drivers'); $('#driver-count').textContent = `${data.drivers.length} PILOTOS`; grid.innerHTML = data.drivers.length ? data.drivers.map(d => `<article class="driver-card"><div class="driver-number">${esc(d.car_number || '—')}</div><div><h3>${esc(d.name)}</h3><p>${esc(d.team || 'Equipa independente')}</p><small>${esc(d.category)}</small></div></article>`).join('') : '<div class="empty-state">Os pilotos inscritos serão publicados aqui.</div>'; }
    catch { grid.innerHTML='<div class="empty-state">Não foi possível carregar os pilotos.</div>'; }
  }
  async function loadGallery() {
    const grid = $('#gallery-grid'); if (!grid) return;
    try { const data = await api('/api/public/gallery'); $('#gallery-count').textContent = `${data.images.length} FOTOGRAFIAS`; grid.innerHTML = data.images.length ? data.images.map(m => `<figure class="gallery-photo" data-photo="${esc(m.url)}" data-caption="${esc(m.title || m.event_name || 'Telmo Partilhas')}"><img src="${esc(m.url)}" alt="${esc(m.title || 'Fotografia de Rallycross')}" loading="lazy"><figcaption>${esc(m.title || m.event_name || 'Rallycross')}<small>${esc(m.caption || m.event_name || '')}</small></figcaption></figure>`).join('') : '<div class="empty-state">Ainda não existem fotografias publicadas. As próximas imagens serão carregadas pela administração.</div>';
      grid.querySelectorAll('[data-photo]').forEach(item => item.addEventListener('click', () => { const box=$('#lightbox'); if(!box)return; $('#lightbox-image').src=item.dataset.photo; $('#lightbox-caption').textContent=item.dataset.caption; box.classList.add('open'); box.setAttribute('aria-hidden','false'); }));
    } catch { grid.innerHTML='<div class="empty-state">Não foi possível carregar a galeria.</div>'; }
  }
  async function loadClassifications() {
    const select = $('#session-select');
    if (!select && !$('#classification-live')) return;
    if (select) {
      try { const data = await api('/api/public/sessions'); select.innerHTML='<option value="">Seleciona uma sessão</option>'+data.sessions.map(s=>`<option value="${esc(s.id)}">${esc(s.event_name)} · ${esc(s.name)} (${s.status==='live'?'LIVE':'Finalizada'})</option>`).join('');
        select.addEventListener('change', () => loadStandings(select.value));
        if (data.sessions[0]) { select.value=data.sessions[0].id; await loadStandings(select.value); }
      } catch { $('#standings-table').innerHTML='<div class="empty-state">Ainda não existem resultados publicados.</div>'; }
    }
    async function refreshLive() { try { const live=await api('/api/public/live'); const target=$('#classification-live'); if(target)liveCard(live,target); } catch {} }
    await refreshLive(); setInterval(refreshLive, 4000);
  }
  async function loadStandings(sessionId) {
    const target=$('#standings-table'); if(!target||!sessionId){if(target)target.innerHTML='<div class="empty-state">Seleciona uma sessão para consultar a classificação.</div>';return;}
    target.innerHTML='<div class="empty-state">A carregar classificação...</div>';
    try { const data=await api(`/api/public/sessions/${encodeURIComponent(sessionId)}/standings`); target.innerHTML=table(data.standings); }
    catch { target.innerHTML='<div class="empty-state">Não foi possível carregar esta classificação.</div>'; }
  }
  function navigation() {
    const button=$('.menu-toggle'), nav=$('.main-nav');
    if(button&&nav)button.addEventListener('click',()=>{nav.classList.toggle('open');button.setAttribute('aria-expanded',String(nav.classList.contains('open')));});
    $('#lightbox-close')?.addEventListener('click',()=>$('#lightbox').classList.remove('open'));
    $('#lightbox')?.addEventListener('click',e=>{if(e.target.id==='lightbox')e.currentTarget.classList.remove('open');});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#lightbox')?.classList.remove('open');});
    document.querySelectorAll('[data-year]').forEach(x=>x.textContent=new Date().getFullYear());
  }
  navigation(); loadHome(); loadDrivers(); loadGallery(); loadClassifications();
})();
