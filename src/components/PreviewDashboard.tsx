import React, { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, Shield, Globe, Clock, Eye, AlertTriangle, Activity, Users, FileText } from 'lucide-react';

interface PreviewStats {
  totalWebsites: number;
  activePermissions: number;
  totalEvents: number;
  highRiskWebsites: number;
  mostActiveWebsite: string;
  averageSessionTime: number;
  todayEvents: number;
  weeklyTrend: number;
}

const PreviewDashboard: React.FC = () => {
  const [stats, setStats] = useState<PreviewStats>({
    totalWebsites: 0,
    activePermissions: 0,
    totalEvents: 0,
    highRiskWebsites: 0,
    mostActiveWebsite: 'N/A',
    averageSessionTime: 0,
    todayEvents: 0,
    weeklyTrend: 0
  });
  const [loading, setLoading] = useState(true);
  const [hourlyData, setHourlyData] = useState<Array<{
    hour: number;
    eventCount: number;
    riskLevel: 'low' | 'medium' | 'high';
    isPast: boolean;
  }>>([]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        // Fetch websites data
        const websitesRes = await fetch('http://localhost:5050/api/websites?limit=200');
        const websitesData = await websitesRes.json();
        
        // Fetch events data
        const eventsRes = await fetch('http://localhost:5050/api/events?limit=1000');
        const eventsData = await eventsRes.json();
        
        if (websitesData.ok && eventsData.ok) {
          const websites = websitesData.items || [];
          const events = eventsData.items || [];
          
          // Calculate statistics
          const activePermissions = websites.reduce((sum: number, site: any) => {
            const activePerms = (site.permissions || []).filter((p: any) => p.isActive).length;
            return sum + activePerms;
          }, 0);
          
          const highRiskWebsites = websites.filter((site: any) => 
            (site.permissions || []).some((p: any) => p.riskLevel === 'high')
          ).length;
          
          // Find most active website
          const mostActiveSite = websites.reduce((prev: any, current: any) => {
            const prevTime = (prev.totalDuration || 0) + (prev.accessCount || 0) * 60000;
            const currentTime = (current.totalDuration || 0) + (current.accessCount || 0) * 60000;
            return currentTime > prevTime ? current : prev;
          }, websites[0]);
          
          // Calculate today's events
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const todayEvents = events.filter((e: any) => 
            new Date(e.timestamp) >= today
          ).length;
          
          // Calculate weekly trend (simplified)
          const weekAgo = new Date();
          weekAgo.setDate(weekAgo.getDate() - 7);
          const lastWeekEvents = events.filter((e: any) => 
            new Date(e.timestamp) >= weekAgo
          ).length;
          const weeklyTrend = lastWeekEvents > 0 ? ((todayEvents / lastWeekEvents) * 100 - 100) : 0;
          
          // Calculate average session time
          const totalDuration = websites.reduce((sum: number, site: any) => 
            sum + (site.totalDuration || 0), 0
          );
          const averageSessionTime = websites.length > 0 ? totalDuration / websites.length : 0;
          
          // Process hourly data for the last 24 hours
          const now = new Date();
          const hourlyStats = Array.from({ length: 24 }, (_, i) => {
            const hour = (now.getHours() - 23 + i + 24) % 24; // Get hour for each position
            const hourStart = new Date(now);
            hourStart.setHours(hour, 0, 0, 0);
            const hourEnd = new Date(hourStart);
            hourEnd.setHours(hour + 1);
            
            // Filter events for this hour
            const hourEvents = events.filter((e: any) => {
              const eventTime = new Date(e.timestamp);
              return eventTime >= hourStart && eventTime < hourEnd;
            });
            
            // Determine risk level based on event types
            const highRiskEvents = hourEvents.filter((e: any) => 
              e.action === 'PERMISSION_START' && e.permissionType !== 'location'
            ).length;
            const mediumRiskEvents = hourEvents.filter((e: any) => 
              e.action === 'PERMISSION_START' && e.permissionType === 'location'
            ).length;
            
            let riskLevel: 'low' | 'medium' | 'high' = 'low';
            if (highRiskEvents > 0) riskLevel = 'high';
            else if (mediumRiskEvents > 0) riskLevel = 'medium';
            
            return {
              hour,
              eventCount: hourEvents.length,
              riskLevel,
              isPast: i < 23 // Current hour is the last one
            };
          });
          
          setStats({
            totalWebsites: websites.length,
            activePermissions,
            totalEvents: events.length,
            highRiskWebsites,
            mostActiveWebsite: mostActiveSite?.domain || 'N/A',
            averageSessionTime,
            todayEvents,
            weeklyTrend
          });
          
          setHourlyData(hourlyStats);
        }
      } catch (error) {
        console.warn('Failed to fetch preview stats:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchStats();
    const interval = setInterval(fetchStats, 5000);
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

  const formatNumber = (num: number): string => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  const getTrendIcon = (trend: number) => {
    if (trend > 5) return <TrendingUp size={16} style={{ color: '#10b981' }} />;
    if (trend < -5) return <TrendingUp size={16} style={{ color: '#ef4444', transform: 'rotate(180deg)' }} />;
    return <Activity size={16} style={{ color: '#f59e0b' }} />;
  };

  const statCards = [
    {
      icon: Globe,
      label: 'Total Websites',
      value: stats.totalWebsites.toString(),
      color: '#3b82f6',
      bgColor: 'rgba(59, 130, 246, 0.1)',
      description: 'Tracked domains'
    },
    {
      icon: Shield,
      label: 'Active Permissions',
      value: stats.activePermissions.toString(),
      color: '#10b981',
      bgColor: 'rgba(16, 185, 129, 0.1)',
      description: 'Currently active'
    },
    {
      icon: FileText,
      label: 'Total Events',
      value: formatNumber(stats.totalEvents),
      color: '#8b5cf6',
      bgColor: 'rgba(139, 92, 246, 0.1)',
      description: 'Permission events'
    },
    {
      icon: AlertTriangle,
      label: 'High Risk Sites',
      value: stats.highRiskWebsites.toString(),
      color: '#ef4444',
      bgColor: 'rgba(239, 68, 68, 0.1)',
      description: 'Need attention'
    }
  ];

  const detailCards = [
    {
      icon: Users,
      label: 'Most Active Website',
      value: stats.mostActiveWebsite,
      color: '#06b6d4',
      bgColor: 'rgba(6, 182, 212, 0.1)'
    },
    {
      icon: Clock,
      label: 'Average Session',
      value: formatDuration(stats.averageSessionTime),
      color: '#f59e0b',
      bgColor: 'rgba(245, 158, 11, 0.1)'
    },
    {
      icon: Eye,
      label: "Today's Events",
      value: stats.todayEvents.toString(),
      color: '#10b981',
      bgColor: 'rgba(16, 185, 129, 0.1)',
      trend: stats.weeklyTrend
    }
  ];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
        <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
          <Activity size={32} style={{ animation: 'spin 1s linear infinite', marginBottom: '16px' }} />
          <p>Loading preview data...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h3 style={{ margin: '0 0 16px 0', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <BarChart3 size={24} />
          Privacy Preview Dashboard
        </h3>
        
        {/* Main Stats Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
          {statCards.map((card, index) => {
            const IconComponent = card.icon;
            return (
              <div
                key={index}
                className="card"
                style={{
                  background: card.bgColor,
                  border: `1px solid ${card.color}20`,
                  padding: '16px',
                  borderRadius: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center'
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
                    color: 'white',
                    marginBottom: '12px'
                  }}
                >
                  <IconComponent size={24} />
                </div>
                <div style={{ fontSize: '24px', fontWeight: '700', color: card.color, marginBottom: '4px', textAlign: 'center' }}>
                  {card.value}
                </div>
                <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '4px', textAlign: 'center' }}>
                  {card.label}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center' }}>
                  {card.description}
                </div>
              </div>
            );
          })}
        </div>

        {/* Detail Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px' }}>
          {detailCards.map((card, index) => {
            const IconComponent = card.icon;
            return (
              <div
                key={index}
                className="card"
                style={{
                  background: card.bgColor,
                  border: `1px solid ${card.color}20`,
                  padding: '16px',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}
              >
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '10px',
                    background: card.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    flexShrink: 0
                  }}
                >
                  <IconComponent size={20} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '2px' }}>
                    {card.label}
                  </div>
                  <div style={{ 
                    fontSize: '16px', 
                    fontWeight: '600', 
                    color: card.color,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}>
                    <span>{card.value}</span>
                    {card.trend !== undefined && getTrendIcon(card.trend)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Enhanced Activity Graph */}
      <div className="card" style={{ padding: '20px' }}>
        <h4 style={{ margin: '0 0 16px 0', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Activity size={20} />
          Recent Activity Overview
        </h4>
        <p style={{ margin: '0 0 16px 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
          Privacy events over the last 24 hours - Hover over bars for details
        </p>
        
        <div style={{ height: '120px', background: 'var(--bg-tertiary)', borderRadius: '8px', padding: '20px', display: 'flex', alignItems: 'flex-end', gap: '4px', position: 'relative' }}>
          {/* Hour labels */}
          <div style={{ position: 'absolute', top: '-20px', left: '20px', fontSize: '11px', color: 'var(--text-secondary)' }}>
            24h Activity Timeline
          </div>
          
          {/* Real activity bars */}
          {hourlyData.map((data, index) => {
            const maxEvents = Math.max(...hourlyData.map(d => d.eventCount), 1);
            const height = maxEvents > 0 ? (data.eventCount / maxEvents) * 80 : 5;
            
            const getBarColor = (risk: string) => {
              switch (risk) {
                case 'high': return '#ef4444';
                case 'medium': return '#f59e0b';
                default: return '#10b981';
              }
            };
            
            return (
              <div
                key={index}
                style={{
                  flex: 1,
                  height: `${Math.max(height, 2)}%`,
                  background: getBarColor(data.riskLevel),
                  borderRadius: '2px',
                  opacity: data.isPast ? 1 : 0.5,
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  position: 'relative'
                }}
                title={`${data.hour}:00 - ${data.eventCount} events (${data.riskLevel} risk)`}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scaleY(1.1)';
                  e.currentTarget.style.filter = 'brightness(1.2)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scaleY(1)';
                  e.currentTarget.style.filter = 'brightness(1)';
                }}
              >
                {/* Tooltip on hover */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: '100%',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    padding: '8px',
                    marginBottom: '8px',
                    fontSize: '11px',
                    whiteSpace: 'nowrap',
                    opacity: 0,
                    pointerEvents: 'none',
                    transition: 'opacity 0.3s ease',
                    zIndex: 10,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
                  }}
                  className="hover-tooltip"
                >
                  <div style={{ fontWeight: '600', marginBottom: '4px' }}>
                    {data.hour === 0 ? '12 AM' : data.hour < 12 ? `${data.hour} AM` : data.hour === 12 ? '12 PM' : `${data.hour - 12} PM`}
                  </div>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    <div>Events: {data.eventCount}</div>
                    <div>Risk: <span style={{ color: getBarColor(data.riskLevel), fontWeight: '600' }}>{data.riskLevel}</span></div>
                    <div>Status: {data.isPast ? 'Completed' : 'Current'}</div>
                  </div>
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      width: 0,
                      height: 0,
                      borderLeft: '4px solid transparent',
                      borderRight: '4px solid transparent',
                      borderTop: `4px solid var(--bg-primary)`
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', fontSize: '12px', color: 'var(--text-secondary)' }}>
          <span>Last 23 hours (completed)</span>
          <span>Current hour</span>
        </div>
        
        {/* Activity Summary with real data */}
        <div style={{ marginTop: '16px', padding: '12px', background: 'var(--bg-secondary)', borderRadius: '6px' }}>
          <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-primary)', marginBottom: '8px' }}>
            Activity Summary:
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '12px' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '18px', fontWeight: '700', color: '#10b981', marginBottom: '2px' }}>
                {stats.totalEvents}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Total Events</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '18px', fontWeight: '700', color: '#f59e0b', marginBottom: '2px' }}>
                {stats.activePermissions}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Active Sites</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '18px', fontWeight: '700', color: '#ef4444', marginBottom: '2px' }}>
                {stats.highRiskWebsites}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>High Risk</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '18px', fontWeight: '700', color: '#3b82f6', marginBottom: '2px' }}>
                {stats.weeklyTrend > 0 ? '+' : ''}{stats.weeklyTrend.toFixed(1)}%
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Change vs Yesterday</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PreviewDashboard;
