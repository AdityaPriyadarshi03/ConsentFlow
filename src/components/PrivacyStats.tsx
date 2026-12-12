import React, { useState, useEffect } from 'react';
import { PrivacyStats } from '../types';
import { Globe, Clock, Shield, TrendingUp, AlertTriangle, Activity, Camera, Mic, MapPin } from 'lucide-react';

interface PrivacyStatsProps {
  stats: PrivacyStats;
}

const PrivacyStatsComponent: React.FC<PrivacyStatsProps> = ({ stats }) => {
  const [liveStats, setLiveStats] = useState(stats);
  const [permissionBreakdown, setPermissionBreakdown] = useState({
    camera: 0,
    microphone: 0,
    location: 0
  });

  useEffect(() => {
    // Fetch live stats from MongoDB
    const fetchLiveStats = async () => {
      try {
        const res = await fetch('http://localhost:5050/api/websites?limit=200');
        const json = await res.json();
        if (json.ok && Array.isArray(json.items)) {
          const websites = json.items;
          const activePermissions = websites.flatMap((w: any) => w.permissions).filter((p: any) => p.isActive);
          const breakdown = activePermissions.reduce((acc: any, p: any) => {
            if (p.permissionId === 'camera') acc.camera++;
            else if (p.permissionId === 'microphone') acc.microphone++;
            else if (p.permissionId === 'location') acc.location++;
            return acc;
          }, { camera: 0, microphone: 0, location: 0 });
          
          setPermissionBreakdown(breakdown);
          setLiveStats({
            totalWebsites: websites.length,
            activePermissions: activePermissions.length,
            totalUsageTime: websites.reduce((sum: number, w: any) => sum + (w.totalDuration || 0), 0),
            highRiskSites: websites.filter((w: any) => w.permissions.some((p: any) => p.riskLevel === 'high')).length,
            mostUsedPermission: stats.mostUsedPermission,
            todayUsage: stats.todayUsage,
            weeklyUsage: stats.weeklyUsage
          });
        }
      } catch (e) {
        console.warn('Failed to fetch live stats:', e);
      }
    };
    
    fetchLiveStats();
    const interval = setInterval(fetchLiveStats, 3000);
    return () => clearInterval(interval);
  }, []);
  const formatDuration = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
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

  const permissionStats = [
    { icon: Camera, label: 'Camera', count: permissionBreakdown.camera, color: '#3b82f6' },
    { icon: Mic, label: 'Microphone', count: permissionBreakdown.microphone, color: '#10b981' },
    { icon: MapPin, label: 'Location', count: permissionBreakdown.location, color: '#f59e0b' }
  ];

  const statCards = [
    {
      icon: Globe,
      label: 'Total Websites',
      value: liveStats.totalWebsites.toString(),
      color: 'var(--accent-blue)',
      bgColor: 'rgba(59, 130, 246, 0.1)',
      trend: stats.totalWebsites > 0 ? '+12%' : '0%'
    },
    {
      icon: Shield,
      label: 'Active Permissions',
      value: liveStats.activePermissions.toString(),
      color: 'var(--accent-green)',
      bgColor: 'rgba(16, 185, 129, 0.1)',
      trend: liveStats.activePermissions > 0 ? 'Active' : 'None'
    },
    {
      icon: Clock,
      label: 'Total Usage Time',
      value: formatDuration(liveStats.totalUsageTime),
      color: 'var(--accent-yellow)',
      bgColor: 'rgba(245, 158, 11, 0.1)',
      trend: 'Today'
    },
    {
      icon: AlertTriangle,
      label: 'High Risk Sites',
      value: liveStats.highRiskSites.toString(),
      color: 'var(--accent-red)',
      bgColor: 'rgba(239, 68, 68, 0.1)',
      trend: liveStats.highRiskSites > 0 ? 'Alert' : 'Safe'
    }
  ];

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px' }}>
        {statCards.map((card, index) => {
          const IconComponent = card.icon;
          return (
            <div
              key={index}
              className="card"
              style={{
                background: card.bgColor,
                border: `1px solid ${card.color}20`,
                padding: '20px',
                display: 'flex',
                alignItems: 'center',
                gap: '16px'
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  background: card.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white'
                }}
              >
                <IconComponent size={24} />
              </div>
              <div>
                <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  {card.label}
                </div>
                <div style={{ fontSize: '20px', fontWeight: '600', color: card.color }}>
                  {card.value}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Permission Breakdown Section */}
      <div style={{ marginTop: '24px' }}>
        <h3 style={{ marginBottom: '16px', color: 'var(--text-primary)' }}>Active Permissions Breakdown</h3>
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', marginBottom: '16px' }}>
            {permissionStats.map((perm, index) => {
              const IconComponent = perm.icon;
              const total = permissionBreakdown.camera + permissionBreakdown.microphone + permissionBreakdown.location;
              const percentage = total > 0 ? (perm.count / total * 100).toFixed(0) : '0';
              
              return (
                <div key={index} style={{ textAlign: 'center' }}>
                  <div style={{ 
                    width: '60px', 
                    height: '60px', 
                    borderRadius: '50%',
                    background: `${perm.color}20`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 8px',
                    position: 'relative'
                  }}>
                    <IconComponent size={24} style={{ color: perm.color }} />
                    {perm.count > 0 && (
                      <div style={{
                        position: 'absolute',
                        top: '-4px',
                        right: '-4px',
                        background: perm.color,
                        color: 'white',
                        borderRadius: '50%',
                        width: '20px',
                        height: '20px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {perm.count}
                      </div>
                    )}
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-primary)' }}>
                    {perm.label}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {percentage}% active
                  </div>
                </div>
              );
            })}
          </div>
          
          {/* Simple bar chart */}
          <div style={{ height: '8px', background: 'var(--bg-tertiary)', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ 
              display: 'flex', 
              height: '100%',
              borderRadius: '4px'
            }}>
              {permissionStats.map((perm, index) => {
                const total = permissionBreakdown.camera + permissionBreakdown.microphone + permissionBreakdown.location;
                const width = total > 0 ? (perm.count / total * 100) : 0;
                
                return (
                  <div
                    key={index}
                    style={{
                      width: `${width}%`,
                      background: perm.color,
                      transition: 'width 0.3s ease'
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default PrivacyStatsComponent;
