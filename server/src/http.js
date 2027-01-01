/** An answer with an error the app can show. */
export class Refusal extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Where the app runs: inside the Android app, or a developer's browser. */
const ORIGINS = new Set(['https://localhost', 'http://localhost:5173']);

export function corsHeaders(request) {
  const origin = request.headers.get('Origin');
  if (!ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

/** Reads a small JSON object, and refuses anything else. */
export async function readBody(request) {
  const text = await request.text();
  if (text.length > 8192) throw new Refusal(413, 'too-big', 'That is too long.');
  try {
    const body = JSON.parse(text);
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {
    // Falls through to the refusal below.
  }
  throw new Refusal(400, 'bad-request', 'The app sent something the server could not read.');
}
