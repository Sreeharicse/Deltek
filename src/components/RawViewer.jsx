import { useState } from 'react';

export default function RawViewer({ data }) {
  const [open, setOpen] = useState(false);
  if (!data) return null;
  return (
    <div style={{ marginTop: 16 }}>
      <button className="icon-btn" onClick={() => setOpen((o) => !o)} style={{ fontSize: 12 }}>
        {open ? '▲ Hide' : '▼ Show'} Raw API Response
      </button>
      {open && (
        <pre style={{
          marginTop: 10,
          padding: 16,
          background: 'rgba(0,0,0,0.3)',
          border: '1px solid var(--color-border)',
          borderRadius: 10,
          fontSize: 11,
          color: 'var(--text-secondary)',
          overflowX: 'auto',
          maxHeight: 300,
          overflowY: 'auto',
        }}
        >
          {JSON.stringify(data, null, 2)}
        </pre>
      )}
    </div>
  );
}
