const $ = s => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const safe = u => { try { return /^https?:$/.test(new URL(u, location.href).protocol) ? u : '#'; } catch { return '#'; } };

// Moving clip when there is one, otherwise the still cover.
function media(it) {
  if (!it.clip || calm) return el('img', { className: 'media', src: safe(it.cover), alt: '' });
  const v = el('video', { className: 'media', src: safe(it.clip), poster: safe(it.cover), muted: true, loop: true, playsInline: true, autoplay: true });
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  return v;
}

const { items: all } = await (await fetch('data.json', { cache: 'no-cache' })).json();
const items = all.filter(i => !i.hidden);
const sheet = $('#sheet');
const glow = it => { $('#glow').src = safe(it.cover); };

function drawHero(it) {
  const frame = el('button', { className: 'frame', onclick: () => open(it) }, media(it));
  frame.setAttribute('aria-label', 'Open ' + it.title);
  if (it.focus != null) frame.style.setProperty('--focus', it.focus + '%');
  const first = it.links[0];
  $('#hero').replaceChildren(frame, el('div', { className: 'say' },
    el('h1', { textContent: it.title }), el('p', { textContent: it.line }),
    first ? el('a', { className: 'go', href: safe(first.url), textContent: first.label }) : ''));
  glow(it);
}

function drawGrid(list) {
  $('#grid').replaceChildren(...list.map(it => {
    const pic = el('span', { className: 'pic' }, el('img', { className: 'media', src: safe(it.cover), alt: '', loading: 'lazy', decoding: 'async' }));
    const a = el('a', { className: 'tile', href: '#' + it.id }, pic, el('b', { textContent: it.title }));
    a.onclick = e => { e.preventDefault(); open(it, pic); };
    return a;
  }));
}

function fill(it) {
  const copy = el('button', { type: 'button', textContent: 'Copy link', onclick: async () => {
    try { await navigator.clipboard.writeText(location.href); copy.textContent = 'Copied'; }
    catch { copy.textContent = 'Could not copy'; }
  } });
  const close = el('button', { className: 'close', type: 'button', textContent: '×', onclick: () => history.back() });
  close.setAttribute('aria-label', 'Close');
  sheet.replaceChildren(close, el('div', { className: 'top' }, media(it)), el('div', { className: 'body' },
    el('h2', { id: 'sheet-title', textContent: it.title }), el('p', { textContent: it.line }),
    el('div', { className: 'links' }, ...it.links.map((l, i) => el('a', { className: 'go' + (i ? ' alt' : ''), href: safe(l.url), textContent: l.label }))),
    el('div', { className: 'quiet' }, it.reel ? el('a', { href: safe(it.reel), textContent: 'Watch the reel' }) : '', copy)));
}

function show(it, from) {
  const go = () => { fill(it); glow(it); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; };
  if (!from || calm || !document.startViewTransition) return go();
  from.style.viewTransitionName = 'cover';
  document.startViewTransition(() => { from.style.viewTransitionName = ''; go(); sheet.querySelector('.top').style.viewTransitionName = 'cover'; });
}
function hide() { if (sheet.open) sheet.close(); sheet.replaceChildren(); glow(items[0]); }

// Each guide has its own address (#offline), so a DM can open it directly and Back closes it.
function open(it, from) { history.pushState({ in: 1 }, '', '#' + it.id); show(it, from); }
function route() {
  const it = items.find(i => i.id === decodeURIComponent(location.hash.slice(1)).toLowerCase());
  it ? show(it) : hide();
}
addEventListener('popstate', route);
sheet.addEventListener('cancel', e => { e.preventDefault(); history.back(); });
sheet.addEventListener('click', e => { if (e.target === sheet) history.back(); });

const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
$('#q').addEventListener('input', e => {
  const raw = e.target.value.trim(), q = norm(raw);
  const hit = items.filter(i => !q || norm(i.word + ' ' + i.title + ' ' + i.line).includes(q));
  drawGrid(q ? hit : items.slice(1));   // the newest one is already the big one on top
  $('#none').hidden = hit.length > 0;
  $('#none').textContent = hit.length ? '' : `Nothing for "${raw}" yet. Clear the box to see every guide.`;
});
$('#q').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const q = norm(e.target.value), it = items.find(i => norm(i.word) === q);
  if (it) { e.preventDefault(); e.target.blur(); open(it); }
});

if (items.length) {
  drawHero(items[0]); drawGrid(items.slice(1));
  if (location.hash) {               // opened straight on a guide: put the home page behind it
    const h = location.hash; history.replaceState(null, '', location.pathname); 
    const it = items.find(i => '#' + i.id === h.toLowerCase()); if (it) open(it);
  }
}
