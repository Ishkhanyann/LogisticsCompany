import app from '../server/index.js';

export const config = { api: { bodyParser: false } };

export default function handler(req, res) {
  const url = new URL(req.url, 'https://traceam.invalid');
  if (url.pathname === '/api/handler') {
    const path = url.searchParams.get('trace_path');
    if (path) {
      url.pathname = '/api/' + path.split('/').map(encodeURIComponent).join('/');
      url.searchParams.delete('trace_path');
      req.url = url.pathname + url.search;
    }
  }
  return app(req, res);
}
