import React, { useState } from 'react';
import UploadSection from '../components/BulkExport/UploadSection';
import ProcessingSection from '../components/BulkExport/ProcessingSection';
import EmployeeStatusTable from '../components/BulkExport/EmployeeStatusTable';
import TimesheetModal from '../components/BulkExport/TimesheetModal';
import { processBulkTimesheets } from '../services/bulkExportService';
import { exportBulkTimesheets } from '../utils/excelExport';
import { getEmployees, saveEmployee } from '../services/employeeService';
import { generatePayPeriods } from '../utils/payPeriod';
import Toast from '../components/Toast';
import '../styles/bulkExport.css';

// Helper to ensure we only use the short 2-letter company code (copied from App.jsx)
function getShortCompanyCode(raw) {
  const code = String(raw.EmployeeCompany || raw.Company || raw.company || '').trim();
  if (code.includes('-')) {
    return code.split('-')[0].toUpperCase();
  }
  return code.toUpperCase();
}

// Helper to extract employees from API response (copied from App.jsx)
function extractEmployees(payload) {
  const rows = Array.isArray(payload) ? payload : payload?.Data || payload?.value || payload?.items || [];
  return rows
    .map((raw) => ({
      employeeId: String(raw.Employee || raw.employeeId || raw.ID || raw.id || raw.EmployeeID || '').trim(),
      company: getShortCompanyCode(raw),
      name: String(
        raw.EmployeeName ||
        raw.Name ||
        raw.name ||
        raw.DisplayName ||
        [raw.FirstName, raw.LastName].filter(Boolean).join(' ') ||
        ''
      ).trim(),
    }))
    .filter((row) => row.employeeId);
}

