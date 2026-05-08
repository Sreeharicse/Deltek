import * as XLSX from 'xlsx';
import path from 'path';

const data = [
  { EmployeeID: '1724', Name: 'John Doe' },
  { EmployeeID: '1820', Name: 'Jane Smith' },
  { EmployeeID: '1944', Name: 'Robert Brown' },
  { EmployeeID: '2001', Name: 'Alice Green' },
  { EmployeeID: '2055', Name: 'Charlie White' }
];

const ws = XLSX.utils.json_to_sheet(data);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Employees');

// Use current directory for ease
const fileName = 'sample_employees.xlsx';
XLSX.writeFile(wb, fileName);

console.log(`Sample Excel file generated: ${fileName}`);
