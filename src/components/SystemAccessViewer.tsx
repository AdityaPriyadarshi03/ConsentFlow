import React, { useState, useEffect } from 'react';
import { HardDrive, Image, Shield, Database, Monitor, Clock } from 'lucide-react';

interface SystemAccessEvent {
  _id: string;
  domain: string;
  url?: string;
  accessType: string;
  action?: string;
  details: any;
  timestamp: string;
  tabId?: number;
}

const SystemAccessViewer: React.FC = () => {
  const [events, setEvents] = useState<SystemAccessEvent[]>([]);
  const [filter, setFilter] = useState<'all' | 'file' | 'canvas' | 'screen' | 'database'>('all');
  const [limit] = useState(50);

  useEffect(() => {
    const loadEvents = async () => {
      try {
        const res = await fetch('http://localhost:5050/api/events?limit=200');
        const json = await res.json();
        if (json.ok && Array.isArray(json.items)) {
          // Filter for system access events
          const systemEvents = json.items.filter((e: any) => 
            e.permissionType === 'system' || 
            ['FILE_READ', 'FILE_SELECTED', 'CANVAS_ACCESS', 'CANVAS_EXPORT', 
             'SCREEN_SHARE_START', 'SCREEN_SHARE_GRANTED', 'DATABASE_ACCESS', 
             'CLIPBOARD_FILE'].includes(e.action)
          );
          setEvents(systemEvents);
        }
      } catch (e) {
        console.warn('Failed to fetch system access events:', e);
      }
    };
    loadEvents();
    const interval = setInterval(loadEvents, 5000);
    return () => clearInterval(interval);
  }, []);

  const filtered = events
    .filter(e => {
      if (filter === 'all') return true;
      if (filter === 'file') return e.action?.includes('FILE') || e.accessType?.includes('FILE');
      if (filter === 'canvas') return e.action?.includes('CANVAS') || e.accessType?.includes('CANVAS');
      if (filter === 'screen') return e.action?.includes('SCREEN') || e.accessType?.includes('SCREEN');
      if (filter === 'database') return e.action?.includes('DATABASE') || e.accessType?.includes('DATABASE');
      return false;
    })
    .slice(0, limit);

  const getAccessIcon = (type: string) => {
    if (type?.includes('FILE')) return HardDrive;
    if (type?.includes('CANVAS')) return Image;
    if (type?.includes('SCREEN')) return Monitor;
    if (type?.includes('DATABASE')) return Database;
    return Shield;
  };

  const getAccessColor = (type: string) => {
    if (type?.includes('FILE')) return '#3b82f6';
    if (type?.includes('CANVAS')) return '#8b5cf6';
    if (type?.includes('SCREEN')) return '#ef4444';
    if (type?.includes('DATABASE')) return '#f59e0b';
    return '#6b7280';
  };

  const formatDate = (date: string) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(new Date(date));
  };

  const getRiskLevel = (details: any) => {
    if (!details) return 'low';
    if (details.isLocalFile) return 'high';
    if (details.method === 'getDisplayMedia') return 'high';
    if (details.method === 'getImageData') return 'medium';
    return 'low';
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>
          System Access Monitor ({events.length})
        </h3>
        <div style={{ display: 'flex', gap: '8px' }}>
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
            <option value="all">All Access</option>
            <option value="file">File Access</option>
            <option value="canvas">Canvas/Image</option>
            <option value="screen">Screen Share</option>
            <option value="database">Database</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <Shield size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
          <p>No system access events detected</p>
          <p style={{ fontSize: '14px', marginTop: '8px' }}>
            {filter === 'all' 
              ? 'System access monitoring is active' 
              : `No ${filter} access events found`}
          </p>
        </div>
      ) : (
        <div className="website-list">
          {filtered.map((event) => {
            const IconComponent = getAccessIcon(event.action || event.accessType);
            const color = getAccessColor(event.action || event.accessType);
            const riskLevel = getRiskLevel(event.details);
            
            return (
              <div
                key={event._id}
                className="permission-item"
                style={{ position: 'relative' }}
              >
                {riskLevel === 'high' && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: 'var(--accent-red)',
                      animation: 'pulse 2s infinite'
                    }}
                  />
                )}
                
                <div className="permission-info" style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ 
                      width: '32px', 
                      height: '32px', 
                      borderRadius: '8px',
                      background: `${color}20`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: color
                    }}>
                      <IconComponent size={18} />
                    </div>
                    
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <h4 style={{ margin: 0, fontSize: '16px', color: 'var(--text-primary)' }}>
                          {event.domain}
                        </h4>
                        <span className={`risk-badge risk-${riskLevel}`}>
                          {riskLevel} risk
                        </span>
                      </div>
                      
                      <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                          <span style={{ color, fontWeight: '500' }}>
                            {event.action || event.accessType}
                          </span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={14} />
                            {formatDate(event.timestamp)}
                          </span>
                        </div>
                      </div>
                      
                      {event.details && (
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', background: 'var(--bg-tertiary)', padding: '8px', borderRadius: '4px' }}>
                          {event.details.fileName && (
                            <div>File: {event.details.fileName}</div>
                          )}
                          {event.details.fileSize && (
                            <div>Size: {(event.details.fileSize / 1024).toFixed(1)} KB</div>
                          )}
                          {event.details.method && (
                            <div>Method: {event.details.method}</div>
                          )}
                          {event.details.canvasId && (
                            <div>Canvas ID: {event.details.canvasId}</div>
                          )}
                          {event.details.databaseName && (
                            <div>Database: {event.details.databaseName}</div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SystemAccessViewer;
