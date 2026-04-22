export default function ScoreRing({ pct, filled, total }) {
  const r = 42;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="score-card">
      <div className="score-ring-wrapper">
        <svg className="score-ring" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="50%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>
          </defs>
          <circle className="score-ring-track" cx="50" cy="50" r={r} />
          <circle className="score-ring-fill" cx="50" cy="50" r={r} strokeDasharray={circ} strokeDashoffset={offset} />
        </svg>
        <div className="score-ring-center">
          <span className="score-number">{filled ?? 0}</span>
          <span className="score-denom">of {total ?? 0} days</span>
        </div>
      </div>

      <div className="score-info">
        <h3 className="score-title">Attendance Score</h3>
        <p className="score-desc">
          {pct > 0
            ? `You have completed ${pct}% of your scheduled days for this period.`
            : 'Your attendance data will appear here after fetching.'}
        </p>
        <div className="score-tags">
          <span className="score-tag green">● Active</span>
          {pct > 0 && <span className="score-tag blue">↗ {pct}% Attendance</span>}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0, minWidth: 130 }}>
        {[
          { label: 'Total Days', val: total ?? '—', icon: '📅', color: '#6366f1' },
          { label: 'Incomplete', val: total != null ? (total - (filled ?? 0)) : '—', icon: '⚠️', color: '#ef4444' },
        ].map(({ label, val, icon, color }) => (
          <div key={label} style={{
            background: 'rgba(255,255,255,0.04)', border: '1px solid var(--color-border)',
            borderRadius: 10, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <span style={{ fontSize: 18 }}>{icon}</span>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, color, lineHeight: 1 }}>{val}</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2, textTransform: 'uppercase', letterSpacing: '0.6px' }}>{label}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
