import { fetchEmployeeTimesheet } from './timesheetService';

/**
 * Service to handle bulk timesheet fetching with batching and retries.
 */
export async function processBulkTimesheets({
  employees, // Array of { id, company }
  startDate,
  endDate,
  loginToken,
  batchSize = 5,
  onProgress
}) {
  const results = employees.map(emp => ({
    employeeId: emp.id,
    company: emp.company,
    status: 'pending',
    timesheet: null,
    error: null,
    hours: 0,
    employeeName: ''
  }));

  const processBatch = async (batchIndices) => {
    await Promise.all(batchIndices.map(async (index) => {
      const emp = employees[index];
      const id = emp.id;
      const company = emp.company;
      results[index].status = 'processing';
      onProgress([...results]);

      try {
        // Retry logic: up to 2 attempts
        let attempt = 0;
        let data = null;
        while (attempt < 2) {
          try {
            data = await fetchEmployeeTimesheet({
              employeeId: id,
              company,
              startDate,
              endDate,
              loginToken
            });
            break; 
          } catch (err) {
            attempt++;
            if (attempt === 2) throw err;
            await new Promise(r => setTimeout(r, 1000)); // wait before retry
          }
        }

        const employeeName = data.raw[0]?.EmployeeName || data.raw?.EmployeeName || '';
        const totalHours = data.processed.rows.reduce((sum, r) => sum + r.rowTotal, 0);

        results[index] = {
          ...results[index],
          status: 'success',
          timesheet: data.processed,
          employeeName,
          hours: totalHours
        };
      } catch (err) {
        results[index] = {
          ...results[index],
          status: 'failed',
          error: err.message
        };
      }
      onProgress([...results]);
    }));
  };

  // Split into batches
  for (let i = 0; i < employees.length; i += batchSize) {
    const batchIndices = [];
    for (let j = i; j < i + batchSize && j < employees.length; j++) {
      batchIndices.push(j);
    }
    await processBatch(batchIndices);
  }

  return results;
}
