/**
 * Pay Period Utilities
 * Implements bi-monthly pay cycles:
 *   - Pay Period 1: 1st – 15th of the month
 *   - Pay Period 2: 16th – last day of the month
 */

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const PERIOD_NAMES = ['One', 'Two'];

/**
 * Returns the last day of a given month/year.
 */
function lastDayOfMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

/**
 * Formats a date as YYYY-MM-DD string.
 */
function toDateStr(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Returns { startDate, endDate } (YYYY-MM-DD) for a given pay period object.
 * @param {{ year: number, month: number, period: 1|2 }} periodObj
 */
export function getPayPeriodDates({ year, month, period }) {
  if (period === 1) {
    return {
      startDate: toDateStr(year, month, 1),
      endDate: toDateStr(year, month, 15),
    };
  }
  return {
    startDate: toDateStr(year, month, 16),
    endDate: toDateStr(year, month, lastDayOfMonth(year, month)),
  };
}

/**
 * Returns the human-readable label for a pay period.
 * e.g. "April Pay Period One"
 */
export function payPeriodLabel({ year, month, period }) {
  const now = new Date();
  const currentYear = now.getFullYear();
  // Only show year suffix when it differs from current year
  const yearSuffix = year !== currentYear ? ` ${year}` : '';
  return `${MONTH_NAMES[month]}${yearSuffix} — Pay Period ${PERIOD_NAMES[period - 1]}`;
}

/**
 * Generates the list of pay period objects for a sliding window:
 *   pastMonths before today → 1 month ahead.
 * Returns newest first.
 *
 * @param {number} pastMonths   How many months back to include (default 4)
 * @param {number} futureMonths How many months ahead to include (default 1)
 * @returns {Array<{ year, month, period, label, startDate, endDate }>}
 */
export function generatePayPeriods(pastMonths = 4, futureMonths = 1) {
  const now = new Date();
  const periods = [];

  for (let offset = -pastMonths; offset <= futureMonths; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const year = d.getFullYear();
    const month = d.getMonth();

    for (const period of [1, 2]) {
      const dates = getPayPeriodDates({ year, month, period });
      periods.push({
        year,
        month,
        period,
        label: payPeriodLabel({ year, month, period }),
        ...dates,
      });
    }
  }

  // Newest first
  return periods.reverse();
}

/**
 * Detects which pay period a given date falls in.
 * Returns the matching period object or null.
 *
 * @param {string} dateStr  YYYY-MM-DD
 * @param {Array}  periods  List from generatePayPeriods()
 */
export function detectPayPeriod(dateStr, periods) {
  if (!dateStr) return null;
  return periods.find(
    (p) => dateStr >= p.startDate && dateStr <= p.endDate
  ) ?? null;
}
