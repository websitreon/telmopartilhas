// Partilhado pelas páginas estáticas e pelo aviso servido diretamente pelo Worker.
export const installBanner = `<a class="tp-install" href="/app">
<strong>Telmo Partilhas<i> no PC e no telemóvel</i></strong>
<b><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>Instalar aplicação</b></a>`;

export const installStyle = `
:root{--install-height:50px}
.tp-install{display:flex;align-items:center;justify-content:center;gap:22px;height:var(--install-height);width:100%;background:linear-gradient(105deg,#15c7b9,#40edd9 55%,#1bd6c6);font:700 14px/1.2 Arial,sans-serif;color:#061a1a;text-decoration:none}
.tp-install strong{color:#061a1a;white-space:nowrap}
.tp-install i{font-style:normal;font-weight:500}
.tp-install b{display:flex;align-items:center;gap:8px;white-space:nowrap;border-radius:6px;padding:8px 15px;background:#081619;color:white;font-size:13px;transition:background .18s}
.tp-install:hover b,.tp-install:focus-visible b{background:#20393c}
.tp-install:focus-visible{outline:3px solid white;outline-offset:-3px}
@media(max-width:540px){
.tp-install{gap:14px;font-size:13px}
.tp-install i{display:none}
.tp-install b{font-size:13px;padding:9px 11px}
}
@media(max-width:300px){.tp-install strong{display:none}}
@media(display-mode:standalone),(display-mode:minimal-ui){
:root{--install-height:0px}
.tp-install,.pit-links a[href="/app"]{display:none}
}
`;
