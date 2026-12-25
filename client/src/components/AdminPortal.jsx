import { useEffect, useState } from 'react';

export default function AdminPortal({ brand, csrfToken, onBrandUpdated }) {
  const [brandForm, setBrandForm] = useState(brand);
  const [services, setServices] = useState([]);
  const [newSvc, setNewSvc] = useState({
    title: '',
    category: 'Managed Campaigns',
    deliveryType: 'Managed',
    description: '',
    whatsIncluded: '',
    requiredInputs: '',
    deliverableSummary: '',
    revisionAllowance: '1',
    priceDollars: '149',
    turnaroundDays: '3'
  });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [metaDiag, setMetaDiag] = useState(null);

  async function loadServices() {
    const [svcRes, metaRes] = await Promise.all([
      fetch('/api/admin/services'),
      fetch('/api/oauth/meta/status')
    ]);
    if (svcRes.ok) setServices((await svcRes.json()).services || []);
    if (metaRes.ok) setMetaDiag(await metaRes.json());
  }

  useEffect(() => {
    setBrandForm(brand);
    loadServices();
  }, [brand]);

  async function saveBrand(e) {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      const res = await fetch('/api/admin/brand', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken || ''
        },
        body: JSON.stringify(brandForm)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to update branding.');
        return;
      }
      onBrandUpdated(data.brand);
      document.documentElement.style.setProperty('--brand-primary', data.brand.primaryColor);
      document.title = data.brand.appName;
      setNotice('White-label branding updated live.');
    } catch {
      setError('Network error while updating branding.');
    }
  }

  async function addService(e) {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      const res = await fetch('/api/admin/services', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken || ''
        },
        body: JSON.stringify({
          title: newSvc.title,
          category: newSvc.category,
          deliveryType: newSvc.deliveryType,
          description: newSvc.description,
          whatsIncluded: newSvc.whatsIncluded,
          requiredInputs: newSvc.requiredInputs,
          deliverableSummary: newSvc.deliverableSummary,
          revisionAllowance: Number(newSvc.revisionAllowance || 0),
          priceCents: Math.round(Number(newSvc.priceDollars || 0) * 100),
          turnaroundDays: Number(newSvc.turnaroundDays || 3)
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to add service.');
        return;
      }
      setNewSvc({
        title: '',
        category: 'Managed Campaigns',
        deliveryType: 'Managed',
        description: '',
        whatsIncluded: '',
        requiredInputs: '',
        deliverableSummary: '',
        revisionAllowance: '1',
        priceDollars: '149',
        turnaroundDays: '3'
      });
      setNotice('Added new service to marketplace.');
      await loadServices();
    } catch {
      setError('Network error while adding service.');
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="page-header">
        <div>
          <span className="page-eyebrow">Platform Administration</span>
          <h1 className="page-title">Admin Console</h1>
          <p className="page-subtitle">Configure centralized white-label branding and manage marketplace services.</p>
        </div>
      </header>
      {notice && <div className="notice-box"><span className="material-symbols-outlined">check_circle</span><span>{notice}</span></div>}
      {error && <div className="error-box"><span className="material-symbols-outlined">error</span><span>{error}</span></div>}

      <div className="card">
        <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>White-Label Branding Configuration</h3>
        <form onSubmit={saveBrand}>
          <div className="kpi-grid">
            <div className="field">
              <label>Application Name</label>
              <input className="input" value={brandForm.appName} onChange={e => setBrandForm({ ...brandForm, appName: e.target.value })} required />
            </div>
            <div className="field">
              <label>Primary Accent Color</label>
              <input className="input" value={brandForm.primaryColor} onChange={e => setBrandForm({ ...brandForm, primaryColor: e.target.value })} required />
            </div>
          </div>
          <div className="field">
            <label>Tagline</label>
            <input className="input" value={brandForm.tagline} onChange={e => setBrandForm({ ...brandForm, tagline: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary">Apply Branding Live</button>
        </form>
      </div>

      <div className="card">
        <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Add Marketplace Service</h3>
        <form onSubmit={addService} style={{ marginBottom: 18 }}>
          <div className="kpi-grid">
            <div className="field">
              <label>Title *</label>
              <input className="input" value={newSvc.title} onChange={e => setNewSvc({ ...newSvc, title: e.target.value })} required />
            </div>
            <div className="field">
              <label>Delivery Type</label>
              <select className="input" value={newSvc.deliveryType} onChange={e => setNewSvc({ ...newSvc, deliveryType: e.target.value })}>
                <option value="Self-Service">Self-Service</option>
                <option value="Managed">Managed</option>
                <option value="Automated">Automated</option>
              </select>
            </div>
            <div className="field">
              <label>Price (USD)</label>
              <input className="input" type="number" min="0" value={newSvc.priceDollars} onChange={e => setNewSvc({ ...newSvc, priceDollars: e.target.value })} />
            </div>
            <div className="field">
              <label>Revision Allowance</label>
              <input className="input" type="number" min="0" value={newSvc.revisionAllowance} onChange={e => setNewSvc({ ...newSvc, revisionAllowance: e.target.value })} />
            </div>
          </div>
          <div className="kpi-grid">
            <div className="field">
              <label>Deliverable Summary</label>
              <input className="input" value={newSvc.deliverableSummary} onChange={e => setNewSvc({ ...newSvc, deliverableSummary: e.target.value })} placeholder="e.g., 4 Post Concepts + Copy" />
            </div>
            <div className="field">
              <label>What&apos;s Included</label>
              <input className="input" value={newSvc.whatsIncluded} onChange={e => setNewSvc({ ...newSvc, whatsIncluded: e.target.value })} placeholder="What the customer receives" />
            </div>
            <div className="field">
              <label>Required Customer Inputs</label>
              <input className="input" value={newSvc.requiredInputs} onChange={e => setNewSvc({ ...newSvc, requiredInputs: e.target.value })} placeholder="e.g., Goal, audience, brand tone" />
            </div>
          </div>
          <div className="field">
            <label>Description</label>
            <input className="input" value={newSvc.description} onChange={e => setNewSvc({ ...newSvc, description: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary">Add Service</button>
        </form>

        <div className="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Title</th><th>Type</th><th>Deliverables</th><th>Revisions</th><th>Price</th></tr></thead>
            <tbody>
              {services.map(s => (
                <tr key={s.id}>
                  <td className="font-mono">#{s.id}</td>
                  <td><strong>{s.title}</strong></td>
                  <td><span className="pill">{s.delivery_type}</span></td>
                  <td style={{ color: 'var(--text-muted)' }}>{s.deliverable_summary || '—'}</td>
                  <td className="font-mono">{s.revision_allowance ?? 0}</td>
                  <td className="tabular-nums">${(s.price_cents / 100).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {metaDiag && (
        <div className="card">
          <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Integration Diagnostics (Meta &amp; Instagram Unified Login)</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, fontSize: 13 }}>
            <div><strong>Instagram Unified Login (config_id):</strong> {metaDiag.unifiedLoginConfigured && metaDiag.encryptionConfigured ? 'Ready' : 'Not Configured'}</div>
            <div><strong>Facebook Pages OAuth:</strong> {metaDiag.configured && metaDiag.encryptionConfigured ? 'Ready' : 'Not Configured'}</div>
            <div><strong>META_APP_ID:</strong> {metaDiag.appIdPresent ? 'Set' : 'Missing'}</div>
            <div><strong>META_APP_SECRET:</strong> {metaDiag.appSecretPresent ? 'Set (Hidden)' : 'Missing'}</div>
            <div><strong>META_CONFIG_ID (Instagram):</strong> {metaDiag.configIdPresent ? 'Set' : 'Missing'}</div>
            <div><strong>META_FB_CONFIG_ID (Facebook Pages):</strong> {metaDiag.fbConfigIdPresent ? 'Set' : 'Not Set (Using classic scope)'}</div>
            <div><strong>TOKEN_ENCRYPTION_KEY:</strong> {metaDiag.encryptionConfigured ? 'Set (Hidden)' : 'Missing / Too Short'}</div>
            <div><strong>Graph API Version:</strong> <code>{metaDiag.graphVersion}</code></div>
            <div><strong>Redirect URI:</strong> <code>{metaDiag.redirectUri}</code> ({metaDiag.redirectUriValid ? 'Valid' : 'Invalid'})</div>
          </div>
          {(!metaDiag.unifiedLoginConfigured || !metaDiag.configured || !metaDiag.encryptionConfigured) && (
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 0 }}>
              Set <code>{(metaDiag.requiredEnv || []).join(', ')}</code> in <code>.env</code> and complete Meta App Review to enable live Instagram Unified Login &amp; Facebook Pages OAuth.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
