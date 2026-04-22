const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function getHoursStyle(hours) {
  if (hours >= 8) return { color: 'full', label: 'Capacity Met' };
  if (hours > 0)  return { color: 'partial', label: 'Under Target' };
  return { color: 'empty', label: 'Incomplete' };
}

export default function RecordCard({ day }) {
  const { date, entries, hours, status } = day;
  const dow   = DAYS[date.getDay()];
  const mon   = MONTHS[date.getMonth()];
  const dayN  = date.getDate();
  const hStyle = getHoursStyle(hours);

  const isMissing = status === 'missing';
  const primaryEntry = entries[0];

  return (
    <div className={`record-card animate-fade-in ${isMissing ? 'missing' : ''}`}>
      {/* Status bar */}
      <div className={`record-status-bar ${status}`} />

      {/* Date */}
      <div className={`record-date-col ${isMissing ? 'missing' : ''}`}>
        <span className="record-month">{mon}</span>
        <span className="record-day">{dayN}</span>
      </div>

      {/* Body */}
      <div className="record-body">
        <div className={`record-day-label ${isMissing ? 'missing' : ''}`}>
          {dow}
          {primaryEntry && (
            <span className="record-time">
              · {new Date(primaryEntry.TransDate).toLocaleDateString('en-US', { weekday: 'long' })}
            </span>
          )}
        </div>

        <div className={`record-project ${isMissing ? 'missing' : ''}`}>
          {isMissing
            ? 'No activity logged for this day'
            : (primaryEntry?.WBS1Name || primaryEntry?.WBS1 || 'No project assigned')}
        </div>

        <div className="record-task">
          {isMissing
            ? 'Click the + button on the right to fill in your missing hours.'
            : [primaryEntry?.ClientName, entries.length > 1 ? `+${entries.length - 1} more task(s)` : '']
                .filter(Boolean).join(' · ')}
        </div>

        {/* Hours bar */}
        <div className="record-meta-row">
          <div className="hours-bar-wrapper">
            <span className="hours-label">{hours.toFixed(1)} hrs</span>
            <div className="hours-bar">
              <div
                className={`hours-bar-fill ${hStyle.color}`}
                style={{ width: `${Math.min(100, (hours / 10) * 100)}%` }}
              />
            </div>
            <span className="hours-cap">{hStyle.label}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="record-actions">
        <span className={`status-chip ${status}`}>
          {status === 'submitted' ? 'Submitted' : status === 'partial' ? 'Partial' : 'Missing'}
        </span>
        {isMissing && (
          <button
            className="icon-btn primary"
            title="Add missing entry"
            style={{ width: 30, height: 30, padding: 0, justifyContent: 'center', fontSize: 18 }}
          >
            +
          </button>
        )}
        {!isMissing && (
          <button
            className="icon-btn"
            title="View details"
            style={{ width: 30, height: 30, padding: 0, justifyContent: 'center', fontSize: 15 }}
          >
            ✏️
          </button>
        )}
      </div>
    </div>
  );
}
