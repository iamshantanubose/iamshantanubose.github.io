const REPO = 'iamshantanubose/iamshantanubose.github.io', BRANCH = 'main';
const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
let key = localStorage.ghkey || sessionStorage.ghkey || '', items = [], base = '', editing = null, busy = false;

const say = t => { $('#msg').textContent = t; };
const view = id => { for (const s of ['login', 'list', 'edit']) $('#' + s).hidden = s !== id; scrollTo(0, 0); };

async function gh(path, body, method) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    method: method || (body ? 'POST' : 'GET'), cache: 'no-store',
    headers: { Authorization: 'Bearer ' + key, Accept: 'application/vnd.github+json' },
    body: body && JSON.stringify(body) });
  if (!r.ok) throw Object.assign(new Error('GitHub ' + r.status), { status: r.status });
  return r.json();
}
const b64 = bytes => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(new Blob([bytes])); });
const plain = e => ({ 401: 'GitHub did not accept that key. Make a new one and paste it again.', 403: 'This key is not allowed to edit the website. It needs "Contents: Read and write".', 404: 'This key cannot see the website\'s repository.', 409: 'The website changed somewhere else. I loaded the newest version; please redo your change.', 422: 'The website changed somewhere else. I loaded the newest version; please redo your change.' }[e.status] || 'Could not reach GitHub. Check your internet and try again.');

async function load() {
  const head = await gh(`git/ref/heads/${BRANCH}`);
  const file = await gh(`contents/data.json?ref=${head.object.sha}`);
  base = head.object.sha;
  items = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g, '')), c => c.charCodeAt(0)))).items;
}

// One commit holds the list and any new files, so the website never shows half a change.
async function save(next, files, note) {
  const commit = await gh(`git/commits/${base}`), tree = [];
  for (const f of files) tree.push({ path: f.path, mode: '100644', type: 'blob', sha: (await gh('git/blobs', { content: await b64(f.data), encoding: 'base64' })).sha });
  tree.push({ path: 'data.json', mode: '100644', type: 'blob', content: JSON.stringify({ items: next }, null, 2) + '\n' });
  const t = await gh('git/trees', { base_tree: commit.tree.sha, tree });
  const c = await gh('git/commits', { message: note, tree: t.sha, parents: [base] });
  await gh(`git/refs/heads/${BRANCH}`, { sha: c.sha, force: false }, 'PATCH');
  base = c.sha; items = next;
}

async function run(work, done) {
  if (busy) return; busy = true;
  document.querySelectorAll('button').forEach(b => b.disabled = true);
  say('Saving…');
  try { await work(); draw(); view('list'); say(done); }
  catch (e) {
    say(e.say || plain(e));
    if (e.status === 401) { forget(); view('login'); }
    if (e.status === 409 || e.status === 422) { try { await load(); draw(); view('list'); } catch {} }
  }
  busy = false;
  document.querySelectorAll('button').forEach(b => b.disabled = false);
}
const LIVE = 'Published. The website updates in about a minute.';

function draw() {
  $('#rows').replaceChildren(...items.map((it, i) => {
    const up = el('button', { className: 'up', type: 'button', textContent: '↑', onclick: () => {
      const n = [...items]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; run(() => save(n, [], 'Move ' + it.title), LIVE); } });
    up.setAttribute('aria-label', 'Move up ' + it.title);
    return el('li', {}, el('button', { className: 'pick', type: 'button', onclick: () => edit(it) },
      el('img', { src: '../' + it.cover, alt: '' }),
      el('span', {}, el('b', { textContent: it.title }), el('small', { textContent: it.word + (it.hidden ? ' · hidden' : '') }))), up);
  }));
}

