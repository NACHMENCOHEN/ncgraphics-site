/* NC Graphics: interactive demo of a management system. Every page reads its content from window.DEMO (see the
   per-system file). Nothing is saved and no real data is shown: all names and numbers are made up for the demo. */
(function () {
  const D = window.DEMO, he = D.lang === 'he';
  const L = he
    ? { demo: 'הדגמה', bar: 'זו הדגמה של המערכת. כל השמות והמספרים לדוגמה בלבד.', want: 'אני רוצה מערכת כזו', back: 'חזרה לאתר', what: 'מה עושים כאן?', saved: 'בהדגמה לא שומרים נתונים. במערכת האמיתית זה נשמר מיד.', menu: '☰ תפריט', hintT: 'לחצו מסביב', hintB: 'אפשר לעבור בין הדפים בתפריט, ללחוץ על שורות בטבלאות ולפתוח כרטיסים ודוחות.', ok: 'הבנתי', search: 'חיפוש…', close: 'סגור' }
    : { demo: 'Demo', bar: 'This is a demo of the system. All names and numbers are examples only.', want: 'I want a system like this', back: 'Back to site', what: 'What is this page for?', saved: 'Nothing is saved in the demo. In the real system this is saved instantly.', menu: '☰ Menu', hintT: 'Click around', hintB: 'Use the menu to move between pages, click rows in tables and open cards and reports.', ok: 'Got it', search: 'Search…', close: 'Close' };
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s);
  document.documentElement.lang = D.lang; document.documentElement.dir = he ? 'rtl' : 'ltr';
  document.title = D.title + ' · ' + L.demo + ' · NC Graphics';

  const mail = 'mailto:ncgraphics2023@gmail.com?subject=' + encodeURIComponent(he ? `אני רוצה ${D.title}` : `I want a ${D.title.toLowerCase()}`) + '&body=' + encodeURIComponent(he
    ? `שלום נחמן,\n\nראיתי את ההדגמה של ${D.title} באתר, ואני מעוניין במערכת כזו.\n\nשם המוסד:\nטלפון:\nמה חשוב לי במערכת:\n\nתודה`
    : `Hi Nachman,\n\nI saw the demo of the ${D.title.toLowerCase()} on your website and I'm interested in a system like this.\n\nOrganisation name:\nPhone:\nWhat matters most to us:\n\nThanks`);
  const nav = D.nav.map((n) => n.sec ? `<div class="sec">${n.sec}</div>` : `<button data-go="${n.id}"><i>${n.icon || '•'}</i>${n.label}</button>`).join('');
  document.body.innerHTML = `<div class="app">
   <aside class="nav" id="nav"><div class="brand"><span class="logo">${D.mark || 'NC'}</span><span><b>${D.inst}</b><small>${D.title}</small></span></div>${nav}
    <div class="foot">NC Graphics · ${L.demo}</div></aside>
   <div class="main">
    <div class="demo-bar"><b>${L.demo}</b><span>${L.bar}</span><span class="sp"></span><a class="o" href="${D.back || '/'}">${L.back}</a><a href="${mail}">${L.want}</a></div>
    <div class="top"><button class="menu" id="menuBtn">${L.menu}</button><div><h1 id="pt"></h1><div class="sub" id="ps"></div></div></div>
    <div class="content" id="ct"></div>
   </div></div>
   <div class="modal" id="modal"><div class="box"><div class="mh"><h2 id="mt"></h2><button id="mx" aria-label="${L.close}">×</button></div><div class="mb" id="mb"></div></div></div>
   <div class="toast" id="toast"></div>
   <div class="hint" id="hint"><b>👆 ${L.hintT}</b>${L.hintB}<br><button class="btn a" id="hintOk">${L.ok}</button></div>`;

  const B = {
    stats: (b) => `<div class="grid stats">${b.items.map(([ic, c, l, v, s]) => `<div class="stat"><span class="ic" style="background:${c}">${ic}</span><div><small>${l}</small><b class="num">${v}</b>${s ? `<em>${s}</em>` : ''}</div></div>`).join('')}</div>`,
    table: (b, k) => `<div class="card">${b.title ? `<h3>${b.title}${b.note ? `<span class="r">${b.note}</span>` : ''}</h3>` : ''}
      ${b.tools ? `<div class="tools"><input placeholder="${L.search}" data-filter="${k}">${(b.tools.selects || []).map((o) => `<select>${o.map((x) => `<option>${x}</option>`).join('')}</select>`).join('')}${(b.tools.btns || []).map((x) => `<button class="btn ${x[1] || ''} x">${x[0]}</button>`).join('')}</div>` : ''}
      <div class="tw"><table><thead><tr>${b.cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody id="tb${k}">${b.rows.map((r, i) => `<tr${b.detail ? ` class="ck" data-d="${b.detail}" data-i="${i}" data-k="${k}"` : ''}>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`,
    bars: (b) => `<div class="card"><h3>${b.title}</h3><div class="bd bars">${b.items.map(([l, v, m, c, t]) => `<div class="row"><span>${l}</span><span class="tr"><i style="width:${Math.round((v / m) * 100)}%;background:${c || 'var(--blue)'}"></i></span><b class="num">${t ?? v}</b></div>`).join('')}</div></div>`,
    form: (b) => `<div class="card"><h3>${b.title}</h3><div class="bd"><div class="form">${b.fields.map(([l, t, v]) => `<label>${l}${t === 'select' ? `<select>${v.map((o) => `<option>${o}</option>`).join('')}</select>` : `<input type="${t || 'text'}" value="${v || ''}">`}</label>`).join('')}</div><div style="margin-top:14px;display:flex;gap:10px"><button class="btn x">${b.btn}</button>${b.btn2 ? `<button class="btn g x">${b.btn2}</button>` : ''}</div></div></div>`,
    cal: (b) => { const h = he ? ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; let c = h.map((x) => `<div class="h">${x}</div>`).join('') + '<div style="background:none"></div>'.repeat(b.start); for (let d = 1; d <= b.days; d++) c += `<div><b>${b.label ? b.label(d) : d}</b>${(b.events[d] || []).map(([t, k]) => `<span class="ev ${k}">${t}</span>`).join('')}</div>`; return `<div class="card"><h3>${b.title}</h3><div class="bd"><div class="cal">${c}</div></div></div>`; },
    list: (b) => `<div class="card"><h3>${b.title}</h3><div class="bd list">${b.items.map(([c, t, s]) => `<div class="it"><span class="dot" style="background:${c}"></span><div><b>${t}</b><br><small>${s}</small></div></div>`).join('')}</div></div>`,
    pie: (b) => { const tot = b.items.reduce((a, x) => a + x[1], 0); let a0 = 0; const arcs = b.items.map(([, v, c]) => { const a1 = a0 + (v / tot) * Math.PI * 2, l = a1 - a0 > Math.PI ? 1 : 0, p = `M50 50 L${50 + 45 * Math.sin(a0)} ${50 - 45 * Math.cos(a0)} A45 45 0 ${l} 1 ${50 + 45 * Math.sin(a1)} ${50 - 45 * Math.cos(a1)}Z`; a0 = a1; return `<path d="${p}" fill="${c}"/>`; }).join(''); return `<div class="card"><h3>${b.title}</h3><div class="bd pie"><svg viewBox="0 0 100 100">${arcs}<circle cx="50" cy="50" r="22" fill="#fff"/></svg><ul>${b.items.map(([l, v, c]) => `<li><i style="background:${c}"></i>${l} · <b>${v}</b></li>`).join('')}</ul></div></div>`; },
    html: (b) => `<div class="card">${b.title ? `<h3>${b.title}</h3>` : ''}<div class="bd">${b.html}</div></div>`,
    two: (b, k) => `<div class="grid two">${b.blocks.map((x, i) => B[x.type](x, k + '_' + i)).join('')}</div>`,
  };
  let cur = null, tables = {};
  function show(id) {
    const s = D.screens[id]; if (!s) return; cur = id; tables = {};
    document.querySelectorAll('[data-go]').forEach((b) => b.classList.toggle('on', b.dataset.go === id));
    $('#pt').textContent = s.title; $('#ps').textContent = s.sub || '';
    const collect = (b, k) => { if (b.type === 'table') tables[k] = b; if (b.blocks) b.blocks.forEach((x, i) => collect(x, k + '_' + i)); };
    s.blocks.forEach((b, i) => collect(b, 'b' + i));
    $('#ct').innerHTML = (s.intro ? `<div class="intro"><span class="q">💡</span><div><b>${L.what}</b><ul>${s.intro.map((x) => `<li>${x}</li>`).join('')}</ul></div></div>` : '') + s.blocks.map((b, i) => B[b.type](b, 'b' + i)).join('');
    $('#nav').classList.remove('open'); window.scrollTo(0, 0);
    if (history.replaceState) history.replaceState(null, '', '#' + id);
  }
  function open(title, html) { $('#mt').innerHTML = title; $('#mb').innerHTML = html; $('#modal').classList.add('on'); }
  let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]'); if (g) { show(g.dataset.go); return; }
    const r = e.target.closest('tr.ck'); if (r) { const t = tables[r.dataset.k]; const [ti, h] = D.details[r.dataset.d](t.rows[+r.dataset.i], +r.dataset.i); open(ti, h); return; }
    const o = e.target.closest('[data-open]'); if (o) { const [ti, h] = D.details[o.dataset.open](null, 0); open(ti, h); return; }
    if (e.target.closest('.x')) { toast(L.saved); return; }
    if (e.target.id === 'mx' || e.target.id === 'modal') $('#modal').classList.remove('on');
    if (e.target.id === 'menuBtn') $('#nav').classList.toggle('open');
    if (e.target.id === 'hintOk') $('#hint').remove();
  });
  document.addEventListener('input', (e) => { const k = e.target.dataset.filter; if (!k) return; const q = e.target.value.trim().toLowerCase(); document.querySelectorAll(`#tb${k} tr`).forEach((tr) => { tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none'; }); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#modal').classList.remove('on'); });
  D.helpers = { B, toast };
  const start = location.hash.slice(1); show(D.screens[start] ? start : D.nav.find((n) => n.id).id);
})();
