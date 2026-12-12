import React from 'react';
import { Globe, Shield, Database, Eye, Info } from 'lucide-react';

interface FlowNode {
  id: string;
  label: string;
  type: 'user' | 'website' | 'extension' | 'database';
  description?: string;
  details?: string;
}

interface DataFlow {
  from: string;
  to: string;
  label: string;
  description?: string;
  risk?: 'low' | 'medium' | 'high';
}

interface DataFlowProps {
  nodes: FlowNode[];
  flows: DataFlow[];
}

const DataFlowComponent: React.FC<DataFlowProps> = ({ nodes, flows }) => {
  const getNodeIcon = (type: string) => {
    switch (type) {
      case 'user': return <Globe size={20} />;
      case 'website': return <Eye size={20} />;
      case 'extension': return <Shield size={20} />;
      case 'database': return <Database size={20} />;
      default: return <Info size={20} />;
    }
  };

  const getNodeColor = (type: string) => {
    switch (type) {
      case 'user': return '#3b82f6';
      case 'website': return '#10b981';
      case 'extension': return '#f59e0b';
      case 'database': return '#8b5cf6';
      default: return '#6b7280';
    }
  };

  const getFlowColor = (risk?: string) => {
    switch (risk) {
      case 'high': return '#ef4444';
      case 'medium': return '#f59e0b';
      case 'low': return '#10b981';
      default: return '#6b7280';
    }
  };

  const getFlowWidth = (risk?: string) => {
    switch (risk) {
      case 'high': return '3px';
      case 'medium': return '2px';
      case 'low': return '1px';
      default: return '1px';
    }
  };

  const getRiskBadge = (risk?: string) => {
    if (!risk) return null;
    return (
      <span 
        style={{
          background: getFlowColor(risk),
          color: 'white',
          padding: '2px 6px',
          borderRadius: '4px',
          fontSize: '10px',
          fontWeight: 'bold',
          marginLeft: '4px'
        }}
      >
        {risk.toUpperCase()}
      </span>
    );
  };

  return (
    <div style={{ padding: '20px', background: 'var(--bg-secondary)', borderRadius: '12px' }}>
      {/* Header with description */}
      <div style={{ marginBottom: '24px', textAlign: 'center' }}>
        <h3 style={{ margin: '0 0 8px 0', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <Shield size={24} />
          How ConsentFlow Protects Your Privacy
        </h3>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '14px' }}>
          Real-time monitoring of how websites access your camera, microphone, and location data
        </p>
      </div>

      {/* Data Flow Visualization */}
      <div style={{ position: 'relative', height: '250px', background: 'var(--bg-tertiary)', borderRadius: '8px', padding: '20px', marginBottom: '20px', overflow: 'hidden' }}>
        {/* SVG for connection lines */}
        <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}>
          {flows.map((flow, index) => {
            const fromNode = nodes.find(n => n.id === flow.from);
            const toNode = nodes.find(n => n.id === flow.to);
            if (!fromNode || !toNode) return null;

            const fromX = fromNode.id === 'user' ? 80 : fromNode.id === 'website' ? 280 : fromNode.id === 'extension' ? 180 : 380;
            const fromY = 180;
            const toX = toNode.id === 'user' ? 80 : toNode.id === 'website' ? 280 : toNode.id === 'extension' ? 180 : 380;
            const toY = 180;

            return (
              <g key={index}>
                <line
                  x1={fromX}
                  y1={fromY}
                  x2={toX}
                  y2={toY}
                  stroke={getFlowColor(flow.risk)}
                  strokeWidth={getFlowWidth(flow.risk)}
                  strokeDasharray={flow.risk === 'high' ? '5,5' : 'none'}
                  opacity="0.8"
                />
              </g>
            );
          })}
        </svg>

        {/* Nodes */}
        {nodes.map((node) => {
          const x = node.id === 'user' ? 80 : node.id === 'website' ? 280 : node.id === 'extension' ? 180 : 380;
          const y = 180;
          
          return (
            <div
              key={node.id}
              style={{
                position: 'absolute',
                left: x - 40,
                top: y - 40,
                width: '80px',
                height: '80px',
                background: `${getNodeColor(node.type)}20`,
                border: `2px solid ${getNodeColor(node.type)}`,
                borderRadius: '12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                zIndex: 2
              }}
              title={`${node.label}: ${node.description || ''}`}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)';
                e.currentTarget.style.boxShadow = `0 4px 12px ${getNodeColor(node.type)}40`;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              <div style={{ color: getNodeColor(node.type) }}>
                {getNodeIcon(node.type)}
              </div>
              <div style={{ fontSize: '10px', fontWeight: '600', color: 'var(--text-primary)', textAlign: 'center' }}>
                {node.label}
              </div>
            </div>
          );
        })}
      </div>

      {/* Detailed Flow Information */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '12px' }}>
        {flows.map((flow, index) => {
          const fromNode = nodes.find(n => n.id === flow.from);
          const toNode = nodes.find(n => n.id === flow.to);
          
          return (
            <div
              key={index}
              className="card"
              style={{
                padding: '12px',
                borderLeft: `4px solid ${getFlowColor(flow.risk)}`,
                background: 'var(--bg-tertiary)',
                borderRadius: '8px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-primary)' }}>
                  <span style={{ fontSize: '12px', fontWeight: '600' }}>{fromNode?.label}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>-{'>'}</span>
                  <span style={{ fontSize: '12px', fontWeight: '600' }}>{toNode?.label}</span>
                </div>
                {getRiskBadge(flow.risk)}
              </div>
              <div style={{ fontSize: '13px', color: 'var(--text-primary)', marginBottom: '4px' }}>
                {flow.label}
              </div>
              {flow.description && (
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: '1.3' }}>
                  {flow.description}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{ marginTop: '20px', padding: '12px', background: 'var(--bg-tertiary)', borderRadius: '8px' }}>
        <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-primary)', marginBottom: '8px' }}>
          Risk Levels:
        </div>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '12px', height: '12px', background: '#10b981', borderRadius: '2px' }}></div>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Low Risk - Standard permissions</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '12px', height: '12px', background: '#f59e0b', borderRadius: '2px' }}></div>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Medium Risk - Extended access</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '12px', height: '12px', background: '#ef4444', borderRadius: '2px' }}></div>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>High Risk - Sensitive data</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DataFlowComponent;
