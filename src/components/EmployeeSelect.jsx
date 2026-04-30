import { useState, useEffect, useRef } from 'react';
import { searchEmployees, getRecentSearches, getEmployees } from '../services/employeeService';

function abbreviate(text) {
  if (!text) return '';
  if (text.toLowerCase().includes('axle info')) return 'AI';
  return text.split(/[\s-]+/).map(w => w[0]).join('').toUpperCase();
}

export default function EmployeeSelect({ value, onChange, onSelectName }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState(value || '');
  const [results, setResults] = useState([]);
  const [recent, setRecent] = useState([]);
  
  const wrapperRef = useRef(null);

  useEffect(() => {
    // Only update internal query if value changes identically (e.g., cleared by parent)
    if (value !== query && !isOpen) {
      setQuery(value || '');
    }
  }, [value, isOpen]);

  useEffect(() => {
    // Close dropdown if clicked outside
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setRecent(getRecentSearches());
      if (!query.trim()) {
        setResults(getEmployees()); // Show all if empty
      } else {
        setResults(searchEmployees(query));
      }
    }
  }, [isOpen, query]);

  const handleInputChange = (e) => {
    setQuery(e.target.value);
    setIsOpen(true);
    // Allow parent to update state with raw string so it stays in sync
    onChange(e.target.value);
  };

  const handleSelect = (emp) => {
    setQuery(emp.id);
    onChange(emp.id);
    if (onSelectName) onSelectName(emp.name);
    setIsOpen(false);
  };

  const currentRecent = recent.map(id => getEmployees().find(e => e.id === id)).filter(Boolean);

  const itemStyle = {
    padding: '8px 12px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
  };

  return (
    <div ref={wrapperRef} style={{ position: 'relative', width: '100%' }}>
      <div className="field-input-wrapper">
        <span className="field-icon">👥</span>
        <input
          className="field-input"
          type="text"
          placeholder="Search by name or ID..."
          value={query}
          onChange={handleInputChange}
          onClick={() => setIsOpen(true)}
          autoComplete="off"
        />
        {query && (
          <button 
            type="button"
            onClick={() => { setQuery(''); onChange(''); setIsOpen(true); }}
            style={{ 
              background: 'none', border: 'none', color: 'var(--text-muted)', 
              cursor: 'pointer', padding: '0 8px', fontSize: '14px' 
            }}>
            ✕
          </button>
        )}
      </div>

      {isOpen && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          marginTop: '4px',
          background: '#1f2937', // matching dark theme
          border: '1px solid var(--color-border)',
          borderRadius: '8px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
          maxHeight: '280px',
          overflowY: 'auto',
          zIndex: 50,
          display: 'flex',
          flexDirection: 'column'
        }}>
          {/* Recent Searches */}
          {!query.trim() && currentRecent.length > 0 && (
            <div style={{ padding: '8px', paddingBottom: '4px' }}>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>
                🕒 Recent Searches
              </div>
              {currentRecent.map(emp => (
                <div 
                  key={`recent-${emp.id}`}
                  style={itemStyle} 
                  className="dropdown-item"
                  onClick={() => handleSelect(emp)}
                >
                  <div style={{ background: 'rgba(99,102,241,0.1)', color: '#818cf8', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10 }}>
                    {emp.name ? emp.name.charAt(0).toUpperCase() : '👤'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>{emp.name}</span>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>ID: {emp.id}</span>
                      {emp.company && (
                        <span style={{ 
                          fontSize: '9px', 
                          background: 'rgba(255,255,255,0.1)', 
                          padding: '1px 4px', 
                          borderRadius: '3px',
                          color: 'var(--text-muted)' 
                        }}>
                          {abbreviate(emp.company)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* All Results */}
          <div style={{ padding: '8px' }}>
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>
              {query.trim() ? '🔍 Search Results' : '👥 All Employees'}
            </div>
            {results.length === 0 ? (
              <div style={{ padding: '12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                No employees matching "{query}"
              </div>
            ) : (
              results.map(emp => (
                <div 
                  key={emp.id}
                  style={itemStyle} 
                  className="dropdown-item"
                  onClick={() => handleSelect(emp)}
                >
                  <div style={{ background: 'rgba(16,185,129,0.1)', color: '#34d399', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10 }}>
                    {emp.name ? emp.name.charAt(0).toUpperCase() : '👤'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>{emp.name}</span>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>ID: {emp.id}</span>
                      {emp.company && (
                        <span style={{ 
                          fontSize: '9px', 
                          background: 'rgba(255,255,255,0.1)', 
                          padding: '1px 4px', 
                          borderRadius: '3px',
                          color: 'var(--text-muted)' 
                        }}>
                          {abbreviate(emp.company)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
      
      {/* Invisible styled component for hover effects */}
      <style>{`
        .dropdown-item:hover {
          background-color: rgba(255,255,255,0.05);
          border-radius: 6px;
        }
      `}</style>
    </div>
  );
}
