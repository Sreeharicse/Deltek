import * as XLSX from 'xlsx';

/**
 * Parses an Excel file and extracts Employee IDs.
 * Expects a column named 'EmployeeID'.
 */
export async function parseEmployeeExcel(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        if (jsonData.length === 0) {
          throw new Error('The uploaded file is empty.');
        }

        // Find the EmployeeID column (case-insensitive)
        const sampleRow = jsonData[0];
        const empIdKey = Object.keys(sampleRow).find(
          key => key.toLowerCase().replace(/\s/g, '') === 'employeeid'
        );

        if (!empIdKey) {
          throw new Error("Missing 'EmployeeID' column in the Excel file.");
        }

        const employeeIds = jsonData
          .map(row => String(row[empIdKey] || '').trim())
          .filter(id => id.length > 0);

        // Remove duplicates
        const uniqueIds = [...new Set(employeeIds)];

        if (uniqueIds.length === 0) {
          throw new Error('No valid Employee IDs found in the file.');
        }

        resolve(uniqueIds);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsArrayBuffer(file);
  });
}