function edit(it) {
  editing = it; const f = $('#edit'); f.reset(); say('');
  $('#edit-title').textContent = it ? 'Edit guide' : 'Add a guide';
  $('#del').hidden = !it; $('#peek').hidden = !it;
  if (it) $('#peek').src = '../' + it.cover;
  const v = it || { title: '', line: '', word: '', reel: '', links: [] };
  for (const n of ['title', 'line', 'word', 'reel']) f.elements[n].value = v[n] || '';
  f.elements.url.value = v.links[0]?.url || ''; f.elements.label.value = v.links[0]?.label || 'Open the guide';
  f.elements.hidden.checked = !!v.hidden;
  view('edit');
}

async function cover(file) {
  const img = await createImageBitmap(file).catch(() => { throw { say: 'That picture could not be opened. Try a JPG, PNG or screenshot.' }; });
  const c = el('canvas', { width: 720, height: 1280 }), s = Math.max(720 / img.width, 1280 / img.height);
  c.getContext('2d').drawImage(img, (720 - img.width * s) / 2, (1280 - img.height * s) / 2, img.width * s, img.height * s);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', .85));
}
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'guide';

$('#edit').elements.cover.onchange = e => { const f = e.target.files[0]; if (f) { $('#peek').src = URL.createObjectURL(f); $('#peek').hidden = false; } };
$('#edit').onsubmit = e => {
  e.preventDefault();
  const f = e.target.elements, pic = f.cover.files[0], pdf = f.file.files[0], url = f.url.value.trim(), old = editing;
  const web = u => /^https?:\/\/\S+$/i.test(u);
  if (!old && !pic) return say('Please add a cover picture.');
  if (!pdf && !web(url) && url !== old?.links[0]?.url) return say('Add a PDF, or a link that starts with https://');
  if (!pdf && !url) return say('Add a PDF, or a link that starts with https://');
  if (f.reel.value.trim() && !web(f.reel.value.trim())) return say('The reel link should start with https://');
  if (pdf && pdf.size > 25e6) return say('That PDF is over 25 MB. Please use a smaller one.');
  run(async () => {
    const files = [], stamp = Date.now().toString(36);
    let id = old?.id || slug(f.word.value); if (!old) while (items.some(i => i.id === id)) id += '-2';
    const it = { ...old, id, word: f.word.value.trim().toUpperCase(), title: f.title.value.trim(), line: f.line.value.trim(), reel: f.reel.value.trim() };
    if (pic) { it.cover = `covers/${id}-${stamp}.jpg`; delete it.clip; delete it.focus; files.push({ path: it.cover, data: await cover(pic) }); }
    let link = url;
    if (pdf) { link = `files/${id}-${stamp}.pdf`; files.push({ path: link, data: pdf }); }
    it.links = [{ label: f.label.value.trim(), url: link }, ...(old?.links.slice(1) || [])];
    if (f.hidden.checked) it.hidden = true; else delete it.hidden;
    await save(old ? items.map(i => i.id === old.id ? it : i) : [it, ...items], files, (old ? 'Update ' : 'Add ') + it.title);
  }, LIVE);
};
$('#del').onclick = () => { if (confirm(`Remove "${editing.title}" from the website?`)) run(() => save(items.filter(i => i.id !== editing.id), [], 'Remove ' + editing.title), 'Removed. The website updates in about a minute.'); };
$('#add').onclick = () => edit(null);
$('#cancel').onclick = () => { say(''); view('list'); };

function forget() { key = ''; localStorage.removeItem('ghkey'); sessionStorage.removeItem('ghkey'); }
$('#out').onclick = () => { forget(); say('Locked.'); view('login'); };
async function enter() { try { say('Opening…'); await load(); draw(); say(''); view('list'); } catch (e) { if (e.status) forget(); say(plain(e)); view('login'); } }
$('#login').onsubmit = async e => {
  e.preventDefault(); key = $('#key').value.trim(); await enter();
  if (key) ($('#keep').checked ? localStorage : sessionStorage).ghkey = key;
  $('#key').value = '';
};
key ? enter() : view('login');
