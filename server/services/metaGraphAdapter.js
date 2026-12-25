import { isImageKitUrl, prepareMediaForPlatform } from './mediaPreparation.js';

export function getGraphVersion() {
  return (process.env.META_GRAPH_VERSION || 'v24.0').trim();
}

// Minimal scopes for Facebook Pages integration (no ads_read / ads_management)
export const FB_PAGE_SCOPES = [
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_posts'
];

export function isValidRedirectUri(uri) {
  try {
    const parsed = new URL(String(uri || ''));
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function isMetaConfigured() {
  return Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
}

export function isUnifiedLoginConfigured() {
  return Boolean(isMetaConfigured() && process.env.META_CONFIG_ID && process.env.META_CONFIG_ID.trim());
}

export function isFacebookBusinessLoginConfigured() {
  return Boolean(isMetaConfigured() && process.env.META_FB_CONFIG_ID && process.env.META_FB_CONFIG_ID.trim());
}

export function getMetaConfig() {
  const redirectUri = process.env.META_REDIRECT_URI || 'http://localhost:5173/api/oauth/meta/callback';
  return {
    configured: isMetaConfigured(),
    unifiedLoginConfigured: isUnifiedLoginConfigured(),
    fbBusinessLoginConfigured: isFacebookBusinessLoginConfigured(),
    appId: process.env.META_APP_ID || '',
    configIdPresent: Boolean(process.env.META_CONFIG_ID && process.env.META_CONFIG_ID.trim()),
    fbConfigIdPresent: Boolean(process.env.META_FB_CONFIG_ID && process.env.META_FB_CONFIG_ID.trim()),
    redirectUri,
    redirectUriValid: isValidRedirectUri(redirectUri),
    graphVersion: getGraphVersion(),
    fbPagePermissions: FB_PAGE_SCOPES
  };
}

export function buildMetaAuthUrl({ state, redirectUri, flow = 'instagram', codeChallenge = '' }) {
  const cfg = getMetaConfig();
  const params = new URLSearchParams({
    client_id: cfg.appId,
    redirect_uri: redirectUri || cfg.redirectUri,
    state,
    response_type: 'code'
  });

  if (codeChallenge) {
    params.set('code_challenge', codeChallenge);
    params.set('code_challenge_method', 'S256');
  }

  if (flow === 'instagram') {
    params.set('config_id', (process.env.META_CONFIG_ID || '').trim());
    params.set('override_default_response_type', 'true');
  } else if (process.env.META_FB_CONFIG_ID && process.env.META_FB_CONFIG_ID.trim()) {
    params.set('config_id', process.env.META_FB_CONFIG_ID.trim());
    params.set('override_default_response_type', 'true');
  } else {
    params.set('scope', FB_PAGE_SCOPES.join(','));
  }

  return `https://www.facebook.com/${cfg.graphVersion}/dialog/oauth?${params.toString()}`;
}

export function validateLiveMediaForPlatform(platform, mediaPath) {
  if (platform === 'Instagram Business') {
    if (!mediaPath || !String(mediaPath).trim()) {
      return 'Instagram Business publishing requires a publicly reachable JPEG image URL.';
    }
    let parsed;
    try {
      parsed = new URL(String(mediaPath).trim());
    } catch {
      return 'Instagram Business requires a valid public HTTP/HTTPS image_url (localhost/relative paths are rejected by Meta).';
    }
    if (!['https:', 'http:'].includes(parsed.protocol)) {
      return 'Instagram image_url must use HTTP or HTTPS.';
    }
    if (['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) {
      return 'Instagram image_url cannot point to localhost or 127.0.0.1; Meta servers must fetch it publicly.';
    }
    if (!/\.(jpe?g)(\?.*)?$/i.test(parsed.pathname)) {
      if (isImageKitUrl(mediaPath) && /\.(png|webp|gif|avif|heic)(\?.*)?$/i.test(parsed.pathname)) {
        return null;
      }
      return 'Instagram Graph API supports direct JPEG (.jpg / .jpeg) image URLs only.';
    }
  }
  return null;
}

export function createMetaGraphAdapter(
  fetchImpl = fetch,
  {
    pollIntervalMs = 60_000,
    maxPollDurationMs = 5 * 60 * 1000,
    requestTimeoutMs = 15_000,
    sleepImpl = (ms) => new Promise(resolve => setTimeout(resolve, ms)),
    nowImpl = () => Date.now()
  } = {}
) {
  const getGraphBase = () => `https://graph.facebook.com/${getGraphVersion()}`;

  function redactSecrets(msg) {
    return String(msg || '').replace(/(access_token|client_secret|fb_exchange_token)=[^&\s]+/gi, '$1=[REDACTED]');
  }

  async function graphJson(url, options = {}) {
    let res;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), requestTimeoutMs) : null;
    try {
      res = await fetchImpl(url, controller ? { ...options, signal: controller.signal } : options);
    } catch (netErr) {
      const msg = netErr?.name === 'AbortError'
        ? `Meta Graph API request timed out after ${requestTimeoutMs}ms.`
        : redactSecrets(netErr.message);
      const err = new Error(msg);
      err.isTransient = true;
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      const code = data?.error?.code;
      const err = new Error(redactSecrets(data?.error?.message || `Meta Graph API error (${res.status})`));
      err.metaCode = code;
      err.httpStatus = res.status;
      err.isTokenError = code === 190;
      err.isTransient = res.status === 429 || res.status >= 500 || code === 4 || code === 17 || code === 32;
      throw err;
    }
    return data;
  }

  async function inspectTokenMetadata(inputToken) {
    const cfg = getMetaConfig();
    if (!cfg.configured || !inputToken) return { expiresAt: null, scopes: [], isValid: true, type: '' };
    const graphBase = getGraphBase();
    try {
      const appToken = `${cfg.appId}|${process.env.META_APP_SECRET}`;
      const res = await graphJson(
        `${graphBase}/debug_token?input_token=${encodeURIComponent(inputToken)}&access_token=${encodeURIComponent(appToken)}`
      );
      const d = res.data || {};
      const expiresAt = d.expires_at && Number(d.expires_at) > 0
        ? new Date(Number(d.expires_at) * 1000).toISOString()
        : null;
      const scopes = Array.isArray(d.granular_scopes)
        ? d.granular_scopes.map(s => s.scope).filter(Boolean)
        : (Array.isArray(d.scopes) ? d.scopes : []);
      return { expiresAt, scopes, isValid: d.is_valid !== false, type: d.type || '' };
    } catch {
      return { expiresAt: null, scopes: [], isValid: true, type: '' };
    }
  }

  /**
   * Instagram API with Unified Login (Facebook Login for Business config_id):
   * Exchanges code for Business Integration System User Access Token and
   * discovers shared Instagram Professional accounts via /me/assigned_instagram_accounts.
   */
  async function exchangeUnifiedInstagramCode({ code, redirectUri, codeVerifier = '' }) {
    const cfg = getMetaConfig();
    if (!isUnifiedLoginConfigured()) {
      throw new Error('Instagram Unified Login requires META_APP_ID, META_APP_SECRET, and META_CONFIG_ID.');
    }
    const targetRedirect = redirectUri || cfg.redirectUri;
    if (!isValidRedirectUri(targetRedirect)) {
      throw new Error('Invalid META_REDIRECT_URI configuration.');
    }
    const graphBase = getGraphBase();

    const tokenParams = new URLSearchParams({
      client_id: cfg.appId,
      client_secret: process.env.META_APP_SECRET,
      redirect_uri: targetRedirect,
      code
    });
    if (codeVerifier) tokenParams.set('code_verifier', codeVerifier);
    const tokenRes = await graphJson(`${graphBase}/oauth/access_token?${tokenParams.toString()}`);
    const systemToken = tokenRes.access_token;

    let expiresAt = tokenRes.expires_in && Number(tokenRes.expires_in) > 0
      ? new Date(Date.now() + Number(tokenRes.expires_in) * 1000).toISOString()
      : null;

    const meta = await inspectTokenMetadata(systemToken);
    if (meta.expiresAt) expiresAt = meta.expiresAt;

    const igRes = await graphJson(
      `${graphBase}/me/assigned_instagram_accounts?fields=id,username&access_token=${encodeURIComponent(systemToken)}`
    );

    return (igRes.data || []).map(ig => ({
      platform: 'Instagram Business',
      accountType: 'Instagram Professional',
      externalAccountId: ig.id,
      handle: `@${ig.username || ig.id}`,
      accessToken: systemToken,
      expiresAt,
      scopes: meta.scopes
    }));
  }

  /**
   * Facebook Pages OAuth flow (kept separate from Instagram Unified Login):
   * Discovers managed Facebook Pages, validates CREATE_CONTENT task eligibility,
   * and inspects actual Page Access Token metadata.
   */
  async function exchangeFacebookPagesCode({ code, redirectUri, codeVerifier = '' }) {
    const cfg = getMetaConfig();
    if (!cfg.configured) {
      throw new Error('Meta App credentials (META_APP_ID / META_APP_SECRET) are not configured.');
    }
    const targetRedirect = redirectUri || cfg.redirectUri;
    if (!isValidRedirectUri(targetRedirect)) {
      throw new Error('Invalid META_REDIRECT_URI configuration.');
    }
    const graphBase = getGraphBase();

    const tokenParams = new URLSearchParams({
      client_id: cfg.appId,
      client_secret: process.env.META_APP_SECRET,
      redirect_uri: targetRedirect,
      code
    });
    if (codeVerifier) tokenParams.set('code_verifier', codeVerifier);
    const shortRes = await graphJson(`${graphBase}/oauth/access_token?${tokenParams.toString()}`);

    let activeToken = shortRes.access_token;
    let userExpiresAt = shortRes.expires_in && Number(shortRes.expires_in) > 0
      ? new Date(Date.now() + Number(shortRes.expires_in) * 1000).toISOString()
      : null;

    // Upgrade short-lived user token when supported; System User tokens from Business Login may not need/support fb_exchange_token
    try {
      const longParams = new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: cfg.appId,
        client_secret: process.env.META_APP_SECRET,
        fb_exchange_token: shortRes.access_token
      });
      const longRes = await graphJson(`${graphBase}/oauth/access_token?${longParams.toString()}`);
      if (longRes.access_token) {
        activeToken = longRes.access_token;
        if (longRes.expires_in && Number(longRes.expires_in) > 0) {
          userExpiresAt = new Date(Date.now() + Number(longRes.expires_in) * 1000).toISOString();
        }
      }
    } catch {
      // Keep activeToken from initial exchange if token is already a System User token
    }

    const userMeta = await inspectTokenMetadata(activeToken);
    if (userMeta.expiresAt) userExpiresAt = userMeta.expiresAt;

    const accountsRes = await graphJson(
      `${graphBase}/me/accounts?fields=id,name,access_token,category,tasks&access_token=${encodeURIComponent(activeToken)}`
    );

    const discovered = [];
    for (const page of accountsRes.data || []) {
      const tasks = Array.isArray(page.tasks) ? page.tasks : [];
      const canPublish = tasks.includes('CREATE_CONTENT');
      const pageMeta = page.access_token
        ? await inspectTokenMetadata(page.access_token)
        : { expiresAt: null, scopes: [], isValid: false };

      discovered.push({
        platform: 'Facebook Pages',
        accountType: 'Facebook Page',
        externalAccountId: page.id,
        handle: page.name,
        category: page.category || '',
        tasks,
        canPublish,
        accessToken: page.access_token || '',
        expiresAt: pageMeta.expiresAt ?? userExpiresAt ?? null,
        scopes: pageMeta.scopes.length ? pageMeta.scopes : (userMeta.scopes.length ? userMeta.scopes : FB_PAGE_SCOPES)
      });
    }
    return discovered;
  }

  async function checkContentPublishingLimit({ externalAccountId, accessToken }) {
    const graphBase = getGraphBase();
    try {
      const res = await graphJson(
        `${graphBase}/${externalAccountId}/content_publishing_limit?fields=quota_usage,config&access_token=${encodeURIComponent(accessToken)}`
      );
      const entry = Array.isArray(res.data) ? res.data[0] : null;
      if (entry && typeof entry.quota_usage === 'number') {
        const total = Number(entry.config?.quota_total ?? 100);
        if (entry.quota_usage >= total) {
          throw new Error(`Instagram 24-hour publishing limit reached (${entry.quota_usage}/${total}).`);
        }
      }
      return entry || null;
    } catch (err) {
      if (err.message.includes('publishing limit reached')) throw err;
      return null;
    }
  }

  async function publishLivePost({
    platform,
    externalAccountId,
    accessToken,
    caption,
    mediaUrl,
    existingContainerId = '',
    onContainerCreated = null
  }) {
    const graphBase = getGraphBase();
    const mediaErr = validateLiveMediaForPlatform(platform, mediaUrl);
    if (mediaErr) {
      throw new Error(mediaErr);
    }

    const prepared = await prepareMediaForPlatform({ platform, mediaUrl, fetchImpl });
    const deliveryUrl = prepared.deliveryUrl;

    if (platform === 'Facebook Pages') {
      const endpoint = deliveryUrl
        ? `${graphBase}/${externalAccountId}/photos`
        : `${graphBase}/${externalAccountId}/feed`;
      const payload = deliveryUrl
        ? { url: deliveryUrl, caption, access_token: accessToken }
        : { message: caption, access_token: accessToken };

      const res = await graphJson(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      return { outcome: 'published', externalPostId: res.id || res.post_id };
    }

    if (platform === 'Instagram Business') {
      let containerId = existingContainerId ? String(existingContainerId).trim() : '';
      if (!containerId) {
        await checkContentPublishingLimit({ externalAccountId, accessToken });
        const container = await graphJson(`${graphBase}/${externalAccountId}/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image_url: deliveryUrl, caption, access_token: accessToken })
        });
        containerId = container.id;
        if (typeof onContainerCreated === 'function') {
          await onContainerCreated(containerId);
        }
      }

      const startedAt = nowImpl();
      let statusData = null;

      while (true) {
        statusData = await graphJson(
          `${graphBase}/${containerId}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`
        );
        const code = statusData.status_code || 'FINISHED';

        if (code === 'FINISHED') {
          break;
        }
        if (code === 'PUBLISHED') {
          return {
            outcome: 'published',
            externalPostId: statusData.id || containerId,
            containerId,
            alreadyPublished: true
          };
        }
        if (code === 'ERROR') {
          const detail = statusData.status ? `: ${statusData.status}` : '';
          const err = new Error(`Instagram media processing failed${detail}`);
          err.containerOutcome = 'ERROR';
          err.containerId = containerId;
          throw err;
        }
        if (code === 'EXPIRED') {
          const err = new Error('Instagram media container expired before publishing. Please publish again.');
          err.containerOutcome = 'EXPIRED';
          err.containerId = containerId;
          throw err;
        }
        if (code === 'IN_PROGRESS') {
          const elapsed = nowImpl() - startedAt;
          if (elapsed >= maxPollDurationMs) {
            return {
              outcome: 'processing_timeout',
              containerId,
              processingState: 'PROCESSING_TIMEOUT'
            };
          }
          await sleepImpl(pollIntervalMs);
          continue;
        }

        throw new Error(`Unexpected Instagram container status "${code}".`);
      }

      const pub = await graphJson(`${graphBase}/${externalAccountId}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creation_id: containerId, access_token: accessToken })
      });
      return { outcome: 'published', externalPostId: pub.id, containerId };
    }

    throw new Error(`Live publishing is not supported for "${platform}".`);
  }

  async function fetchLiveAccountInsights({ platform, externalAccountId, accessToken }) {
    const graphBase = getGraphBase();
    if (platform === 'Facebook Pages') {
      const res = await graphJson(
        `${graphBase}/${externalAccountId}/insights?metric=page_impressions,page_post_engagements&period=day&access_token=${encodeURIComponent(accessToken)}`
      );
      const map = new Map((res.data || []).map(m => [m.name, m.values?.[0]?.value ?? null]));
      return {
        platform,
        reach: null,
        impressions: map.get('page_impressions') ?? null,
        engagement: map.get('page_post_engagements') ?? null,
        rawMetrics: Object.fromEntries(map)
      };
    }

    if (platform === 'Instagram Business') {
      const res = await graphJson(
        `${graphBase}/${externalAccountId}/insights?metric=reach,impressions&period=day&access_token=${encodeURIComponent(accessToken)}`
      );
      const map = new Map((res.data || []).map(m => [m.name, m.values?.[0]?.value ?? null]));
      return {
        platform,
        reach: map.get('reach') ?? null,
        impressions: map.get('impressions') ?? null,
        engagement: null,
        rawMetrics: Object.fromEntries(map)
      };
    }

    throw new Error(`Live insights not supported for "${platform}".`);
  }

  async function revokeAccess({ accessToken }) {
    if (!accessToken) return { revoked: false };
    try {
      const graphBase = getGraphBase();
      await graphJson(`${graphBase}/me/permissions?access_token=${encodeURIComponent(accessToken)}`, {
        method: 'DELETE'
      });
      return { revoked: true };
    } catch {
      return { revoked: false };
    }
  }

  return {
    exchangeUnifiedInstagramCode,
    exchangeFacebookPagesCode,
    publishLivePost,
    fetchLiveAccountInsights,
    revokeAccess
  };
}
