const STORAGE_KEY = 'consentflow-privacy-monitor';

/**
 * State shape:
 * {
 *   [domain]: {
 *     domain, url, firstSeen, lastAccess,
 *     permissions: {
 *       camera|microphone|location: {
 *         type, name, riskLevel, totalDuration, lastAccess, isActive, sessionStart
 *       }
 *     }
 *   }
 * }
 */
const state = {
  sites: {},
  activeByTab: {},
  activeCountByTab: {},
  activeCountGlobal: {}
};

function tabHasActive(tabId) {
  const keys = state.activeByTab[tabId];
  return Array.isArray(keys) && keys.length > 0;
}

function setTabBadge(tabId) {
  try {
    if (typeof tabId !== 'number') return;
    if (!chrome.action) return;

    // Always show extension enabled state (small dot).
    chrome.action.setBadgeText({ tabId, text: '●' });

    if (tabHasActive(tabId)) {
      chrome.action.setBadgeBackgroundColor({ tabId, color: '#10b981' });
      chrome.action.setTitle({ tabId, title: 'ConsentFlow: Extension ON (active permissions detected)' });
    } else {
      chrome.action.setBadgeBackgroundColor({ tabId, color: '#34d399' });
      chrome.action.setTitle({ tabId, title: 'ConsentFlow: Extension ON' });
    }
  } catch (e) {
    // ignore
  }
}

async function setEnabledBadgesForAllTabs() {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (!tab.id) continue;
      setTabBadge(tab.id);
    }
  } catch (e) {
    // ignore
  }
}

function getGlobalStatus() {
  let activeCount = 0;
  const siteMap = new Map();

  Object.keys(state.activeByTab).forEach((tabIdStr) => {
    const tabId = Number(tabIdStr);
    const keys = state.activeByTab[tabId];
    if (!Array.isArray(keys)) return;

    keys.forEach((k) => {
      activeCount += 1;
      const parts = k.split('::');
      const domain = parts[0];
      const perm = parts[1];
      if (!siteMap.has(domain)) siteMap.set(domain, new Set());
      siteMap.get(domain).add(perm);
    });
  });

  const activeSites = Array.from(siteMap.entries()).map(([domain, perms]) => ({
    domain,
    permissions: Array.from(perms)
  }));

  return {
    activeCount,
    activeSites
  };
}

function nowIso() {
  return new Date().toISOString();
}

function ensureSite(domain, url) {
  if (!state.sites[domain]) {
    state.sites[domain] = {
      domain,
      url: url || `https://${domain}/`,
      firstSeen: nowIso(),
      lastAccess: nowIso(),
      accessCount: 0,
      trustLevel: 'neutral',
      totalDurationMs: 0,
      activeSessionStartMs: null,
      permissions: {}
    };
  }
  state.sites[domain].lastAccess = nowIso();
  if (url) state.sites[domain].url = url;
  return state.sites[domain];
}

function siteHasAnyActivePermission(site) {
  try {
    return Object.values(site.permissions).some((p) => !!p.isActive);
  } catch (e) {
    return false;
  }
}

function ensurePermission(site, permissionType) {
  const meta = {
    camera: { name: 'Camera Access', riskLevel: 'medium' },
    microphone: { name: 'Microphone Access', riskLevel: 'medium' },
    location: { name: 'Location Access', riskLevel: 'high' }
  };

  if (!site.permissions[permissionType]) {
    site.permissions[permissionType] = {
      permissionId: permissionType,
      permissionName: meta[permissionType]?.name || permissionType,
      riskLevel: meta[permissionType]?.riskLevel || 'low',
      duration: 0,
      startTime: null,
      endTime: null,
      isActive: false,
      sessionStartMs: null
    };
  }
  return site.permissions[permissionType];
}

