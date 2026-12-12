async function requestStatus() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
      resolve(res || null);
    });
  });
}

async function reinjectAll() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'REINJECT_ALL' }, (res) => {
      resolve(res || null);
    });
  });
}

function renderStatus(status) {
  const activeCountEl = document.getElementById('activeCount');
  const activeSitesEl = document.getElementById('activeSites');
  const listEl = document.getElementById('siteList');
  const logoEl = document.querySelector('.logo');

  const activeCount = status && typeof status.activeCount === 'number' ? status.activeCount : 0;
  const sites = status && Array.isArray(status.activeSites) ? status.activeSites : [];

  activeCountEl.textContent = String(activeCount);
  activeSitesEl.textContent = String(sites.length);

  // Add or remove active class from logo based on active permissions
  if (logoEl) {
    if (activeCount > 0) {
      logoEl.classList.add('active');
    } else {
      logoEl.classList.remove('active');
    }
  }

  listEl.innerHTML = '';
  if (sites.length === 0) {
    listEl.innerHTML = '<div class="hint">No active camera/microphone/location detected right now.</div>';
    return;
  }

  for (const s of sites) {
    const div = document.createElement('div');
    div.className = 'site';

    const left = document.createElement('div');
    left.className = 'left';

    const domain = document.createElement('div');
    domain.className = 'domain';
    domain.textContent = s.domain || 'unknown';

    const perms = document.createElement('div');
    perms.className = 'perms';
    perms.textContent = (s.permissions || []).join(', ');

    left.appendChild(domain);
    left.appendChild(perms);

    const badge = document.createElement('div');
    badge.className = 'badge';
    badge.textContent = 'ACTIVE';

    div.appendChild(left);
    div.appendChild(badge);
    listEl.appendChild(div);
  }
}

async function refresh() {
  const status = await requestStatus();
  renderStatus(status);
}

document.getElementById('btnRefresh').addEventListener('click', refresh);

document.getElementById('btnReinject').addEventListener('click', async () => {
  document.getElementById('btnReinject').textContent = 'Fixing...';
  await reinjectAll();
  document.getElementById('btnReinject').textContent = 'Fix After Enable';
  await refresh();
});

refresh();
