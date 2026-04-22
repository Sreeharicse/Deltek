export default function StatCard({ icon, label, value, meta, color, progress, progressMax }) {
  const pct = progressMax > 0 ? Math.min(100, Math.round((progress / progressMax) * 100)) : 0;

  return (
    <div className="stat-card animate-fade-in">
      <div className="stat-card-header">
        <span className="stat-label">{label}</span>
        <div className={`stat-icon ${color}`}>{icon}</div>
      </div>

      <div className="stat-value">{value ?? '—'}</div>
      {meta && <div className="stat-meta">{meta}</div>}

      {progressMax !== undefined && (
        <div className="stat-progress">
          <div
            className={`stat-progress-bar ${color}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}
