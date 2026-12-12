(function () {
  if (window.__CONSENTFLOW_CS_LOADED__) {
    return;
  }
  window.__CONSENTFLOW_CS_LOADED__ = true;

  const STORAGE_KEY = 'consentflow-privacy-monitor';

  function runtimeAvailable() {
    try {
      return !!(window.chrome && chrome.runtime && chrome.runtime.id);
    } catch {
      return false;
    }
  }

  function safeSendMessage(message, callback) {
    try {
      if (!runtimeAvailable()) return;
      chrome.runtime.sendMessage(message, callback);
    } catch {
      // Extension context invalidated / not available
    }
  }

  function safeGetURL(path) {
    try {
      if (!runtimeAvailable()) return null;
      return chrome.runtime.getURL(path);
    } catch {
      return null;
    }
  }

  function isDashboardPage() {
    try {
      const h = window.location.hostname;
      return h === 'localhost' || h === '127.0.0.1';
    } catch {
      return false;
    }
  }

  function getDomain() {
    try {
      return window.location.hostname || 'unknown-domain';
    } catch {
      return 'unknown-domain';
    }
  }

  function getUrl() {
    try {
      return window.location.href;
    } catch {
      return '';
    }
  }

  // Bridge: receive aggregated data from background and write into localStorage for the dashboard
  try {
    if (runtimeAvailable()) {
      chrome.runtime.onMessage.addListener((msg) => {
        if (!msg || msg.type !== 'CONSENTFLOW_SYNC') return;

        try {
          if (!isDashboardPage()) return;

          localStorage.setItem(msg.key || STORAGE_KEY, JSON.stringify(msg.payload || []));
          window.dispatchEvent(new Event('consentflow-sync'));
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // ignore
  }

  // Inject system monitor script
  try {
    const s = document.createElement('script');
    const systemUrl = safeGetURL('systemMonitor.js');
    if (systemUrl) {
      s.src = systemUrl;
      s.async = false;
      (document.documentElement || document.head || document.body).appendChild(s);
      s.onload = () => s.remove();
    }
  } catch {
    // ignore
  }

  // Inject hook into the page "main world" so it can intercept Meet/Zoom code.
  try {
    const s = document.createElement('script');
    const injectedUrl = safeGetURL('injected.js');
    if (!injectedUrl) return;
    s.src = injectedUrl;
    s.async = false;
    (document.documentElement || document.head || document.body).appendChild(s);
    s.onload = () => s.remove();
  } catch {
    // ignore
  }

  // Forward events from injected.js -> background service worker
  window.addEventListener('message', (event) => {
    if (!event || !event.data) return;
    const data = event.data;
    
    // Handle privacy monitor events
    if (data.source === 'CONSENTFLOW_PRIVACY_MONITOR') {
      console.log('ConsentFlow: Content script received message', data);
      if (data.type !== 'PERMISSION_START' && data.type !== 'PERMISSION_STOP') return;

      console.log('ConsentFlow: Forwarding to background', data.type, data.permissionType);
      safeSendMessage({
        type: data.type,
        domain: data.domain,
        url: data.url,
        permissionType: data.permissionType,
        details: data.details || null
      });
    }
    
    // Handle system monitor events
    if (data.source === 'CONSENTFLOW_SYSTEM_MONITOR') {
      console.log('ConsentFlow: System monitor event', data);
      safeSendMessage({
        type: 'SYSTEM_ACCESS',
        domain: data.domain,
        url: data.url,
        accessType: data.type,
        details: data.details || null
      });
    }
  });

  // Only instrument APIs on normal pages (not extension pages)
  if (!window || !navigator) return;

  function sendStart(permissionType) {
    safeSendMessage({
      type: 'PERMISSION_START',
      domain: getDomain(),
      url: getUrl(),
      permissionType
    });
  }

  function sendStop(permissionType) {
    safeSendMessage({
      type: 'PERMISSION_STOP',
      domain: getDomain(),
      permissionType
    });
  }

  // On dashboard tab load, pull the latest snapshot once
  try {
    safeSendMessage({ type: 'DASHBOARD_PULL' }, (res) => {
      if (!res || !res.ok) return;
      try {
        if (!isDashboardPage()) return;
        localStorage.setItem(res.key || STORAGE_KEY, JSON.stringify(res.payload || []));
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
})();
