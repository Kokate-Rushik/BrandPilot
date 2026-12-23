import { useEffect, useState } from 'react';

function parseBrief(raw) {
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}

export default function InternalOpsPortal({ csrfToken }) {
  const [orders, setOrders] = useState([]);
  const [staff, setStaff] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ status: 'Pending', assignedTo: '', deliverableNote: '', deliverableContent: '', deliverableExt: '.txt' });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function loadData(nextStatus = statusFilter, nextAssignee = assigneeFilter) {
    const params = new URLSearchParams();
    if (nextStatus && nextStatus !== 'All') params.set('status', nextStatus);
    if (nextAssignee && nextAssignee !== 'All') params.set('assignedTo', nextAssignee);
    const qs = params.toString() ? `?${params.toString()}` : '';

    const [oRes, sRes] = await Promise.all([
      fetch(`/api/internal/orders${qs}`),
      fetch('/api/internal/staff')
    ]);
    if (oRes.ok) setOrders((await oRes.json()).orders || []);
    if (sRes.ok) setStaff((await sRes.json()).staff || []);
  }

  useEffect(() => {
    loadData(statusFilter, assigneeFilter);
  }, [statusFilter, assigneeFilter]);

  function startEdit(order) {
    setEditing(order);
    setForm({
      status: order.status,
      assignedTo: order.assigned_to || '',
      deliverableNote: order.deliverable_note || '',
      deliverableContent: '',
      deliverableExt: '.txt'
    });
    setNotice('');
    setError('');
  }

  async function saveOrder(e) {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      const res = await fetch(`/api/internal/orders/${editing.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken || ''
        },
        body: JSON.stringify(form)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to update order.');
        return;
      }
      setNotice(`Order #${editing.id} updated (${form.status}).`);
      setEditing(null);
      await loadData();
    } catch {
      setError('Network error while updating order.');
    }
  }

  const editingBrief = editing ? parseBrief(editing.intake_brief) : {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="page-header">
        <div>
          <span className="page-eyebrow">Fulfillment Operations</span>
          <h1 className="page-title">Internal Operations Queue</h1>
          <p className="page-subtitle">Filter orders, inspect customer briefs, submit deliverables for review, and track revisions.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select className="input" style={{ width: 'auto', marginTop: 0 }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter by order status">
            {['All', 'Pending', 'In Progress', 'In Review', 'Revision Requested', 'Completed'].map(s => (
              <option key={s} value={s}>Status: {s}</option>
            ))}
          </select>
          <select className="input" style={{ width: 'auto', marginTop: 0 }} value={assigneeFilter} onChange={e => setAssigneeFilter(e.target.value)} aria-label="Filter by assignee">
            <option value="All">Assignee: All</option>
            <option value="mine">Assigned to Me</option>
            <option value="unassigned">Unassigned</option>
          </select>
        </div>
      </header>

      {notice && <div className="notice-box"><span className="material-symbols-outlined">check_circle</span><span>{notice}</span></div>}
      {error && <div className="error-box"><span className="material-symbols-outlined">error</span><span>{error}</span></div>}

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Service</th>
                <th>Assigned</th>
                <th>Revisions</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr><td colSpan={7} style={{ color: 'var(--text-muted)' }}>No orders match the current filters.</td></tr>
              ) : orders.map(o => (
                <tr key={o.id}>
                  <td className="font-mono">#{o.id}</td>
                  <td>
                    <strong>{o.customer_business || o.customer_name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{o.customer_email}</div>
                  </td>
                  <td>{o.service_title} <span className="pill">{o.delivery_type}</span></td>
                  <td>{o.assigned_name || 'Unassigned'}</td>
                  <td className="font-mono">{o.revision_count || 0}/{o.max_revisions ?? 1}</td>
                  <td>
                    <span className={`pill ${o.status === 'Completed' ? 'pill-success' : 'pill-warning'}`}>
                      {o.status}
                    </span>
                  </td>
                  <td><button type="button" className="btn" onClick={() => startEdit(o)}>Manage</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="card card-highlight">
          <h3 className="font-display" style={{ marginTop: 0, fontSize: 20 }}>Manage Order #{editing.id} — {editing.service_title}</h3>

          {/* Customer Intake Brief */}
          <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: 14, marginBottom: 16 }}>
            <strong style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Customer Intake Brief</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginTop: 8, fontSize: 13 }}>
              <div><strong>Goal:</strong> {editingBrief.goal || '—'}</div>
              <div><strong>Audience:</strong> {editingBrief.audience || '—'}</div>
              <div><strong>Tone:</strong> {editingBrief.tone || '—'}</div>
              {editingBrief.notes && <div><strong>Notes:</strong> {editingBrief.notes}</div>}
            </div>
          </div>

          <form onSubmit={saveOrder}>
            <div className="kpi-grid">
              <div className="field">
                <label>Status</label>
                <select className="input" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="In Review">In Review (Submit to Customer)</option>
                  <option value="Revision Requested">Revision Requested</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <div className="field">
                <label>Assigned Staff</label>
                <select className="input" value={form.assignedTo} onChange={e => setForm({ ...form, assignedTo: e.target.value })}>
                  <option value="">Unassigned</option>
                  {staff.map(s => (
                    <option key={s.id} value={s.id}>{s.display_name} ({s.role})</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Deliverable File Type</label>
                <select className="input" value={form.deliverableExt} onChange={e => setForm({ ...form, deliverableExt: e.target.value })}>
                  <option value=".txt">.txt</option>
                  <option value=".md">.md</option>
                  <option value=".json">.json</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label>Deliverable Note (Visible to Customer)</label>
              <input className="input" value={form.deliverableNote} onChange={e => setForm({ ...form, deliverableNote: e.target.value })} />
            </div>
            <div className="field">
              <label>Attach Deliverable Content (Optional, max 64 KB)</label>
              <textarea className="input" rows={3} value={form.deliverableContent} onChange={e => setForm({ ...form, deliverableContent: e.target.value })} placeholder="Paste deliverable summary or campaign copy..." />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="submit" className="btn btn-primary">Save Update</button>
              <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </form>

          {/* Deliverables & Activity History */}
          <div className="overview-split" style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
            <div>
              <strong style={{ fontSize: 13 }}>Deliverable Submissions ({(editing.deliverables || []).length})</strong>
              {(editing.deliverables || []).length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No deliverables submitted yet.</p>
              ) : (
                <ul className="activity-list">
                  {editing.deliverables.map(d => (
                    <li key={d.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong>v{d.version}</strong>
                        <span className={`pill ${d.review_status === 'Approved' ? 'pill-success' : 'pill-warning'}`}>{d.review_status}</span>
                      </div>
                      <span style={{ color: 'var(--text-muted)' }}>{d.note || 'No note'}</span>
                      {d.review_comment && <span style={{ color: 'var(--brand-primary)' }}>Customer feedback: {d.review_comment}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <strong style={{ fontSize: 13 }}>Activity Timeline</strong>
              {(editing.events || []).length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No events recorded.</p>
              ) : (
                <ul className="activity-list">
                  {editing.events.map(ev => (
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
      )}
    </div>
  );
}
