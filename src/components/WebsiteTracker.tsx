import React, { useState, useEffect } from 'react';
import { Globe, Clock, Eye, ExternalLink, AlertTriangle, Trash2 } from 'lucide-react';

interface WebsiteTrackerProps {
  onRefresh: () => void;
  refreshToken: number;
}

interface WebsiteUsage {
  id: string;
  domain: string;
  url: string;
  permissions: Array<{
    permissionId: string;
    permissionName?: string;
    isActive: boolean;
    riskLevel: 'low' | 'medium' | 'high';
    sessionStartMs?: number;
    totalDuration?: number;
  }>;
  trustLevel: 'trusted' | 'neutral' | 'suspicious';
  favicon?: string;
  lastAccess?: string;
  totalDuration?: number;
  accessCount?: number;
}

const WebsiteTracker: React.FC<WebsiteTrackerProps> = ({ onRefresh, refreshToken }) => {
  const [websites, setWebsites] = useState<WebsiteUsage[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'high-risk'>('all');

  const clearWebsiteData = async () => {
    if (!window.confirm('Are you sure you want to clear all website tracking data? This action cannot be undone.')) {
      return;
    }
    
    try {
      const response = await fetch('http://localhost:5050/api/websites', { 
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        setWebsites([]);
        onRefresh();
        // Show success message
        const successMsg = document.createElement('div');
        successMsg.textContent = 'Website tracking data cleared successfully';
        successMsg.style.cssText = `
          position: fixed;
          top: 20px;
          right: 20px;
          background: var(--accent-green);
          color: white;
          padding: 12px 20px;
          border-radius: 8px;
          z-index: 1000;
          animation: slideIn 0.3s ease;
        `;
        document.body.appendChild(successMsg);
        setTimeout(() => successMsg.remove(), 3000);
      } else {
        throw new Error('Failed to clear data');
      }
    } catch (e) {
      console.warn('Failed to clear website data:', e);
      // Show error message
      const errorMsg = document.createElement('div');
      errorMsg.textContent = 'Failed to clear website data';
      errorMsg.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: var(--accent-red);
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        z-index: 1000;
        animation: slideIn 0.3s ease;
      `;
      document.body.appendChild(errorMsg);
      setTimeout(() => errorMsg.remove(), 3000);
    }
  };

  useEffect(() => {
    const loadWebsites = async () => {
      try {
        const res = await fetch('http://localhost:5050/api/websites?limit=200');
        const json = await res.json();
        if (json.ok && Array.isArray(json.items)) {
          let filteredWebsites = json.items;
          if (filter === 'active') {
            filteredWebsites = json.items.filter((w: any) => w.permissions && Array.isArray(w.permissions) && w.permissions.some((p: any) => p.isActive));
          } else if (filter === 'high-risk') {
            filteredWebsites = json.items.filter((w: any) => w.permissions && Array.isArray(w.permissions) && w.permissions.some((p: any) => p.riskLevel === 'high'));
          }
          setWebsites(filteredWebsites);
        }
      } catch (e) {
        console.warn('Failed to fetch websites:', e);
      }
    };
    loadWebsites();
    const interval = setInterval(loadWebsites, 3000);
    return () => clearInterval(interval);
  }, [filter, onRefresh, refreshToken]);

  const formatDuration = (ms: number | string): string => {
    const milliseconds = typeof ms === 'string' ? Number(ms) : ms;
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  };

  const formatDate = (date: Date | string | undefined): string => {
    if (!date) return 'Unknown';
    const d = typeof date === 'string' ? new Date(date) : date;
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  };

  const getRiskColor = (riskLevel: 'low' | 'medium' | 'high') => {
    switch (riskLevel) {
      case 'low': return 'var(--accent-green)';
      case 'medium': return 'var(--accent-yellow)';
      case 'high': return 'var(--accent-red)';
      default: return 'var(--accent-blue)';
    }
  };

  const getTrustBadgeClass = (trustLevel: 'trusted' | 'neutral' | 'suspicious') => {
    switch (trustLevel) {
      case 'trusted': return 'risk-low';
      case 'neutral': return 'risk-medium';
      case 'suspicious': return 'risk-high';
      default: return 'risk-medium';
    }
  };

  if (websites.length === 0) {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>
            Website Tracking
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
              <option value="all">All Sites</option>
              <option value="active">Active</option>
              <option value="high-risk">High Risk</option>
            </select>
          </div>
        </div>
        <div className="empty-state">
          <Globe size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
          {filter === 'all' ? (
            <>
              <p>No website tracking data yet</p>
              <p style={{ fontSize: '14px', marginTop: '8px' }}>Start browsing to see privacy usage</p>
            </>
          ) : filter === 'active' ? (
            <>
              <p>No active permissions</p>
              <p style={{ fontSize: '14px', marginTop: '8px' }}>All permissions are currently inactive</p>
            </>
          ) : (
            <>
              <p>No high-risk websites</p>
              <p style={{ fontSize: '14px', marginTop: '8px' }}>All websites are currently safe</p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>
          Website Tracking ({websites.length})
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
            <option value="all">All Sites</option>
            <option value="active">Active</option>
            <option value="high-risk">High Risk</option>
          </select>
          <button
            onClick={clearWebsiteData}
            style={{
              background: 'var(--accent-red)',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              padding: '8px 12px',
              fontSize: '14px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
            title="Clear all website tracking data"
          >
            <Trash2 size={14} />
            Clear
          </button>
        </div>
      </div>

      <div className="website-list">
        {websites.map((website) => (
          <div
            key={website.id}
            className="permission-item"
            style={{ position: 'relative' }}
          >
            {website.permissions && website.permissions.some(p => p.isActive) && (
              <div
                style={{
                  position: 'absolute',
                  top: '12px',
                  right: '12px',
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  background: 'var(--accent-green)',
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
                  background: 'var(--bg-tertiary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent-blue)'
                }}>
                  {website.favicon ? (
                    <img
                      src={website.favicon}
                      alt=""
                      width={18}
                      height={18}
                      style={{ borderRadius: '4px' }}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <Globe size={18} />
                  )}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <h4 style={{ margin: 0, fontSize: '16px', color: 'var(--text-primary)' }}>
                      {website.domain}
                    </h4>
                    <span className={`risk-badge ${getTrustBadgeClass(website.trustLevel)}`}>
                      {website.trustLevel}
                    </span>
                  </div>
                  <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={14} />
                        {formatDuration(website.totalDuration || 0)}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Eye size={14} />
                        {website.accessCount || 0} visits
                      </span>
                      <span>
                        Last: {formatDate(website.lastAccess)}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {(website.permissions || []).map((permission, index) => (
                      <div
                        key={index}
                        style={{
                          padding: '4px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: '600',
                          background: `${getRiskColor(permission.riskLevel)}20`,
                          color: getRiskColor(permission.riskLevel),
                          border: `1px solid ${getRiskColor(permission.riskLevel)}40`,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        {permission.isActive && (
                          <div style={{ 
                            width: '6px', 
                            height: '6px', 
                            borderRadius: '50%',
                            background: getRiskColor(permission.riskLevel)
                          }} />
                        )}
                        {permission.permissionName}
                        {permission.isActive && (
                          <span style={{ fontSize: '10px', opacity: 0.8 }}>
                            (active)
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {website.permissions && website.permissions.some(p => p.riskLevel === 'high') && (
                <AlertTriangle size={16} style={{ color: 'var(--accent-red)' }} />
              )}
              <button
                className="btn btn-grant"
                onClick={() => window.open(website.url, '_blank')}
                style={{ padding: '8px 12px', fontSize: '12px' }}
                title="Visit website"
              >
                <ExternalLink size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WebsiteTracker;
