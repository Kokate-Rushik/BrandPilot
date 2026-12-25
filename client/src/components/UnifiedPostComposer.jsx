import { useState } from 'react';

const PLATFORM_META = {
  'Facebook Pages': { short: 'FB', color: '#1877F2', icon: 'public' },
  'Instagram Business': { short: 'IG', color: '#E1306C', icon: 'photo_camera' },
  'LinkedIn': { short: 'IN', color: '#0A66C2', icon: 'work' }
};

export default function UnifiedPostComposer({
  socialAccounts,
  campaigns,
  initialDateTime = '',
  csrfToken,
  onCreated,
  onCancel,
  onNotify,
  onError
}) {
  const [selectedAccountIds, setSelectedAccountIds] = useState(
    socialAccounts.slice(0, 1).map(a => a.id)
  );
  const [caption, setCaption] = useState('');
  const [customCaptions, setCustomCaptions] = useState({});
  const [mediaPath, setMediaPath] = useState('');
  const [mediaType, setMediaType] = useState('');
  const [uploading, setUploading] = useState(false);
  const [plannedPublishAt, setPlannedPublishAt] = useState(initialDateTime || '2026-12-28T10:00');
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ? String(campaigns[0].id) : '');
  const [previewPlatform, setPreviewPlatform] = useState(socialAccounts[0]?.platform || 'Facebook Pages');
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [localError, setLocalError] = useState('');
  const [platformOpts, setPlatformOpts] = useState({
    'Facebook Pages': { format: 'Standard Post', cta: 'None', linkUrl: '' },
    'Instagram Business': { format: 'Feed Post', firstComment: '' },
    'LinkedIn': { tone: 'Thought Leadership', articleUrl: '' }
  });

  function toggleAccount(acc) {
    setSelectedAccountIds(prev => {
      const next = prev.includes(acc.id) ? prev.filter(x => x !== acc.id) : [...prev, acc.id];
      if (!prev.includes(acc.id)) setPreviewPlatform(acc.platform);
      return next;
    });
  }

  function updatePlatformOpt(platform, key, val) {
    setPlatformOpts(prev => ({
      ...prev,
      [platform]: { ...(prev[platform] || {}), [key]: val }
    }));
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalError('');
    setUploading(true);
    try {
      const dataBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/customer/media', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken || ''
        },
        body: JSON.stringify({
          mimeType: file.type,
          dataBase64,
          fileName: file.name,
          purpose: 'posts',
          campaignId: campaignId || null
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLocalError(data.error || 'Media upload failed.');
        return;
      }
      setMediaPath(data.mediaPath);
      setMediaType(data.mediaType);
    } catch {
      setLocalError('Failed to upload media file.');
    } finally {
      setUploading(false);
    }
  }

  const selectedAccounts = socialAccounts.filter(a => selectedAccountIds.includes(a.id));
  const selectedPlatforms = [...new Set(selectedAccounts.map(a => a.platform))];
  const allLiveSelected = selectedAccounts.length > 0 && selectedAccounts.every(a => a.mode === 'live');

  const activePreviewAcc = selectedAccounts.find(a => a.platform === previewPlatform) || selectedAccounts[0];
  const activePreviewPlatform = activePreviewAcc?.platform || previewPlatform;
  const activeCaption = (activePreviewAcc && customCaptions[activePreviewAcc.id] !== undefined)
    ? customCaptions[activePreviewAcc.id]
    : caption;

  async function submitPost(action, publishImmediately = false) {
    setLocalError('');
    onError('');
    if (!caption.trim()) {
      setLocalError('Enter a post caption before saving.');
      return;
    }
    if (selectedAccounts.length === 0) {
      setLocalError('Select at least one destination account.');
      return;
    }
    if (action === 'schedule' && !plannedPublishAt) {
      setLocalError('Select a date and time to schedule.');
      return;
    }

    const destinations = selectedAccounts.map(acc => ({
      socialAccountId: acc.id,
      targetPlatform: acc.platform,
      caption: customCaptions[acc.id]?.trim() || caption.trim(),
      platformOptions: platformOpts[acc.platform] || {}
    }));

    const res = await fetch('/api/customer/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken || ''
      },
      body: JSON.stringify({
        caption: caption.trim(),
        mediaPath,
        mediaType: mediaType || (mediaPath ? 'image' : ''),
        plannedPublishAt,
        campaignId: campaignId ? Number(campaignId) : null,
        action,
        destinations
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLocalError(data.error || 'Could not save post.');
      return;
    }

    if (publishImmediately) {
      const results = await Promise.all(
        data.posts.map(p =>
          fetch(`/api/customer/posts/${p.id}/publish`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRF-Token': csrfToken || ''
            },
            body: JSON.stringify({ idempotencyKey: `compose-${p.id}` })
          }).then(r => r.json().catch(() => ({})))
        )
      );
      const publishedCount = results.filter(r => r.status === 'Published').length;
      onNotify(`Published ${publishedCount}/${data.posts.length} post(s) (${allLiveSelected ? 'Live' : 'Simulated'}).`);
    } else {
      onNotify(`Saved ${data.posts.length} ${action === 'schedule' ? 'scheduled' : 'draft'} post(s).`);
    }
    onCreated();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="New Post Composer">
      <div className="modal-shell">
        <header className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h2 className="font-display" style={{ margin: 0, fontSize: 22 }}>New Post</h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {selectedAccounts.map(acc => (
                <span key={acc.id} className="pill">
                  {PLATFORM_META[acc.platform]?.short || acc.platform}: {acc.handle}
                </span>
              ))}
            </div>
          </div>
          <button type="button" className="btn" onClick={onCancel} aria-label="Close composer">
            <span className="material-symbols-outlined">close</span>
          </button>
        </header>

        <div className="modal-body-split">
          {/* Left Editing Panel */}
          <div className="composer-editor-pane">
            {localError && (
              <div className="error-box">
                <span className="material-symbols-outlined">error</span>
                <span>{localError}</span>
              </div>
            )}

            <div className="field" style={{ marginBottom: 0 }}>
              <label>Destinations</label>
              {socialAccounts.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '6px 0 0' }}>
                  No accounts connected. Add one in Accounts &amp; Settings.
                </p>
              ) : (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  {socialAccounts.map(acc => {
                    const active = selectedAccountIds.includes(acc.id);
                    const meta = PLATFORM_META[acc.platform] || { short: 'SOC', icon: 'share' };
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => toggleAccount(acc)}
                        className="btn"
                        style={{
                          padding: '7px 12px',
                          borderColor: active ? 'var(--brand-primary)' : 'var(--border)',
                          background: active ? 'var(--brand-primary-tint)' : 'var(--surface)'
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ color: meta.color || 'var(--brand-primary)' }}>{meta.icon}</span>
                        <span>{acc.handle}</span>
                        <span className="pill">{acc.mode === 'live' ? 'Live' : 'Sim'}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label>Caption *</label>
                <span className="font-mono" style={{ fontSize: 11, color: caption.length > 2200 ? 'var(--error-text)' : 'var(--text-muted)' }}>
                  {caption.length}{selectedPlatforms.includes('Instagram Business') ? ' / 2,200' : ' chars'}
                </span>
              </div>
              <textarea
                className="input"
                rows={4}
                value={caption}
                onChange={e => setCaption(e.target.value)}
                placeholder="Write your post copy..."
              />
            </div>

            {/* Media Upload & URL */}
            <div style={{ padding: 12, borderRadius: 8, border: '1px dashed var(--border)', background: 'var(--bg)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <strong style={{ fontSize: 12.5 }}>Media</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Upload JPEG, PNG, WebP, or MP4 (max 8 MB), or paste a public URL.</div>
                </div>
                <label className="btn" style={{ padding: '6px 12px', fontSize: 12 }}>
                  <span className="material-symbols-outlined">upload</span>
                  <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4" onChange={handleFileUpload} style={{ display: 'none' }} />
                </label>
              </div>
              <input
                className="input"
                style={{ marginTop: 8 }}
                value={mediaPath}
                onChange={e => { setMediaPath(e.target.value); setMediaType(/\.(mp4)(\?.*)?$/i.test(e.target.value) ? 'video' : 'image'); }}
                placeholder="Or paste public image URL (required for live Instagram)..."
              />
            </div>

            {/* Schedule & Campaign */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Schedule Date &amp; Time</label>
                <input className="input" type="datetime-local" value={plannedPublishAt} onChange={e => setPlannedPublishAt(e.target.value)} />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Campaign</label>
                <select className="input" value={campaignId} onChange={e => setCampaignId(e.target.value)}>
                  <option value="">None</option>
                  {campaigns.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
            </div>

            {/* Platform-Specific Customization */}
            {selectedAccounts.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                <strong style={{ fontSize: 12.5 }}>Platform Settings &amp; Custom Captions</strong>
                {selectedAccounts.map(acc => (
                  <div key={acc.id} style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{acc.platform} · {acc.handle}</div>
                    <input
                      className="input"
                      style={{ marginTop: 0, marginBottom: 8 }}
                      value={customCaptions[acc.id] ?? ''}
                      onChange={e => setCustomCaptions(prev => ({ ...prev, [acc.id]: e.target.value }))}
                      placeholder="Optional platform-specific caption override..."
                    />
                    {acc.platform === 'Facebook Pages' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <select className="input" style={{ marginTop: 0 }} value={platformOpts['Facebook Pages'].format} onChange={e => updatePlatformOpt('Facebook Pages', 'format', e.target.value)}>
                          <option value="Standard Post">Standard Post</option>
                          <option value="Link Share">Link Share</option>
                        </select>
                        <select className="input" style={{ marginTop: 0 }} value={platformOpts['Facebook Pages'].cta} onChange={e => updatePlatformOpt('Facebook Pages', 'cta', e.target.value)}>
                          <option value="None">No CTA</option>
                          <option value="Learn More">Learn More</option>
                          <option value="Shop Now">Shop Now</option>
                        </select>
                      </div>
                    )}
                    {acc.platform === 'Instagram Business' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <select className="input" style={{ marginTop: 0 }} value={platformOpts['Instagram Business'].format} onChange={e => updatePlatformOpt('Instagram Business', 'format', e.target.value)}>
                          <option value="Feed Post">Feed Post</option>
                          <option value="Carousel">Carousel</option>
                          <option value="Reel">Reel</option>
                        </select>
                        <input className="input" style={{ marginTop: 0 }} value={platformOpts['Instagram Business'].firstComment} onChange={e => updatePlatformOpt('Instagram Business', 'firstComment', e.target.value)} placeholder="Hashtags / first comment" />
                      </div>
                    )}
                    {acc.platform === 'LinkedIn' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <select className="input" style={{ marginTop: 0 }} value={platformOpts['LinkedIn'].tone} onChange={e => updatePlatformOpt('LinkedIn', 'tone', e.target.value)}>
                          <option value="Thought Leadership">Thought Leadership</option>
                          <option value="Company Update">Company Update</option>
                        </select>
                        <input className="input" style={{ marginTop: 0 }} value={platformOpts['LinkedIn'].articleUrl} onChange={e => updatePlatformOpt('LinkedIn', 'articleUrl', e.target.value)} placeholder="Article URL" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Preview Panel */}
          <div className="composer-preview-pane">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(selectedPlatforms.length > 0 ? selectedPlatforms : ['Facebook Pages', 'Instagram Business']).map(p => (
                  <button
                    key={p}
                    type="button"
                    className={`filter-pill ${activePreviewPlatform === p ? 'active' : ''}`}
                    onClick={() => setPreviewPlatform(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className={`filter-pill ${previewDevice === 'desktop' ? 'active' : ''}`} onClick={() => setPreviewDevice('desktop')}>Desktop</button>
                <button type="button" className={`filter-pill ${previewDevice === 'mobile' ? 'active' : ''}`} onClick={() => setPreviewDevice('mobile')}>Mobile</button>
              </div>
            </div>

            <div
              className="card"
              style={{
                padding: 16,
                maxWidth: previewDevice === 'mobile' ? 320 : '100%',
                margin: previewDevice === 'mobile' ? '0 auto' : 0,
                width: '100%'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--brand-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12 }}>
                  {PLATFORM_META[activePreviewPlatform]?.short || 'BP'}
                </div>
                <div>
                  <strong style={{ fontSize: 13, display: 'block' }}>{activePreviewAcc?.handle || 'Your Account'}</strong>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {activePreviewPlatform} · {plannedPublishAt ? plannedPublishAt.replace('T', ' ') : 'Draft'}
                  </span>
                </div>
              </div>

              {activePreviewPlatform !== 'Instagram Business' && (
                <p style={{ fontSize: 13.5, margin: '0 0 10px', whiteSpace: 'pre-wrap' }}>
                  {activeCaption || 'Your post caption preview will appear here.'}
                </p>
              )}

              {mediaPath ? (
                mediaType === 'video' ? (
                  <video src={mediaPath} controls style={{ width: '100%', borderRadius: 8, maxHeight: 240, background: '#000' }} />
                ) : (
                  <img src={mediaPath} alt="Post preview" style={{ width: '100%', borderRadius: 8, maxHeight: 240, objectFit: 'cover', border: '1px solid var(--border)' }} />
                )
              ) : (
                <div style={{ height: 140, borderRadius: 8, background: 'var(--surface-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                  No media attached
                </div>
              )}

              {activePreviewPlatform === 'Instagram Business' && (
                <div style={{ marginTop: 10 }}>
                  <p style={{ fontSize: 13, margin: 0, whiteSpace: 'pre-wrap' }}>
                    <strong>{activePreviewAcc?.handle || '@brand'}</strong>{' '}
                    {activeCaption || 'Your Instagram caption preview will appear here.'}
                  </p>
                  {platformOpts['Instagram Business'].firstComment && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      {platformOpts['Instagram Business'].firstComment}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              Preview is an approximation of how your post may appear on {activePreviewPlatform}.
            </div>
          </div>
        </div>

        <footer className="modal-footer">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => submitPost('draft', false)}>Save Draft</button>
            <button type="button" className="btn btn-primary" onClick={() => submitPost('schedule', false)}>
              Schedule ({allLiveSelected ? 'Live' : 'Simulated'})
            </button>
            <button type="button" className="btn" onClick={() => submitPost('schedule', true)}>
              {allLiveSelected ? 'Publish Now' : 'Publish (Simulated)'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
