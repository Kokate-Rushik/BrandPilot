import { useEffect, useState } from 'react';

function formatMetric(val) {
  if (val === null || val === undefined) return 'Unavailable';
  return Number(val).toLocaleString();
}

export default function ReportsView({ campaigns }) {
  const [source, setSource] = useState('sample');
  const [platform, setPlatform] = useState('All');
  const [campaignId, setCampaignId] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams({ source });
    if (platform !== 'All') params.set('platform', platform);
    if (campaignId !== 'All') params.set('campaignId', campaignId);
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);

    fetch(`/api/customer/reports?${params.toString()}`)
      .then(r => (r.ok ? r.json() : null))
      .then(setReport);
  }, [source, platform, campaignId, startDate, endDate]);

  function exportCsv() {
    if (!report) return;
    const rows = [
      ['Report Data Source', report.dataSource],
      ['Reporting Period', `${report.reportingPeriod.startDate} to ${report.reportingPeriod.endDate}`],
      [],
      ['Platform', 'Data Points', 'Reach', 'Impressions', 'Engagement'],
      ...(report.platformBreakdown || []).map(r => [
        r.platform,
        r.data_points,
        r.reach ?? 'Unavailable',
        r.impressions ?? 'Unavailable',
        r.engagement ?? 'Unavailable'
      ])
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brandpilot-report-${source}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header className="page-header">
        <div>
          <span className="page-eyebrow">Summaries</span>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">Compare performance by date range, platform, and campaign.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`filter-pill ${source === 'sample' ? 'active' : ''}`} onClick={() => setSource('sample')}>Sample Data</button>
          <button type="button" className={`filter-pill ${source === 'live' ? 'active' : ''}`} onClick={() => setSource('live')}>Live Meta</button>
          <button type="button" className="btn btn-primary" onClick={exportCsv} disabled={!report}>Export CSV</button>
        </div>
      </header>

      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          <select className="input" style={{ marginTop: 0 }} value={platform} onChange={e => setPlatform(e.target.value)}>
            <option value="All">Platform: All</option>
            <option value="Facebook Pages">Facebook Pages</option>
            <option value="Instagram Business">Instagram Business</option>
          </select>
          <select className="input" style={{ marginTop: 0 }} value={campaignId} onChange={e => setCampaignId(e.target.value)}>
            <option value="All">Campaign: All</option>
            {campaigns.map(c => <option key={c.id} value={String(c.id)}>{c.title}</option>)}
          </select>
          <input className="input" style={{ marginTop: 0 }} type="date" value={startDate} onChange={e => setStartDate(e.target.value)} aria-label="Report Start Date" />
          <input className="input" style={{ marginTop: 0 }} type="date" value={endDate} onChange={e => setEndDate(e.target.value)} aria-label="Report End Date" />
        </div>
      </div>

      {report && (
        <>
          <div className="sim-banner" role="status">
            <span className="material-symbols-outlined">summarize</span>
            <span>
              <strong>Reporting Period:</strong> {report.reportingPeriod.startDate} to {report.reportingPeriod.endDate} · <strong>Data Source:</strong> {report.dataSource}
            </span>
          </div>

          <div className="card">
            <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Platform Breakdown</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Platform</th><th>Snapshots</th><th>Reach</th><th>Impressions</th><th>Engagement</th></tr>
                </thead>
                <tbody>
                  {report.platformBreakdown.length === 0 ? (
                    <tr><td colSpan={5} style={{ color: 'var(--text-muted)' }}>No data for this reporting period and source.</td></tr>
                  ) : report.platformBreakdown.map(r => (
                    <tr key={r.platform}>
                      <td><strong>{r.platform}</strong></td>
                      <td className="font-mono">{r.data_points}</td>
                      <td className="tabular-nums">{formatMetric(r.reach)}</td>
                      <td className="tabular-nums">{formatMetric(r.impressions)}</td>
                      <td className="tabular-nums">{formatMetric(r.engagement)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Marketing Campaign Summary</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Campaign</th><th>Objective</th><th>Status</th><th>Total Posts</th><th>Published</th></tr>
                </thead>
                <tbody>
                  {report.campaignSummaries.map(c => (
                    <tr key={c.id}>
                      <td><strong>{c.title}</strong></td>
                      <td style={{ color: 'var(--text-muted)' }}>{c.objective || '—'}</td>
                      <td><span className="pill">{c.status}</span></td>
                      <td className="font-mono">{c.total_posts}</td>
                      <td className="font-mono">{c.published_posts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
