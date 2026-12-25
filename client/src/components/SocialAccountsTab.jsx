import { useEffect, useState } from 'react';

function PlatformIcon({ platform, size = 28 }) {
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

function getConnectionStatus(account) {
  if (!account) return null;
  if (account.mode !== 'live') {
    return { label: 'Simulated', pillClass: 'pill-warning', dotClass: 'is-warning' };
  }
  if (account.token_status === 'expired') {
    return { label: 'Expired', pillClass: 'pill-danger', dotClass: 'is-danger' };
  }
  if (account.token_status === 'reauth_required') {
    return { label: 'Reauth Required', pillClass: 'pill-danger', dotClass: 'is-danger' };
  }
  return { label: 'Connected', pillClass: 'pill-success', dotClass: '' };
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
        setSelectedIds((data.accounts || []).filter(a => a.canPublish !== false).map(a => a.externalAccountId));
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

  function getAccountsForPlatform(matchPlatforms) {
    const list = accounts.filter(a => matchPlatforms.includes(a.platform));
    return [...list].sort((a, b) => (a.mode === 'live' ? -1 : 1) - (b.mode === 'live' ? -1 : 1));
  }

  const platformCards = [
    {
      id: 'facebook',
      name: 'Facebook Pages',
      subtitle: 'Publish posts and view Page insights via official Meta Business authorization.',
      enabled: true,
      ready: fbReady,
      flow: 'facebook',
      connectLabel: 'Connect Facebook',
      matchPlatforms: ['Facebook Pages']
    },
    {
      id: 'instagram',
      name: 'Instagram Professional',
      subtitle: 'Connect Business or Creator accounts (standalone or Page-linked).',
      enabled: true,
      ready: igReady,
      flow: 'instagram',
      connectLabel: 'Connect Instagram',
      matchPlatforms: ['Instagram Business']
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      subtitle: 'Company Pages and professional publishing.',
      enabled: false,
      matchPlatforms: ['LinkedIn']
    },
    {
      id: 'youtube',
      name: 'YouTube',
      subtitle: 'Channel publishing and video performance analytics.',
      enabled: false,
      matchPlatforms: ['YouTube']
    },
    {
      id: 'x',
      name: 'X',
      subtitle: 'Posts and audience engagement insights.',
      enabled: false,
      matchPlatforms: ['X']
    }
  ];

  return (
    <>
      <div className="social-platform-grid">
        {platformCards.map(card => {
          const matching = getAccountsForPlatform(card.matchPlatforms);
          const primaryAccount = matching[0] || null;
          const extraCount = matching.length > 1 ? matching.length - 1 : 0;
          const status = getConnectionStatus(primaryAccount);
          const isConnecting = connectingFlow === card.flow;
          const needsReauth = primaryAccount?.mode === 'live' &&
            (primaryAccount.token_status === 'reauth_required' || primaryAccount.token_status === 'expired');

          if (!card.enabled && !primaryAccount) {
            return (
              <div key={card.id} className="social-platform-card is-disabled" aria-disabled="true">
                <div>
                  <div className="social-platform-card-head" style={{ marginBottom: 10 }}>
                    <div className="social-platform-card-title">
                      <PlatformIcon platform={card.name} />
                      <strong>{card.name}</strong>
                    </div>
                    <span className="pill">Coming Soon</span>
                  </div>
                  <p className="social-platform-card-desc">{card.subtitle}</p>
                </div>
                <div className="social-platform-card-footer">
                  <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Integration planned</span>
                </div>
              </div>
            );
          }

          return (
            <div
              key={card.id}
              className={`social-platform-card ${!primaryAccount && card.enabled ? 'is-interactive' : ''}`}
            >
              <div>
                <div className="social-platform-card-head" style={{ marginBottom: 10 }}>
                  <div className="social-platform-card-title">
                    <PlatformIcon platform={card.name} />
                    <strong>{card.name}</strong>
                  </div>
                  {status ? (
                    <span className={`pill ${status.pillClass}`}>{status.label}</span>
                  ) : !card.ready && metaStatus ? (
                    <span className="pill pill-warning">Setup Required</span>
                  ) : null}
                </div>
                <p className="social-platform-card-desc">{card.subtitle}</p>
              </div>

              <div className="social-platform-card-footer">
                {primaryAccount ? (
                  <>
                    <div className="social-connected-identity" title={primaryAccount.handle}>
                      <span className={`social-status-dot ${status.dotClass}`} />
                      <span className="social-connected-handle">
                        {primaryAccount.handle}
                        {extraCount > 0 ? ` (+${extraCount})` : ''}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      {needsReauth && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '6px 10px', fontSize: 12 }}
                          onClick={() => startMetaOAuth(card.flow)}
                        >
                          Reconnect
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '6px 10px', fontSize: 12 }}
                        onClick={() => disconnect(primaryAccount.id)}
                      >
                        Disconnect
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={isConnecting}
                    onClick={() => startMetaOAuth(card.flow)}
                    style={{ width: '100%' }}
                  >
                    {isConnecting ? 'Redirecting...' : card.connectLabel}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Modal for OAuth Account Selection */}
      {pendingData && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="oauth-select-title">
          <div className="modal-shell" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <div>
                <h3 id="oauth-select-title" className="font-display" style={{ margin: 0, fontSize: 20 }}>
                  Select Account to Connect
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Confirm which {pendingData.flow === 'facebook' ? 'Facebook Page' : 'Instagram Professional account'} to add.
                </p>
              </div>
              <button type="button" className="btn" onClick={cancelPendingSelection} aria-label="Close">
                Close
              </button>
            </div>

            <form onSubmit={confirmPendingSelection}>
              <div style={{ padding: '16px 22px', maxHeight: '55vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(pendingData.accounts || []).length === 0 ? (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                    No eligible accounts or pages were returned by Meta for this authorization.
                  </p>
                ) : (
                  pendingData.accounts.map(acc => {
                    const eligible = acc.canPublish !== false;
                    const checked = eligible && selectedIds.includes(acc.externalAccountId);
                    return (
                      <label
                        key={`${acc.platform}-${acc.externalAccountId}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: `1.5px solid ${checked ? 'var(--brand-primary)' : 'var(--border)'}`,
                          background: !eligible ? 'var(--surface-subtle)' : (checked ? 'var(--brand-primary-tint)' : 'var(--surface)'),
                          opacity: eligible ? 1 : 0.65,
                          cursor: eligible ? 'pointer' : 'not-allowed'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!eligible}
                          onChange={() => eligible && togglePendingAccount(acc.externalAccountId)}
                        />
                        <PlatformIcon platform={acc.platform} size={26} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {acc.handle}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {acc.accountType || acc.platform}{acc.category ? ` · ${acc.category}` : ''}
                          </div>
                        </div>
                        {!eligible && (
                          <span className="pill pill-warning" style={{ flexShrink: 0 }}>
                            Missing CREATE_CONTENT
                          </span>
                        )}
                      </label>
                    );
                  })
                )}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn" onClick={cancelPendingSelection}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submittingSelection || selectedIds.length === 0}
                >
                  {submittingSelection ? 'Connecting...' : `Connect Selected (${selectedIds.length})`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
