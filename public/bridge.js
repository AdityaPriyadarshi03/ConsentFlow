// Bridge: receive real-time events from extension and update localStorage immediately
(function () {
  if (window.__CONSENTFLOW_BRIDGE_LOADED__) return;
  window.__CONSENTFLOW_BRIDGE_LOADED__ = true;

  const STORAGE_KEY = 'consentflow-privacy-monitor';

  // Listen for direct events from injected script via contentScript
  window.addEventListener('message', (event) => {
    if (!event || !event.data) return;
    const data = event.data;
    if (data.source !== 'CONSENTFLOW_PRIVACY_MONITOR') return;
    if (data.type !== 'PERMISSION_START' && data.type !== 'PERMISSION_STOP') return;

    try {
      // Update localStorage immediately so UI refreshes instantly
      const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      const site = existing.find((s) => s.domain === data.domain);
      if (site) {
        const perm = site.permissions?.find((p) => p.permissionId === data.permissionType);
        if (perm) {
          perm.isActive = (data.type === 'PERMISSION_START');
          perm.startTime = perm.isActive ? new Date().toISOString() : perm.startTime;
          perm.endTime = perm.isActive ? null : new Date().toISOString();
          site.lastAccess = new Date().toISOString();
        }
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
      // Notify React components
      window.dispatchEvent(new Event('consentflow-sync'));
    } catch {
      // ignore
    }
  });
})();
