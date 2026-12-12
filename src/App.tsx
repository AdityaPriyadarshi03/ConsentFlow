import React, { useState, useEffect } from 'react';
import DataFlowComponent from './components/DataFlow';
import PrivacyStatsComponent from './components/PrivacyStats';
import PreviewDashboard from './components/PreviewDashboard';
import WebsiteTracker from './components/WebsiteTracker';
import HistoryViewerDb from './components/HistoryViewerDb';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import SystemAccessViewer from './components/SystemAccessViewer';
import { FlowNode, DataFlow, PrivacyStats } from './types';
import { PrivacyMonitor } from './utils/privacyMonitor';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { BarChart3, Globe, Shield, Activity, HardDrive } from 'lucide-react';


function App() {
  const [privacyStats, setPrivacyStats] = useState<PrivacyStats | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'tracking' | 'history' | 'system'>('overview');
  const [trackingTick, setTrackingTick] = useState(0);


  useEffect(() => {
    const handleStorageLikeUpdate = () => {
      loadPrivacyStats();
      setTrackingTick((t) => t + 1);
    };

    window.addEventListener('storage', handleStorageLikeUpdate);
    window.addEventListener('consentflow-sync', handleStorageLikeUpdate as EventListener);

    return () => {
      window.removeEventListener('storage', handleStorageLikeUpdate);
      window.removeEventListener('consentflow-sync', handleStorageLikeUpdate as EventListener);
    };
  }, []);

  const loadPrivacyStats = () => {
    const monitor = PrivacyMonitor.getInstance();
    setPrivacyStats(monitor.getPrivacyStats());
  };





  const flowNodes: FlowNode[] = [
    { 
      id: 'user', 
      label: 'You', 
      type: 'user',
      description: 'Your browser and personal data',
      details: 'Camera, microphone, location, and other sensitive information'
    },
    { 
      id: 'website', 
      label: 'Websites', 
      type: 'website',
      description: 'Sites you visit that request permissions',
      details: 'Social media, video conferencing, mapping services, etc.'
    },
    { 
      id: 'extension', 
      label: 'ConsentFlow', 
      type: 'extension',
      description: 'Privacy monitoring extension',
      details: 'Real-time monitoring and protection system'
    },
    { 
      id: 'database', 
      label: 'Database', 
      type: 'database',
      description: 'Secure storage for privacy events',
      details: 'Encrypted local storage of all permission activities'
    }
  ];

  const dataFlows: DataFlow[] = [
    { 
      from: 'website', 
      to: 'user', 
      label: 'Permission Request',
      description: 'Website requests access to camera/microphone/location',
      risk: 'medium'
    },
    { 
      from: 'user', 
      to: 'website', 
      label: 'Permission Granted',
      description: 'User allows website to access sensitive data',
      risk: 'high'
    },
    { 
      from: 'website', 
      to: 'extension', 
      label: 'Activity Monitoring',
      description: 'Extension monitors all permission usage in real-time',
      risk: 'low'
    },
    { 
      from: 'extension', 
      to: 'database', 
      label: 'Event Logging',
      description: 'All activities are securely logged for analysis',
      risk: 'low'
    },
    { 
      from: 'database', 
      to: 'user', 
      label: 'Privacy Dashboard',
      description: 'Users can view detailed privacy analytics',
      risk: 'low'
    }
  ];

  const handleRefreshTracking = () => {
    loadPrivacyStats();
    setTrackingTick((t) => t + 1);
  };


  const tabs = [
    { id: 'overview' as const, label: 'Overview', icon: BarChart3 },
    { id: 'tracking' as const, label: 'Website Tracking', icon: Globe },
    { id: 'history' as const, label: 'History', icon: Activity },
    { id: 'system' as const, label: 'System Access', icon: HardDrive }
  ];

  return (
    <div className="App">
      <header>
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Shield size={32} style={{ color: 'var(--accent-blue)' }} />
              <div>
                <h1>ConsentFlow</h1>
                <p>Manage your data permissions with transparency and control</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              {tabs.map((tab) => {
                const IconComponent = tab.icon;
                return (
                  <button
                    key={tab.id}
                    className={`btn ${activeTab === tab.id ? 'btn-grant' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      padding: '8px 16px',
                      fontSize: '12px',
                      background: activeTab === tab.id ? 'var(--accent-blue)' : 'var(--bg-tertiary)',
                      color: activeTab === tab.id ? 'white' : 'var(--text-secondary)'
                    }}
                  >
                    <IconComponent size={14} style={{ marginRight: '6px' }} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      <main>
        <div className="container">
          {activeTab === 'overview' && (
            <>
              <section>
                <h2>Privacy Overview</h2>
                <PreviewDashboard />
                {privacyStats && <PrivacyStatsComponent stats={privacyStats} />}
              </section>

              <section>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
                  <BarChart3 size={20} style={{ color: 'var(--accent-blue)' }} />
                  <h2>Data Flow Visualization</h2>
                </div>
                <div className="card" style={{ padding: '20px' }}>
                  <DataFlowComponent nodes={flowNodes} flows={dataFlows} />
                  <p style={{ marginTop: '24px', fontSize: '14px', color: 'var(--text-secondary)', textAlign: 'center' }}>
                    Real-time permission monitoring via browser extension
                  </p>
                </div>
              </section>
            </>
          )}

          {activeTab === 'tracking' && (
            <section>
              <WebsiteTracker onRefresh={handleRefreshTracking} refreshToken={trackingTick} />
            </section>
          )}

          {activeTab === 'history' && (
            <section>
              <HistoryViewerDb />
            </section>
          )}

          {activeTab === 'system' && (
            <section>
              <SystemAccessViewer />
            </section>
          )}


        </div>
      </main>
    </div>
  );
}

export default App;
