import * as XLSX from 'xlsx';
import path from 'path';

const data = [
  { EmployeeID: '1724' },
  { EmployeeID: '1820' },
  { EmployeeID: '1944' },
  { EmployeeID: '2001' },
  { EmployeeID: '2055' }
];

const ws = XLSX.utils.json_to_sheet(data);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Employees');

const fileName = 'sample_employees_v2.xlsx';
XLSX.writeFile(wb, fileName);

console.log(`Sample Excel file generated: ${fileName}`);
