import { WebsiteUsage, PermissionUsage, PrivacyStats, MonitoringSession } from '../types';

const PRIVACY_MONITOR_KEY = 'consentflow-privacy-monitor';
const MONITORING_SESSION_KEY = 'consentflow-monitoring-session';

export class PrivacyMonitor {
  private static instance: PrivacyMonitor;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private activeSessions: Map<string, MonitoringSession> = new Map();

  static getInstance(): PrivacyMonitor {
    if (!PrivacyMonitor.instance) {
      PrivacyMonitor.instance = new PrivacyMonitor();
    }
    return PrivacyMonitor.instance;
  }

  startMonitoring(domain: string, url: string): void {
    const sessionId = `${domain}-${Date.now()}`;
    const session: MonitoringSession = {
      id: sessionId,
      startTime: new Date(),
      websites: [domain],
      permissionsUsed: []
    };

    this.activeSessions.set(sessionId, session);
    this.saveActiveSessions();

    // Start monitoring interval
    if (!this.monitoringInterval) {
      this.monitoringInterval = setInterval(() => {
        this.updateActiveSessions();
      }, 1000); // Update every second
    }
  }

  stopMonitoring(domain: string): void {
    const session = Array.from(this.activeSessions.values())
      .find(s => s.websites.includes(domain));
    
    if (session) {
      session.endTime = new Date();
      this.activeSessions.delete(session.id);
      this.saveActiveSessions();
    }

    if (this.activeSessions.size === 0 && this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }

  trackPermissionUsage(domain: string, permissionId: string, permissionName: string, riskLevel: 'low' | 'medium' | 'high'): void {
    const usage = this.getWebsiteUsage(domain);
    const existingPermission = usage.permissions.find(p => p.permissionId === permissionId && p.isActive);

    if (!existingPermission) {
      const newUsage: PermissionUsage = {
        permissionId,
        permissionName,
        duration: 0,
        startTime: new Date(),
        isActive: true,
        riskLevel
      };
      usage.permissions.push(newUsage);
    }

    usage.lastAccess = new Date();
    usage.accessCount++;
    this.saveWebsiteUsage(usage);

    // Update session
    const session = Array.from(this.activeSessions.values())
      .find(s => s.websites.includes(domain));
    if (session && !session.permissionsUsed.includes(permissionId)) {
      session.permissionsUsed.push(permissionId);
    }
  }

  stopPermissionUsage(domain: string, permissionId: string): void {
    const usage = this.getWebsiteUsage(domain);
    const permission = usage.permissions.find(p => p.permissionId === permissionId && p.isActive);

    if (permission) {
      permission.endTime = new Date();
      permission.isActive = false;
      permission.duration = permission.endTime.getTime() - permission.startTime.getTime();
      usage.totalDuration += permission.duration;
      this.saveWebsiteUsage(usage);
    }
  }

  private getWebsiteUsage(domain: string): WebsiteUsage {
    const allUsage = this.getAllWebsiteUsage();
    let usage = allUsage.find(u => u.domain === domain);

    if (!usage) {
      usage = {
        id: `${domain}-${Date.now()}`,
        domain,
        url: `https://${domain}`,
        permissions: [],
        totalDuration: 0,
        firstAccess: new Date(),
        lastAccess: new Date(),
        accessCount: 0,
        trustLevel: 'neutral'
      };
      allUsage.push(usage);
    }

    return usage;
  }

  private saveWebsiteUsage(usage: WebsiteUsage): void {
    const allUsage = this.getAllWebsiteUsage();
    const index = allUsage.findIndex(u => u.domain === usage.domain);
    
    if (index >= 0) {
      allUsage[index] = usage;
    } else {
      allUsage.push(usage);
    }

    try {
      localStorage.setItem(PRIVACY_MONITOR_KEY, JSON.stringify(allUsage));
    } catch (error) {
      console.error('Error saving website usage:', error);
    }
  }

  getAllWebsiteUsage(): WebsiteUsage[] {
    try {
      const stored = localStorage.getItem(PRIVACY_MONITOR_KEY);
      if (!stored) return [];
      
      return JSON.parse(stored).map((item: any) => ({
        ...item,
        firstAccess: new Date(item.firstAccess),
        lastAccess: new Date(item.lastAccess),
        permissions: item.permissions.map((p: any) => ({
          ...p,
          startTime: new Date(p.startTime),
          endTime: p.endTime ? new Date(p.endTime) : undefined
        }))
      }));
    } catch (error) {
      console.error('Error loading website usage:', error);
      return [];
    }
  }

  getPrivacyStats(): PrivacyStats {
    const allUsage = this.getAllWebsiteUsage();
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const todayUsage = allUsage
      .filter(u => new Date(u.lastAccess) >= today)
      .reduce((total, u) => total + u.totalDuration, 0);

    const weeklyUsage = allUsage
      .filter(u => new Date(u.lastAccess) >= weekAgo)
      .reduce((total, u) => total + u.totalDuration, 0);

    const permissionCounts = new Map<string, number>();
    allUsage.forEach(u => {
      u.permissions.forEach(p => {
        permissionCounts.set(p.permissionName, (permissionCounts.get(p.permissionName) || 0) + 1);
      });
    });

    const mostUsedPermission = permissionCounts.size > 0 
      ? Array.from(permissionCounts.entries()).sort((a, b) => b[1] - a[1])[0][0]
      : 'None';

    const activePermissionUsages = allUsage.reduce((count, u) => {
      return count + u.permissions.filter(p => p.isActive).length;
    }, 0);

    return {
      totalWebsites: allUsage.length,
      activePermissions: activePermissionUsages,
      totalUsageTime: allUsage.reduce((total, u) => total + u.totalDuration, 0),
      highRiskSites: allUsage.filter(u => u.permissions.some(p => p.riskLevel === 'high')).length,
      mostUsedPermission,
      todayUsage,
      weeklyUsage
    };
  }

  clearAllData(): void {
    try {
      localStorage.removeItem(PRIVACY_MONITOR_KEY);
      localStorage.removeItem(MONITORING_SESSION_KEY);
      this.activeSessions.clear();
    } catch (error) {
      console.error('Error clearing privacy data:', error);
    }
  }

  private updateActiveSessions(): void {
    const now = new Date();
    this.activeSessions.forEach(session => {
      if (session.endTime && session.endTime < now) {
        this.activeSessions.delete(session.id);
      }
    });
    this.saveActiveSessions();
  }

  private saveActiveSessions(): void {
    try {
      const sessions = Array.from(this.activeSessions.values());
      localStorage.setItem(MONITORING_SESSION_KEY, JSON.stringify(sessions));
    } catch (error) {
      console.error('Error saving active sessions:', error);
    }
  }

  private loadActiveSessions(): void {
    try {
      const stored = localStorage.getItem(MONITORING_SESSION_KEY);
      if (stored) {
        const sessions = JSON.parse(stored).map((s: any) => ({
          ...s,
          startTime: new Date(s.startTime),
          endTime: s.endTime ? new Date(s.endTime) : undefined
        }));
        sessions.forEach((session: MonitoringSession) => {
          this.activeSessions.set(session.id, session);
        });
      }
    } catch (error) {
      console.error('Error loading active sessions:', error);
    }
  }
}
