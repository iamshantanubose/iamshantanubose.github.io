// "See this roadmap" opens that stream's road.
for (const link of document.querySelectorAll('[data-go]')) link.onclick = e => {
  e.preventDefault();
  const tab = document.querySelector('#t-' + link.dataset.go);
  tab.click();
  tab.focus({ preventScroll: true });
  tab.parentElement.scrollIntoView({ block: 'start' });
};
