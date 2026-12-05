import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api';
import Topbar from '../components/Topbar';
import CountUp from '../components/reactbits/CountUp';
import { Icon, StatusBadge } from '../components/Ui';
import { formatDate, shortSha, splitRepo } from '../utils';

export default function RepoDiffs() {
  const { id } = useParams();
  const [repo, setRepo] = useState(null);
  const [diffs, setDiffs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    // The repo list gives us the repo's name; the diffs route gives us the changes
    Promise.all([api.get('/repos'), api.get(`/repos/${id}/diffs`)])
      .then(([reposRes, diffsRes]) => {
        setRepo(reposRes.data.find((r) => r._id === id) || null);
        setDiffs(diffsRes.data);
      })
      .catch((err) =>
        setError(err.response?.data?.message || 'Could not load the changes for this repository.')
      )
      .finally(() => setLoading(false));
  }, [id]);

  const { owner, name } = splitRepo(repo ? repo.fullName : '');
  // Count the individual changes inside every update, so the totals match the "1 breaking, 0 safe" on each row
  const breakingCount = diffs.reduce((sum, d) => sum + d.summary.breaking, 0);
  const safeCount = diffs.reduce((sum, d) => sum + d.summary.safe, 0);

  return (
    <div className="page">
      <Topbar />
      <main>
        <Link to="/dashboard" className="back-link">
          <Icon name="back" size={15} /> Back to repositories
        </Link>

        <div className="page-head">
          <div>
            <h1 className="page-title">
              {repo ? (
                <>
                  {owner && <span className="repo-owner">{owner}/</span>}
                  {name}
                </>
              ) : (
                'Repository'
              )}
            </h1>
            {repo && (
              <div className="repo-meta">
                <span className="chip mono" title="OpenAPI spec file"><Icon name="file" size={13} />{repo.specFilePath}</span>
                <span className="chip" title="Default branch"><Icon name="branch" size={13} />{repo.defaultBranch}</span>
              </div>
            )}
          </div>
          {!loading && diffs.length > 0 && (
            <dl className="stats">
              <div><dt>Changes</dt><dd><CountUp to={breakingCount + safeCount} trigger="load" duration={1} /></dd></div>
              <div className="stat-breaking"><dt>Breaking</dt><dd><CountUp to={breakingCount} trigger="load" duration={1} /></dd></div>
              <div className="stat-safe"><dt>Safe</dt><dd><CountUp to={safeCount} trigger="load" duration={1} /></dd></div>
            </dl>
          )}
        </div>

        {error && <p className="alert" role="alert">{error}</p>}

        {loading && (
          <div className="stack">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton skeleton-row" />)}
          </div>
        )}

        {!loading && !error && diffs.length === 0 && (
          <div className="empty">
            <span className="empty-icon"><Icon name="check" size={22} /></span>
            <p className="empty-title">No changes detected yet.</p>
            <p className="muted">
              A change appears here after you push an edit to the spec file on the default branch (the
              first push only saves a starting point to compare against).
            </p>
          </div>
        )}

        <ul className="timeline">
          {diffs.map((d) => (
            <li key={d._id} className={`tl-item ${d.hasBreaking ? 'is-breaking' : 'is-safe'}`}>
              <Link
                to={`/repos/${id}/diffs/${d._id}`}
                className={`diff-row ${d.hasBreaking ? 'is-breaking' : 'is-safe'}`}
              >
                <div className="diff-main">
                  <div className="shas">
                    <code className="sha">{shortSha(d.fromCommitSha)}</code>
                    <span aria-hidden="true">→</span>
                    <code className="sha">{shortSha(d.toCommitSha)}</code>
                  </div>
                  <div className="muted small">{formatDate(d.createdAt)}</div>
                </div>
                <div className="diff-side">
                  <StatusBadge severity={d.hasBreaking ? 'breaking' : 'safe'} />
                  <span className="muted small">{d.summary.breaking} breaking, {d.summary.safe} safe</span>
                  <Icon name="next" size={16} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
