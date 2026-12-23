import { useEffect, useState } from 'react';
import CustomerPortal from './components/CustomerPortal.jsx';
import InternalOpsPortal from './components/InternalOpsPortal.jsx';
import AdminPortal from './components/AdminPortal.jsx';

const DEMO_ACCOUNTS = [
  {
    label: 'Business Customer',
    subtitle: 'Acme Roasters Demo Co. · Marketplace & Campaigns',
    icon: 'storefront',
    email: 'customer@acme-demo.example',
    role: 'business_customer'
  },
  {
    label: 'Internal Team',
    subtitle: 'Fulfillment Ops · Order Queue & Deliverables',
    icon: 'assignment_turned_in',
    email: 'team@brandpilot-demo.example',
    role: 'internal_team'
  },
  {
    label: 'Platform Admin',
    subtitle: 'View Switcher · White-Label Branding & Catalogue',
    icon: 'tune',
    email: 'admin@brandpilot-demo.example',
    role: 'platform_admin'
  }
];

function BrandMark({ brand }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: 8,
          background: 'var(--brand-primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          overflow: 'hidden'
        }}
      >
        <img
          src={brand.logoPath}
          alt={brand.appName}
          style={{ width: 28, height: 28, objectFit: 'contain' }}
        />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <strong style={{ fontSize: 16, lineHeight: 1.2, color: 'var(--on-sidebar)' }}>{brand.appName}</strong>
        <span style={{ fontSize: 12, color: 'var(--sidebar-muted)' }}>{brand.tagline}</span>
      </div>
    </div>
  );
}

