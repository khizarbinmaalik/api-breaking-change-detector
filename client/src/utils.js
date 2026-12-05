export const shortSha = (s = '') => s.slice(0, 7);

export function splitRepo(fullName = '') {
  const i = fullName.indexOf('/');
  return i < 0 ? { owner: '', name: fullName } : { owner: fullName.slice(0, i), name: fullName.slice(i + 1) };
}

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export function formatDate(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : dateFmt.format(d);
}

const METHOD = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE)\s+(.+)$/i;
export function parseEndpoint(endpoint = '') {
  const m = METHOD.exec(endpoint.trim());
  return m ? { method: m[1].toUpperCase(), path: m[2] } : { method: null, path: endpoint };
}
