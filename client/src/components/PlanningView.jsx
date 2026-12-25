import { useState } from 'react';
import UnifiedPostComposer from './UnifiedPostComposer.jsx';

const HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 8:00 AM - 8:00 PM

function getWeekStart(date, startOnMonday) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = startOnMonday ? (day === 0 ? -6 : 1 - day) : -day;
  d.setDate(d.getDate() + diff);
  return d;
}

function toIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatHour(h) {
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${suffix}`;
}

const STATUS_BADGE = {
  Draft: 'pill',
  'In Review': 'pill pill-warning',
  Approved: 'pill pill-success',
  Scheduled: 'pill pill-warning',
  Published: 'pill pill-success',
  Failed: 'pill'
};

export default function PlanningView({
  posts,
  campaigns,
  socialAccounts,
  csrfToken,
  onRefresh,
  onNotify,
  onError
}) {
  const [viewMode, setViewMode] = useState('calendar');
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerInitialDt, setComposerInitialDt] = useState('');
  const [editingPost, setEditingPost] = useState(null);
  const [editForm, setEditForm] = useState({ caption: '', plannedPublishAt: '', status: 'Draft' });
  const [publishingIds, setPublishingIds] = useState({});

  const [weekStartMonday, setWeekStartMonday] = useState(true);
  const [anchorDate, setAnchorDate] = useState(() => new Date());

  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('All');
  const [campaignFilter, setCampaignFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
  const todayIso = toIsoDate(new Date());
  const weekStart = getWeekStart(anchorDate, weekStartMonday);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return {
      iso: toIsoDate(d),
      label: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    };
  });

  const filteredPosts = posts.filter(p => {
    if (platformFilter !== 'All' && p.target_platform !== platformFilter) return false;
    if (campaignFilter !== 'All' && String(p.campaign_id || '') !== campaignFilter) return false;
    if (statusFilter !== 'All' && p.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${p.caption} ${p.campaign_title || ''} ${p.account_handle || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  function shiftWeek(days) {
    const next = new Date(anchorDate);
    next.setDate(next.getDate() + days);
    setAnchorDate(next);
  }

  function openNewPost(dt = '') {
    setComposerInitialDt(dt);
    setComposerOpen(true);
  }

  function openEditPost(p) {
    setEditingPost(p);
    setEditForm({
      caption: p.caption,
      plannedPublishAt: p.planned_publish_at || '',
      status: p.status
    });
  }

  async function savePostEdit(e) {
    e.preventDefault();
    onError('');
    const res = await fetch(`/api/customer/posts/${editingPost.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken || ''
      },
      body: JSON.stringify(editForm)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      onError(data.error || 'Could not update post.');
      return;
    }
    onNotify(`Updated post #${editingPost.id}.`);
    setEditingPost(null);
    await onRefresh();
  }

  async function publishPost(postId, simulateFailure = false) {
    if (publishingIds[postId]) return;
    onError('');
    setPublishingIds(prev => ({ ...prev, [postId]: true }));
    try {
      const res = await fetch(`/api/customer/posts/${postId}/publish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken || ''
        },
        body: JSON.stringify({ simulateFailure })
      });
      const data = await res.json().catch(() => ({}));
      if (data.processing) {
        onNotify(data.message || `Post #${postId}: Instagram is preparing your media.`);
      } else if (data.status === 'Failed') {
        onError(data.errorMessage || `Post #${postId} failed.`);
      } else if (res.ok) {
        onNotify(`Post #${postId} published (${data.mode}).`);
      }
      setEditingPost(null);
      await onRefresh();
    } finally {
      setPublishingIds(prev => {
        const next = { ...prev };
        delete next[postId];
        return next;
      });
    }
  }

  function getProcessingHint(post) {
    if (publishingIds[post.id]) return 'Publishing: Sending your post to Instagram.';
    if (post.processing_state === 'PROCESSING') return 'Processing: Instagram is preparing your media.';
    if (post.processing_state === 'READY') return 'Ready: Media is ready to publish.';
    if (post.processing_state === 'PROCESSING_TIMEOUT') return 'Processing timeout: Instagram is taking longer than expected.';
    if (post.processing_state === 'EXPIRED') return 'Expired: Media container expired. Publish again to create a new container.';
    return '';
  }

  async function deletePost(postId) {
    const res = await fetch(`/api/customer/posts/${postId}`, {
      method: 'DELETE',
      headers: { 'X-CSRF-Token': csrfToken || '' }
    });
    if (res.ok) {
      onNotify(`Deleted post #${postId}.`);
      setEditingPost(null);
      await onRefresh();
    }
  }

  const weekIsoSet = new Set(weekDays.map(d => d.iso));
  const outsidePosts = filteredPosts.filter(p => {
    const dt = p.planned_publish_at || '';
    const datePart = dt.slice(0, 10);
    const hourPart = dt.length >= 13 ? Number(dt.slice(11, 13)) : null;
    if (!datePart || !weekIsoSet.has(datePart)) return true;
    return hourPart === null || hourPart < 8 || hourPart > 20;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <header className="page-header">
        <div>
          <span className="page-eyebrow">Content Schedule</span>
          <h1 className="page-title">Planning</h1>
          <p className="page-subtitle">Plan and manage your social media posts.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className={`filter-pill ${viewMode === 'calendar' ? 'active' : ''}`} onClick={() => setViewMode('calendar')}>Calendar</button>
          <button type="button" className={`filter-pill ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')}>List</button>
          <button type="button" className="btn btn-primary" onClick={() => openNewPost('')}>
            <span className="material-symbols-outlined">add</span>
            <span>Create Post</span>
          </button>
        </div>
      </header>

      {composerOpen && (
        <UnifiedPostComposer
          socialAccounts={socialAccounts}
          campaigns={campaigns}
          initialDateTime={composerInitialDt}
          csrfToken={csrfToken}
          onCreated={async () => { setComposerOpen(false); await onRefresh(); }}
          onCancel={() => setComposerOpen(false)}
          onNotify={onNotify}
          onError={onError}
        />
      )}

      {/* Shared Filters */}
      <div className="card" style={{ padding: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          <input className="input" style={{ marginTop: 0 }} placeholder="Search posts..." value={search} onChange={e => setSearch(e.target.value)} />
          <select className="input" style={{ marginTop: 0 }} value={platformFilter} onChange={e => setPlatformFilter(e.target.value)}>
            <option value="All">Platform: All</option>
            <option value="Facebook Pages">Facebook Pages</option>
            <option value="Instagram Business">Instagram Business</option>
            <option value="LinkedIn">LinkedIn</option>
          </select>
          <select className="input" style={{ marginTop: 0 }} value={campaignFilter} onChange={e => setCampaignFilter(e.target.value)}>
            <option value="All">Campaign: All</option>
            {campaigns.map(c => <option key={c.id} value={String(c.id)}>{c.title}</option>)}
          </select>
          <select className="input" style={{ marginTop: 0 }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="All">Status: All</option>
            {['Draft', 'In Review', 'Approved', 'Scheduled', 'Published', 'Failed'].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {viewMode === 'calendar' ? (
        <>
          {/* Week Controls */}
          <div className="card" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button type="button" className="btn" style={{ padding: '6px 10px' }} onClick={() => shiftWeek(-7)}>&larr; Prev</button>
              <button type="button" className="btn" style={{ padding: '6px 10px' }} onClick={() => setAnchorDate(new Date())}>Today</button>
              <button type="button" className="btn" style={{ padding: '6px 10px' }} onClick={() => shiftWeek(7)}>Next &rarr;</button>
              <strong style={{ marginLeft: 8, fontSize: 13 }}>{weekDays[0].label} – {weekDays[6].label}</strong>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
              <span className="pill">{timezone}</span>
              <button type="button" className="filter-pill" onClick={() => setWeekStartMonday(!weekStartMonday)}>
                Start: {weekStartMonday ? 'Mon' : 'Sun'}
              </button>
            </div>
          </div>

          {/* 7-Day Weekly Time-Grid */}
          <div className="calendar-wrap">
            <div className="calendar-grid">
              <div className="cal-head-cell">Time</div>
              {weekDays.map(d => (
                <div key={d.iso} className={`cal-head-cell ${d.iso === todayIso ? 'today' : ''}`}>
                  <strong>{d.label}</strong>
                </div>
              ))}

              {HOURS.map(hour => {
                const hh = String(hour).padStart(2, '0');
                return (
                  <div key={hour} style={{ display: 'contents' }}>
                    <div className="cal-time-cell">{formatHour(hour)}</div>
                    {weekDays.map(d => {
                      const slotPosts = filteredPosts.filter(p => {
                        const dt = p.planned_publish_at || '';
                        return dt.slice(0, 10) === d.iso && Number(dt.slice(11, 13)) === hour;
                      });
                      return (
                        <div
                          key={`${d.iso}-${hour}`}
                          className={`cal-slot ${d.iso === todayIso ? 'today' : ''}`}
                          onClick={() => openNewPost(`${d.iso}T${hh}:00`)}
                          title={`Click to schedule on ${d.iso} at ${formatHour(hour)}`}
                        >
                          {slotPosts.map(p => (
                            <button
                              key={p.id}
                              type="button"
                              className="cal-post-card"
                              onClick={e => { e.stopPropagation(); openEditPost(p); }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4, marginBottom: 2 }}>
                                <strong>{p.target_platform.split(' ')[0]}</strong>
                                <span className={STATUS_BADGE[p.status] || 'pill'} style={{ fontSize: 10, padding: '1px 5px' }}>{p.status}</span>
                              </div>
                              <div style={{ color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {p.caption}
                              </div>
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {outsidePosts.length > 0 && (
            <div className="card" style={{ padding: 16 }}>
              <strong style={{ fontSize: 13, display: 'block', marginBottom: 10 }}>
                Unscheduled or Outside Current Week / 8 AM–8 PM ({outsidePosts.length})
              </strong>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {outsidePosts.map(p => (
                  <button key={p.id} type="button" className="cal-post-card" style={{ minWidth: 200 }} onClick={() => openEditPost(p)}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <strong>{p.target_platform}</strong>
                      <span className={STATUS_BADGE[p.status] || 'pill'} style={{ fontSize: 10 }}>{p.status}</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.planned_publish_at || 'Unscheduled'}</div>
                    <div>{p.caption.slice(0, 50)}{p.caption.length > 50 ? '…' : ''}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Platform &amp; Account</th>
                  <th>Content Preview</th>
                  <th>Campaign</th>
                  <th>Scheduled</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPosts.length === 0 ? (
                  <tr><td colSpan={6} style={{ color: 'var(--text-muted)' }}>No posts match the current filters.</td></tr>
                ) : filteredPosts.map(p => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.target_platform}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.account_handle || '—'}</div>
                    </td>
                    <td>
                      <div>{p.caption.slice(0, 90)}{p.caption.length > 90 ? '…' : ''}</div>
                      {getProcessingHint(p) && (
                        <div style={{ fontSize: 11.5, color: 'var(--warning-text)', marginTop: 2 }}>
                          {getProcessingHint(p)}
                        </div>
                      )}
                      {p.status === 'Failed' && p.error_message && (
                        <div style={{ fontSize: 11, color: 'var(--error-text)' }}>{p.error_message}</div>
                      )}
                    </td>
                    <td>{p.campaign_title || '—'}</td>
                    <td className="font-mono" style={{ fontSize: 12 }}>{p.planned_publish_at || 'Unscheduled'}</td>
                    <td>
                      <span
                        className={
                          p.processing_state === 'PROCESSING' || p.processing_state === 'PROCESSING_TIMEOUT'
                            ? 'pill pill-warning'
                            : (STATUS_BADGE[p.status] || 'pill')
                        }
                        style={p.status === 'Failed' ? { background: 'var(--error-bg)', color: 'var(--error-text)' } : undefined}
                      >
                        {publishingIds[p.id]
                          ? 'Publishing...'
                          : p.processing_state === 'PROCESSING_TIMEOUT'
                            ? 'Processing Timeout'
                            : p.processing_state === 'PROCESSING'
                              ? 'Processing'
                              : p.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => openEditPost(p)}>Edit</button>
                        {p.status !== 'Published' && (
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ padding: '4px 8px', fontSize: 11 }}
                            disabled={Boolean(publishingIds[p.id])}
                            onClick={() => publishPost(p.id, false)}
                          >
                            {publishingIds[p.id]
                              ? 'Publishing...'
                              : p.processing_state === 'PROCESSING_TIMEOUT'
                                ? 'Check Status'
                                : (p.mode === 'live' ? 'Publish Live' : 'Publish (Sim)')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Post Details & Edit Modal */}
      {editingPost && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit Post">
          <div className="modal-shell" style={{ maxWidth: 560 }}>
            <header className="modal-header">
              <div>
                <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>
                  {editingPost.target_platform} · {editingPost.account_handle || 'Post'}
                </h3>
                <span className="pill">{editingPost.mode === 'live' ? 'Live' : 'Simulated'}</span>
              </div>
              <button type="button" className="btn" onClick={() => setEditingPost(null)}>
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>
            <form onSubmit={savePostEdit} style={{ padding: 22 }}>
              <div className="field">
                <label>Caption</label>
                <textarea className="input" rows={4} value={editForm.caption} onChange={e => setEditForm({ ...editForm, caption: e.target.value })} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label>Scheduled Date &amp; Time</label>
                  <input className="input" type="datetime-local" value={editForm.plannedPublishAt} onChange={e => setEditForm({ ...editForm, plannedPublishAt: e.target.value })} />
                </div>
                <div className="field">
                  <label>Status</label>
                  <select className="input" value={editForm.status} onChange={e => setEditForm({ ...editForm, status: e.target.value })}>
                    {['Draft', 'In Review', 'Approved', 'Scheduled', 'Published', 'Failed'].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              {getProcessingHint(editingPost) && (
                <div className="sim-banner" style={{ marginBottom: 12 }}>{getProcessingHint(editingPost)}</div>
              )}
              {editingPost.status === 'Failed' && editingPost.error_message && (
                <div className="error-box" style={{ marginBottom: 12 }}>{editingPost.error_message}</div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-primary">Save</button>
                  {editingPost.status !== 'Published' && (
                    <>
                      <button
                        type="button"
                        className="btn"
                        disabled={Boolean(publishingIds[editingPost.id])}
                        onClick={() => publishPost(editingPost.id, false)}
                      >
                        {publishingIds[editingPost.id]
                          ? 'Publishing...'
                          : editingPost.processing_state === 'PROCESSING_TIMEOUT'
                            ? 'Check Status'
                            : (editingPost.mode === 'live' ? 'Publish Live' : 'Publish (Sim)')}
                      </button>
                      {editingPost.mode !== 'live' && (
                        <button type="button" className="btn" onClick={() => publishPost(editingPost.id, true)}>Sim Fail</button>
                      )}
                    </>
                  )}
                </div>
                <button type="button" className="btn" onClick={() => deletePost(editingPost.id)}>Delete</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
