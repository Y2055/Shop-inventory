async function request(method, url, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch('/api' + url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Request failed');
    return data;
  } catch (e) {
    if (e.name === 'AbortError') {
      throw new Error('Request timed out. Check that the backend and database are running.');
    }
    if (e instanceof TypeError) {
      throw new Error('Cannot reach the API. Check that the backend is running on port 5000.');
    }
    throw e;
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  get: (u) => request('GET', u),
  post: (u, b) => request('POST', u, b),
  put: (u, b) => request('PUT', u, b),
  del: (u) => request('DELETE', u),
};
