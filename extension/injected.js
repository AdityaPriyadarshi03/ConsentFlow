(function () {
  function domain() {
    try { return window.location.hostname || 'unknown-domain'; } catch { return 'unknown-domain'; }
  }
  function url() {
    try { return window.location.href; } catch { return ''; }
  }

  function post(type, permissionType, details) {
    try {
      const message = {
        source: 'CONSENTFLOW_PRIVACY_MONITOR',
        type,
        domain: domain(),
        url: url(),
        permissionType,
        details: details || null,
        ts: Date.now()
      };
      console.log('ConsentFlow: Posting message', message);
      window.postMessage(message, '*');
    } catch (e) {
      console.error('ConsentFlow: Failed to post message', e);
    }
  }

  const watchedTracks = new Set();
  let pollTimer = null;
  let isCleanupMode = false;

  function ensurePoll() {
    try {
      if (pollTimer) return;
      pollTimer = setInterval(() => {
        try {
          // Skip polling if we're in cleanup mode
          if (isCleanupMode) return;
          
          watchedTracks.forEach((track) => {
            try {
              // Remove dead tracks.
              if (!track || (track.readyState && track.readyState === 'ended')) {
                watchedTracks.delete(track);
                return;
              }
              
              // Skip tracks that have been manually stopped
              if (track.__CONSENTFLOW_MANUALLY_STOPPED__) {
                return;
              }
              
              updateTrackState(track, 'track.poll');
            } catch {
              // ignore
            }
          });
        } catch {
          // ignore
        }
      }, 500);
    } catch {
      // ignore
    }
  }

  function permissionFromTrack(track) {
    if (!track || !track.kind) return null;
    if (track.kind === 'audio') return 'microphone';
    if (track.kind === 'video') return 'camera';
    return null;
  }

  function isTrackActive(track) {
    try {
      if (!track) return false;
      if (track.readyState && track.readyState !== 'live') return false;
      if (track.readyState === 'ended') return false;
      if (track.enabled === false) return false;
      // For microphone: if track is muted but enabled, consider it inactive for privacy purposes
      // For camera: muted tracks can still be active (video might be paused but camera is on)
      if (track.kind === 'audio' && track.muted === true && track.enabled === true) return false;
      return true;
    } catch {
      return false;
    }
  }

  function updateTrackState(track, via) {
    try {
      const perm = permissionFromTrack(track);
      if (!perm) return;

      const nextActive = isTrackActive(track);
      const prevActive = !!track.__CONSENTFLOW_TRACK_ACTIVE__;
      
      // Add debugging for camera tracks
      if (perm === 'camera') {
        console.log('ConsentFlow: Camera track state update', {
          via,
          nextActive,
          prevActive,
          enabled: track.enabled,
          muted: track.muted,
          readyState: track.readyState,
          manuallyStopped: track.__CONSENTFLOW_MANUALLY_STOPPED__
        });
      }
      
      if (nextActive === prevActive) return;

      track.__CONSENTFLOW_TRACK_ACTIVE__ = nextActive;
      post(nextActive ? 'PERMISSION_START' : 'PERMISSION_STOP', perm, { via: via || 'track.state' });
    } catch {
      // ignore
    }
  }

  function watchTrack(track) {
    try {
      const perm = permissionFromTrack(track);
      if (!perm) return;

      // Avoid attaching multiple listeners to the same track.
      if (track.__CONSENTFLOW_TRACK_WATCHED__) return;
      track.__CONSENTFLOW_TRACK_WATCHED__ = true;

      // Reset manually stopped flag for fresh tracking
      track.__CONSENTFLOW_MANUALLY_STOPPED__ = false;

      watchedTracks.add(track);
      ensurePoll();

      updateTrackState(track, 'track.watch');

      track.addEventListener('ended', () => {
        updateTrackState(track, 'track.ended');
        try {
          watchedTracks.delete(track);
          // Clear the inactive check interval
          if (track.__CONSENTFLOW_INACTIVE_INTERVAL) {
            clearInterval(track.__CONSENTFLOW_INACTIVE_INTERVAL);
          }
        } catch {
          // ignore
        }
      });
      
      // Also check for inactive state (when mic is turned off but track doesn't end)
      const checkInactive = () => {
        if (track.__CONSENTFLOW_TRACK_ACTIVE__ && !isTrackActive(track)) {
          updateTrackState(track, 'track.inactive');
          try {
            watchedTracks.delete(track);
          } catch {
            // ignore
          }
        }
      };
      
      // Check immediately and more frequently for quick updates
      checkInactive();
      const inactiveInterval = setInterval(checkInactive, 500);
      track.__CONSENTFLOW_INACTIVE_INTERVAL = inactiveInterval;

      // Many apps (Meet) toggle these instead of stopping the track.
      track.addEventListener('mute', () => {
        updateTrackState(track, 'track.mute');
      });
      track.addEventListener('unmute', () => {
        updateTrackState(track, 'track.unmute');
      });

      // Initial state check
      updateTrackState(track, 'track.initial');
    } catch {
      // ignore
    }
  }

  // Hook MediaStreamTrack.stop so we can detect when a site stops camera/mic without firing "ended".
  try {
    if (window.MediaStreamTrack && MediaStreamTrack.prototype && MediaStreamTrack.prototype.stop) {
      const originalStop = MediaStreamTrack.prototype.stop;
      MediaStreamTrack.prototype.stop = function () {
        try {
          updateTrackState(this, 'track.stop.before');
        } catch {
          // ignore
        }
        const res = originalStop.apply(this, arguments);
        try {
          updateTrackState(this, 'track.stop.after');
        } catch {
          // ignore
        }
        return res;
      };
    }
  } catch {
    // ignore
  }

  // Hook enabled toggles globally (Meet often uses track.enabled = false when muting)
  try {
    if (window.MediaStreamTrack && MediaStreamTrack.prototype && !MediaStreamTrack.prototype.__CONSENTFLOW_ENABLED_PATCHED__) {
      const desc = Object.getOwnPropertyDescriptor(MediaStreamTrack.prototype, 'enabled');
      if (desc && (typeof desc.get === 'function' || typeof desc.set === 'function')) {
        Object.defineProperty(MediaStreamTrack.prototype, '__CONSENTFLOW_ENABLED_PATCHED__', {
          value: true,
          configurable: true
        });

        Object.defineProperty(MediaStreamTrack.prototype, 'enabled', {
          configurable: true,
          enumerable: desc.enumerable,
          get: function () {
            return desc.get ? desc.get.call(this) : true;
          },
          set: function (val) {
            try {
              if (desc.set) desc.set.call(this, val);
              updateTrackState(this, 'track.enabled.set');
              return;
            } catch {
              // ignore
            }
            if (desc.set) return desc.set.call(this, val);
          }
        });
      }
    }
  } catch {
    // ignore
  }

  // When the tab navigates/closes, force-stop anything that might be active.
  try {
    const cleanupAllPermissions = (via) => {
      // Set cleanup mode to prevent polling from re-activating tracks
      isCleanupMode = true;
      
      // Stop all watched tracks and mark them as manually stopped
      watchedTracks.forEach((track) => {
        const perm = permissionFromTrack(track);
        if (perm) {
          // Mark track as manually stopped to prevent re-activation
          track.__CONSENTFLOW_MANUALLY_STOPPED__ = true;
          post('PERMISSION_STOP', perm, { via });
        }
      });
      watchedTracks.clear();
      
      // Also force-stop all permission types as fallback
      post('PERMISSION_STOP', 'camera', { via });
      post('PERMISSION_STOP', 'microphone', { via });
      post('PERMISSION_STOP', 'location', { via });
      
      // Clear the poll timer
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    window.addEventListener('pagehide', () => cleanupAllPermissions('pagehide'));
    window.addEventListener('beforeunload', () => cleanupAllPermissions('beforeunload'));
    window.addEventListener('unload', () => cleanupAllPermissions('unload'));
    
    // Also listen for visibility changes (tab switching)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        // For tab switching: only stop microphone, keep camera active
        watchedTracks.forEach((track) => {
          const perm = permissionFromTrack(track);
          if (perm === 'microphone') {
            // Mark microphone as manually stopped
            track.__CONSENTFLOW_MANUALLY_STOPPED__ = true;
            post('PERMISSION_STOP', perm, { via: 'visibilitychange.hidden' });
          }
          // Camera tracks remain active during tab switching
        });
      }
      // Note: Don't reset isCleanupMode here since it should only be managed by full cleanup
    });
  } catch {
    // ignore
  }

  // Hook getUserMedia
  try {
    const md = navigator.mediaDevices;
    if (md && md.getUserMedia) {
      const original = md.getUserMedia.bind(md);
      md.getUserMedia = async function (constraints) {
        console.log('ConsentFlow: getUserMedia called', constraints);
        try {
          const stream = await original(constraints);
          console.log('ConsentFlow: getUserMedia granted', stream.getTracks().map(t => ({ kind: t.kind, enabled: t.enabled })));

          stream.getTracks().forEach((track) => {
            console.log('ConsentFlow: Watching track', track.kind);
            watchTrack(track);
          });

          return stream;
        } catch (e) {
          console.log('ConsentFlow: getUserMedia denied', e);
          throw e;
        }
      };
    }
  } catch {
    // ignore
  }

  // Hook MediaStream track mutations (Meet can add/replace tracks after initial getUserMedia)
  try {
    if (window.MediaStream && MediaStream.prototype) {
      const origAddTrack = MediaStream.prototype.addTrack;
      if (origAddTrack) {
        MediaStream.prototype.addTrack = function (track) {
          try {
            if (track && track.kind === 'video') post('PERMISSION_START', 'camera', { via: 'stream.addTrack' });
            if (track && track.kind === 'audio') post('PERMISSION_START', 'microphone', { via: 'stream.addTrack' });
            watchTrack(track);
          } catch {
            // ignore
          }
          return origAddTrack.apply(this, arguments);
        };
      }

      const origRemoveTrack = MediaStream.prototype.removeTrack;
      if (origRemoveTrack) {
        MediaStream.prototype.removeTrack = function (track) {
          try {
            if (track && track.kind === 'video') post('PERMISSION_STOP', 'camera', { via: 'stream.removeTrack' });
            if (track && track.kind === 'audio') post('PERMISSION_STOP', 'microphone', { via: 'stream.removeTrack' });
          } catch {
            // ignore
          }
          return origRemoveTrack.apply(this, arguments);
        };
      }
    }
  } catch {
    // ignore
  }

  // Hook WebRTC track replacement (common in Meet when toggling camera)
  try {
    if (window.RTCRtpSender && RTCRtpSender.prototype && RTCRtpSender.prototype.replaceTrack) {
      const origReplace = RTCRtpSender.prototype.replaceTrack;
      RTCRtpSender.prototype.replaceTrack = function (newTrack) {
        try {
          const oldTrack = this && this.track;

          // Force a state update for the old track before it's detached.
          if (oldTrack) {
            updateTrackState(oldTrack, 'rtp.replaceTrack.old.before');
            // When replacing with null or a different track, old track should be considered inactive.
            if (oldTrack.__CONSENTFLOW_TRACK_ACTIVE__) {
              oldTrack.__CONSENTFLOW_TRACK_ACTIVE__ = false;
              const perm = permissionFromTrack(oldTrack);
              if (perm) post('PERMISSION_STOP', perm, { via: 'rtp.replaceTrack.old.forceStop' });
            }
          }

          if (newTrack) {
            watchTrack(newTrack);
            updateTrackState(newTrack, 'rtp.replaceTrack.new');
          }
        } catch {
          // ignore
        }
        return origReplace.apply(this, arguments);
      };
    }
  } catch {
    // ignore
  }

  // Hook geolocation
  try {
    const geo = navigator.geolocation;
    if (geo && geo.getCurrentPosition) {
      const origGet = geo.getCurrentPosition.bind(geo);
      geo.getCurrentPosition = function (success, error, options) {
        post('PERMISSION_START', 'location', { options, mode: 'one-shot' });
        return origGet(
          function (pos) {
            setTimeout(() => post('PERMISSION_STOP', 'location', { mode: 'one-shot' }), 3000);
            if (typeof success === 'function') success(pos);
          },
          function (err) {
            post('PERMISSION_STOP', 'location', { mode: 'one-shot', error: err && err.message });
            if (typeof error === 'function') error(err);
          },
          options
        );
      };
    }

    if (geo && geo.watchPosition) {
      const origWatch = geo.watchPosition.bind(geo);
      const origClear = geo.clearWatch ? geo.clearWatch.bind(geo) : null;

      geo.watchPosition = function (success, error, options) {
        post('PERMISSION_START', 'location', { options, mode: 'watch' });
        const watchId = origWatch(
          function (pos) {
            if (typeof success === 'function') success(pos);
          },
          function (err) {
            post('PERMISSION_STOP', 'location', { mode: 'watch', error: err && err.message });
            if (typeof error === 'function') error(err);
          },
          options
        );

        if (origClear) {
          geo.clearWatch = function (id) {
            if (id === watchId) post('PERMISSION_STOP', 'location', { mode: 'watch' });
            return origClear(id);
          };
        }

        return watchId;
      };
    }
  } catch {
    // ignore
  }
})();
