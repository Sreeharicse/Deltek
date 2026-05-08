/**
 * Attendance & Leave Code Mapping
 * Maps Deltek LaborCode / Category values to short display codes.
 * Add or adjust keys to match your Deltek instance's exact labor code values.
 */
export const ATTENDANCE_CODE_MAP = {
  // Holiday
  HOLIDAY: 'H',
  HOL: 'H',
  H: 'H',
  PH: 'H',        // Public Holiday
  'PUBLIC HOLIDAY': 'H',

  // Leave Without Pay
  LWP: 'LWP',
  'LEAVE WITHOUT PAY': 'LWP',
  'LEAVE WO PAY': 'LWP',
  LWOP: 'LWP',

  // Joint Duty
  JD: 'JD',
  'JOINT DUTY': 'JD',
  JDUTY: 'JD',
};

/** Badge display config for each attendance code */
export const ATTENDANCE_CODE_STYLE = {
  H: {
    label: 'H',
    title: 'Holiday',
    background: 'rgba(251,191,36,0.18)',
    color: '#fbbf24',
    border: '1px solid rgba(251,191,36,0.35)',
  },
  LWP: {
    label: 'LWP',
    title: 'Leave Without Pay',
    background: 'rgba(248,113,113,0.15)',
    color: '#f87171',
    border: '1px solid rgba(248,113,113,0.3)',
  },
  JD: {
    label: 'JD',
    title: 'Joint Duty',
    background: 'rgba(34,211,238,0.15)',
    color: '#22d3ee',
    border: '1px solid rgba(34,211,238,0.3)',
  },
};

/**
 * Returns the short attendance code if the row represents a special attendance type,
 * or null for regular project/work rows.
 * @param {string} laborCode
 * @param {string} category
 * @returns {string|null}
 */
export function getAttendanceCode(laborCode = '', category = '') {
  const key = (laborCode || category).trim().toUpperCase();
  return ATTENDANCE_CODE_MAP[key] ?? null;
}