function startUsage(domain, url, permissionType, tabId) {
  console.log('ConsentFlow: Starting permission usage', { domain, permissionType, tabId });
  
  const site = ensureSite(domain, url);
  const perm = ensurePermission(site, permissionType);

  site.accessCount += 1;

  const globalKey = `${domain}::${permissionType}`;
  state.activeCountGlobal[globalKey] = (state.activeCountGlobal[globalKey] || 0) + 1;
  const globalCount = state.activeCountGlobal[globalKey];

  if (!perm.isActive && globalCount === 1) {
    perm.isActive = true;
    perm.startTime = nowIso();
    perm.endTime = null;
    perm.sessionStartMs = Date.now();
    console.log('ConsentFlow: Permission activated', { domain, permissionType });
  }

  // Website-level wall-clock timing: start when first permission becomes active.
  if (!site.activeSessionStartMs && siteHasAnyActivePermission(site)) {
    site.activeSessionStartMs = Date.now();
  }

  if (typeof tabId === 'number') {
    if (!state.activeCountByTab[tabId]) state.activeCountByTab[tabId] = {};
    if (!state.activeByTab[tabId]) state.activeByTab[tabId] = [];
    const key = `${domain}::${permissionType}`;
    state.activeCountByTab[tabId][key] = (state.activeCountByTab[tabId][key] || 0) + 1;
    if (!state.activeByTab[tabId].includes(key)) state.activeByTab[tabId].push(key);
    setTabBadge(tabId);
  }
}

function stopUsage(domain, permissionType, tabId) {
  const site = state.sites[domain];
  if (!site) return;
  const perm = site.permissions[permissionType];
  if (!perm) return;

  const key = `${domain}::${permissionType}`;

  if (state.activeCountGlobal[key]) {
    state.activeCountGlobal[key] = Math.max(0, state.activeCountGlobal[key] - 1);
    if (state.activeCountGlobal[key] === 0) {
      delete state.activeCountGlobal[key];
    }
  }
  const globalRemaining = state.activeCountGlobal[key] || 0;

  if (typeof tabId === 'number') {
    if (state.activeCountByTab[tabId] && state.activeCountByTab[tabId][key]) {
      state.activeCountByTab[tabId][key] = Math.max(0, state.activeCountByTab[tabId][key] - 1);
    }

    const remaining = state.activeCountByTab[tabId] ? (state.activeCountByTab[tabId][key] || 0) : 0;
    if (remaining > 0) {
      // Another active stream/track still exists; do not mark inactive.
      setTabBadge(tabId);
      return;
    }

    if (state.activeCountByTab[tabId]) {
      delete state.activeCountByTab[tabId][key];
      if (Object.keys(state.activeCountByTab[tabId]).length === 0) delete state.activeCountByTab[tabId];
    }
  }

  // Another tab (or another stream) is still active for this domain+permission.
  if (globalRemaining > 0) {
    if (typeof tabId === 'number' && state.activeByTab[tabId]) {
      state.activeByTab[tabId] = state.activeByTab[tabId].filter((k) => k !== key);
      if (state.activeByTab[tabId].length === 0) delete state.activeByTab[tabId];
      setTabBadge(tabId);
    }
    return;
  }

  if (perm.isActive && perm.sessionStartMs) {
    const delta = Date.now() - perm.sessionStartMs;
    perm.duration += delta;
  }

  perm.isActive = false;
  perm.sessionStartMs = null;
  perm.endTime = nowIso();
  site.lastAccess = nowIso();

  // Website-level wall-clock timing: stop when last permission becomes inactive.
  if (site.activeSessionStartMs && !siteHasAnyActivePermission(site)) {
    site.totalDurationMs += Date.now() - site.activeSessionStartMs;
    site.activeSessionStartMs = null;
  }

  if (typeof tabId === 'number' && state.activeByTab[tabId]) {
    state.activeByTab[tabId] = state.activeByTab[tabId].filter((k) => k !== key);
    if (state.activeByTab[tabId].length === 0) delete state.activeByTab[tabId];
    setTabBadge(tabId);
  }
}

