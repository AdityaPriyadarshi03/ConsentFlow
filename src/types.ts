export interface Permission {
  id: string;
  name: string;
  description: string;
  granted: boolean;
  riskLevel: 'low' | 'medium' | 'high';
  category: string;
}

export interface ConsentHistory {
  id: string;
  permissionId: string;
  permissionName: string;
  action: 'granted' | 'revoked';
  timestamp: Date;
  riskLevel: 'low' | 'medium' | 'high';
}

export interface FlowNode {
  id: string;
  label: string;
  type: 'user' | 'website' | 'extension' | 'database';
  description?: string;
  details?: string;
}

export interface DataFlow {
  from: string;
  to: string;
  label: string;
  description?: string;
  risk?: 'low' | 'medium' | 'high';
}

export interface WebsiteUsage {
  id: string;
  domain: string;
  url: string;
  favicon?: string;
  permissions: PermissionUsage[];
  totalDuration: number;
  firstAccess: Date;
  lastAccess: Date;
  accessCount: number;
  trustLevel: 'trusted' | 'neutral' | 'suspicious';
}

export interface PermissionUsage {
  permissionId: string;
  permissionName: string;
  duration: number;
  startTime: Date;
  endTime?: Date;
  isActive: boolean;
  riskLevel: 'low' | 'medium' | 'high';
}

export interface PrivacyStats {
  totalWebsites: number;
  activePermissions: number;
  totalUsageTime: number;
  highRiskSites: number;
  mostUsedPermission: string;
  todayUsage: number;
  weeklyUsage: number;
}

export interface MonitoringSession {
  id: string;
  startTime: Date;
  endTime?: Date;
  websites: string[];
  permissionsUsed: string[];
}
