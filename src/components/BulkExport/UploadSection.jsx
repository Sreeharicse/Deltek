import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { parseEmployeeExcel } from '../../utils/excelParser';

export default function UploadSection({ onEmployeesLoaded, disabled }) {
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      setError('Please upload a valid Excel file (.xlsx or .xls)');
      return;
    }

    setFileName(file.name);
    setError('');
    try {
      const ids = await parseEmployeeExcel(file);
      onEmployeesLoaded(ids);
    } catch (err) {
      setError(err.message);
    }
  };

  const downloadTemplate = (e) => {
    e.stopPropagation();
    const data = [
      { EmployeeID: '1724' },
      { EmployeeID: '1820' },
      { EmployeeID: '1944' }
    ];
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, 'Employee_Import_Template.xlsx');
  };

  return (
    <div className="section-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h3 style={{ margin: 0 }}>1. Upload Employee List</h3>
        <button 
          type="button"
          className="btn-ghost"
          style={{ fontSize: 11, padding: '4px 8px' }}
          onClick={downloadTemplate}
        >
          📥 Download Template
        </button>
      </div>
      <div 
        className={`upload-area ${isDragging ? 'active' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFile(e.dataTransfer.files[0]);
        }}
        onClick={() => document.getElementById('excel-upload').click()}
      >
        <div style={{ fontSize: 48, marginBottom: 16 }}>📊</div>
        {fileName ? (
          <div>
            <strong style={{ color: '#34d399' }}>{fileName}</strong>
            <p className="muted">Click or drag to replace</p>
          </div>
        ) : (
          <div>
            <p style={{ fontWeight: 600, fontSize: 18, margin: '0 0 8px 0' }}>
              Drag & drop Excel file here
            </p>
            <p className="muted">or click to browse from your computer</p>
          </div>
        )}
        <input 
          id="excel-upload"
          type="file" 
          accept=".xlsx, .xls"
          onChange={(e) => handleFile(e.target.files[0])}
          style={{ display: 'none' }}
          disabled={disabled}
        />
      </div>
      {error && <p style={{ color: '#f87171', marginTop: 12, fontSize: 14 }}>{error}</p>}
      <p className="muted" style={{ marginTop: 16, fontSize: 12 }}>
        * File must contain an <strong>EmployeeID</strong> column.
      </p>
    </div>
  );
}
