export default function FlowCard({ step, status, batchCount, isLast }) {
  const statusColors = {
    done: { bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.35)', text: '#10b981' },
    active: { bg: 'rgba(99,102,241,0.12)', border: 'rgba(99,102,241,0.45)', text: step.color },
    error: { bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.35)', text: '#ef4444' },
    idle: { bg: 'rgba(255,255,255,0.03)', border: 'rgba(255,255,255,0.08)', text: 'var(--text-muted)' },
  };
  const s = statusColors[status || 'idle'];

  return (
    <div style={{ display: 'flex', alignItems: 'stretch', flex: 1, minWidth: 220 }}>
      <div style={{
        flex: 1,
        background: s.bg,
        border: `1px solid ${s.border}`,
        borderRadius: 14,
        padding: '16px',
        position: 'relative',
        transition: 'all 0.3s ease',
        boxShadow: status === 'active' ? `0 0 20px ${step.color}33` : 'none',
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10,
            background: `${step.color}22`, border: `1px solid ${step.color}44`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, flexShrink: 0,
          }}>{step.icon}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
              <span style={{
                background: status === 'done' ? '#10b981' : status === 'active' ? step.color : '#374151',
                color: '#fff', fontSize: 9, fontWeight: 800,
                padding: '2px 6px', borderRadius: 12, letterSpacing: '0.5px', transition: 'background 0.3s',
              }}>STEP {step.step}</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: s.text }}>{step.label}</span>
              {status === 'active' && <span style={{ fontSize: 11, animation: 'pulse 1s infinite' }}>●</span>}
              {status === 'done' && <span style={{ color: '#10b981' }}>✓</span>}
              {status === 'error' && <span style={{ color: '#ef4444' }}>✗</span>}
            </div>
            <code style={{
              fontSize: 10, color: step.color,
              background: `${step.color}18`, padding: '1px 6px', borderRadius: 4, display: 'inline-block', marginBottom: 4,
            }}>
              <span style={{ opacity: 0.7 }}>{step.method} </span>{step.path}
            </code>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.3 }}>{step.desc}</div>
            {status === 'done' && batchCount !== undefined && (
              <div style={{ marginTop: 5, fontSize: 11, color: '#10b981', fontWeight: 600 }}>
                {batchCount} batch{batchCount !== 1 ? 'es' : ''} found
              </div>
            )}
          </div>
        </div>
      </div>
      {!isLast && (
        <div style={{
          display: 'flex', alignItems: 'center', padding: '0 6px', flexShrink: 0,
          color: status === 'done' ? '#10b981' : 'var(--text-muted)', fontSize: 16, fontWeight: 700, transition: 'color 0.3s',
        }}>›</div>
      )}
    </div>
  );
}
