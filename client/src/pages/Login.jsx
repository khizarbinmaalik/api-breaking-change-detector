import { useRef, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Aurora from '../components/reactbits/Aurora';
import BlurText from '../components/reactbits/BlurText';
import StarBorder from '../components/reactbits/StarBorder';
import { Icon, Loader, StatusBadge } from '../components/Ui';

const EXAMPLES = [
  { severity: 'breaking', method: 'get', path: '/users/{id}', text: 'id changed from integer to string' },
  { severity: 'breaking', method: 'delete', path: '/sessions', text: 'endpoint removed' },
  { severity: 'safe', method: 'post', path: '/orders', text: 'optional field note added' },
  { severity: 'breaking', method: 'put', path: '/products/{sku}', text: 'required field price added' },
  { severity: 'safe', method: 'get', path: '/health', text: 'new endpoint added' },
];

const ERRORS = {
  oauth: 'GitHub login failed. Please try again.',
  state: 'Login session expired or was invalid. Please try again.',
};

export default function Login() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const error = ERRORS[params.get('error')];
  const [open, setOpen] = useState(false); // example cards: hover (mouse) or tap (touch) to spread them out
  const fanRef = useRef(null);

  // Mouse only: tilt the deck toward the cursor and move a soft highlight inside the hovered card.
  const handleMove = (e) => {
    if (e.pointerType !== 'mouse' || !fanRef.current) return;
    const fan = fanRef.current;
    const r = fan.getBoundingClientRect();
    fan.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    fan.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    const card = e.target.closest?.('.fan-card');
    if (card) {
      const c = card.getBoundingClientRect();
      card.style.setProperty('--gx', `${e.clientX - c.left}px`);
      card.style.setProperty('--gy', `${e.clientY - c.top}px`);
    }
  };
  const handleLeave = (e) => {
    if (e.pointerType !== 'mouse') return;
    setOpen(false);
    fanRef.current?.style.setProperty('--px', 0);
    fanRef.current?.style.setProperty('--py', 0);
  };

  if (loading) return <Loader />;
  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="login">
      <div className="login-bg" aria-hidden="true">
        <Aurora
          colorStops={['#2a4bff', '#2ee6d6', '#8b5cf6']}
          amplitude={1.1}
          blend={0.6}
          speed={0.5}
          layers={2}
          opacity={0.9}
          dpr={Math.min(window.devicePixelRatio || 1, 1.5)}
        />
      </div>

      <section className="login-content">
        <span className="brand-mark brand-mark-lg"><Icon name="shield" size={26} /></span>
        <h1 className="login-title">
          <BlurText
            text="Catch breaking API changes before they reach production."
            className="login-blur"
            delay={110}
            trigger="load"
            stepDuration={0.4}
          />
        </h1>
        <p className="login-sub">
          Connect a GitHub repository. When its OpenAPI spec changes, API Guard tells you what breaks.
        </p>

        {error && <p className="alert" role="alert">{error}</p>}
        {/* A normal link, not axios: the browser must navigate to the server, which redirects to GitHub */}
        <StarBorder
          as="a"
          href="/api/auth/github"
          className="login-cta"
          color="#8aa2ff"
          trailColor="#2ee6d6"
          backgroundColor="#0b1020"
          textColor="#ffffff"
          radius={14}
          thickness={1.5}
          duration={5}
          glow={0.8}
        >
          <Icon name="github" size={20} />
          Continue with GitHub
        </StarBorder>

        <p className="login-caption" aria-hidden="true">
          Examples of changes API Guard reports
          <span className="hint">{open ? 'All 5 shown' : '+2 more'}</span>
        </p>
        <div
          ref={fanRef}
          className={`fan ${open ? 'is-open' : ''}`}
          aria-hidden="true"
          onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
          onPointerMove={handleMove}
          onPointerLeave={handleLeave}
          onPointerDown={(e) => e.pointerType !== 'mouse' && setOpen((o) => !o)}
        >
          <div className="fan-deck">
            {EXAMPLES.map((ex, i) => (
              <div key={ex.path} className="fan-card" data-sev={ex.severity} style={{ '--i': i }}>
                <StatusBadge severity={ex.severity} />
                <code className="endpoint">
                  <span className={`method method-${ex.method}`}>{ex.method.toUpperCase()}</span>
                  {ex.path}
                </code>
                <span className="fan-text">{ex.text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
