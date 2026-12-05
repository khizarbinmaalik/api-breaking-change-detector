import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import RepoPicker from '../components/RepoPicker';
import Topbar from '../components/Topbar';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import CountUp from '../components/reactbits/CountUp';
import Aurora from '../components/reactbits/Aurora';
import BlurText from '../components/reactbits/BlurText';
import StarBorder from '../components/reactbits/StarBorder';
import { Icon } from '../components/Ui';
import { splitRepo } from '../utils';

export default function Dashboard() {
  const { user } = useAuth();
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    api
      .get('/repos')
      .then((res) => setRepos(res.data))
      .catch(() => setError('Could not load your repositories.'))
      .finally(() => setLoading(false));
  }, []);

  const disconnect = async (id) => {
    setBusyId(id);
    try {
      await api.delete(`/repos/${id}`);
      setRepos((current) => current.filter((r) => r._id !== id));
    } catch {
      setError('Could not disconnect the repository.');
    } finally {
      setBusyId(null);
      setConfirmingId(null);
    }
  };

  const handleConnected = (repo) => {
    setRepos((current) => [repo, ...current]);
    setShowPicker(false);
  };

  return (
    <div className="page">
      <Topbar />
      <main>
        <section className="hero">
          <div className="hero-aurora" aria-hidden="true">
            <Aurora colorStops={['#3b5bff', '#2ee6d6', '#8b5cf6']} amplitude={0.9} blend={0.7} speed={0.4} opacity={0.6} mouseInteraction={false} dpr={1} />
          </div>
          <img className="hero-avatar" src={user.avatarUrl} alt="" width="64" height="64" />
          <div className="hero-copy">
            <h1 className="hero-title">
              <BlurText text={`Welcome back, ${user.username}`} className="hero-blur" trigger="load" delay={90} stepDuration={0.4} />
            </h1>
            <p className="hero-sub">
              {loading
                ? 'Checking your repositories...'
                : repos.length === 0
                  ? 'Connect a repository and API Guard will watch its OpenAPI spec.'
                  : 'API Guard is watching your OpenAPI specs for breaking changes.'}
            </p>
          </div>
          <div className="hero-side">
            {!loading && (
              <div className="hero-stat">
                <CountUp to={repos.length} trigger="load" duration={1} />
                <span>{repos.length === 1 ? 'repository' : 'repositories'}</span>
              </div>
            )}
            {showPicker ? (
              <button className="btn btn-ghost" onClick={() => setShowPicker(false)}>Cancel</button>
            ) : (
              <StarBorder
                className="hero-cta"
                color="#8aa2ff"
                trailColor="#2ee6d6"
                backgroundColor="#0b1020"
                textColor="#ffffff"
                radius={12}
                thickness={1.5}
                duration={5}
                glow={0.7}
                onClick={() => setShowPicker(true)}
              >
                <Icon name="plus" size={16} />
                Connect a repository
              </StarBorder>
            )}
          </div>
        </section>

        <h2 className="section-title section-title-first">{showPicker ? 'Connect a repository' : 'Connected repositories'}</h2>
        {showPicker && <p className="page-sub section-sub">Pick the repository whose OpenAPI spec you want to watch.</p>}

        {error && <p className="alert" role="alert">{error}</p>}

        {showPicker && (
          <RepoPicker connectedIds={repos.map((r) => r.githubRepoId)} onConnected={handleConnected} />
        )}

        {loading ? (
          <div className="stack">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton skeleton-card" />)}
          </div>
        ) : repos.length === 0 ? (
          !showPicker && (
            <div className="empty">
              <span className="empty-icon"><Icon name="branch" size={22} /></span>
              <p className="empty-title">No repositories connected yet.</p>
              <p className="muted">Connect a GitHub repository to start watching its OpenAPI spec.</p>
              <button className="btn btn-primary" onClick={() => setShowPicker(true)}>
                <Icon name="plus" size={16} />
                Connect a repository
              </button>
            </div>
          )
        ) : (
          <ul className="stack">
            {repos.map((repo) => {
              const { owner, name } = splitRepo(repo.fullName);
              const confirming = confirmingId === repo._id;
              return (
                <li key={repo._id}>
                  <SpotlightCard className="repo-card" spotlightColor="#8aa2ff" intensity={0.12} spotlightSize={300}>
                    <span className="repo-glyph" aria-hidden="true">{name.charAt(0)}</span>
                    <div className="repo-main">
                      <Link to={`/repos/${repo._id}/diffs`} className="repo-title">
                        <span className="repo-owner">{owner}/</span>
                        <strong>{name}</strong>
                      </Link>
                      <div className="repo-meta">
                        <span className="chip mono" title="OpenAPI spec file">
                          <Icon name="file" size={13} />{repo.specFilePath}
                        </span>
                        <span className="chip" title="Default branch">
                          <Icon name="branch" size={13} />{repo.defaultBranch}
                        </span>
                      </div>
                    </div>
                    <div className="repo-actions">
                      {confirming ? (
                        <>
                          <span className="small muted">Disconnect this repository?</span>
                          <button className="btn btn-danger btn-sm" disabled={busyId === repo._id} onClick={() => disconnect(repo._id)}>
                            {busyId === repo._id ? 'Disconnecting...' : 'Disconnect'}
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setConfirmingId(null)}>Keep</button>
                        </>
                      ) : (
                        <>
                          <Link to={`/repos/${repo._id}/diffs`} className="btn btn-ghost btn-sm">
                            View changes <Icon name="next" size={14} />
                          </Link>
                          <button className="btn btn-quiet btn-sm" onClick={() => setConfirmingId(repo._id)}>Disconnect</button>
                        </>
                      )}
                    </div>
                  </SpotlightCard>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
