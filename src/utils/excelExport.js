import * as XLSX from 'xlsx';

/**
 * Generates a combined Excel report from multiple employee timesheets.
 */
export function exportBulkTimesheets(results, { startDate, endDate }) {
  const wb = XLSX.utils.book_new();

  // 1. Combined Timesheets Sheet
  const combinedData = [];
  const combinedHeaders = [
    'EmployeeID', 'EmployeeName', 'Date', 'Project', 'WBS1', 'WBS2', 'Hours', 'LeaveType', 'Comments'
  ];
  combinedData.push(combinedHeaders);

  const successList = results.filter(r => r.status === 'success');
  const failedList = results.filter(r => r.status === 'failed');

  let totalHoursAll = 0;

  successList.forEach(res => {
    const { employeeId, employeeName, timesheet } = res;
    timesheet.rows.forEach(row => {
      Object.entries(row.dailyHours).forEach(([date, hours]) => {
        if (hours.total > 0) {
          combinedData.push([
            employeeId,
            employeeName || '',
            date,
            row.projectName || '',
            row.projectCode || '',
            row.category || '',
            hours.total,
            '', // LeaveType - if available in logic later
            '' // Comments - if available
          ]);
          totalHoursAll += hours.total;
        }
      });
    });
  });

  const wsCombined = XLSX.utils.aoa_to_sheet(combinedData);
  
  // Add filters and freeze header row
  wsCombined['!autofilter'] = { ref: `A1:${XLSX.utils.encode_col(combinedHeaders.length - 1)}${combinedData.length}` };
  wsCombined['!view'] = [{ state: 'frozen', ySplit: 1 }];

  applyProfessionalStyles(wsCombined);
  XLSX.utils.book_append_sheet(wb, wsCombined, 'Combined Timesheets');

  // 2. Summary Sheet
  const summaryData = [
    ['Bulk Timesheet Export Summary'],
    [],
    ['Total Employees', results.length],
    ['Success Count', successList.length],
    ['Failed Count', failedList.length],
    ['Total Hours', totalHoursAll.toFixed(2)],
    ['Period', `${startDate} to ${endDate}`],
    ['Export Timestamp', new Date().toLocaleString()],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // 3. Failed Employees Sheet
  const failedData = [['Employee ID', 'Error Message']];
  failedList.forEach(f => {
    failedData.push([f.employeeId, f.error || 'Unknown Error']);
  });
  const wsFailed = XLSX.utils.aoa_to_sheet(failedData);
  applyProfessionalStyles(wsFailed);
  XLSX.utils.book_append_sheet(wb, wsFailed, 'Failed Employees');

  // 4. Total Hours Summary
  const hoursSummaryData = [['Employee ID', 'Employee Name', 'Total Hours']];
  successList.forEach(res => {
    const total = res.timesheet.rows.reduce((sum, r) => sum + r.rowTotal, 0);
    hoursSummaryData.push([res.employeeId, res.employeeName || '', total.toFixed(2)]);
  });
  const wsHours = XLSX.utils.aoa_to_sheet(hoursSummaryData);
  applyProfessionalStyles(wsHours);
  XLSX.utils.book_append_sheet(wb, wsHours, 'Total Hours Summary');

  // Generate and save
  const fileName = `Bulk_Timesheet_Export_${startDate}_to_${endDate}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

function applyProfessionalStyles(ws) {
  if (!ws['!ref']) return;
  const range = XLSX.utils.decode_range(ws['!ref']);
  
  // Auto-width (simple approximation)
  const cols = [];
  for (let C = range.s.c; C <= range.e.c; ++C) {
    let maxLen = 10;
    for (let R = range.s.r; R <= range.e.r; ++R) {
      const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      if (cell && cell.v) {
        const len = String(cell.v).length;
        if (len > maxLen) maxLen = len;
      }
    }
    cols.push({ wch: maxLen + 2 });
  }
  ws['!cols'] = cols;

  // Header formatting is handled by the consumer's Excel software usually, 
  // but we can set the bold flag if needed (xlsx library support for styles is limited in community version)
}
