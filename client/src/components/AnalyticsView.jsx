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

function sumChannelMetric(rows, key) {
  let sum = null;
  for (const r of rows) {
    if (r[key] !== null && r[key] !== undefined) {
      sum = (sum ?? 0) + Number(r[key]);
    }
  }
  return sum;
}

export default function AnalyticsView() {
  const [source, setSource] = useState('sample');
  const [platform, setPlatform] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [chartMetric, setChartMetric] = useState('impressions');
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const [defTab, setDefTab] = useState('Facebook Pages');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ source });
    if (platform !== 'All') params.set('platform', platform);
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);

    fetch(`/api/customer/analytics?${params.toString()}`)
      .then(r => (r.ok ? r.json() : null))
      .then(res => {
        if (active) {
          setData(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [source, platform, startDate, endDate]);

  function resetFilters() {
    setPlatform('All');
    setStartDate('');
    setEndDate('');
  }

  const snapshots = data?.snapshots || [];
  const posts = data?.postsPerformance || [];
  const isEmpty = !loading && data && snapshots.length === 0 && posts.length === 0;

  // Aggregate daily snapshots by date for clean trend line
  const dailySeries = useMemo(() => {
    const byDate = new Map();
    for (const s of snapshots) {
      const d = s.snapshot_date;
      if (!byDate.has(d)) {
        byDate.set(d, { date: d, impressions: null, reach: null, engagement: null });
      }
      const entry = byDate.get(d);
      for (const k of ['impressions', 'reach', 'engagement']) {
        if (s[k] !== null && s[k] !== undefined) {
          entry[k] = (entry[k] ?? 0) + Number(s[k]);
        }
      }
    }
    return [...byDate.values()];
  }, [snapshots]);

  const channelStats = useMemo(() => {
    const fbRows = snapshots.filter(s => s.platform === 'Facebook Pages');
    const igRows = snapshots.filter(s => s.platform === 'Instagram Business');
    const fb = {
      impressions: sumChannelMetric(fbRows, 'impressions'),
      reach: sumChannelMetric(fbRows, 'reach'),
      engagement: sumChannelMetric(fbRows, 'engagement')
    };
    const ig = {
      impressions: sumChannelMetric(igRows, 'impressions'),
      reach: sumChannelMetric(igRows, 'reach'),
      engagement: sumChannelMetric(igRows, 'engagement')
    };
    return {
      fb,
      ig,
      maxImp: Math.max(1, fb.impressions ?? 0, ig.impressions ?? 0),
      maxReach: Math.max(1, fb.reach ?? 0, ig.reach ?? 0),
      maxEng: Math.max(1, fb.engagement ?? 0, ig.engagement ?? 0)
    };
  }, [snapshots]);

  // SVG chart geometry
  const svgW = 680;
  const svgH = 220;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxChartVal = Math.max(1, ...dailySeries.map(d => Number(d[chartMetric] ?? 0)));

  const points = dailySeries.map((d, idx) => {
    const x = dailySeries.length === 1
      ? padL + plotW / 2
      : padL + (idx / Math.max(1, dailySeries.length - 1)) * plotW;
    const rawVal = d[chartMetric];
    const y = padT + plotH - ((Number(rawVal ?? 0) / maxChartVal) * plotH);
    return { ...d, x, y, val: rawVal };
  });

  const linePath = points.length > 0
    ? points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
    : '';
  const areaPath = points.length > 0
    ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
    : '';

  const defTabs = Object.keys(data?.metricDefinitions || {});
  const activeDefKey = defTabs.includes(defTab) ? defTab : (defTabs[0] || 'Facebook Pages');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <header className="page-header" style={{ marginBottom: 2 }}>
        <div>
          <span className="page-eyebrow">Performance</span>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Track account and post performance across your connected channels.</p>
        </div>
        <div role="tablist" aria-label="Analytics data source" className="segmented-control">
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
            Live Insights
          </button>
        </div>
      </header>

      <div className={`status-strip ${source === 'live' ? 'is-live' : 'is-sample'}`} role="status">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
            {source === 'live' ? 'check_circle' : 'info'}
          </span>
          <span>
            {source === 'live'
              ? (data?.lastSyncedAt
                ? <>Last synced <span className="font-mono">{data.lastSyncedAt}</span> via Meta Graph API</>
                : 'No live sync recorded yet.')
              : 'Sample Data: Showing sample metrics. Live platform insights are tracked separately.'}
          </span>
        </div>
        <span style={{ fontWeight: 700, fontSize: 12 }}>
          {source === 'live' ? 'Live Insights' : 'Sample Mode'}
        </span>
      </div>

      {/* Inline Filter Bar */}
      <div className="card" style={{ padding: '10px 14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 200px' }}>
            <label htmlFor="analytics-platform" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
              Platform:
            </label>
            <select
              id="analytics-platform"
              className="input"
              style={{ marginTop: 0 }}
              value={platform}
              onChange={e => setPlatform(e.target.value)}
            >
              <option value="All">All</option>
              <option value="Facebook Pages">Facebook Pages</option>
              <option value="Instagram Business">Instagram Business</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 180px' }}>
            <input
              className="input font-mono"
              style={{ marginTop: 0, fontSize: 12 }}
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              aria-label="Start Date"
            />
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>to</span>
            <input
              className="input font-mono"
              style={{ marginTop: 0, fontSize: 12 }}
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              aria-label="End Date"
            />
          </div>
          <button type="button" className="btn" onClick={resetFilters}>
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>restart_alt</span>
            Reset
          </button>
        </div>
      </div>

      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }} aria-label="Loading analytics">
          <div className="kpi-grid">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="card kpi-card" style={{ height: 112, justifyContent: 'space-between' }}>
                <div className="skeleton-box" style={{ height: 12, width: 80 }} />
                <div className="skeleton-box" style={{ height: 28, width: 110 }} />
                <div className="skeleton-box" style={{ height: 12, width: 130 }} />
              </div>
            ))}
          </div>
          <div className="dash-grid-12">
            <div className="card col-span-8" style={{ height: 280 }} />
            <div className="card col-span-4" style={{ height: 280 }} />
          </div>
        </div>
      )}

      {isEmpty && (
        <div className="card" style={{ padding: '40px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 48, height: 48, borderRadius: 9999, background: 'var(--surface-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand-primary)' }}>
            <span className="material-symbols-outlined" style={{ fontSize: 24 }}>query_stats</span>
          </div>
          <h3 className="font-display" style={{ margin: 0, fontSize: 22 }}>
            {source === 'live' ? 'No live sync recorded yet.' : 'No sample snapshots match these filters.'}
          </h3>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)', maxWidth: 440 }}>
            {source === 'live'
              ? 'Connect a Facebook Page or Instagram Business account in Accounts & Settings and run Sync Insights to populate live analytics.'
              : 'Adjust your platform or date-range filters to view sample analytics snapshots.'}
          </p>
        </div>
      )}

      {!loading && data && !isEmpty && (
        <>
          {/* Row 1: 4-Column KPI Strip */}
          <div className="kpi-grid">
            <article className="card kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="kpi-label">Reach</span>
                <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>visibility</span>
              </div>
              <div className="kpi-val tabular-nums">
                {data.totals.reach === null || data.totals.reach === undefined ? <UnavailablePill /> : formatMetric(data.totals.reach)}
              </div>
              <span className="kpi-sub">{source === 'live' ? 'Live Insights' : 'Sample Data'}</span>
            </article>

            <article className="card kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="kpi-label">Impressions</span>
                <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>trending_up</span>
              </div>
              <div className="kpi-val tabular-nums">
                {data.totals.impressions === null || data.totals.impressions === undefined ? <UnavailablePill /> : formatMetric(data.totals.impressions)}
              </div>
              <span className="kpi-sub">{platform === 'All' ? 'All filtered channels' : platform}</span>
            </article>

            <article className="card kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="kpi-label">Engagement</span>
                <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>thumb_up</span>
              </div>
              <div className="kpi-val tabular-nums">
                {data.totals.engagement === null || data.totals.engagement === undefined ? <UnavailablePill /> : formatMetric(data.totals.engagement)}
              </div>
              <span className="kpi-sub">{source === 'live' ? 'Where returned by Meta' : 'Sample Data'}</span>
            </article>

            <article className="card kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="kpi-label">Published Posts</span>
                <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>post_add</span>
              </div>
              <div className="kpi-val tabular-nums">{posts.length}</div>
              <span className="kpi-sub">Active source: {source === 'live' ? 'Live Insights' : 'Sample Data'}</span>
            </article>
          </div>

          {/* Row 2: Performance Over Time (8) + Channel Comparison (4) */}
          <div className="dash-grid-12">
            <article className="card col-span-8" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>Performance Over Time</h3>
                  <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                    Daily snapshots across the selected date window
                  </p>
                </div>
                <div role="tablist" aria-label="Trend chart metric" className="segmented-control">
                  {[
                    { id: 'impressions', label: 'Impressions' },
                    { id: 'reach', label: 'Reach' },
                    { id: 'engagement', label: 'Engagement' }
                  ].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      className={`segmented-btn ${chartMetric === m.id ? 'active' : ''}`}
                      onClick={() => setChartMetric(m.id)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {dailySeries.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '20px 0' }}>
                  No daily {source} snapshots found for the selected filters.
                </p>
              ) : (
                <div className="chart-container" onMouseLeave={() => setHoveredPoint(null)}>
                  {hoveredPoint && (
                    <div
                      className="chart-tooltip"
                      style={{
                        left: `${Math.min(72, Math.max(4, (hoveredPoint.x / svgW) * 100))}%`,
                        top: 6
                      }}
                    >
                      <span className="font-mono" style={{ color: 'var(--sidebar-muted)' }}>{hoveredPoint.date}</span>
                      <span className="tabular-nums">Impressions: {formatMetric(hoveredPoint.impressions)}</span>
                      <span className="tabular-nums">Reach: {formatMetric(hoveredPoint.reach)}</span>
                      <span className="tabular-nums">Engagement: {formatMetric(hoveredPoint.engagement)}</span>
                    </div>
                  )}
                  <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 220, overflow: 'visible' }} role="img" aria-label="Daily performance trend chart">
                    <defs>
                      <linearGradient id="bpAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#A6533D" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#A6533D" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>
                    {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                      const yPos = padT + plotH * (1 - frac);
                      const labelVal = Math.round(maxChartVal * frac);
                      return (
                        <g key={idx}>
                          <line x1={padL} y1={yPos} x2={svgW - padR} y2={yPos} stroke="#E5E0D8" strokeDasharray={frac === 0 ? '' : '3 3'} />
                          <text x={padL - 8} y={yPos + 4} textAnchor="end" fontSize="11" fill="#5C554E" fontFamily="Spline Sans Mono, monospace">
                            {labelVal >= 1000 ? `${(labelVal / 1000).toFixed(1)}k` : labelVal}
                          </text>
                        </g>
                      );
                    })}
                    {points.length > 1 && <path d={areaPath} fill="url(#bpAreaGrad)" />}
                    {points.length > 1 && (
                      <path d={linePath} fill="none" stroke="#A6533D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    )}
                    {points.map((pt, idx) => (
                      <g key={pt.date} onMouseEnter={() => setHoveredPoint(pt)} style={{ cursor: 'pointer' }}>
                        <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={hoveredPoint?.date === pt.date ? 6 : 4}
                          fill="#FFFFFF"
                          stroke="#A6533D"
                          strokeWidth="2.5"
                        />
                        {(points.length <= 7 || idx === 0 || idx === points.length - 1 || idx % Math.ceil(points.length / 5) === 0) && (
                          <text x={pt.x} y={svgH - 6} textAnchor="middle" fontSize="11" fill="#5C554E" fontFamily="Spline Sans Mono, monospace">
                            {pt.date.slice(5)}
                          </text>
                        )}
                      </g>
                    ))}
                  </svg>
                </div>
              )}
            </article>

            <article className="card col-span-4" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
              <div>
                <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>Channel Comparison</h3>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                  Facebook Pages vs. Instagram Business
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {[
                  { label: 'Impressions', fb: channelStats.fb.impressions, ig: channelStats.ig.impressions, max: channelStats.maxImp },
                  { label: 'Reach', fb: channelStats.fb.reach, ig: channelStats.ig.reach, max: channelStats.maxReach },
                  { label: 'Engagement', fb: channelStats.fb.engagement, ig: channelStats.ig.engagement, max: channelStats.maxEng }
                ].map((row, idx) => (
                  <div key={row.label} style={{ paddingTop: idx === 0 ? 0 : 12, borderTop: idx === 0 ? 'none' : '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <span style={{ fontSize: 12, fontWeight: 700 }}>{row.label}</span>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                      <span style={{ color: 'var(--text-muted)' }}>Facebook Pages</span>
                      {row.fb === null ? <UnavailablePill /> : <span className="font-mono tabular-nums">{formatMetric(row.fb)}</span>}
                    </div>
                    {row.fb !== null && (
                      <div className="metric-bar-track">
                        <div className="metric-bar-fill" style={{ width: `${Math.round((row.fb / row.max) * 100)}%` }} />
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, marginTop: 2 }}>
                      <span style={{ color: 'var(--text-muted)' }}>Instagram Business</span>
                      {row.ig === null ? <UnavailablePill /> : <span className="font-mono tabular-nums">{formatMetric(row.ig)}</span>}
                    </div>
                    {row.ig !== null && (
                      <div className="metric-bar-track">
                        <div className="metric-bar-fill is-secondary" style={{ width: `${Math.round((row.ig / row.max) * 100)}%` }} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </article>
          </div>

          {/* Row 3: Published Content Log (7) + Platform Metric Definitions (5) */}
          <div className="dash-grid-12" style={{ alignItems: 'start' }}>
            <article className="card col-span-7" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>Published Content Log</h3>
                  <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                    Recent posts recorded for {source === 'live' ? 'Live Insights' : 'Sample Data'}
                  </p>
                </div>
                <span className="pill font-mono">{posts.length} shown</span>
              </div>

              <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 8 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Platform</th>
                      <th>Caption</th>
                      <th>External ID</th>
                      <th>Published</th>
                    </tr>
                  </thead>
                  <tbody>
                    {posts.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ color: 'var(--text-muted)' }}>
                          No published {source} posts yet.
                        </td>
                      </tr>
                    ) : posts.map(p => (
                      <tr key={p.id}>
                        <td><strong>{p.target_platform}</strong></td>
                        <td>{p.caption.slice(0, 72)}{p.caption.length > 72 ? '…' : ''}</td>
                        <td><code className="font-mono" style={{ fontSize: 12 }}>{p.external_post_id || '—'}</code></td>
                        <td style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>{p.published_at || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="card col-span-5" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>Platform Metric Definitions</h3>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                  Exact endpoint fields and null-handling rules per source
                </p>
              </div>

              <div role="tablist" aria-label="Platform definitions" className="def-tab-row">
                {defTabs.map(tabKey => (
                  <button
                    key={tabKey}
                    type="button"
                    className={`def-tab-btn ${activeDefKey === tabKey ? 'active' : ''}`}
                    onClick={() => setDefTab(tabKey)}
                  >
                    {tabKey}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {Object.entries((data.metricDefinitions || {})[activeDefKey] || {}).map(([metricName, desc]) => (
                  <div key={metricName} className="def-item-card">
                    <span className="font-mono" style={{ fontSize: 12, color: 'var(--brand-primary)', fontWeight: 600 }}>
                      {metricName}
                    </span>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>{desc}</p>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </>
      )}
    </div>
  );
}
