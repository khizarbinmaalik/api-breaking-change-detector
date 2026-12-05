import { useEffect, useState } from 'react';
import api from '../api';
import { Icon } from './Ui';

export default function RepoPicker({ connectedIds, onConnected }) {
  const [githubRepos, setGithubRepos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [specPath, setSpecPath] = useState('openapi.yaml');
  const [connectingId, setConnectingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/github/repos')
      .then((res) => setGithubRepos(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load your GitHub repositories.'))
      .finally(() => setLoading(false));
  }, []);

  const connect = async (repo) => {
    setError('');
    setConnectingId(repo.githubRepoId);
    try {
      const res = await api.post('/repos', {
        owner: repo.owner,
        name: repo.name,
        specFilePath: specPath,
      });
      onConnected(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not connect the repository.');
    } finally {
      setConnectingId(null);
    }
  };

  const visible = githubRepos.filter(
    (r) =>
      !connectedIds.includes(r.githubRepoId) &&
      r.fullName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="panel picker">
      <div className="picker-fields">
        <div className="field">
          <label htmlFor="specPath">Path of the OpenAPI spec file in the repository</label>
          <input id="specPath" className="mono" value={specPath} onChange={(e) => setSpecPath(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="search">Search your repositories</label>
          <div className="input-icon">
            <Icon name="search" size={16} />
            <input
              id="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Type a repository name..."
            />
          </div>
        </div>
      </div>

      {error && <p className="alert" role="alert">{error}</p>}

      {loading ? (
        <div className="picker-list">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton skeleton-row" />)}
        </div>
      ) : visible.length === 0 ? (
        <p className="muted picker-empty">No repositories to show.</p>
      ) : (
        <ul className="picker-list">
          {visible.map((repo) => (
            <li key={repo.githubRepoId} className="pick-item">
              <div className="pick-info">
                <div className="pick-title">
                  <strong>{repo.fullName}</strong>
                  {repo.private && (
                    <span className="badge badge-muted"><Icon name="lock" size={11} />private</span>
                  )}
                </div>
                {repo.description && <div className="muted small clamp">{repo.description}</div>}
              </div>
              <button
                className="btn btn-primary btn-sm"
                disabled={connectingId !== null}
                onClick={() => connect(repo)}
              >
                {connectingId === repo.githubRepoId ? 'Connecting...' : 'Connect'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
