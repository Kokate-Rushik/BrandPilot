import { useEffect, useState } from 'react';
import CampaignsTab from './CampaignsTab.jsx';
import SocialAccountsTab from './SocialAccountsTab.jsx';
import AnalyticsView from './AnalyticsView.jsx';
import ReportsView from './ReportsView.jsx';
import PlanningView from './PlanningView.jsx';

function formatMoney(cents) {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}

export default function CustomerPortal({ brand, user, csrfToken, onUserUpdated, onLogout, embedded = false }) {
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [services, setServices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [posts, setPosts] = useState([]);
  const [socialAccounts, setSocialAccounts] = useState([]);
  const [platformMatrix, setPlatformMatrix] = useState([]);
  const [settingsSubTab, setSettingsSubTab] = useState('social');
  const [pendingSelectionId, setPendingSelectionId] = useState('');
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [filterType, setFilterType] = useState('All');
  const [selectedService, setSelectedService] = useState(null);
  const [brief, setBrief] = useState({ goal: '', audience: '', tone: '', notes: '' });
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [reviewComment, setReviewComment] = useState('');
  const [profileForm, setProfileForm] = useState({
    displayName: user.displayName || '',
    businessName: user.businessName || ''
  });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function loadAll() {
    const [ovRes, svcRes, ordRes, invRes, campRes, postRes, socRes] = await Promise.all([
      fetch('/api/customer/overview'),
      fetch('/api/services'),
      fetch('/api/customer/orders'),
      fetch('/api/customer/invoices'),
      fetch('/api/customer/campaigns'),
      fetch('/api/customer/posts'),
      fetch('/api/customer/social-accounts')
    ]);
    if (ovRes.ok) setOverview(await ovRes.json());
    if (svcRes.ok) setServices((await svcRes.json()).services || []);
    if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
    if (invRes.ok) setInvoices((await invRes.json()).invoices || []);
    if (campRes.ok) setCampaigns((await campRes.json()).campaigns || []);
    if (postRes.ok) setPosts((await postRes.json()).posts || []);
    if (socRes.ok) {
      const sData = await socRes.json();
      setSocialAccounts(sData.accounts || []);
      setPlatformMatrix(sData.platformMatrix || []);
    }
  }

  useEffect(() => {
    loadAll();
    const params = new URLSearchParams(window.location.search);
    const metaSelect = params.get('meta_select');
    const metaError = params.get('meta_error');
    if (metaSelect) {
      setTab('accounts');
      setSettingsSubTab('social');
      setPendingSelectionId(metaSelect);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (metaError) {
      setTab('accounts');
      setSettingsSubTab('social');
      setError(`Connection not completed: ${metaError}`);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  async function submitOrder(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    const res = await fetch('/api/customer/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken || ''
      },
      body: JSON.stringify({
        serviceId: selectedService.id,
        intakeBrief: brief
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Could not place order.');
      return;
    }
    setNotice(`Order #${data.order.id} placed! Simulated Invoice ${data.invoice.invoiceNumber} (${data.invoice.status}).`);
    setSelectedService(null);
    setBrief({ goal: '', audience: '', tone: '', notes: '' });
    await loadAll();
    setTab('orders');
  }

  async function saveProfile(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    const res = await fetch('/api/customer/profile', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken || ''
      },
      body: JSON.stringify(profileForm)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Failed to update profile.');
      return;
    }
    onUserUpdated(data.profile);
    setNotice('Business profile updated.');
  }

  async function submitOrderReview(orderId, action) {
    setError('');
    setNotice('');
    const res = await fetch(`/api/customer/orders/${orderId}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken || ''
      },
      body: JSON.stringify({ action, comment: reviewComment })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Could not submit review.');
      return;
    }
    setReviewComment('');
    setNotice(action === 'approve'
      ? `Order #${orderId} approved and marked Completed.`
      : `Revision requested for Order #${orderId}.`);
    await loadAll();
  }

  async function changePassword(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    const res = await fetch('/api/customer/account/password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken || ''
      },
      body: JSON.stringify(pwdForm)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Failed to update password.');
      return;
    }
    setPwdForm({ currentPassword: '', newPassword: '' });
    setNotice('Account password updated.');
  }

  const visibleServices = filterType === 'All'
    ? services
    : services.filter(s => s.delivery_type === filterType);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: 'dashboard' },
    { id: 'analytics', label: 'Analytics', icon: 'bar_chart' },
    { id: 'reports', label: 'Reports', icon: 'summarize' },
    { id: 'planning', label: 'Planning', icon: 'calendar_month', count: posts.length },
    { id: 'campaigns', label: 'Campaigns', icon: 'campaign', count: campaigns.length },
    { id: 'ads', label: 'Ads', icon: 'ads_click' },
    { id: 'marketplace', label: 'Services Marketplace', icon: 'storefront' },
    { id: 'orders', label: 'My Orders', icon: 'receipt_long', count: orders.length },
    { id: 'accounts', label: 'Accounts & Settings', icon: 'manage_accounts' },
    { id: 'billing', label: 'Billing', icon: 'payments', count: invoices.length }
  ];

  const workspaceContent = (
    <>
      {embedded && (
        <div className="tabs">
          {navItems.map(item => (
            <button
              key={item.id}
              type="button"
              className={`tab-btn ${tab === item.id ? 'active' : ''}`}
              onClick={() => { setTab(item.id); setNotice(''); setError(''); }}
            >
              {item.label}{item.count !== undefined ? ` (${item.count})` : ''}
            </button>
          ))}
        </div>
      )}

      {/* Overview Tab — Stitch CustomerOverview.html */}
      {tab === 'overview' && (
        <>
          <header className="page-header">
            <div>
              <span className="page-eyebrow">Workspace Overview</span>
              <h1 className="page-title">Welcome back, {user.businessName || user.displayName}</h1>
              <p className="page-subtitle">{brand?.tagline || 'Manage your campaigns, social content, and marketing services.'}</p>
            </div>
            <div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => { setTab('planning'); setNotice(''); setError(''); }}
              >
                <span className="material-symbols-outlined">add</span>
                <span>Create Post</span>
              </button>
            </div>
          </header>

          {notice && <div className="notice-box"><span className="material-symbols-outlined">check_circle</span><span>{notice}</span></div>}
          {error && <div className="error-box"><span className="material-symbols-outlined">error</span><span>{error}</span></div>}

          {overview && (
            <>
              <section aria-label="Key metrics" className="kpi-grid">
                <article className="card kpi-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="kpi-label">Active Campaigns</span>
                    <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>campaign</span>
                  </div>
                  <div>
                    <div className="kpi-val">{overview.kpis.activeCampaigns}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Simulated campaign pipeline</div>
                  </div>
                </article>

                <article className="card kpi-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="kpi-label">Open Service Orders</span>
                    <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>pending_actions</span>
                  </div>
                  <div>
                    <div className="kpi-val">{overview.kpis.openOrders}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Active fulfillment queue</div>
                  </div>
                </article>

                <article className="card kpi-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="kpi-label">Simulated Spend</span>
                    <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>payments</span>
                  </div>
                  <div>
                    <div className="kpi-val">{formatMoney(overview.kpis.totalSpendCents)}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Across {invoices.length} simulated invoices</div>
                  </div>
                </article>

                <article className="card kpi-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="kpi-label">Social Accounts</span>
                    <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>hub</span>
                  </div>
                  <div>
                    <div className="kpi-val">{overview.kpis.connectedAccounts}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Simulated connected profiles</div>
                  </div>
                </article>
              </section>

              <div className="overview-split">
                <section className="card" aria-label="Active campaign previews">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottom: '1px solid var(--border)', marginBottom: 16 }}>
                    <div>
                      <h2 className="font-display" style={{ margin: 0, fontSize: 20 }}>Active Campaign Previews</h2>
                      <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>Snapshots from your simulated campaign pipeline</p>
                    </div>
                    <span className="pill pill-warning">Simulated</span>
                  </div>

                  {campaigns.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No campaigns yet. Click "Create Simulated Campaign" to launch one.</p>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                      {campaigns.slice(0, 2).map(c => (
                        <article key={c.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, background: 'var(--bg)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                              <span className="pill pill-success">{c.status}</span>
                              <span className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatMoney(c.display_budget_cents)}</span>
                            </div>
                            <strong style={{ fontSize: 15, display: 'block', marginBottom: 4 }}>{c.title}</strong>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{(c.targetPlatforms || []).join(' · ')}</div>
                          </div>
                          <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                            {c.schedule_window}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <section className="card" aria-label="Recent activity">
                  <div style={{ paddingBottom: 12, borderBottom: '1px solid var(--border)', marginBottom: 8 }}>
                    <h2 className="font-display" style={{ margin: 0, fontSize: 20 }}>Recent Activity</h2>
                    <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>Latest orders and simulated invoices</p>
                  </div>
                  {overview.activity.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No recent activity yet.</p>
                  ) : (
                    <ul className="activity-list">
                      {overview.activity.map((item, i) => (
                        <li key={`${item.kind}-${item.id}-${i}`}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <span className="pill">{item.kind}</span>
                            <span className={`pill ${item.status.includes('Paid') || item.status === 'Delivered' ? 'pill-success' : 'pill-warning'}`}>
                              {item.status}
                            </span>
                          </div>
                          <strong style={{ fontSize: 13 }}>{item.title}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          )}
        </>
      )}

      {/* Services Marketplace Tab — Stitch ServicesMarketplace.html */}
      {tab === 'marketplace' && (
        <>
          <header className="page-header">
            <div>
              <span className="page-eyebrow">Marketing Services</span>
              <h1 className="page-title">Services Marketplace</h1>
              <p className="page-subtitle">Browse self-service, automated, and managed packages for your brand.</p>
            </div>
            <div role="group" aria-label="Filter by delivery model" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['All', 'Self-Service', 'Managed', 'Automated'].map(t => (
                <button
                  key={t}
                  type="button"
                  className={`filter-pill ${filterType === t ? 'active' : ''}`}
                  onClick={() => setFilterType(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </header>

          {notice && <div className="notice-box"><span className="material-symbols-outlined">check_circle</span><span>{notice}</span></div>}
          {error && <div className="error-box"><span className="material-symbols-outlined">error</span><span>{error}</span></div>}

          {selectedService && (
            <section className="card card-highlight" aria-label="Configure Order">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingBottom: 12, borderBottom: '1px solid var(--border)', marginBottom: 16 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                  <h2 className="font-display" style={{ margin: 0, fontSize: 20 }}>Configure Order</h2>
                  <span style={{ color: 'var(--brand-primary)', fontWeight: 700, fontSize: 14 }}>
                    {selectedService.title} · {formatMoney(selectedService.price_cents)} — Simulated
                  </span>
                </div>
                <span className="pill pill-warning">Simulated Checkout</span>
              </div>

              <form onSubmit={submitOrder}>
                <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: 12, marginBottom: 14, fontSize: 13 }}>
                  <div><strong>What you receive:</strong> {selectedService.whats_included || selectedService.description}</div>
                  <div><strong>Deliverables:</strong> {selectedService.deliverable_summary || 'Standard package'} · <strong>Revisions:</strong> {selectedService.revision_allowance ?? 0}</div>
                  {selectedService.required_inputs && <div><strong>Required inputs:</strong> {selectedService.required_inputs}</div>}
                </div>
                <div className="field">
                  <label>Campaign / Service Goal *</label>
                  <input className="input" value={brief.goal} onChange={e => setBrief({ ...brief, goal: e.target.value })} placeholder="e.g., Launch summer espresso line" required />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                  <div className="field">
                    <label>Target Audience</label>
                    <input className="input" value={brief.audience} onChange={e => setBrief({ ...brief, audience: e.target.value })} placeholder="e.g., Local coffee enthusiasts 20-40" />
                  </div>
                  <div className="field">
                    <label>Brand Tone / Notes</label>
                    <input className="input" value={brief.tone} onChange={e => setBrief({ ...brief, tone: e.target.value })} placeholder="e.g., Warm, concise, visual-first" />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
                  <button type="submit" className="btn btn-primary">Confirm Simulated Checkout</button>
                  <button type="button" className="btn" onClick={() => setSelectedService(null)}>Cancel</button>
                </div>
              </form>
            </section>
          )}

          <div className="service-grid">
            {visibleServices.map(svc => {
              const isSelected = selectedService?.id === svc.id;
              return (
                <article key={svc.id} className={`card service-card ${isSelected ? 'card-highlight' : ''}`}>
                  <div className="service-card-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="pill">{svc.delivery_type}</span>
                      <span className="pill pill-sidebar" style={{ background: 'var(--sidebar)', color: 'var(--on-sidebar)' }}>{svc.turnaround_days}d turnaround</span>
                    </div>
                    <h3 className="font-display" style={{ margin: '6px 0 2px', fontSize: 20 }}>{svc.title}</h3>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>{svc.description}</p>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {svc.deliverable_summary && <div><strong>Deliverables:</strong> {svc.deliverable_summary}</div>}
                      {svc.whats_included && <div><strong>Includes:</strong> {svc.whats_included}</div>}
                      {svc.required_inputs && <div><strong>Inputs needed:</strong> {svc.required_inputs}</div>}
                      <div><strong>Revisions included:</strong> {svc.revision_allowance ?? 0}</div>
                    </div>
                  </div>
                  <footer className="service-card-footer">
                    <strong className="font-display tabular-nums" style={{ fontSize: 20 }}>{formatMoney(svc.price_cents)}</strong>
                    <button type="button" className="btn btn-primary" onClick={() => setSelectedService(svc)}>
                      Order &amp; Brief
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        </>
      )}

      {tab === 'planning' && (
        <>
          {notice && <div className="notice-box"><span className="material-symbols-outlined">check_circle</span><span>{notice}</span></div>}
          {error && <div className="error-box"><span className="material-symbols-outlined">error</span><span>{error}</span></div>}
          <PlanningView
            posts={posts}
            campaigns={campaigns}
            socialAccounts={socialAccounts}
            csrfToken={csrfToken}
            onRefresh={loadAll}
            onNotify={setNotice}
            onError={setError}
          />
        </>
      )}

      {tab === 'reports' && <ReportsView campaigns={campaigns} />}

      {tab === 'ads' && (
        <>
          <header className="page-header">
            <div>
              <span className="page-eyebrow">Paid Media</span>
              <h1 className="page-title">Ads</h1>
              <p className="page-subtitle">Monitor paid advertising accounts separately from organic social planning.</p>
            </div>
          </header>
          <div className="card">
            <span className="pill">Coming Soon</span>
            <h3 className="font-display" style={{ marginTop: 10 }}>Advertising Performance</h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 0 }}>
              Read-only ad account connections and spend/conversion reporting for Meta Ads and Google Ads will appear here once enabled.
            </p>
          </div>
        </>
      )}

      {tab === 'accounts' && (
        <>
          <header className="page-header">
            <div>
              <span className="page-eyebrow">Connections &amp; Security</span>
              <h1 className="page-title">Accounts &amp; Settings</h1>
              <p className="page-subtitle">Manage connected social accounts and your BrandPilot account preferences.</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className={`filter-pill ${settingsSubTab === 'social' ? 'active' : ''}`} onClick={() => setSettingsSubTab('social')}>
                Social Accounts ({socialAccounts.length})
              </button>
              <button type="button" className={`filter-pill ${settingsSubTab === 'settings' ? 'active' : ''}`} onClick={() => setSettingsSubTab('settings')}>
                BrandPilot Account Settings
              </button>
            </div>
          </header>
          {notice && <div className="notice-box"><span className="material-symbols-outlined">check_circle</span><span>{notice}</span></div>}
          {error && <div className="error-box"><span className="material-symbols-outlined">error</span><span>{error}</span></div>}
          {settingsSubTab === 'social' ? (
            <SocialAccountsTab
              accounts={socialAccounts}
              csrfToken={csrfToken}
              pendingSelectionId={pendingSelectionId}
              onClearPendingSelection={() => setPendingSelectionId('')}
              onRefresh={loadAll}
              onNotify={setNotice}
              onError={setError}
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
              <div className="card">
                <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Business Profile</h3>
                <form onSubmit={saveProfile}>
                  <div className="field">
                    <label>Contact Name</label>
                    <input className="input" value={profileForm.displayName} onChange={e => setProfileForm({ ...profileForm, displayName: e.target.value })} required />
                  </div>
                  <div className="field">
                    <label>Business Name</label>
                    <input className="input" value={profileForm.businessName} onChange={e => setProfileForm({ ...profileForm, businessName: e.target.value })} />
                  </div>
                  <button type="submit" className="btn btn-primary">Save Profile</button>
                </form>
              </div>
              <div className="card">
                <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Change Password</h3>
                <form onSubmit={changePassword}>
                  <div className="field">
                    <label>Current Password</label>
                    <input className="input" type="password" value={pwdForm.currentPassword} onChange={e => setPwdForm({ ...pwdForm, currentPassword: e.target.value })} required />
                  </div>
                  <div className="field">
                    <label>New Password (min 8 chars)</label>
                    <input className="input" type="password" value={pwdForm.newPassword} onChange={e => setPwdForm({ ...pwdForm, newPassword: e.target.value })} required />
                  </div>
                  <button type="submit" className="btn btn-primary">Update Password</button>
                </form>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'campaigns' && (
        <>
          <header className="page-header">
            <div>
              <span className="page-eyebrow">Campaign Management</span>
              <h1 className="page-title">Campaigns</h1>
              <p className="page-subtitle">Organize posts and deliverables around your marketing goals.</p>
            </div>
          </header>
          {notice && <div className="notice-box"><span className="material-symbols-outlined">check_circle</span><span>{notice}</span></div>}
          {error && <div className="error-box"><span className="material-symbols-outlined">error</span><span>{error}</span></div>}
          <CampaignsTab
            campaigns={campaigns}
            csrfToken={csrfToken}
            onRefresh={loadAll}
            onNotify={setNotice}
            onError={setError}
          />
        </>
      )}

      {tab === 'social' && (
        <>
          <header className="page-header">
            <div>
              <span className="page-eyebrow">Channel Connections</span>
              <h1 className="page-title">Social Accounts</h1>
              <p className="page-subtitle">Manage simulated social profiles and view Post-MVP platform integration roadmap.</p>
            </div>
          </header>
          {notice && <div className="notice-box"><span className="material-symbols-outlined">check_circle</span><span>{notice}</span></div>}
          {error && <div className="error-box"><span className="material-symbols-outlined">error</span><span>{error}</span></div>}
          <SocialAccountsTab
            accounts={socialAccounts}
            csrfToken={csrfToken}
            pendingSelectionId={pendingSelectionId}
            onClearPendingSelection={() => setPendingSelectionId('')}
            onRefresh={loadAll}
            onNotify={setNotice}
            onError={setError}
          />
        </>
      )}

      {tab === 'analytics' && <AnalyticsView />}

      {tab === 'orders' && (
        <>
          <header className="page-header">
            <div>
              <span className="page-eyebrow">Fulfillment Tracking</span>
              <h1 className="page-title">My Orders</h1>
              <p className="page-subtitle">Track purchased service packages and internal team deliverable updates.</p>
            </div>
          </header>
          {notice && <div className="notice-box"><span className="material-symbols-outlined">check_circle</span><span>{notice}</span></div>}
          {error && <div className="error-box"><span className="material-symbols-outlined">error</span><span>{error}</span></div>}
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Service</th>
                    <th>Delivery Model</th>
                    <th>Revisions</th>
                    <th>Status</th>
                    <th>Deliverable / Notes</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map(o => (
                    <tr key={o.id}>
                      <td className="font-mono">#{o.id}</td>
                      <td><strong>{o.service_title}</strong></td>
                      <td><span className="pill">{o.delivery_type}</span></td>
                      <td className="font-mono">{o.revision_count || 0}/{o.max_revisions ?? 1}</td>
                      <td><span className={`pill ${o.status === 'Completed' ? 'pill-success' : 'pill-warning'}`}>{o.status}</span></td>
                      <td style={{ color: 'var(--text-muted)' }}>{o.deliverable_note || 'Awaiting fulfillment update'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => { setExpandedOrderId(expandedOrderId === o.id ? null : o.id); setReviewComment(''); }}
                        >
                          {expandedOrderId === o.id ? 'Hide Details' : (o.status === 'In Review' ? 'Review Deliverable' : 'Details')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {expandedOrderId && (() => {
            const ord = orders.find(x => x.id === expandedOrderId);
            if (!ord) return null;
            return (
              <div className="card card-highlight">
                <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>
                  Order #{ord.id} — {ord.service_title} ({ord.status})
                </h3>

                {ord.status === 'In Review' && (
                  <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: 14, marginBottom: 16 }}>
                    <strong style={{ display: 'block', marginBottom: 8 }}>Deliverable Review</strong>
                    <div className="field">
                      <label>Comment (required when requesting a revision)</label>
                      <input
                        className="input"
                        value={reviewComment}
                        onChange={e => setReviewComment(e.target.value)}
                        placeholder="Approve as-is or describe requested changes..."
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-primary" onClick={() => submitOrderReview(ord.id, 'approve')}>
                        Approve &amp; Complete
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={(ord.revision_count || 0) >= (ord.max_revisions ?? 1)}
                        onClick={() => submitOrderReview(ord.id, 'request_revision')}
                      >
                        Request Revision ({ord.revision_count || 0}/{ord.max_revisions ?? 1})
                      </button>
                    </div>
                  </div>
                )}

                <div className="overview-split">
                  <div>
                    <strong style={{ fontSize: 13 }}>Deliverables ({(ord.deliverables || []).length})</strong>
                    {(ord.deliverables || []).length === 0 ? (
                      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No deliverable submissions yet.</p>
                    ) : (
                      <ul className="activity-list">
                        {ord.deliverables.map(d => (
                          <li key={d.id}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <strong>v{d.version}</strong>
                              <span className={`pill ${d.review_status === 'Approved' ? 'pill-success' : 'pill-warning'}`}>{d.review_status}</span>
                            </div>
                            <span style={{ color: 'var(--text-muted)' }}>{d.note || 'No note'}</span>
                            {d.review_comment && <span style={{ color: 'var(--brand-primary)' }}>Feedback: {d.review_comment}</span>}
                            {d.file_path && (
                              <a
                                href={`/api/orders/${ord.id}/deliverable?deliverableId=${d.id}`}
                                target="_blank"
                                rel="noreferrer"
                                style={{ fontSize: 12, color: 'var(--brand-primary)', fontWeight: 700 }}
                              >
                                Download {d.file_path}
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <strong style={{ fontSize: 13 }}>Order Activity Timeline</strong>
                    {(ord.events || []).length === 0 ? (
                      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No activity recorded.</p>
                    ) : (
                      <ul className="activity-list">
                        {ord.events.map(ev => (
                          <li key={ev.id}>
                            <span>{ev.summary}</span>
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{ev.actor_name || 'System'} · {ev.created_at}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </>
      )}

      {tab === 'billing' && (
        <>
          <header className="page-header">
            <div>
              <span className="page-eyebrow">Simulated Ledger</span>
              <h1 className="page-title">Billing &amp; Invoices</h1>
              <p className="page-subtitle">Transaction history and invoices generated via local simulated checkout.</p>
            </div>
          </header>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Service</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map(inv => (
                    <tr key={inv.id}>
                      <td><code className="font-mono">{inv.invoice_number}</code></td>
                      <td>{inv.service_title || 'Service Order'}</td>
                      <td className="tabular-nums"><strong>{formatMoney(inv.amount_cents)}</strong></td>
                      <td><span className="pill pill-success">{inv.status}</span></td>
                      <td style={{ color: 'var(--text-muted)' }}>{inv.created_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'profile' && (
        <>
          <header className="page-header">
            <div>
              <span className="page-eyebrow">Account Settings</span>
              <h1 className="page-title">Business Profile</h1>
              <p className="page-subtitle">Update your contact name and business workspace details.</p>
            </div>
          </header>
          {notice && <div className="notice-box"><span className="material-symbols-outlined">check_circle</span><span>{notice}</span></div>}
          {error && <div className="error-box"><span className="material-symbols-outlined">error</span><span>{error}</span></div>}
          <div className="card" style={{ maxWidth: 520 }}>
            <form onSubmit={saveProfile}>
              <div className="field">
                <label>Contact Name</label>
                <input className="input" value={profileForm.displayName} onChange={e => setProfileForm({ ...profileForm, displayName: e.target.value })} required />
              </div>
              <div className="field">
                <label>Business Name</label>
                <input className="input" value={profileForm.businessName} onChange={e => setProfileForm({ ...profileForm, businessName: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary">Save Profile</button>
            </form>
          </div>
        </>
      )}
    </>
  );

  if (embedded) {
    return workspaceContent;
  }

  return (
    <div className="portal-shell">
      <aside className="portal-sidebar">
        <div>
          <div className="sidebar-brand">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--brand-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                <img src={brand?.logoPath || '/demo-assets/brand-logo.svg'} alt={brand?.appName || 'BrandPilot'} style={{ width: 26, height: 26, objectFit: 'contain' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <strong style={{ fontSize: 16, lineHeight: 1.2, color: 'var(--on-sidebar)' }}>{brand?.appName || 'BrandPilot'}</strong>
                <span style={{ fontSize: 11, color: 'var(--sidebar-muted)' }}>Marketing Portal</span>
              </div>
            </div>
          </div>

          <nav aria-label="Customer Portal navigation" className="sidebar-nav">
            {navItems.map(item => (
              <button
                key={item.id}
                type="button"
                className={`sidebar-nav-btn ${tab === item.id ? 'active' : ''}`}
                onClick={() => { setTab(item.id); setNotice(''); setError(''); }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="material-symbols-outlined">{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && <span className="sidebar-count">{item.count}</span>}
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>{user.displayName}</strong>
              <span className="pill pill-sidebar">{user.role}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--sidebar-muted)', marginTop: 2 }}>{user.businessName || user.email}</div>
          </div>
          <button type="button" className="btn btn-sidebar" onClick={onLogout}>
            <span className="material-symbols-outlined">logout</span>
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="portal-main">
        <div className="portal-workspace">
          {workspaceContent}
        </div>
      </main>
    </div>
  );
}
