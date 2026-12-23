import { useEffect, useMemo, useState } from 'react';

function formatMetric(val) {
  if (val === null || val === undefined) return 'Unavailable';
  return Number(val).toLocaleString();
}

function UnavailablePill() {
  return (
    <span className="pill" style={{ fontStyle: 'italic', color: 'var(--text-muted)' }}>
      Unavailable
    </span>
  );
}

function statusPillClass(status) {
  if (status === 'Active' || status === 'Completed') return 'pill-success';
  if (status === 'Draft') return 'pill-warning';
  return '';
}

export default function ReportsView({ campaigns }) {
  const [source, setSource] = useState('sample');
  const [platform, setPlatform] = useState('All');
  const [campaignId, setCampaignId] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exportNotice, setExportNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ source });
    if (platform !== 'All') params.set('platform', platform);
    if (campaignId !== 'All') params.set('campaignId', campaignId);
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);

    fetch(`/api/customer/reports?${params.toString()}`)
      .then(r => (r.ok ? r.json() : null))
      .then(res => {
        if (active) {
          setReport(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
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
    setExportNotice(`CSV export prepared (${report.dataSource}).`);
  }

  const summary = useMemo(() => {
    const breakdown = report?.platformBreakdown || [];
    const camps = report?.campaignSummaries || [];
    let totalReach = null;
    let totalImpressions = null;
    for (const r of breakdown) {
      if (r.reach !== null && r.reach !== undefined) totalReach = (totalReach ?? 0) + Number(r.reach);
      if (r.impressions !== null && r.impressions !== undefined) totalImpressions = (totalImpressions ?? 0) + Number(r.impressions);
    }
    const totalPosts = camps.reduce((acc, c) => acc + Number(c.total_posts || 0), 0);
    const publishedPosts = camps.reduce((acc, c) => acc + Number(c.published_posts || 0), 0);
    const pubRate = totalPosts > 0 ? Math.round((publishedPosts / totalPosts) * 100) : 0;

    return {
      totalReach,
      totalImpressions,
      totalPosts,
      publishedPosts,
      pubRate,
      maxMetric: Math.max(
        1,
        ...breakdown.flatMap(b => [Number(b.reach ?? 0), Number(b.impressions ?? 0), Number(b.engagement ?? 0)])
      )
    };
  }, [report]);

  const breakdown = report?.platformBreakdown || [];
  const campaignSummaries = report?.campaignSummaries || [];
  const isEmpty = !loading && report && breakdown.length === 0 && campaignSummaries.length === 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <header className="page-header" style={{ marginBottom: 2 }}>
        <div>
          <span className="page-eyebrow">Summaries</span>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">Compare performance by date range, platform, and campaign.</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div role="tablist" aria-label="Report data source" className="segmented-control">
            <button
              type="button"
              role="tab"
              aria-selected={source === 'sample'}
              className={`segmented-btn ${source === 'sample' ? 'active' : ''}`}
              onClick={() => setSource('sample')}
            >
              Sample Data
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={source === 'live'}
              className={`segmented-btn ${source === 'live' ? 'active' : ''}`}
              onClick={() => setSource('live')}
            >
              Live Meta
            </button>
          </div>
          <button type="button" className="btn btn-primary" onClick={exportCsv} disabled={!report}>
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>download</span>
            Export CSV
          </button>
        </div>
      </header>

      {exportNotice && (
        <div className="notice-box" role="status" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="material-symbols-outlined">task_alt</span>
            <span>{exportNotice}</span>
          </div>
          <button type="button" className="btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setExportNotice('')}>
            Dismiss
          </button>
        </div>
      )}

      {/* Report Scope & Filter Bar */}
      <div className="card" style={{ padding: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Platform</label>
            <select className="input" value={platform} onChange={e => setPlatform(e.target.value)}>
              <option value="All">Platform: All</option>
              <option value="Facebook Pages">Facebook Pages</option>
              <option value="Instagram Business">Instagram Business</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Campaign</label>
            <select className="input" value={campaignId} onChange={e => setCampaignId(e.target.value)}>
              <option value="All">Campaign: All</option>
              {campaigns.map(c => <option key={c.id} value={String(c.id)}>{c.title}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Start Date</label>
            <input className="input font-mono" style={{ fontSize: 12 }} type="date" value={startDate} onChange={e => setStartDate(e.target.value)} aria-label="Report Start Date" />
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>End Date</label>
            <input className="input font-mono" style={{ fontSize: 12 }} type="date" value={endDate} onChange={e => setEndDate(e.target.value)} aria-label="Report End Date" />
          </div>
        </div>
      </div>

      {report && (
        <div className="status-strip is-neutral" role="status">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
            <span>
              <strong style={{ color: 'var(--text-muted)' }}>Reporting Period:</strong>{' '}
              <span className="font-mono">{report.reportingPeriod.startDate} to {report.reportingPeriod.endDate}</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <strong style={{ color: 'var(--text-muted)' }}>Data Source:</strong>
              <span className={`pill ${source === 'live' ? 'pill-success' : 'pill-warning'}`}>
                {report.dataSource}
              </span>
            </span>
          </div>
        </div>
      )}

      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} aria-label="Loading report">
          <div className="exec-grid-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="card kpi-card" style={{ height: 110, justifyContent: 'space-between' }}>
                <div className="skeleton-box" style={{ height: 12, width: 90 }} />
                <div className="skeleton-box" style={{ height: 28, width: 100 }} />
                <div className="skeleton-box" style={{ height: 12, width: 120 }} />
              </div>
            ))}
          </div>
        </div>
      )}

      {isEmpty && (
        <div className="card" style={{ padding: '40px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 48, height: 48, borderRadius: 9999, background: 'var(--surface-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand-primary)' }}>
            <span className="material-symbols-outlined" style={{ fontSize: 24 }}>summarize</span>
          </div>
          <h3 className="font-display" style={{ margin: 0, fontSize: 22 }}>No snapshots match this reporting period.</h3>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)', maxWidth: 440 }}>
            Adjust the date range, switch between Sample Data and Live Meta, or reset your platform filter.
          </p>
        </div>
      )}

      {!loading && report && !isEmpty && (
        <>
          {/* Row 1: Executive Summary Strip (3 cols) */}
          <div className="exec-grid-3">
            <article className="card kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="kpi-label">Total Reach</span>
                <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>visibility</span>
              </div>
              <div className="kpi-val tabular-nums">
                {summary.totalReach === null ? <UnavailablePill /> : formatMetric(summary.totalReach)}
              </div>
              <span className="kpi-sub">Across filtered platforms</span>
            </article>

            <article className="card kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="kpi-label">Total Impressions</span>
                <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>bar_chart</span>
              </div>
              <div className="kpi-val tabular-nums">
                {summary.totalImpressions === null ? <UnavailablePill /> : formatMetric(summary.totalImpressions)}
              </div>
              <span className="kpi-sub">Total recorded views</span>
            </article>

            <article className="card kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="kpi-label">Campaign Publishing Rate</span>
                <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>check_circle</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                <div className="kpi-val tabular-nums">{summary.pubRate}%</div>
                <span className="font-mono tabular-nums" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {summary.publishedPosts} / {summary.totalPosts} posts published
                </span>
              </div>
              <div className="metric-bar-track" style={{ marginTop: 4 }}>
                <div className="metric-bar-fill" style={{ width: `${summary.pubRate}%` }} />
              </div>
            </article>
          </div>

          {/* Row 2: Platform Share Visual (5) + Platform Breakdown Table (7) */}
          <div className="dash-grid-12">
            <article className="card col-span-5" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>Platform Share &amp; Comparison</h3>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                  Grouped metric comparison across active channels
                </p>
              </div>

              {breakdown.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '12px 0' }}>
                  No platform snapshots for this reporting period.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {breakdown.map((row, idx) => (
                    <div key={row.platform} style={{ paddingTop: idx === 0 ? 0 : 12, borderTop: idx === 0 ? 'none' : '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 13.5 }}>{row.platform}</strong>
                        <span className="pill font-mono">{row.data_points} pts</span>
                      </div>
                      {[
                        { label: 'Impressions', val: row.impressions, cls: '' },
                        { label: 'Reach', val: row.reach, cls: 'is-secondary' },
                        { label: 'Engagement', val: row.engagement, cls: '' }
                      ].map(m => (
                        <div key={m.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                            <span style={{ color: 'var(--text-muted)' }}>{m.label}</span>
                            {m.val === null || m.val === undefined
                              ? <span style={{ fontStyle: 'italic', color: 'var(--text-muted)' }}>Unavailable</span>
                              : <span className="font-mono tabular-nums">{formatMetric(m.val)}</span>}
                          </div>
                          {m.val !== null && m.val !== undefined && (
                            <div className="metric-bar-track">
                              <div className={`metric-bar-fill ${m.cls}`} style={{ width: `${Math.round((Number(m.val) / summary.maxMetric) * 100)}%` }} />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="card col-span-7" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>Platform Breakdown</h3>
                  <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                    Snapshot totals and null-safe metric reporting
                  </p>
                </div>
                <span className="pill font-mono">{breakdown.length} platform{breakdown.length === 1 ? '' : 's'}</span>
              </div>

              <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 8 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Platform</th>
                      <th>Snapshots</th>
                      <th>Reach</th>
                      <th>Impressions</th>
                      <th>Engagement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {breakdown.length === 0 ? (
                      <tr><td colSpan={5} style={{ color: 'var(--text-muted)' }}>No data for this reporting period and source.</td></tr>
                    ) : breakdown.map(r => (
                      <tr key={r.platform}>
                        <td><strong>{r.platform}</strong></td>
                        <td className="font-mono">{r.data_points}</td>
                        <td className="tabular-nums">{r.reach === null || r.reach === undefined ? <UnavailablePill /> : formatMetric(r.reach)}</td>
                        <td className="tabular-nums">{r.impressions === null || r.impressions === undefined ? <UnavailablePill /> : formatMetric(r.impressions)}</td>
                        <td className="tabular-nums">{r.engagement === null || r.engagement === undefined ? <UnavailablePill /> : formatMetric(r.engagement)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </div>

          {/* Row 3: Marketing Campaign Performance Summary */}
          <article className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>Marketing Campaign Summary</h3>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                  Publishing progress and business objectives across customer campaigns
                </p>
              </div>
              <span className="pill font-mono">{campaignSummaries.length} campaign{campaignSummaries.length === 1 ? '' : 's'}</span>
            </div>

            <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 8 }}>
              <table>
                <thead>
                  <tr>
                    <th>Campaign Title</th>
                    <th>Business Objective</th>
                    <th>Status</th>
                    <th>Total Posts</th>
                    <th>Published Posts</th>
                    <th style={{ minWidth: 140 }}>Completion</th>
                  </tr>
                </thead>
                <tbody>
                  {campaignSummaries.length === 0 ? (
                    <tr><td colSpan={6} style={{ color: 'var(--text-muted)' }}>No campaigns match the current filter.</td></tr>
                  ) : campaignSummaries.map(c => {
                    const total = Number(c.total_posts || 0);
                    const pub = Number(c.published_posts || 0);
                    const pct = total > 0 ? Math.round((pub / total) * 100) : 0;
                    return (
                      <tr key={c.id}>
                        <td><strong>{c.title}</strong></td>
                        <td style={{ color: 'var(--text-muted)' }}>{c.objective || '—'}</td>
                        <td><span className={`pill ${statusPillClass(c.status)}`}>{c.status}</span></td>
                        <td className="font-mono tabular-nums">{total}</td>
                        <td className="font-mono tabular-nums">{pub}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div className="metric-bar-track" style={{ flex: 1 }}>
                              <div className="metric-bar-fill" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="font-mono tabular-nums" style={{ fontSize: 12, color: 'var(--text-muted)', minWidth: 34 }}>
                              {pct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </article>
        </>
      )}
    </div>
  );
}