export default function BulkTimesheetExportPage({ loginToken, accessToken }) {
  const [employeeIds, setEmployeeIds] = useState([]);
  const [results, setResults] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [toast, setToast] = useState(null);
  const [viewedEmployee, setViewedEmployee] = useState(null);
  
  // Pay Period Configuration
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedPeriod, setSelectedPeriod] = useState(1); // 1 or 2

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const getDates = () => {
    const lastDay = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    if (selectedPeriod === 1) {
      return {
        startDate: `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-01`,
        endDate: `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-15`
      };
    }
    return {
      startDate: `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-16`,
      endDate: `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${lastDay}`
    };
  };

  const currentDates = getDates();

  const handleEmployeesLoaded = (ids) => {
    setEmployeeIds(ids);
    setResults(ids.map(id => ({
      employeeId: id,
      status: 'pending',
      timesheet: null,
      error: null,
      hours: 0,
      employeeName: ''
    })));
  };

  const startProcessing = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      // 1. Ensure we have employee list for company lookup
      let employees = getEmployees();
      const missingInitially = employeeIds.some(id => !employees.find(e => e.id === id || e.employeeId === id));

      if ((employees.length <= 1 || missingInitially) && accessToken) {
        setToast({ type: 'info', msg: 'Refreshing employee registry...' });
        const res = await fetch('/api/employees', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const payload = await res.json();
        const list = extractEmployees(payload);
        list.forEach(emp => saveEmployee(emp.employeeId, emp.name, emp.company));
        employees = list;
      }

      // 2. Map employee IDs to company codes
      let fallbackCompany = '';
      const mappedEmployees = employeeIds.map(id => {
        const emp = employees.find(e => e.id === id || e.employeeId === id);
        if (emp?.company && !fallbackCompany) fallbackCompany = emp.company;
        return { id, company: emp?.company || '' };
      });

      const finalEmployees = mappedEmployees.map(emp => ({
        ...emp,
        company: emp.company || fallbackCompany
      }));

      // 3. Start processing
      await processBulkTimesheets({
        employees: finalEmployees,
        startDate: currentDates.startDate,
        endDate: currentDates.endDate,
        loginToken,
        onProgress: (newResults) => setResults([...newResults])
      });
      setToast({ type: 'success', msg: 'Bulk processing completed!' });
    } catch (err) {
      console.error('Bulk processing failed:', err);
      setToast({ type: 'error', msg: `Bulk processing failed: ${err.message}` });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExport = () => {
    try {
      exportBulkTimesheets(results, currentDates);
      setToast({ type: 'success', msg: 'Combined Excel file generated!' });
    } catch (err) {
      setToast({ type: 'error', msg: 'Failed to generate Excel file.' });
    }
  };

  const handleRetryFailed = async () => {
    const failedIds = results.filter(r => r.status === 'failed').map(r => r.employeeId);
    if (failedIds.length === 0) return;
    
    setIsProcessing(true);
    try {
      const employees = getEmployees();
      let fallbackCompany = '';
      
      const mappedEmployees = failedIds.map(id => {
        const emp = employees.find(e => e.id === id || e.employeeId === id);
        if (emp?.company && !fallbackCompany) fallbackCompany = emp.company;
        return { id, company: emp?.company || '' };
      });

      const finalEmployees = mappedEmployees.map(emp => ({
        ...emp,
        company: emp.company || fallbackCompany
      }));

      await processBulkTimesheets({
        employees: finalEmployees,
        startDate: currentDates.startDate,
        endDate: currentDates.endDate,
        loginToken,
        onProgress: (retryResults) => {
          // Merge retry results back into main results
          setResults(prev => {
            const next = [...prev];
            retryResults.forEach(rr => {
              const idx = next.findIndex(n => n.employeeId === rr.employeeId);
              if (idx !== -1) next[idx] = rr;
            });
            return next;
          });
        }
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="bulk-export-container">
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <span style={{ fontSize: 24 }}>📁</span>
          <h1 style={{ margin: 0 }}>Bulk Timesheet Export</h1>
        </div>
        <p className="muted">Upload an employee list and export combined timesheets for a specific period.</p>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: 24 }}>
        <UploadSection 
          onEmployeesLoaded={handleEmployeesLoaded} 
          disabled={isProcessing}
        />

        <div className="section-card">
          <h3 style={{ marginTop: 0, marginBottom: 20 }}>2. Configuration</h3>
          
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', marginBottom: 8, fontSize: 13, color: '#94a3b8' }}>Select Month</label>
            <select 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              disabled={isProcessing}
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '8px',
                background: '#1e293b',
                border: '1px solid rgba(255,255,255,0.1)',
                color: 'white',
                fontSize: '14px',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              {monthNames.map((name, idx) => (
                <option key={idx} value={idx}>{name} {selectedYear}</option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', marginBottom: 12, fontSize: 13, color: '#94a3b8' }}>Pay Period</label>
            <div style={{ display: 'flex', gap: 12 }}>
              <button
                type="button"
                className={selectedPeriod === 1 ? 'btn-primary' : 'btn-ghost'}
                style={{ flex: 1, padding: '10px', fontSize: 13 }}
                onClick={() => setSelectedPeriod(1)}
                disabled={isProcessing}
              >
                Period 1 (1-15)
              </button>
              <button
                type="button"
                className={selectedPeriod === 2 ? 'btn-primary' : 'btn-ghost'}
                style={{ flex: 1, padding: '10px', fontSize: 13 }}
                onClick={() => setSelectedPeriod(2)}
                disabled={isProcessing}
              >
                Period 2 (16-End)
              </button>
            </div>
          </div>

          <div style={{ padding: '12px', background: 'rgba(99,102,241,0.05)', borderRadius: 8, marginBottom: 24, textAlign: 'center' }}>
            <div style={{ fontSize: 12, color: '#818cf8', fontWeight: 600 }}>Active Date Range</div>
            <div style={{ fontSize: 14, color: '#f8fafc', marginTop: 4 }}>
              {currentDates.startDate} to {currentDates.endDate}
            </div>
          </div>

          <button 
            className="btn-primary" 
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={isProcessing || employeeIds.length === 0 || !loginToken}
            onClick={startProcessing}
          >
            {isProcessing ? 'Processing Batch...' : 'Start Batch Processing'}
          </button>
          {!loginToken && (
            <p style={{ color: '#f87171', fontSize: 12, marginTop: 8, textAlign: 'center' }}>
              ⚠️ Please connect to Deltek in Settings first.
            </p>
          )}
        </div>
      </div>

      {results.length > 0 && (
        <>
          <ProcessingSection results={results} />
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0 }}>Processing Results</h3>
            <div style={{ display: 'flex', gap: 12 }}>
              <button 
                className="btn-ghost"
                onClick={handleRetryFailed}
                disabled={isProcessing || !results.some(r => r.status === 'failed')}
              >
                Retry Failed
              </button>
              <button 
                className="btn-primary"
                onClick={handleExport}
                disabled={isProcessing || !results.some(r => r.status === 'success')}
              >
                📥 Export Combined Excel
              </button>
            </div>
          </div>

          <EmployeeStatusTable 
            results={results} 
            onRetry={(id) => {
              // Implementation for single retry if needed
            }}
            onView={(emp) => setViewedEmployee(emp)}
          />
        </>
      )}

      {viewedEmployee && (
        <TimesheetModal 
          employee={viewedEmployee} 
          onClose={() => setViewedEmployee(null)} 
        />
      )}

    {toast && (
        <Toast 
          type={toast.type} 
          msg={toast.msg} 
          onDone={() => setToast(null)} 
        />
      )}
    </div>
  );
}
