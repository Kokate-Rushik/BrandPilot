import { useState } from 'react';

const PLATFORMS = ['Facebook Pages', 'Instagram Business', 'LinkedIn'];
const NEXT_STATUS = {
  Draft: 'Scheduled',
  Scheduled: 'Active',
  Active: 'Completed'
};

export default function CampaignsTab({ campaigns, csrfToken, onRefresh, onNotify, onError }) {
  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [description, setDescription] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [startDate, setStartDate] = useState('2026-12-25');
  const [endDate, setEndDate] = useState('2027-01-15');
  const [selectedPlatforms, setSelectedPlatforms] = useState(['Instagram Business', 'Facebook Pages']);

  function togglePlatform(p) {
    setSelectedPlatforms(prev =>
      prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]
    );
  }

  async function createCampaign(e) {
    e.preventDefault();
    onError('');
    const res = await fetch('/api/customer/campaigns', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken || ''
      },
      body: JSON.stringify({
        title,
        objective,
        description,
        targetAudience,
        startDate,
        endDate,
        targetPlatforms: selectedPlatforms,
        scheduleWindow: `${startDate} to ${endDate}`,
        deliverables: 'Grouped organic posts in Planning'
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      onError(data.error || 'Failed to create marketing campaign.');
      return;
    }
    setTitle('');
    setObjective('');
    setDescription('');
    setTargetAudience('');
    onNotify(`Marketing campaign "${data.campaign.title}" created. Associate organic posts in Planning.`);
    await onRefresh();
  }

  async function advanceStatus(id, nextStatus) {
    const res = await fetch(`/api/customer/campaigns/${id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken || ''
      },
      body: JSON.stringify({ status: nextStatus })
    });
    if (res.ok) {
      onNotify(`Campaign #${id} moved to ${nextStatus}.`);
      await onRefresh();
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Create Marketing Campaign</h3>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 0 }}>
          Group related social posts and track progress toward a shared marketing goal.
        </p>
        <form onSubmit={createCampaign}>
          <div className="kpi-grid">
            <div className="field">
              <label>Campaign Name *</label>
              <input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g., New Product Launch" required />
            </div>
            <div className="field">
              <label>Business Objective</label>
              <input className="input" value={objective} onChange={e => setObjective(e.target.value)} placeholder="e.g., Brand Awareness / Lead Generation" />
            </div>
          </div>
          <div className="field">
            <label>Description</label>
            <input className="input" value={description} onChange={e => setDescription(e.target.value)} placeholder="Brief overview of campaign goals..." />
          </div>
          <div className="kpi-grid">
            <div className="field">
              <label>Target Audience</label>
              <input className="input" value={targetAudience} onChange={e => setTargetAudience(e.target.value)} placeholder="e.g., SMB owners 25-45" />
            </div>
            <div className="field">
              <label>Start Date</label>
              <input className="input" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div className="field">
              <label>End Date</label>
              <input className="input" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label>Platforms Involved</label>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 6 }}>
              {PLATFORMS.map(p => (
                <label key={p} style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500, fontSize: 13 }}>
                  <input type="checkbox" checked={selectedPlatforms.includes(p)} onChange={() => togglePlatform(p)} />
                  {p}
                </label>
              ))}
            </div>
          </div>
          <button type="submit" className="btn btn-primary">Create Marketing Campaign</button>
        </form>
      </div>

      <div className="card">
        <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Marketing Campaigns</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Campaign &amp; Objective</th>
                <th>Platforms</th>
                <th>Dates</th>
                <th>Organic Posts</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map(c => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.title}</strong>
                    {c.objective && <div style={{ fontSize: 12, color: 'var(--brand-primary)' }}>{c.objective}</div>}
                    {c.description && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.description}</div>}
                  </td>
                  <td>{(c.targetPlatforms || []).join(', ')}</td>
                  <td className="font-mono" style={{ fontSize: 12 }}>{c.schedule_window}</td>
                  <td className="font-mono">{c.post_count ?? 0}</td>
                  <td><span className="pill">{c.status}</span> <span className="pill pill-warning">Simulated</span></td>
                  <td>
                    {NEXT_STATUS[c.status] ? (
                      <button type="button" className="btn" onClick={() => advanceStatus(c.id, NEXT_STATUS[c.status])}>
                        Move to {NEXT_STATUS[c.status]}
                      </button>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Completed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
