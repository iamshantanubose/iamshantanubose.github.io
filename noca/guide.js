const copyText = async (button, text) => {
  const was = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; button.classList.add('ok'); }
  catch { button.textContent = 'Select it'; }
  setTimeout(() => { button.textContent = was; button.classList.remove('ok'); }, 1800);
};

// Every command box gets a Copy button; each command sits in its own line so wrapped lines are easy to tell apart.
for (const pre of document.querySelectorAll('pre')) {
  const text = pre.textContent;
  const button = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Copy' });
  button.setAttribute('aria-label', 'Copy: ' + text.split('\n')[0].slice(0, 60));
  button.onclick = () => copyText(button, text);
  pre.replaceChildren(...text.split('\n').map(line => Object.assign(document.createElement('code'), { textContent: line })), button);
}
const share = document.querySelector('#share');
share.onclick = () => copyText(share, location.origin + location.pathname);

const tabs = [...document.querySelectorAll('[role=tab]')];
const pick = tab => tabs.forEach(t => {
  const on = t === tab;
  t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
  document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
});
tabs.forEach((tab, i) => {
  tab.onclick = () => pick(tab);
  tab.onkeydown = e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { const next = tabs[(i + step + tabs.length) % tabs.length]; pick(next); next.focus(); }
  };
});
