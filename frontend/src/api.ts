const API_BASE =
  (import.meta as any).env?.VITE_API_BASE_URL ||
  (import.meta as any).env?.VITE_API_BASE ||
  'https://medicare-backend-g51d.onrender.com';

type FetchOptions = RequestInit & { timeout?: number; retries?: number };

async function fetchWithTimeout(input: RequestInfo, init: FetchOptions = {}) {
  const { timeout = 9000, retries = 1, ...rest } = init;
  let attempts = 0;

  async function run(): Promise<Response> {
    attempts += 1;
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(input, { ...rest, signal: controller.signal });
      clearTimeout(id);
      if (!response.ok) {
        const text = await response.text().catch(() => '');
        const error = new Error(`HTTP ${response.status}: ${text}`);
        (error as any).status = response.status;
        throw error;
      }
      return response;
    } catch (error) {
      clearTimeout(id);
      if (attempts <= retries) {
        await new Promise((resolve) => setTimeout(resolve, 300 * attempts));
        return run();
      }
      throw error;
    }
  }

  return run();
}

async function parseJsonSafe(response: Response) {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json();
  }
  return response.text();
}

export async function getHealth() {
  const url = `${API_BASE}/health`;
  const response = await fetchWithTimeout(url, { timeout: 8000, retries: 1 });
  return parseJsonSafe(response);
}

export async function getModels() {
  const url = `${API_BASE}/models`;
  const response = await fetchWithTimeout(url, { timeout: 8000, retries: 1 });
  return parseJsonSafe(response);
}

export async function postPredict(payload: Record<string, unknown>) {
  const url = `${API_BASE}/predict`;
  const response = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    timeout: 12000,
    retries: 1,
  });
  const data = await parseJsonSafe(response);
  if (data && typeof data === 'object' && 'success' in data && (data as any).success === false) {
    throw new Error((data as any).error || 'Prediction failed.');
  }
  return data;
}


