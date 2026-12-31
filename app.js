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
const sheet = $('#sheet'), home = $('#home');

// The newest guide gets the big button; every other guide is one line in the list.
function draw([first, ...rest]) {
  const title = el('a', { href: '#' + first.id, textContent: first.title, onclick: e => { e.preventDefault(); open(first); } });
  const link = first.links[0];
  $('#lead').replaceChildren(el('h2', {}, title), el('p', { textContent: first.line }),
    first.links.length > 2 ? el('a', { className: 'go', href: '#' + first.id, textContent: `See all ${first.links.length} links`, onclick: e => { e.preventDefault(); open(first); } })
      : link ? el('a', { className: 'go', href: safe(link.url), textContent: link.label }) : '');
  $('#list').replaceChildren(...rest.map(it =>
    el('a', { className: 'row', href: '#' + it.id, textContent: it.title, onclick: e => { e.preventDefault(); open(it); } })));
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
    el('div', { className: 'quiet' }, it.reel ? el('a', { href: safe(it.reel), textContent: it.reel.includes('/p/') ? 'See the post' : 'Watch the reel' }) : '', copy)));
}

// Not a modal: the channel bar above the guide has to stay tappable, so only the home page is switched off.
function show(it) { fill(it); if (!sheet.open) sheet.show(); home.inert = true; sheet.scrollTop = 0; }
function hide() { home.inert = false; if (sheet.open) sheet.close(); sheet.replaceChildren(); }

// Each guide has its own address (#offline), so a DM can open it directly and Back closes it.
function open(it) { history.pushState({ in: 1 }, '', '#' + it.id); show(it); }
function route() {
  const it = items.find(i => i.id === decodeURIComponent(location.hash.slice(1)).toLowerCase());
  it ? show(it) : hide();
}
addEventListener('popstate', route);
addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.open) history.back(); });
addEventListener('click', e => { if (sheet.open && (e.target === document.body || e.target === document.documentElement)) history.back(); });

if (items.length) {
  draw(items);
  if (location.hash) {               // opened straight on a guide: put the home page behind it
    const h = location.hash; history.replaceState(null, '', location.pathname); 
    const it = items.find(i => '#' + i.id === h.toLowerCase()); if (it) open(it);
  }
}
