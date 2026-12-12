// System file access monitoring for ConsentFlow
(function() {
  if (window.__CONSENTFLOW_SYSTEM_LOADED__) return;
  window.__CONSENTFLOW_SYSTEM_LOADED__ = true;

  const domain = () => {
    try { return window.location.hostname || 'unknown-domain'; } 
    catch { return 'unknown-domain'; }
  };

  const post = (type, details) => {
    try {
      window.postMessage({
        source: 'CONSENTFLOW_SYSTEM_MONITOR',
        type,
        domain: domain(),
        url: window.location.href,
        details: details || null,
        timestamp: Date.now()
      }, '*');
    } catch {
      // ignore
    }
  };

  // Monitor File API access
  const originalFileReader = window.FileReader;
  window.FileReader = function() {
    const reader = new originalFileReader();
    
    const originalReadAsDataURL = reader.readAsDataURL.bind(reader);
    reader.readAsDataURL = function(file) {
      post('FILE_READ', {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        readMethod: 'readAsDataURL',
        isLocalFile: file.size > 0 && file.name.includes('/') || !file.name.includes('.')
      });
      return originalReadAsDataURL(file);
    };

    const originalReadAsText = reader.readAsText.bind(reader);
    reader.readAsText = function(file) {
      post('FILE_READ', {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        readMethod: 'readAsText',
        isLocalFile: file.size > 0 && file.name.includes('/') || !file.name.includes('.')
      });
      return originalReadAsText(file);
    };

    return reader;
  };

  // Monitor file input changes
  document.addEventListener('change', (e) => {
    if (e.target && e.target.type === 'file') {
      const files = Array.from(e.target.files || []);
      files.forEach(file => {
        post('FILE_SELECTED', {
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          inputId: e.target.id || 'unknown',
          isLocalFile: true
        });
      });
    }
  });

  // Monitor canvas getImageData (potential screenshot)
  const originalGetImageData = HTMLCanvasElement.prototype.getImageData;
  HTMLCanvasElement.prototype.getImageData = function(sx, sy, sw, sh) {
    post('CANVAS_ACCESS', {
      method: 'getImageData',
      width: sw,
      height: sh,
      canvasId: this.id || 'unknown'
    });
    return originalGetImageData.apply(this, arguments);
  };

  // Monitor toDataURL (potential image export)
  const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = function(type, quality) {
    post('CANVAS_EXPORT', {
      method: 'toDataURL',
      mimeType: type,
      quality: quality,
      canvasId: this.id || 'unknown'
    });
    return originalToDataURL.apply(this, arguments);
  };

  // Monitor WebRTC screen sharing
  if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
    const originalGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getDisplayMedia = function(constraints) {
      post('SCREEN_SHARE_START', {
        constraints: constraints,
        method: 'getDisplayMedia'
      });
      return originalGetDisplayMedia(constraints).then(stream => {
        post('SCREEN_SHARE_GRANTED', {
          streamId: stream.id,
          tracks: stream.getTracks().map(t => ({
            kind: t.kind,
            label: t.label,
            enabled: t.enabled
          }))
        });
        return stream;
      });
    };
  }

  // Monitor clipboard access
  document.addEventListener('paste', (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    items.forEach(item => {
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) {
          post('CLIPBOARD_FILE', {
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type
          });
        }
      }
    });
  });

  // Monitor IndexedDB access
  const originalOpen = window.indexedDB.open;
  window.indexedDB.open = function(name, version) {
    post('DATABASE_ACCESS', {
      method: 'open',
      databaseName: name,
      version: version
    });
    return originalOpen.apply(this, arguments);
  };

  console.log('ConsentFlow System Monitor loaded');
})();