function serializeForDashboard() {
  return Object.values(state.sites).map((site) => {
    const permissions = Object.values(site.permissions).map((p) => {
      const liveDelta = p.isActive && p.sessionStartMs ? (Date.now() - p.sessionStartMs) : 0;
      return {
        permissionId: p.permissionId,
        permissionName: p.permissionName,
        duration: p.duration + liveDelta,
        startTime: p.startTime ? p.startTime : nowIso(),
        endTime: p.endTime ? p.endTime : undefined,
        isActive: !!p.isActive,
        riskLevel: p.riskLevel
      };
    });

    const liveSiteDelta = site.activeSessionStartMs ? (Date.now() - site.activeSessionStartMs) : 0;
    const totalDuration = (site.totalDurationMs || 0) + liveSiteDelta;

    const hasHighRisk = permissions.some((p) => p.riskLevel === 'high');
    const trustLevel = hasHighRisk ? 'suspicious' : 'neutral';

    return {
      id: site.domain,
      domain: site.domain,
      url: site.url,
      favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(site.domain)}&sz=64`,
      permissions,
      totalDuration,
      firstAccess: site.firstSeen,
      lastAccess: site.lastAccess,
      accessCount: site.accessCount,
      trustLevel
    };
  });
}

async function pushToDashboard() {
  try {
    if (!runtimeAvailable()) return;

    // Convert state to array format
    const sitesArray = Object.values(state.sites).map(site => ({
      id: site.domain,
      domain: site.domain,
      url: site.url || null,
      favicon: site.favicon || null,
      permissions: Object.values(site.permissions || {}),
      totalDuration: site.totalDurationMs || 0,
      firstAccess: site.firstSeen || new Date().toISOString(),
      lastAccess: site.lastAccess || new Date().toISOString(),
      accessCount: site.accessCount || 0,
      trustLevel: site.trustLevel || 'neutral'
    }));

    // Send to content script for localStorage
    const tabs = await chrome.tabs.query({});
    tabs.forEach(tab => {
      try {
        if (tab.id) {
          chrome.tabs.sendMessage(tab.id, {
            type: 'CONSENTFLOW_SYNC',
            key: STORAGE_KEY,
            payload: sitesArray
          });
        }
      } catch {
        // ignore
      }
    });
  } catch (e) {
    // ignore
  }
}

async function logEventToDb(domain, url, permissionType, action, details, tabId) {
  try {
    await fetch('http://localhost:5050/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domain,
        url: url || null,
        permissionType,
        action,
        timestamp: new Date().toISOString(),
        details: details || null,
        tabId: typeof tabId === 'number' ? tabId : null
      })
    });
  } catch (e) {
    // ignore
  }
}

async function upsertWebsite(domain, url) {
  try {
    const site = state.sites[domain];
    if (!site) return;

    // Convert permissions to the format expected by the server
    const permissions = Object.values(site.permissions || {}).map(p => ({
      permissionId: p.permissionId,
      permissionName: p.permissionName,
      isActive: p.isActive,
      riskLevel: p.riskLevel,
      sessionStartMs: p.sessionStartMs,
      totalDuration: p.duration + (p.isActive && p.sessionStartMs ? (Date.now() - p.sessionStartMs) : 0)
    }));

    console.log('ConsentFlow: Sending website data to server', {
      domain,
      permissionsCount: permissions.length,
      activePermissions: permissions.filter(p => p.isActive).length
    });

    await fetch('http://localhost:5050/api/websites/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        websites: [{
          domain,
          url: url || null,
          favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`,
          permissions,
          totalDuration: site.totalDurationMs || 0,
          firstAccess: site.firstSeen || new Date().toISOString(),
          lastAccess: site.lastAccess || new Date().toISOString(),
          accessCount: site.accessCount || 0,
          trustLevel: site.trustLevel || 'neutral'
        }]
      })
    });

    console.log('ConsentFlow: Successfully sent data for', domain);
  } catch (e) {
    console.error('ConsentFlow: Failed to send website data:', e);
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === 'PERMISSION_START') {
    const tabId = sender && sender.tab ? sender.tab.id : undefined;
    startUsage(msg.domain, msg.url, msg.permissionType, tabId);
    logEventToDb(msg.domain, msg.url, msg.permissionType, 'start', msg.details, tabId);
    upsertWebsite(msg.domain, msg.url);
    pushToDashboard();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'PERMISSION_STOP') {
    const tabId = sender && sender.tab ? sender.tab.id : undefined;
    stopUsage(msg.domain, msg.permissionType, tabId);
    logEventToDb(msg.domain, msg.url, msg.permissionType, 'stop', msg.details, tabId);
    upsertWebsite(msg.domain, msg.url);
    pushToDashboard();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'DASHBOARD_PULL') {
    sendResponse({ ok: true, key: STORAGE_KEY, payload: serializeForDashboard() });
    return true;
  }

  if (msg.type === 'SYSTEM_ACCESS') {
    const tabId = sender && sender.tab ? sender.tab.id : undefined;
    logEventToDb(msg.domain, msg.url, 'system', msg.accessType, msg.details, tabId);
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'GET_STATUS') {
    sendResponse(getGlobalStatus());
    return true;
  }

  if (msg.type === 'REINJECT_ALL') {
    (async () => {
      try {
        const tabs = await chrome.tabs.query({});
        for (const tab of tabs) {
          if (!tab.id) continue;
          if (!tab.url || (!tab.url.startsWith('http://') && !tab.url.startsWith('https://'))) continue;

          try {
            await chrome.scripting.executeScript({
              target: { tabId: tab.id, allFrames: true },
              files: ['contentScript.js']
            });
          } catch (e) {
            // ignore per-tab failures
          }
        }

        await setEnabledBadgesForAllTabs();
        sendResponse({ ok: true });
      } catch (e) {
        sendResponse({ ok: false, error: String(e && e.message ? e.message : e) });
      }
    })();
    return true;
  }
});

