import { useEffect, useState } from 'react';

export default function AnalyticsTab({ campaigns }) {
  const [selectedId, setSelectedId] = useState(campaigns[0]?.id || '');
  const [report, setReport] = useState(null);

  useEffect(() => {
    if (!selectedId && campaigns[0]?.id) {
      setSelectedId(campaigns[0].id);
    }
  }, [campaigns, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    fetch(`/api/customer/campaigns/${selectedId}/analytics`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => setReport(data));
  }, [selectedId]);

  if (campaigns.length === 0) {
    return <div className="card">Create a campaign first to view sample performance analytics.</div>;
  }

  const maxImpressions = Math.max(1, ...(report?.snapshots || []).map(s => s.impressions));

  return (
    <div>
      <div className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>Sample Campaign Performance</h3>
            <span className="pill" style={{ marginTop: 6 }}>Sample / Simulated Metrics (Not Live Platform Data)</span>
          </div>
          <select className="input" style={{ width: 'auto', minWidth: 240 }} value={selectedId} onChange={e => setSelectedId(Number(e.target.value))}>
            {campaigns.map(c => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </div>
      </div>

      {report && (
        <>
          <div className="kpi-grid" style={{ marginBottom: 18 }}>
            <div className="card"><div className="kpi-label">Sample Reach</div><div className="kpi-val">{report.totals.reach.toLocaleString()}</div></div>
            <div className="card"><div className="kpi-label">Sample Impressions</div><div className="kpi-val">{report.totals.impressions.toLocaleString()}</div></div>
            <div className="card"><div className="kpi-label">Sample Engagement</div><div className="kpi-val">{report.totals.engagement.toLocaleString()}</div></div>
          </div>

          <div className="card">
            <h4 style={{ marginTop: 0 }}>Daily Impressions &amp; Engagement (Sample)</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {report.snapshots.map(s => (
                <div key={s.snapshot_date} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 120px', alignItems: 'center', gap: 10, fontSize: 13 }}>
                  <span>{s.snapshot_date}</span>
                  <div style={{ background: '#f1f5f9', borderRadius: 6, height: 18, overflow: 'hidden' }}>
                    <div style={{ width: `${Math.round((s.impressions / maxImpressions) * 100)}%`, height: '100%', background: 'var(--brand-primary)' }} />
                  </div>
                  <span style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{s.impressions} imp / {s.engagement} eng</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
