const API_BASE_URL = 'https://api.supabase.com/v1/projects';
const REQUEST_TIMEOUT_MS = 8_000;
const MAX_RESPONSE_BYTES = 32 * 1024;
const PROJECT_REF_PATTERN = /^[a-z0-9]{20}$/;

class ClientError extends Error {}

function getCredentials(): { token: string; projectRef: string } {
  const token = process.env.CUSTOMER_SUPABASE_ACCESS_TOKEN;
  if (!token) {
    throw new Error('CUSTOMER_SUPABASE_ACCESS_TOKEN is required');
  }

  const projectRef = process.env.CUSTOMER_SUPABASE_PROJECT_REF;
  if (!projectRef) {
    throw new Error('CUSTOMER_SUPABASE_PROJECT_REF is required');
  }
  if (!PROJECT_REF_PATTERN.test(projectRef)) {
    throw new Error('CUSTOMER_SUPABASE_PROJECT_REF must be 20 lowercase alphanumeric characters');
  }

  return { token, projectRef };
}

async function readResponse(response: Response): Promise<string> {
  const declaredLength = response.headers.get('content-length');
  if (declaredLength !== null && /^\d+$/.test(declaredLength)) {
    if (Number(declaredLength) > MAX_RESPONSE_BYTES) {
      throw new ClientError('Supabase response exceeds 32 KiB');
    }
  }

  if (!response.body) {
    return '';
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    totalBytes += value.byteLength;
    if (totalBytes > MAX_RESPONSE_BYTES) {
      void reader.cancel().catch(() => {});
      throw new ClientError('Supabase response exceeds 32 KiB');
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

export async function executeReadOnlyQuery(query: string): Promise<unknown> {
  const { token, projectRef } = getCredentials();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(
      `${API_BASE_URL}/${projectRef}/database/query/read-only`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query }),
        signal: controller.signal,
      },
    );

    const body = await readResponse(response);
    if (!response.ok) {
      throw new ClientError(`Supabase API request failed (HTTP ${response.status})`);
    }

    try {
      return JSON.parse(body) as unknown;
    } catch {
      throw new ClientError('Supabase returned invalid JSON');
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ClientError('Supabase request timed out after 8 seconds');
    }
    if (error instanceof ClientError) {
      throw error;
    }
    throw new ClientError('Supabase request failed');
  } finally {
    clearTimeout(timeout);
  }
}