// Stop any active permissions when a tab closes or navigates away.
try {
  chrome.tabs.onRemoved.addListener((tabId) => {
    const keys = state.activeByTab[tabId];
    if (!keys || keys.length === 0) return;

    keys.forEach((k) => {
      const parts = k.split('::');
      const domain = parts[0];
      const permissionType = parts[1];
      stopUsage(domain, permissionType, tabId);
    });

    setTabBadge(tabId);

    pushToDashboard();
  });

  // Also clean up when tab is updated (navigation)
  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    // Only clean up on major navigation changes (URL changes)
    if (changeInfo.url) {
      const keys = state.activeByTab[tabId];
      if (!keys || keys.length === 0) return;

      keys.forEach((k) => {
        const parts = k.split('::');
        const domain = parts[0];
        const permissionType = parts[1];
        stopUsage(domain, permissionType, tabId);
      });

      setTabBadge(tabId);
      pushToDashboard();
    }
  });
} catch (e) {
  // ignore
}

// When switching tabs, update the badge for the newly active tab.
try {
  chrome.tabs.onActivated.addListener(({ tabId }) => {
    setTabBadge(tabId);
  });
} catch (e) {
  // ignore
}

// Ensure the enabled badge shows even before any activity is detected.
try {
  chrome.runtime.onInstalled.addListener(() => {
    setEnabledBadgesForAllTabs();
  });
  chrome.runtime.onStartup.addListener(() => {
    setEnabledBadgesForAllTabs();
  });
  chrome.tabs.onUpdated.addListener((tabId) => {
    setTabBadge(tabId);
  });
} catch (e) {
  // ignore
}

// Periodic tick: keep durations moving for active sessions.
setInterval(() => {
  pushToDashboard();
}, 2000);
