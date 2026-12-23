import { useEffect, useState } from 'react';

function formatMetric(val) {
  if (val === null || val === undefined) return 'Unavailable';
  return Number(val).toLocaleString();
}

export default function AnalyticsView() {
  const [source, setSource] = useState('sample');
  const [platform, setPlatform] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams({ source });
    if (platform !== 'All') params.set('platform', platform);
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);

    fetch(`/api/customer/analytics?${params.toString()}`)
      .then(r => (r.ok ? r.json() : null))
      .then(setData);
  }, [source, platform, startDate, endDate]);

  const maxImp = Math.max(1, ...(data?.snapshots || []).map(s => Number(s.impressions || 0)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header className="page-header">
        <div>
          <span className="page-eyebrow">Performance</span>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Track account and post performance across your connected channels.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`filter-pill ${source === 'sample' ? 'active' : ''}`} onClick={() => setSource('sample')}>
            Sample Data
          </button>
          <button type="button" className={`filter-pill ${source === 'live' ? 'active' : ''}`} onClick={() => setSource('live')}>
            Live Insights
          </button>
        </div>
      </header>

      <div className={source === 'live' ? 'notice-box' : 'sim-banner'} role="status">
        <span className="material-symbols-outlined">{source === 'live' ? 'sync' : 'info'}</span>
        <span>
          {source === 'live' ? (
            <>
              <strong>Live Insights:</strong>{' '}
              {data?.lastSyncedAt ? `Last synced ${data.lastSyncedAt}` : 'No live sync recorded yet.'}
            </>
          ) : (
            <>
              <strong>Sample Data:</strong> Showing demonstration metrics. Live platform insights are tracked separately.
            </>
          )}
        </span>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <select className="input" style={{ marginTop: 0 }} value={platform} onChange={e => setPlatform(e.target.value)}>
            <option value="All">Platform: All</option>
            <option value="Facebook Pages">Facebook Pages</option>
            <option value="Instagram Business">Instagram Business</option>
          </select>
          <input className="input" style={{ marginTop: 0 }} type="date" value={startDate} onChange={e => setStartDate(e.target.value)} aria-label="Start Date" />
          <input className="input" style={{ marginTop: 0 }} type="date" value={endDate} onChange={e => setEndDate(e.target.value)} aria-label="End Date" />
        </div>
      </div>

      {data && (
        <>
          <div className="kpi-grid">
            <article className="card kpi-card">
              <span className="kpi-label">Reach</span>
              <div className="kpi-val">{formatMetric(data.totals.reach)}</div>
            </article>
            <article className="card kpi-card">
              <span className="kpi-label">Impressions</span>
              <div className="kpi-val">{formatMetric(data.totals.impressions)}</div>
            </article>
            <article className="card kpi-card">
              <span className="kpi-label">Engagement</span>
              <div className="kpi-val">{formatMetric(data.totals.engagement)}</div>
            </article>
            <article className="card kpi-card">
              <span className="kpi-label">Published Posts ({source})</span>
              <div className="kpi-val">{data.postsPerformance.length}</div>
            </article>
          </div>

          <div className="card">
            <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Daily Trend ({source === 'live' ? 'Live Meta' : 'Sample'})</h3>
            {data.snapshots.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No {source} metric snapshots found for the selected filters.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {data.snapshots.map(s => (
                  <div key={s.id} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 160px', alignItems: 'center', gap: 10, fontSize: 13 }}>
                    <span className="font-mono" style={{ fontSize: 12 }}>{s.snapshot_date}</span>
                    <div style={{ background: 'var(--surface-subtle)', borderRadius: 6, height: 18, overflow: 'hidden' }}>
                      <div style={{ width: `${Math.round((Number(s.impressions || 0) / maxImp) * 100)}%`, height: '100%', background: 'var(--brand-primary)' }} />
                    </div>
                    <span className="tabular-nums" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                      {formatMetric(s.impressions)} imp · {formatMetric(s.engagement)} eng
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Post-Level Performance */}
          <div className="card">
            <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Post-Level Publishing Log ({source})</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Platform</th><th>Content</th><th>External ID</th><th>Published At</th></tr>
                </thead>
                <tbody>
                  {data.postsPerformance.length === 0 ? (
                    <tr><td colSpan={4} style={{ color: 'var(--text-muted)' }}>No published {source} posts yet.</td></tr>
                  ) : data.postsPerformance.map(p => (
                    <tr key={p.id}>
                      <td><strong>{p.target_platform}</strong></td>
                      <td>{p.caption.slice(0, 80)}{p.caption.length > 80 ? '…' : ''}</td>
                      <td><code className="font-mono">{p.external_post_id || '—'}</code></td>
                      <td style={{ color: 'var(--text-muted)' }}>{p.published_at || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Metric Definitions */}
          <div className="card">
            <h3 className="font-display" style={{ marginTop: 0, fontSize: 18 }}>Platform Metric Definitions</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, fontSize: 12.5 }}>
              {Object.entries(data.metricDefinitions || {}).map(([plat, defs]) => (
                <div key={plat} style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)' }}>
                  <strong style={{ display: 'block', marginBottom: 6 }}>{plat}</strong>
                  {Object.entries(defs).map(([k, desc]) => (
                    <div key={k} style={{ color: 'var(--text-muted)', marginBottom: 4 }}>
                      <strong style={{ color: 'var(--text)' }}>{k}:</strong> {desc}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
