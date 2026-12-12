import React, { useState, useEffect } from 'react';
import { Clock, Trash2, ExternalLink } from 'lucide-react';

interface HistoryEvent {
  _id: string;
  domain: string;
  url?: string;
  permissionType: 'camera' | 'microphone' | 'location';
  action: 'start' | 'stop';
  timestamp: string;
  details?: any;
  tabId?: number;
}

const HistoryViewer: React.FC = () => {
  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [filter, setFilter] = useState<'all' | 'camera' | 'microphone' | 'location'>('all');
  const [limit] = useState(50);

  useEffect(() => {
    const loadEvents = async () => {
      try {
        const res = await fetch('http://localhost:5050/api/events?limit=200');
        const json = await res.json();
        if (json.ok && Array.isArray(json.items)) {
          setEvents(json.items);
        }
      } catch (e) {
        console.warn('Failed to fetch history:', e);
      }
    };
    loadEvents();
    const interval = setInterval(loadEvents, 10000);
    return () => clearInterval(interval);
  }, []);

  const filtered = events
    .filter(e => filter === 'all' || e.permissionType === filter)
    .slice(0, limit);

  const formatDate = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleString();
  };

  const getPermissionIcon = (type: string) => {
    switch (type) {
      case 'camera': return '📷';
      case 'microphone': return '🎤';
      case 'location': return '📍';
      default: return '🔒';
    }
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case 'start':
        return 'var(--accent-green)';
      case 'stop':
        return 'var(--accent-red)';
      default:
        return 'var(--text-secondary)';
    }
  };

  const clearHistory = async () => {
    if (!window.confirm('Delete all history events from MongoDB?')) return;
    try {
      const res = await fetch('http://localhost:5050/api/events', { method: 'DELETE' });
      if (res.ok) setEvents([]);
    } catch (e) {
      console.warn('Failed to clear history:', e);
    }
  };

  if (filtered.length === 0) {
    return (
      <div>
        <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>Permission History</h3>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <Clock size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
          <p>No history events yet</p>
          <p style={{ fontSize: '14px', marginTop: '8px' }}>Use your camera/microphone to see events</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>Permission History ({events.length})</h3>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as any)}
            style={{
              background: 'var(--bg-tertiary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: '6px',
              padding: '8px 12px',
              fontSize: '14px'
            }}
          >
            <option value="all">All</option>
            <option value="camera">Camera</option>
            <option value="microphone">Microphone</option>
            <option value="location">Location</option>
          </select>
          <button className="btn btn-revoke" onClick={clearHistory} style={{ padding: '8px 12px', fontSize: '12px' }}>
            <Trash2 size={14} style={{ marginRight: '6px' }} />
            Clear History
          </button>
        </div>
      </div>

      <div className="history-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {filtered.map((e) => (
          <div key={e._id} className="permission-item" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ fontSize: '24px' }}>{getPermissionIcon(e.permissionType)}</div>
            <div style={{ flex: 1, flexDirection: 'column', gap: '4px' }}>
              <strong style={{ color: 'var(--text-primary)' }}>{e.domain}</strong>
              <span style={{ fontSize: '12px', color: getActionColor(e.action), fontWeight: 600, marginLeft: '8px' }}>
                {e.action.toUpperCase()}
                {e.details && e.details.via && (
                  <span style={{ opacity: 0.7, marginLeft: '4px' }}>via {e.details.via}</span>
                )}
              </span>
              <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{formatDate(e.timestamp)}</span>
            </div>
            {e.url && (
              <button
                className="btn btn-grant"
                onClick={() => window.open(e.url, '_blank')}
                style={{ padding: '6px 10px', fontSize: '12px' }}
                title="Visit site"
              >
                <ExternalLink size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default HistoryViewer;
