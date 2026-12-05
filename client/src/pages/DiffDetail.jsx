import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import api from '../api';
import Topbar from '../components/Topbar';
import CountUp from '../components/reactbits/CountUp';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import { Icon, StatusBadge } from '../components/Ui';
import { parseEndpoint, shortSha } from '../utils';

export default function DiffDetail() {
  const { id, diffId } = useParams();
  const [diff, setDiff] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get(`/repos/${id}/diffs/${diffId}`)
      .then((res) => setDiff(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load this diff.'))
      .finally(() => setLoading(false));
  }, [id, diffId]);

  const regenerate = async () => {
    setRegenerating(true);
    setError('');
    try {
      const res = await api.post(`/repos/${id}/diffs/${diffId}/changelog/regenerate`);
      setDiff((current) => ({ ...current, changelog: res.data }));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not regenerate the changelog.');
    } finally {
      setRegenerating(false);
    }
  };

  // Breaking changes first
  const changes = diff
    ? [...diff.changes].sort((a, b) =>
        a.severity === b.severity ? 0 : a.severity === 'breaking' ? -1 : 1
      )
    : [];

  return (
    <div className="page">
      <Topbar />
      <main>
        <Link to={`/repos/${id}/diffs`} className="back-link">
          <Icon name="back" size={15} /> Back to changes
        </Link>

        {loading && (
          <div className="stack">
            <div className="skeleton skeleton-card" />
            <p className="muted">Loading... (the first view of an older change may take a few seconds)</p>
          </div>
        )}
        {error && <p className="alert" role="alert">{error}</p>}

        {diff && (
          <>
            <SpotlightCard
              className={`verdict ${diff.hasBreaking ? 'is-breaking' : 'is-safe'}`}
              spotlightColor={diff.hasBreaking ? '#ff6b78' : '#3fdc9a'}
              intensity={0.1}
              spotlightSize={360}
            >
              <div>
                <StatusBadge severity={diff.hasBreaking ? 'breaking' : 'safe'} />
                <h1 className="verdict-title">
                  <code className="sha sha-lg">{shortSha(diff.fromCommitSha)}</code>
                  <span aria-hidden="true">→</span>
                  <code className="sha sha-lg">{shortSha(diff.toCommitSha)}</code>
                </h1>
                <p className="muted">
                  {diff.hasBreaking
                    ? 'This change can break clients that use the API today.'
                    : 'No breaking changes in this update.'}
                </p>
              </div>
              <dl className="counts">
                <div className="count-breaking">
                  <dt>breaking</dt>
                  <dd><CountUp to={diff.summary.breaking} trigger="load" duration={1.2} /></dd>
                </div>
                <div className="count-safe">
                  <dt>safe</dt>
                  <dd><CountUp to={diff.summary.safe} trigger="load" duration={1.2} /></dd>
                </div>
              </dl>
            </SpotlightCard>

            <h2 className="section-title">Changelog</h2>
            <div className="panel markdown">
              <ReactMarkdown>{diff.changelog.text}</ReactMarkdown>
            </div>
            {diff.changelog.source === 'template' && (
              <p className="notice">
                This summary was generated from a template because the AI writer was not available.
                <button className="btn btn-ghost btn-sm" onClick={regenerate} disabled={regenerating}>
                  {regenerating ? 'Trying again...' : 'Try AI again'}
                </button>
              </p>
            )}

            <h2 className="section-title">All changes</h2>
            {changes.length === 0 ? (
              <p className="muted">No API changes in this commit.</p>
            ) : (
              <div className="panel table-wrap">
                <table className="changes">
                  <thead>
                    <tr>
                      <th>Severity</th>
                      <th>Endpoint</th>
                      <th>Where</th>
                      <th>What changed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {changes.map((c, i) => {
                      const { method, path } = parseEndpoint(c.endpoint);
                      return (
                        <tr key={i} className={c.severity === 'breaking' ? 'row-breaking' : undefined}>
                          <td><StatusBadge severity={c.severity} /></td>
                          <td className="nowrap">
                            <code className="endpoint">
                              {method && <span className={`method method-${method.toLowerCase()}`}>{method}</span>}
                              {path}
                            </code>
                          </td>
                          <td><code className="where">{c.location}</code></td>
                          <td>{c.reason}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