export default function App() {
  const [brand, setBrand] = useState({
    appName: 'BrandPilot',
    tagline: 'One Platform to Manage, Launch and Track Your Marketing.',
    primaryColor: '#A6533D',
    logoPath: '/demo-assets/brand-logo.svg'
  });
  const [user, setUser] = useState(null);
  const [csrfToken, setCsrfToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [adminView, setAdminView] = useState('admin');
  const [error, setError] = useState('');

  useEffect(() => {
    async function bootstrap() {
      try {
        const [bRes, meRes] = await Promise.all([
          fetch('/api/brand'),
          fetch('/api/auth/me')
        ]);
        if (bRes.ok) {
          const b = await bRes.json();
          setBrand(b);
          document.documentElement.style.setProperty('--brand-primary', b.primaryColor);
          document.title = b.appName;
        }
        if (meRes.ok) {
          const me = await meRes.json();
          setUser(me.user);
          setCsrfToken(me.csrfToken);
        }
      } finally {
        setLoading(false);
      }
    }
    bootstrap();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const body = mode === 'login'
      ? { email, password }
      : { email, password, displayName, businessName };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Authentication failed.');
      return;
    }
    setUser(data.user);
    setCsrfToken(data.csrfToken);
  }

  async function quickDemoLogin(demoEmail) {
    setError('');
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: demoEmail, password: 'DemoUser123!' })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Demo login failed.');
      return;
    }
    setUser(data.user);
    setCsrfToken(data.csrfToken);
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'X-CSRF-Token': csrfToken || '' }
    });
    setUser(null);
    setCsrfToken(null);
  }

  if (loading) {
    return (
      <div className="portal-workspace">
        <div className="card">Loading {brand.appName}...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="auth-split">
        {/* Left Editorial Showcase Panel */}
        <aside className="auth-showcase">
          <BrandMark brand={brand} />

          <div className="auth-showcase-body">
            <span
              className="pill pill-sidebar"
              style={{ alignSelf: 'flex-start', border: '1px solid var(--sidebar-border)', textTransform: 'uppercase', letterSpacing: '0.06em' }}
            >
              White-Label Marketing Portal
            </span>
            <h1>One workspace for your brand’s campaigns, orders, and creative briefs.</h1>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--sidebar-muted)' }}>
              Discover managed marketing services, configure simulated social campaigns, and collaborate with fulfillment teams in one unified portal.
            </p>
            <figure className="auth-showcase-figure">
              <img
                src="/demo-assets/sign-in-editorial.jpg"
                alt="Creative marketing workspace with campaign moodboards and studio lighting"
              />
            </figure>
          </div>

          <footer className="auth-showcase-footer">
            <div>
              <strong style={{ display: 'block', color: 'var(--on-sidebar)' }}>Services Marketplace</strong>
              <span style={{ color: 'var(--sidebar-muted)', fontSize: 12 }}>Managed &amp; self-service</span>
            </div>
            <div>
              <strong style={{ display: 'block', color: 'var(--on-sidebar)' }}>Campaign Builder</strong>
              <span style={{ color: 'var(--sidebar-muted)', fontSize: 12 }}>Simulated lifecycle</span>
            </div>
            <div>
              <strong style={{ display: 'block', color: 'var(--on-sidebar)' }}>Fulfillment Ops</strong>
              <span style={{ color: 'var(--sidebar-muted)', fontSize: 12 }}>Real deliverable handoff</span>
            </div>
          </footer>
        </aside>

        {/* Right Authentication Panel */}
        <main className="auth-panel">
          <section className="auth-card" aria-label="Account authentication">
            <div role="tablist" aria-label="Authentication mode" className="mode-tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className="mode-tab"
                onClick={() => { setMode('login'); setError(''); }}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className="mode-tab"
                onClick={() => { setMode('register'); setError(''); }}
              >
                Create Business Account
              </button>
            </div>

            <div>
              <h2 className="page-title" style={{ marginTop: 0 }}>
                {mode === 'login' ? 'Sign in to your portal' : 'Create your business account'}
              </h2>
              <p className="page-subtitle">
                {mode === 'login'
                  ? 'Access your campaigns, service orders, and marketing deliverables.'
                  : 'Register a Business Customer workspace to order services and launch campaigns.'}
              </p>
            </div>

            {error && (
              <div className="error-box" role="alert">
                <span className="material-symbols-outlined">error</span>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {mode === 'register' && (
                <>
                  <div className="field">
                    <label>Your Name *</label>
                    <input
                      className="input"
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                      placeholder="Elena Vance"
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Business Name</label>
                    <input
                      className="input"
                      value={businessName}
                      onChange={e => setBusinessName(e.target.value)}
                      placeholder="Acme Roasters Demo Co."
                    />
                  </div>
                </>
              )}

              <div className="field">
                <label>Email *</label>
                <div className="input-with-icon">
                  <span className="material-symbols-outlined">mail</span>
                  <input
                    className="input"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="customer@acme-demo.example"
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label>Password *</label>
                <input
                  className="input"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  {mode === 'login' ? 'Sign In' : 'Create Business Account'}
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ width: '100%' }}
                  onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}
                >
                  {mode === 'login' ? 'Need an account? Create Business Account' : 'Already have an account? Sign In'}
                </button>
              </div>
            </form>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Demo Quick-Login
              </span>
              <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>One-click local evaluation</span>
                <code className="font-mono" style={{ fontSize: 12, background: 'var(--surface-subtle)', padding: '2px 8px', borderRadius: 6, border: '1px solid var(--border)' }}>
                  password: DemoUser123!
                </code>
              </div>

              {DEMO_ACCOUNTS.map(acc => (
                <button
                  key={acc.email}
                  type="button"
                  className="demo-role-btn"
                  onClick={() => quickDemoLogin(acc.email)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>{acc.icon}</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{acc.label}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{acc.subtitle}</div>
                    </div>
                  </div>
                  <span className="material-symbols-outlined" style={{ color: 'var(--brand-primary)' }}>arrow_forward</span>
                </button>
              ))}
            </div>
          </section>
        </main>
      </div>
    );
  }

  // Authenticated Role Views
  if (user.role === 'business_customer') {
    return (
      <CustomerPortal
        brand={brand}
        user={user}
        csrfToken={csrfToken}
        onUserUpdated={setUser}
        onLogout={handleLogout}
      />
    );
  }

  // Internal Team & Platform Admin share the exact same Stitch dark sidebar shell
  return (
    <div className="portal-shell">
      <aside className="portal-sidebar">
        <div>
          <div className="sidebar-brand">
            <BrandMark brand={brand} />
          </div>
          <nav aria-label="Workspace navigation" className="sidebar-nav">
            {user.role === 'internal_team' ? (
              <button type="button" className="sidebar-nav-btn active">
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="material-symbols-outlined">assignment_turned_in</span>
                  <span>Operations Queue</span>
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={`sidebar-nav-btn ${adminView === 'admin' ? 'active' : ''}`}
                  onClick={() => setAdminView('admin')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="material-symbols-outlined">tune</span>
                    <span>Admin Console</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={`sidebar-nav-btn ${adminView === 'ops' ? 'active' : ''}`}
                  onClick={() => setAdminView('ops')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="material-symbols-outlined">assignment_turned_in</span>
                    <span>Internal Operations</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={`sidebar-nav-btn ${adminView === 'customer' ? 'active' : ''}`}
                  onClick={() => setAdminView('customer')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="material-symbols-outlined">storefront</span>
                    <span>Customer View</span>
                  </span>
                </button>
              </>
            )}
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
          <button type="button" className="btn btn-sidebar" onClick={handleLogout}>
            <span className="material-symbols-outlined">logout</span>
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="portal-main">
        <div className="portal-workspace">
          {user.role === 'internal_team' ? (
            <InternalOpsPortal csrfToken={csrfToken} />
          ) : (
            <>
              {adminView === 'admin' && <AdminPortal brand={brand} csrfToken={csrfToken} onBrandUpdated={setBrand} />}
              {adminView === 'ops' && <InternalOpsPortal csrfToken={csrfToken} />}
              {adminView === 'customer' && (
                <CustomerPortal
                  brand={brand}
                  user={user}
                  csrfToken={csrfToken}
                  onUserUpdated={setUser}
                  onLogout={handleLogout}
                  embedded
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
