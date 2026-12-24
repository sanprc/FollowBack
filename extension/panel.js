// FollowBack — panel que se abre sobre Instagram.
// Solo lee: nunca sigue, deja de seguir ni da like. No pide contraseña.
(() => {
  const prev = document.getElementById('followback-host');
  if (prev) { prev.remove(); return; } // tocar el botón otra vez lo cierra

  const IG = { 'x-ig-app-id': '936619743392459', 'x-requested-with': 'XMLHttpRequest' };
  const uid = (document.cookie.match(/ds_user_id=(\d+)/) || [])[1];
  const KEY = 'followback_' + uid;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const HOLO = 'linear-gradient(125deg,#D9DCE4 0%,#F4C9EC 28%,#CDBDFF 52%,#B9F2E1 76%,#F4E6B4 100%)';
  const today = () => new Date().toLocaleDateString('es-CR', { day: 'numeric', month: 'short' });
  const now = () => new Date().toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' });

  // ---------- datos guardados (en este navegador, por cuenta) ----------
  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!d) { // trae revisiones hechas antes con Claude, si las hay
      try {
        const o = JSON.parse(localStorage.getItem('claude_ig_snapshot_san_prc18_v2') || localStorage.getItem('claude_ig_snapshot_san_prc18') || 'null');
        if (o && o.followers) {
          const info = o.info || Object.fromEntries(Object.entries(o.names || {}).map(([k, n]) => [k, { n }]));
          const dt = o.date ? (/T\d/.test(o.date) ? new Date(o.date).toLocaleString('es-CR', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : o.date) : 'tu revisión anterior';
          d = { last: { followers: o.followers, following: o.following || [], info, date: dt }, history: [] };
        }
      } catch (e) {}
    }
    return d || { last: null, history: [] };
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }

  // ---------- Instagram ----------
  async function me() {
    try {
      const r = await fetch(`/api/v1/users/${uid}/info/`, { headers: IG }).then(r => r.json());
      if (r.user) return { u: r.user.username, n: r.user.full_name, p: r.user.profile_pic_url };
    } catch (e) {}
    for (const i of document.querySelectorAll('img[alt]')) {
      const m = i.alt.match(/(?:perfil de|profile picture)\s+(\S+)/i);
      if (m && i.closest('a[href="/' + m[1] + '/"]')) return { u: m[1], n: '', p: i.src };
    }
    return { u: 'tu cuenta', n: '', p: '' };
  }
  async function all(kind, onStep) {
    const out = []; let max = '';
    for (let i = 0; i < 300; i++) {
      const res = await fetch(`/api/v1/friendships/${uid}/${kind}/?count=100${max ? '&max_id=' + max : ''}`, { headers: IG });
      if (res.status === 429) throw new Error('lento');
      const r = await res.json();
      out.push(...(r.users || []).map(u => ({ u: u.username, n: u.full_name, p: u.profile_pic_url })));
      onStep(out.length);
      if (!r.next_max_id) break;
      max = r.next_max_id;
      await new Promise(s => setTimeout(s, 700));
    }
    return out;
  }

  // ---------- interfaz ----------
  const host = document.createElement('div');
  host.id = 'followback-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483646';
  const root = host.attachShadow({ mode: 'open' });
  document.documentElement.appendChild(host);

  root.innerHTML = `<style>
  :host{all:initial}
  *{box-sizing:border-box;margin:0}
  .veil{position:fixed;inset:0;background:rgba(43,35,80,.35);backdrop-filter:blur(2px)}
  .panel{position:fixed;top:0;right:0;bottom:0;width:min(420px,100vw);background:#fff;color:#2B2350;font:15px/1.45 "Inter",system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;flex-direction:column;box-shadow:-20px 0 60px rgba(43,35,80,.25);animation:in .25s ease-out}
  @keyframes in{from{transform:translateX(30px);opacity:0}}
  @keyframes sweep{to{transform:rotate(360deg)}}
  @media (prefers-reduced-motion:reduce){.panel,.sweep{animation:none!important}}
  h1,h2,.brand,.big{font-family:"Space Grotesk","Inter",system-ui,sans-serif;font-weight:700;letter-spacing:-.01em}
  button,a{font:inherit;color:inherit}
  button{cursor:pointer}
  :focus-visible{outline:3px solid #7B5CE6;outline-offset:2px}
  .holo{background:${HOLO};background-size:180% 180%}
  .top{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .brand{display:flex;align-items:center;gap:8px;font-size:21px}
  .icon-btn{width:40px;height:40px;border:0;border-radius:12px;background:rgba(255,255,255,.6);display:flex;align-items:center;justify-content:center}
  .link{border:0;background:none;font-weight:600;font-size:14px;display:flex;align-items:center;gap:4px;min-height:40px}
  .scroll{flex:1;overflow-y:auto}
  .cta{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:56px;border:0;border-radius:18px;background:#2B2350;color:#fff;font-weight:600;font-size:17px}
  .cta:hover{background:#3B2F6E}
  .card{background:linear-gradient(135deg,#F4F5F8,#ECE7FB);border:1px solid #DCDDE6;border-radius:20px}
  .muted{color:#6B6478}
  .feat{display:flex;gap:12px;align-items:flex-start}
  .feat i{width:32px;height:32px;border-radius:10px;background:#F1EEFA;display:flex;align-items:center;justify-content:center;flex:none}
  .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:14px}
  .stat{background:rgba(255,255,255,.6);border-radius:14px;padding:10px 12px}
  .stat b{display:block;font-family:"Space Grotesk",system-ui,sans-serif;font-size:24px;line-height:1}
  .stat span{font-size:12px;color:#3E3566}
  .stat.dark{background:#2B2350;color:#fff}.stat.dark span{color:#E6E1F5}
  .tabs{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:14px 20px 4px}
  .tabs button{flex:none;border:0;border-radius:12px;min-height:40px;padding:0 13px;background:#EEEFF4;font-weight:600;font-size:14px}
  .tabs button.on{background:#2B2350;color:#fff}
  .tabs small{opacity:.7;margin-left:3px;font-size:13px}
  .search{display:flex;align-items:center;gap:8px;background:#EEEFF4;border-radius:14px;padding:0 14px;min-height:46px;margin:10px 20px 6px}
  .search input{border:0;background:transparent;font:16px Inter,system-ui,sans-serif;color:#2B2350;flex:1;outline:none;min-width:0}
  .list{display:flex;flex-direction:column;gap:8px;padding:6px 20px 20px}
  .person{display:flex;align-items:center;gap:12px;padding:10px;border-radius:16px;border:1px solid #E2E3EB;text-decoration:none;color:#2B2350;background:#fff}
  .person:hover{border-color:#CDBDFF;background:#FAF8FF}
  .ava{width:48px;height:48px;border-radius:50%;flex:none;padding:2px;background:${HOLO}}
  .ava img,.ava div{width:100%;height:100%;border-radius:50%;object-fit:cover;background:#ECE7FB;display:flex;align-items:center;justify-content:center;font:700 18px "Space Grotesk",system-ui;color:#2B2350;border:2px solid #fff}
  .who{min-width:0;flex:1}
  .who b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .who span{display:block;font-size:13px;color:#6B6478;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .tag{flex:none;font-size:12px;font-weight:600;padding:6px 10px;border-radius:999px}
  .t-fue{background:#F7DDF1;color:#8A1F6E}.t-new{background:#D6F8EC;color:#0F5E47}.t-no{background:#EEEFF4;color:#2B2350}
  .empty{text-align:center;color:#6B6478;padding:30px 10px}
  .bar{height:10px;border-radius:6px;background:#4A3D80;overflow:hidden}
  .bar div{height:100%;border-radius:6px;background:linear-gradient(90deg,#F4C9EC,#CDBDFF,#8EF0CF);transition:width .3s}
  .chip{font-size:13px;font-weight:600;padding:6px 10px;border-radius:999px;display:inline-block}
  </style>
  <div class="veil" id="veil"></div>
  <section class="panel" role="dialog" aria-label="FollowBack"><div id="panel" style="flex:1;display:flex;flex-direction:column;min-height:0"></div><p class="muted" style="text-align:center;font-size:12px;padding:10px 0 calc(10px + env(safe-area-inset-bottom));border-top:1px solid #E2E3EB">Creada por <b style="color:#2B2350">Sandra Piscoya</b></p></section>`;

  const panel = root.getElementById('panel');
  const close = () => host.remove();
  root.getElementById('veil').onclick = close;
  const onKey = e => { if (e.key === 'Escape' && document.getElementById('followback-host')) { close(); removeEventListener('keydown', onKey, true); } };
  addEventListener('keydown', onKey, true);

  const LOGO = c => `<svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="17" cy="17" r="9" fill="none" stroke="${c}" stroke-width="2.5" opacity=".6"/><circle cx="17" cy="17" r="3.5" fill="#7B5CE6"/><path d="M17 17 L29 8" stroke="#7B5CE6" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  const X = c => `<button class="icon-btn" id="x" aria-label="Cerrar"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/></svg></button>`;
  const ARROW = `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const bindX = () => { const x = root.getElementById('x'); if (x) x.onclick = close; };
  const avatar = x => `<span class="ava">${x && x.p ? `<img src="${esc(x.p)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div>${esc(((x && (x.n || x.u)) || '?')[0].toUpperCase())}</div>`}</span>`;

  let data = load(), account = null, result = null, tab = 'fueron', q = '';

  // ---------- 1 · Inicio ----------
  function inicio() {
    const last = data.last;
    panel.innerHTML = `
    <div class="holo" style="padding:22px 22px 34px;position:relative;overflow:hidden">
      <svg width="300" height="300" viewBox="0 0 300 300" aria-hidden="true" style="position:absolute;right:-130px;top:-130px;opacity:.35"><circle cx="150" cy="150" r="140" fill="none" stroke="#fff" stroke-width="2"/><circle cx="150" cy="150" r="98" fill="none" stroke="#fff" stroke-width="2"/><circle cx="150" cy="150" r="56" fill="none" stroke="#fff" stroke-width="2"/></svg>
      <div class="top" style="position:relative"><span class="brand">${LOGO('#2B2350')}FollowBack</span>${X('#2B2350')}</div>
      <h1 style="font-size:40px;line-height:1.02;margin-top:48px;position:relative">Mira quién te sigue de verdad.</h1>
      <p style="margin-top:12px;color:#3E3566;font-size:16px;position:relative">Revisa tus seguidores, quién no te sigue de vuelta y quién se fue, sin dar tu contraseña.</p>
    </div>
    <div class="scroll" style="padding:24px 22px;display:flex;flex-direction:column;gap:18px">
      <div class="card" style="padding:16px;display:flex;align-items:center;gap:14px">
        ${avatar(account)}
        <div style="min-width:0"><div class="muted" style="font-size:13px">Cuenta abierta en Instagram</div><div style="font-weight:600;font-size:17px;overflow:hidden;text-overflow:ellipsis">@${esc(account ? account.u : '…')}</div></div>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style="margin-left:auto;flex:none"><circle cx="12" cy="12" r="10" fill="#2F9E44"/><path d="M7 12.5l3 3 7-7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </div>
      <button class="cta" id="go">Revisar mi cuenta <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="#8EF0CF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      ${last ? `<p class="muted" style="text-align:center;font-size:14px;margin-top:-6px">Última revisión: ${esc(last.date)}${data.history.length ? ` · <button class="link" id="hist" style="display:inline-flex;min-height:0;color:#7B5CE6">ver historial</button>` : ''}</p>` : ''}
      <div style="display:flex;flex-direction:column;gap:14px;margin-top:4px">
        <div class="feat"><i><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="#7B5CE6" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="#7B5CE6" stroke-width="2"/></svg></i><div><b style="font-weight:600">Sin contraseña</b><div class="muted" style="font-size:14px">Usa la sesión que ya tienes abierta.</div></div></div>
        <div class="feat"><i><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" fill="none" stroke="#7B5CE6" stroke-width="2" stroke-linecap="round"/></svg></i><div><b style="font-weight:600">Guarda cada revisión</b><div class="muted" style="font-size:14px">Así te dice quién se fue y quién llegó.</div></div></div>
        <div class="feat"><i><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" fill="none" stroke="#7B5CE6" stroke-width="2" stroke-linejoin="round"/></svg></i><div><b style="font-weight:600">Solo lee</b><div class="muted" style="font-size:14px">Nunca sigue, deja de seguir ni da like.</div></div></div>
      </div>
    </div>`;
    bindX();
    root.getElementById('go').onclick = escanear;
    const h = root.getElementById('hist'); if (h) h.onclick = historial;
  }

  // ---------- 2 · Cargando ----------
  async function escanear() {
    panel.innerHTML = `
    <div style="flex:1;display:flex;flex-direction:column;align-items:center;padding:22px;color:#fff;background:radial-gradient(circle at 50% 30%,#4A3B86 0%,#2B2350 62%)">
      <div class="top" style="align-self:stretch"><span class="brand">FollowBack</span><button class="link" id="cancel" style="color:#E6E1F5">Cancelar</button></div>
      <div style="position:relative;width:240px;height:240px;margin-top:50px">
        <svg width="240" height="240" viewBox="0 0 280 280" aria-hidden="true" style="position:absolute;inset:0"><circle cx="140" cy="140" r="134" fill="none" stroke="#5A4C93" stroke-width="2"/><circle cx="140" cy="140" r="94" fill="none" stroke="#5A4C93" stroke-width="2"/><circle cx="140" cy="140" r="54" fill="none" stroke="#5A4C93" stroke-width="2"/><circle cx="140" cy="140" r="14" fill="#E7A8F0"/><circle cx="210" cy="78" r="7" fill="#8EF0CF"/><circle cx="74" cy="196" r="6" fill="#8EF0CF"/><circle cx="190" cy="214" r="5" fill="#CDBDFF"/></svg>
        <svg class="sweep" width="240" height="240" viewBox="0 0 280 280" aria-hidden="true" style="position:absolute;inset:0;animation:sweep 2.4s linear infinite"><defs><linearGradient id="hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F4C9EC"/><stop offset=".5" stop-color="#CDBDFF"/><stop offset="1" stop-color="#B9F2E1"/></linearGradient></defs><path d="M140 140 L140 6 A134 134 0 0 1 256 73 Z" fill="url(#hg)" opacity=".35"/><path d="M140 140 L256 73" stroke="#B9F2E1" stroke-width="3" stroke-linecap="round"/></svg>
      </div>
      <h1 style="font-size:32px;line-height:1.05;margin-top:40px;text-align:center">Escaneando tu cuenta…</h1>
      <p style="margin-top:10px;color:#E6E1F5;text-align:center">No cierres esta pestaña. Tarda unos segundos.</p>
      <div style="align-self:stretch;margin-top:32px;display:flex;flex-direction:column;gap:14px">
        <div><div style="display:flex;justify-content:space-between;margin-bottom:8px"><span>Seguidores</span><b id="c1" style="color:#8EF0CF;font-weight:600">0</b></div><div class="bar"><div id="b1" style="width:3%"></div></div></div>
        <div><div style="display:flex;justify-content:space-between;margin-bottom:8px"><span>Seguidos</span><b id="c2" style="color:#E6E1F5;font-weight:600">en espera</b></div><div class="bar"><div id="b2" style="width:0"></div></div></div>
      </div>
      <p id="err" style="margin-top:20px;color:#F4C9EC;text-align:center"></p>
    </div>`;
    let cancelled = false;
    root.getElementById('cancel').onclick = () => { cancelled = true; inicio(); };
    const $ = id => root.getElementById(id);
    let totF = 0, totG = 0;
    try {
      const r = await fetch(`/api/v1/users/${uid}/info/`, { headers: IG }).then(r => r.json()).catch(() => ({}));
      if (r.user) { totF = r.user.follower_count; totG = r.user.following_count; }
    } catch (e) {}
    const pct = (n, t) => t ? Math.min(100, Math.round(n / t * 100)) + '%' : Math.min(95, 5 + n / 10) + '%';
    try {
      const fo = await all('followers', n => { if (cancelled) throw new Error('x'); $('c1').textContent = totF ? `${n} de ${totF}` : n; $('b1').style.width = pct(n, totF); });
      $('b1').style.width = '100%';
      const fg = await all('following', n => { if (cancelled) throw new Error('x'); $('c2').textContent = totG ? `${n} de ${totG}` : n; $('c2').style.color = '#8EF0CF'; $('b2').style.width = pct(n, totG); });
      if (cancelled) return;
      procesar(fo, fg);
    } catch (e) {
      if (cancelled || !$('err')) return;
      $('err').textContent = e.message === 'lento' ? 'Instagram pidió una pausa. Espera unos minutos y vuelve a intentarlo.' : 'No se pudo leer tu cuenta. Revisa que tengas la sesión abierta y vuelve a intentarlo.';
    }
  }

  function procesar(fo, fg) {
    const info = {};
    if (data.last && data.last.info) Object.assign(info, data.last.info);
    [...fo, ...fg].forEach(x => info[x.u] = x);
    const F = fo.map(x => x.u), G = fg.map(x => x.u), fs = new Set(F), gs = new Set(G);
    const prev = data.last;
    const pf = prev ? new Set(prev.followers) : null;
    result = {
      F, G, info, prevDate: prev ? prev.date : null,
      fueron: prev ? prev.followers.filter(u => !fs.has(u)) : null,
      noSiguen: G.filter(u => !fs.has(u)),
      nuevos: prev ? F.filter(u => !pf.has(u)) : null,
      noSigues: F.filter(u => !gs.has(u)),
      seguidores: F, seguidos: G
    };
    const stamp = `${today()}, ${now()}`;
    data.history.unshift({ date: today(), time: now(), nF: F.length, nG: G.length, fueron: result.fueron || [], nuevos: result.nuevos || [] });
    data.history = data.history.slice(0, 30);
    const slim = {}; for (const k in info) slim[k] = { n: info[k].n || '' };
    data.last = { followers: F, following: G, info: slim, date: stamp };
    save(data);
    tab = result.fueron && result.fueron.length ? 'fueron' : 'noSiguen'; q = '';
    resultados();
  }

  // ---------- 3 · Resultados ----------
  const TABS = [['fueron', 'Se fueron'], ['noSiguen', 'No te siguen'], ['nuevos', 'Nuevos'], ['noSigues', 'No sigues'], ['seguidores', 'Seguidores'], ['seguidos', 'Seguidos']];
  const TAG = { fueron: ['Se fue', 't-fue'], noSiguen: ['No te sigue', 't-no'], nuevos: ['Nuevo', 't-new'], noSigues: ['Te sigue', 't-no'], seguidores: ['', ''], seguidos: ['', ''] };
  function titular(r) {
    if (r.fueron === null) return 'Primera revisión lista';
    const n = r.fueron.length;
    if (n === 0) return 'Nadie te dejó de seguir';
    return n === 1 ? '1 persona te dejó de seguir' : `${n} personas te dejaron de seguir`;
  }
  function resultados() {
    const r = result;
    const sub = r.prevDate ? `Comparado con ${esc(r.prevDate)}` : 'La próxima vez te digo quién se fue y quién llegó.';
    const third = r.nuevos === null ? `<div class="stat dark"><b>${r.noSiguen.length}</b><span>no te siguen</span></div>` : `<div class="stat dark"><b>+${r.nuevos.length}</b><span>${r.nuevos.length === 1 ? 'nuevo' : 'nuevos'}</span></div>`;
    panel.innerHTML = `
    <div class="holo" style="padding:20px 20px 18px">
      <div class="top"><span class="brand">${LOGO('#2B2350')}FollowBack</span><div style="display:flex;gap:6px;align-items:center"><button class="link" id="hist">Historial ${ARROW}</button>${X('#2B2350')}</div></div>
      <h1 style="font-size:28px;line-height:1.05;margin-top:6px">${titular(r)}</h1>
      <p style="margin-top:6px;font-size:14px;color:#3E3566">${sub}</p>
      <div class="stats"><div class="stat"><b>${r.F.length}</b><span>seguidores</span></div><div class="stat"><b>${r.G.length}</b><span>seguidos</span></div>${third}</div>
    </div>
    <div class="tabs" id="tabs" role="tablist"></div>
    <label class="search"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="#6B6478" stroke-width="2"/><path d="M20 20l-4-4" stroke="#6B6478" stroke-width="2" stroke-linecap="round"/></svg><input id="q" type="search" placeholder="Buscar usuario o nombre" aria-label="Buscar"></label>
    <div class="scroll"><div class="list" id="list"></div></div>
    <div style="padding:12px 20px;border-top:1px solid #E2E3EB"><button class="cta" id="again" style="min-height:48px;font-size:15px;background:#EEEFF4;color:#2B2350">Volver a revisar</button></div>`;
    bindX();
    root.getElementById('hist').onclick = historial;
    root.getElementById('again').onclick = escanear;
    const qi = root.getElementById('q'); qi.value = q; qi.oninput = () => { q = qi.value; lista(); };
    pestañas(); lista();
  }
  function pestañas() {
    const t = root.getElementById('tabs');
    t.innerHTML = TABS.map(([k, l]) => `<button role="tab" data-k="${k}" class="${k === tab ? 'on' : ''}" aria-selected="${k === tab}">${l}${result[k] ? `<small>${result[k].length}</small>` : ''}</button>`).join('');
    t.onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.k; pestañas(); lista(); } };
  }
  function lista() {
    const el = root.getElementById('list');
    const arr = result[tab];
    if (arr === null) { el.innerHTML = `<p class="empty">Esto lo sabrás desde tu segunda revisión. Vuelve a abrir FollowBack otro día.</p>`; return; }
    const s = q.trim().toLowerCase();
    const shown = arr.filter(u => (u + ' ' + ((result.info[u] || {}).n || '')).toLowerCase().includes(s));
    if (!shown.length) { el.innerHTML = `<p class="empty">${s ? 'Nadie con ese nombre en esta lista.' : 'Nadie en esta lista. ¡Bien!'}</p>`; return; }
    const [tl, tc] = TAG[tab];
    el.innerHTML = shown.slice(0, 600).map(u => { const x = result.info[u] || { u };
      return `<a class="person" href="/${encodeURIComponent(u)}/" target="_blank" rel="noopener">${avatar({ ...x, u })}<span class="who"><b>@${esc(u)}</b><span>${esc(x.n || (tab === 'fueron' && !x.p ? 'puede haber cambiado de usuario' : ''))}</span></span>${tl ? `<span class="tag ${tc}">${tl}</span>` : ''}</a>`; }).join('');
  }

  // ---------- 4 · Historial ----------
  function historial() {
    const H = data.history;
    const pts = H.slice(0, 6).reverse();
    const max = Math.max(...pts.map(p => p.nF), 1), min = Math.min(...pts.map(p => p.nF), max);
    const hgt = n => 40 + (max === min ? 40 : Math.round((n - min) / (max - min) * 50));
    panel.innerHTML = `
    <div style="padding:20px 20px 6px" class="top"><div style="display:flex;align-items:center;gap:10px"><button class="icon-btn" id="back" aria-label="Volver" style="background:#EEEFF4"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="#2B2350" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span class="brand">Historial</span></div>${X('#2B2350')}</div>
    <div class="scroll" style="padding:8px 20px 20px">
      <h1 style="font-size:28px;line-height:1.05">Tus seguidores, revisión a revisión</h1>
      ${pts.length ? `<div class="card" style="margin-top:16px;padding:16px 16px 12px">
        <div class="muted" style="display:flex;justify-content:space-between;font-size:13px"><span>Seguidores</span><span>Últimas ${pts.length} revisiones</span></div>
        <div style="display:flex;align-items:flex-end;gap:12px;height:120px;margin-top:10px">${pts.map((p, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px"><b style="font-size:13px;${i === pts.length - 1 ? 'color:#6B3FD6' : ''}">${p.nF}</b><div style="width:100%;height:${hgt(p.nF)}px;border-radius:10px;background:${i === pts.length - 1 ? 'linear-gradient(180deg,#F4C9EC,#7B5CE6)' : '#CDBDFF'}"></div></div>`).join('')}</div>
        <div class="muted" style="display:flex;gap:12px;margin-top:6px;font-size:12px;text-align:center">${pts.map(p => `<span style="flex:1">${esc(p.date)}</span>`).join('')}</div>
      </div>` : ''}
      <div style="display:flex;flex-direction:column;gap:12px;margin-top:16px">
      ${H.length ? H.map(h => `<div style="border:1px solid #E2E3EB;border-radius:18px;padding:14px 16px">
        <div style="display:flex;justify-content:space-between;align-items:baseline"><b class="big" style="font-size:18px">${esc(h.date)}</b><span class="muted" style="font-size:13px">${esc(h.time)} · ${h.nF} seguidores</span></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><span class="chip t-fue">−${h.fueron.length} ${h.fueron.length === 1 ? 'se fue' : 'se fueron'}</span><span class="chip t-new">+${h.nuevos.length} ${h.nuevos.length === 1 ? 'nuevo' : 'nuevos'}</span></div>
        ${h.fueron.length || h.nuevos.length ? `<div class="muted" style="margin-top:10px;font-size:14px;overflow-wrap:anywhere">${h.fueron.length ? 'Se fueron: ' + h.fueron.map(u => '@' + esc(u)).join(', ') : ''}${h.fueron.length && h.nuevos.length ? '<br>' : ''}${h.nuevos.length ? 'Llegaron: ' + h.nuevos.map(u => '@' + esc(u)).join(', ') : ''}</div>` : ''}
      </div>`).join('') : '<p class="empty">Todavía no hay revisiones guardadas.</p>'}
      </div>
    </div>`;
    bindX();
    root.getElementById('back').onclick = () => result ? resultados() : inicio();
  }

  if (!uid) {
    panel.innerHTML = `<div style="padding:24px"><div class="top"><span class="brand">${LOGO('#2B2350')}FollowBack</span>${X('#2B2350')}</div><h1 style="font-size:28px;margin-top:40px">Inicia sesión en Instagram</h1><p class="muted" style="margin-top:10px">FollowBack usa la sesión que tengas abierta. Entra a tu cuenta y vuelve a tocar el botón.</p></div>`;
    bindX();
    return;
  }
  inicio();
  me().then(a => { account = a; if (root.getElementById('go')) inicio(); });
})();
