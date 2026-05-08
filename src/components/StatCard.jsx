export default function StatCard({ icon, label, value, meta, color = 'indigo' }) {
  const colorMap = {
    indigo: '#6366f1',
    emerald: '#10b981',
    amber: '#f59e0b',
    rose: '#f43f5e'
  };

  const selectedColor = colorMap[color] || colorMap.indigo;

  return (
    <div className="card" style={{ 
      padding: '24px', 
      flex: 1, 
      minWidth: '220px',
      background: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255, 255, 255, 0.05)',
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-muted)' }}>{label}</span>
        <div style={{ 
          width: 32, 
          height: 32, 
          borderRadius: 8, 
          background: `${selectedColor}15`, 
          color: selectedColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '1.2rem'
        }}>{icon}</div>
      </div>

      <div>
        <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'white', marginBottom: 4 }}>{value ?? '—'}</div>
        {meta && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>{meta}</div>}
      </div>
      
      <div style={{ height: 4, width: '100%', background: 'rgba(255, 255, 255, 0.05)', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: value ? '70%' : '0%', background: selectedColor, borderRadius: 2 }}></div>
      </div>
    </div>
  );
}
