import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Aurora from '../components/reactbits/Aurora';
import BlurText from '../components/reactbits/BlurText';
import StarBorder from '../components/reactbits/StarBorder';
import { Icon, Loader, StatusBadge } from '../components/Ui';

const ERRORS = {
  oauth: 'GitHub login failed. Please try again.',
  state: 'Login session expired or was invalid. Please try again.',
};

export default function Login() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const error = ERRORS[params.get('error')];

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

        <div className="fan" aria-hidden="true">
          <div className="fan-card fan-left">
            <StatusBadge severity="safe" />
            <code className="endpoint"><span className="method method-post">POST</span>/orders</code>
            <span className="login-sample-text">optional field note added</span>
          </div>
          <div className="fan-card fan-right">
            <StatusBadge severity="breaking" />
            <code className="endpoint"><span className="method method-delete">DELETE</span>/sessions</code>
            <span className="login-sample-text">endpoint removed</span>
          </div>
          <div className="fan-card fan-main">
            <StatusBadge severity="breaking" />
            <code className="endpoint"><span className="method method-get">GET</span>/users/{'{id}'}</code>
            <span className="login-sample-text">id changed from integer to string</span>
          </div>
        </div>
        <p className="login-caption" aria-hidden="true">Examples of changes API Guard reports</p>
      </section>
    </div>
  );
}
