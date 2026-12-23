import { useEffect, useState } from 'react';

function PlatformIcon({ platform, size = 22 }) {
  const p = String(platform || '').toLowerCase();
  if (p.includes('facebook')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect width="24" height="24" rx="6" fill="#1877F2" />
        <path
          d="M13.5 20v-7.2h2.4l.36-2.8H13.5V8.2c0-.81.23-1.36 1.39-1.36H16.4V4.33A20.3 20.3 0 0 0 14.2 4.2c-2.18 0-3.67 1.33-3.67 3.77V10H8.1v2.8h2.43V20h2.97Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }
  if (p.includes('instagram')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="igGrad" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F58529" />
            <stop offset="50%" stopColor="#DD2A7B" />
            <stop offset="100%" stopColor="#515BD4" />
          </linearGradient>
        </defs>
        <rect width="24" height="24" rx="6" fill="url(#igGrad)" />
        <rect x="5.5" y="5.5" width="13" height="13" rx="3.8" stroke="#FFFFFF" strokeWidth="1.7" />
        <circle cx="12" cy="12" r="3.1" stroke="#FFFFFF" strokeWidth="1.7" />
        <circle cx="16.2" cy="7.8" r="0.95" fill="#FFFFFF" />
      </svg>
    );
  }
  if (p.includes('linkedin')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect width="24" height="24" rx="6" fill="#0A66C2" />
        <path
          d="M7.5 9.8h2.3V17H7.5V9.8Zm1.15-3.6a1.33 1.33 0 1 1 0 2.66 1.33 1.33 0 0 1 0-2.66ZM11.3 9.8h2.2v.99h.03c.31-.58 1.06-1.2 2.18-1.2 2.33 0 2.76 1.53 2.76 3.53V17h-2.3v-3.44c0-.82-.02-1.88-1.14-1.88-1.15 0-1.32.9-1.32 1.82V17h-2.3V9.8Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }
  if (p.includes('youtube')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect width="24" height="24" rx="6" fill="#FF0000" />
        <path d="M10 8.8 15.8 12 10 15.2V8.8Z" fill="#FFFFFF" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#111827" />
      <path
        d="M16.9 6.2h2.1l-4.6 5.25L19.8 18h-4.25l-3.33-4.35L8.41 18H6.3l4.92-5.62L6 6.2h4.36l3.01 3.98 3.53-3.98Zm-.74 10.6h1.16L9.7 7.34H8.45l7.71 9.46Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function parseCapabilities(account) {
  if (account.mode !== 'live') return [];
  let scopes = [];
  try {
    scopes = JSON.parse(account.scopes_json || '[]');
  } catch {
    scopes = [];
  }
  if (!Array.isArray(scopes) || scopes.length === 0) return [];
  const caps = [];
  if (scopes.some(s => s.includes('publish') || s.includes('manage_posts'))) caps.push('Publish');
  if (scopes.some(s => s.includes('insights') || s.includes('read_engagement'))) caps.push('Insights');
  if (scopes.some(s => s.includes('pages_show_list'))) caps.push('Page Management');
  if (scopes.some(s => s.includes('basic'))) caps.push('Profile');
  return caps;
}

function getAccountTypeLabel(account) {
  if (account.mode !== 'live') return 'Simulated Profile';
  if (account.platform === 'Facebook Pages') return 'Facebook Page';
  if (account.platform === 'Instagram Business') return 'Instagram Professional';
  return account.platform;
}

function getLiveStatusMeta(account) {
  if (account.mode !== 'live') {
    return { label: 'Simulated', className: 'pill-warning' };
  }
  if (account.token_status === 'expired') {
    return { label: 'Token Expired', className: 'pill-danger' };
  }
  if (account.token_status === 'reauth_required') {
    return { label: 'Reauth Required', className: 'pill-danger' };
  }
  return { label: 'Live Connected', className: 'pill-success' };
}

export default function SocialAccountsTab({
  accounts,
  csrfToken,
  pendingSelectionId = '',
  onClearPendingSelection,
  onRefresh,
  onNotify,
  onError
}) {
  const [metaStatus, setMetaStatus] = useState(null);
  const [connectingFlow, setConnectingFlow] = useState('');
  const [pendingData, setPendingData] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [submittingSelection, setSubmittingSelection] = useState(false);

  useEffect(() => {
    fetch('/api/oauth/meta/status')
      .then(r => (r.ok ? r.json() : null))
      .then(setMetaStatus);
  }, []);

  useEffect(() => {
    if (!pendingSelectionId) {
      setPendingData(null);
      setSelectedIds([]);
      return;
    }
    fetch(`/api/oauth/meta/pending/${encodeURIComponent(pendingSelectionId)}`)
      .then(async res => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Could not load authorized accounts.');
        }
        setPendingData(data);
        setSelectedIds((data.accounts || []).map(a => a.externalAccountId));
      })
      .catch(err => {
        onError(err.message);
        if (onClearPendingSelection) onClearPendingSelection();
      });
  }, [pendingSelectionId]);

  async function startMetaOAuth(flow) {
    onError('');
    setConnectingFlow(flow);
    try {
      const res = await fetch(`/api/oauth/meta/start?flow=${encodeURIComponent(flow)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(data.error || 'OAuth authorization is not configured.');
        setConnectingFlow('');
        return;
      }
      window.location.href = data.authUrl;
    } catch {
      onError('Network error while starting authorization.');
      setConnectingFlow('');
    }
  }

  function togglePendingAccount(externalId) {
    setSelectedIds(prev => (
      prev.includes(externalId) ? prev.filter(id => id !== externalId) : [...prev, externalId]
    ));
  }

  async function confirmPendingSelection(e) {
    e.preventDefault();
    if (!pendingData || selectedIds.length === 0) return;
    onError('');
    setSubmittingSelection(true);
    try {
      const res = await fetch('/api/oauth/meta/connect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken || ''
        },
        body: JSON.stringify({
          selectionId: pendingData.selectionId,
          selectedExternalIds: selectedIds
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(data.error || 'Failed to connect selected accounts.');
        return;
      }
      onNotify(`Connected ${data.connectedCount} live social account${data.connectedCount === 1 ? '' : 's'}.`);
      setPendingData(null);
      setSelectedIds([]);
      if (onClearPendingSelection) onClearPendingSelection();
      await onRefresh();
    } finally {
      setSubmittingSelection(false);
    }
  }

  function cancelPendingSelection() {
    setPendingData(null);
    setSelectedIds([]);
    if (onClearPendingSelection) onClearPendingSelection();
  }

  async function syncAccount(id) {
    onError('');
    const res = await fetch(`/api/customer/social-accounts/${id}/sync`, {
      method: 'POST',
      headers: { 'X-CSRF-Token': csrfToken || '' }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      onError(data.error || 'Failed to sync insights.');
      await onRefresh();
      return;
    }
    onNotify(`Synced live insights (${new Date(data.syncedAt).toLocaleString()}).`);
    await onRefresh();
  }

  async function disconnect(id) {
    onError('');
    const res = await fetch(`/api/customer/social-accounts/${id}`, {
      method: 'DELETE',
      headers: { 'X-CSRF-Token': csrfToken || '' }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      onError(data.error || 'Could not disconnect social account.');
      return;
    }
    onNotify('Disconnected social account.');
    await onRefresh();
  }

  const fbReady = Boolean(metaStatus?.configured && metaStatus?.encryptionConfigured);
  const igReady = Boolean(metaStatus?.unifiedLoginConfigured && metaStatus?.encryptionConfigured);

  const platformCards = [
    {
      id: 'facebook',
      name: 'Facebook Pages',
      subtitle: 'Connect Facebook Pages via official Meta Business authorization.',
      enabled: true,
      ready: fbReady,
      accent: '#1877F2',
      flow: 'facebook'
    },
    {
      id: 'instagram',
      name: 'Instagram Professional',
      subtitle: 'Connect Business or Creator accounts (standalone or Page-linked).',
      enabled: true,
      ready: igReady,
      accent: '#E1306C',
      flow: 'instagram'
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      subtitle: 'Company Pages & personal profiles',
      enabled: false,
      accent: '#0A66C2'
    },
    {
      id: 'youtube',
      name: 'YouTube',
      subtitle: 'Channel publishing & video analytics',
      enabled: false,
      accent: '#FF0000'
    },
    {
      id: 'x',
      name: 'X',
      subtitle: 'Posts & audience insights',
      enabled: false,
      accent: '#111827'
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {pendingData && (
        <div
          className="card"
          style={{
            borderColor: 'var(--brand-primary)',
            boxShadow: '0 8px 24px rgba(166, 83, 61, 0.12)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <span className="pill pill-success" style={{ marginBottom: 8 }}>Authorization Complete</span>
              <h3 className="font-display" style={{ margin: '4px 0', fontSize: 20 }}>
                Select Accounts to Connect
              </h3>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                Choose which authorized {pendingData.flow === 'facebook' ? 'Facebook Pages' : 'Instagram Professional accounts'} to add to your workspace.
              </p>
            </div>
          </div>

          <form onSubmit={confirmPendingSelection} style={{ marginTop: 14 }}>
            {(pendingData.accounts || []).length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                No eligible accounts or pages were returned by Meta for this authorization.
              </p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 10 }}>
                {pendingData.accounts.map(acc => {
                  const checked = selectedIds.includes(acc.externalAccountId);
                  return (
                    <label
                      key={`${acc.platform}-${acc.externalAccountId}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '12px 14px',
                        borderRadius: 10,
                        border: `1.5px solid ${checked ? 'var(--brand-primary)' : 'var(--border)'}`,
                        background: checked ? 'var(--surface-muted)' : 'var(--surface)',
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePendingAccount(acc.externalAccountId)}
                      />
                      <PlatformIcon platform={acc.platform} size={26} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {acc.handle}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {acc.accountType || acc.platform}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submittingSelection || selectedIds.length === 0}
              >
                {submittingSelection ? 'Connecting...' : `Connect Selected (${selectedIds.length})`}
              </button>
              <button type="button" className="btn" onClick={cancelPendingSelection}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Platform Selection Grid */}
      <div className="card">
        <div style={{ marginBottom: 14 }}>
          <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>Connect a Social Platform</h3>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Select a platform to authenticate directly through its official authorization flow.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: 14
          }}
        >
          {platformCards.map(card => {
            const isConnecting = connectingFlow === card.flow;
            if (!card.enabled) {
              return (
                <div
                  key={card.id}
                  aria-disabled="true"
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: 16,
                    background: 'var(--surface-muted)',
                    opacity: 0.56,
                    cursor: 'not-allowed',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <PlatformIcon platform={card.name} size={28} />
                      <strong style={{ fontSize: 15 }}>{card.name}</strong>
                    </div>
                    <span className="pill">Coming Soon</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>{card.subtitle}</p>
                </div>
              );
            }

            return (
              <div
                key={card.id}
                role="button"
                tabIndex={0}
                onClick={() => !isConnecting && startMetaOAuth(card.flow)}
                onKeyDown={e => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isConnecting) {
                    e.preventDefault();
                    startMetaOAuth(card.flow);
                  }
                }}
                style={{
                  border: `1px solid var(--border)`,
                  borderTop: `3px solid ${card.accent}`,
                  borderRadius: 12,
                  padding: 16,
                  background: 'var(--surface)',
                  cursor: isConnecting ? 'wait' : 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 12,
                  transition: 'border-color 0.15s ease, box-shadow 0.15s ease'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <PlatformIcon platform={card.name} size={28} />
                      <strong style={{ fontSize: 15 }}>{card.name}</strong>
                    </div>
                    {!card.ready && metaStatus && (
                      <span className="pill pill-warning">Setup Required</span>
                    )}
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                    {card.subtitle}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={isConnecting}
                    onClick={e => {
                      e.stopPropagation();
                      startMetaOAuth(card.flow);
                    }}
                    style={{ width: '100%' }}
                  >
                    {isConnecting ? 'Redirecting...' : `Connect ${card.id === 'facebook' ? 'Facebook' : 'Instagram'}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Connected Accounts */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>Connected Accounts</h3>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
              Active live platform connections and existing simulated workspace profiles.
            </p>
          </div>
          <span className="pill">{accounts.length} total</span>
        </div>

        {accounts.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
            No social accounts connected yet. Select Facebook Pages or Instagram Professional above to begin.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Capabilities</th>
                  <th>Last Sync</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map(a => {
                  const statusMeta = getLiveStatusMeta(a);
                  const capabilities = parseCapabilities(a);
                  return (
                    <tr key={a.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <PlatformIcon platform={a.platform} size={24} />
                          <div>
                            <div style={{ fontWeight: 600 }}>{a.handle}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{a.platform}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontSize: 13 }}>{getAccountTypeLabel(a)}</td>
                      <td>
                        <span className={`pill ${statusMeta.className}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {capabilities.length > 0 ? capabilities.join(' · ') : '—'}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {a.mode === 'live'
                          ? (a.last_synced_at ? new Date(a.last_synced_at).toLocaleString() : 'Not synced yet')
                          : 'Simulated'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {a.mode === 'live' && (a.token_status === 'reauth_required' || a.token_status === 'expired') && (
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => startMetaOAuth(a.platform === 'Facebook Pages' ? 'facebook' : 'instagram')}
                            >
                              Reconnect
                            </button>
                          )}
                          {a.mode === 'live' && (
                            <button type="button" className="btn" onClick={() => syncAccount(a.id)}>
                              Sync Insights
                            </button>
                          )}
                          <button type="button" className="btn" onClick={() => disconnect(a.id)}>
                            Disconnect
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
