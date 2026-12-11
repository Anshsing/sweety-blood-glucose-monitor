function ReportCard({ title, summary }) {
  return (
    <div className="card" style={{ marginBottom: 0 }}>
      <h3>{title}</h3>
      <p className="muted" style={{ marginTop: -8, marginBottom: 12 }}>
        {summary.startDate === summary.endDate
          ? summary.startDate
          : `${summary.startDate} to ${summary.endDate}`}
      </p>
      {summary.count === 0 ? (
        <p className="muted">No readings recorded for this period yet.</p>
      ) : (
        <div>
          <div className="stat-row">
            <span>Highest</span>
            <strong>{summary.highest} mg/dl</strong>
          </div>
          <div className="stat-row">
            <span>Lowest</span>
            <strong>{summary.lowest} mg/dl</strong>
          </div>
          <div className="stat-row">
            <span>Average</span>
            <strong>{summary.average.toFixed(1)} mg/dl</strong>
          </div>
          <div className="stat-row">
            <span>Readings</span>
            <strong>{summary.count}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Reports({ reports }) {
  if (!reports) return null;

  return (
    <section>
      <h2>Reports</h2>
      <div className="reports-grid">
        <ReportCard title="Daily" summary={reports.daily} />
        <ReportCard title="Month-to-date" summary={reports.monthToDate} />
        <ReportCard title="Previous Month" summary={reports.monthly} />
      </div>
    </section>
  );
}
