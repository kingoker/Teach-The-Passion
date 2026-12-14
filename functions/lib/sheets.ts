/**
 * Applications live in a Google Sheet (one row per application). The site writes a row for every form,
 * the admin reads the rows and changes Status and Notes. Access through a Google service account:
 *   GOOGLE_SHEET_ID                 the long id in the sheet's link: docs.google.com/spreadsheets/d/<id>/edit
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL    …@….iam.gserviceaccount.com (share the sheet with it as Editor)
 *   GOOGLE_PRIVATE_KEY              the "private_key" from the service account's JSON key (secret)
 *   GOOGLE_SHEET_TAB                optional, the tab name, default "Applications"
 * See README → Заявки.
 */

export interface SheetsEnv {
  GOOGLE_SHEET_ID?: string;
  GOOGLE_SERVICE_ACCOUNT_EMAIL?: string;
  GOOGLE_PRIVATE_KEY?: string;
  GOOGLE_SHEET_TAB?: string;
}

/** Column order in the sheet. Row 1 holds these headers; the site adds them itself if the tab is empty. */
export const COLUMNS = ['Date', 'Ref', 'Type', 'Name', 'Email', 'Instagram', 'City', 'Experience', 'Workshop', 'Studio', 'Message', 'Status', 'Notes', 'Updated', 'Phone'] as const;
type Column = (typeof COLUMNS)[number];

export const STATUSES = ['New', 'In touch', 'Paid', 'Closed'] as const;
export type Status = (typeof STATUSES)[number];

export interface Application {
  row: number;
  date: string;
  ref: string;
  type: string;
  name: string;
  email: string;
  phone: string;
  instagram: string;
  city: string;
  experience: string;
  workshop: string;
  studio: string;
  message: string;
  status: Status;
  notes: string;
  updated: string;
}

export const sheetsReady = (env: SheetsEnv) => Boolean(env.GOOGLE_SHEET_ID && env.GOOGLE_SERVICE_ACCOUNT_EMAIL && env.GOOGLE_PRIVATE_KEY);

const tab = (env: SheetsEnv) => (env.GOOGLE_SHEET_TAB || 'Applications').replace(/'/g, "''");
const lastCol = String.fromCharCode(64 + COLUMNS.length); // N
const col = (name: Column) => String.fromCharCode(65 + COLUMNS.indexOf(name));

// ── Google access token from the service account (RS256 JWT, signed with WebCrypto) ──

const b64url = (data: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

let cached: { token: string; until: number } | null = null;

async function accessToken(env: SheetsEnv) {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  const pem = env.GOOGLE_PRIVATE_KEY!.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(
    JSON.stringify({
      iss: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claim}`));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64url(sig)}` }),
  });
  if (!res.ok) throw new Error(`Google sign-in ${res.status}: ${await res.text()}`);
  const { access_token, expires_in } = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: access_token, until: Date.now() + expires_in * 1000 };
  return access_token;
}

async function api(env: SheetsEnv, path: string, init: RequestInit = {}) {
  const token = await accessToken(env);
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${env.GOOGLE_SHEET_ID}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init.headers || {}) },
  });
  if (!res.ok) throw new Error(`Google Sheets ${res.status}: ${await res.text()}`);
  return res.json() as Promise<any>;
}

const range = (env: SheetsEnv, a1: string) => encodeURIComponent(`'${tab(env)}'!${a1}`);

/** Amsterdam time, readable in the sheet: 2026-12-13 09:41 */
export const stamp = (d = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam', dateStyle: 'short', timeStyle: 'short' }).format(d);

async function ensureHeaders(env: SheetsEnv) {
  const got = await api(env, `/values/${range(env, `A1:${lastCol}1`)}`);
  // Empty sheet: write all headers. Older sheet: add the headers of newer columns (Phone) at the end.
  const have = (got.values?.[0] ?? []) as string[];
  if (have.length >= COLUMNS.length) return;
  await api(env, `/values/${range(env, `A1:${lastCol}1`)}?valueInputOption=RAW`, { method: 'PUT', body: JSON.stringify({ values: [COLUMNS] }) });
}

/** Add one application as a new row (status New). */
export async function appendApplication(env: SheetsEnv, a: Partial<Record<Column, string>>) {
  await ensureHeaders(env);
  const row = COLUMNS.map((c) => (c === 'Status' ? a.Status || 'New' : a[c] ?? ''));
  // RAW keeps "+31…" phone-like or "=…" text from turning into formulas
  await api(env, `/values/${range(env, `A:${lastCol}`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: 'POST',
    body: JSON.stringify({ values: [row] }),
  });
}

/** Every application, newest first. */
export async function listApplications(env: SheetsEnv): Promise<Application[]> {
  const got = await api(env, `/values/${range(env, `A1:${lastCol}`)}`);
  const [header = [], ...rows] = (got.values || []) as string[][];
  const at = (name: Column) => {
    const i = header.indexOf(name);
    return i >= 0 ? i : COLUMNS.indexOf(name);
  };
  return rows
    .map((r, i) => {
      const v = (c: Column) => String(r[at(c)] ?? '').trim();
      const status = (STATUSES as readonly string[]).includes(v('Status')) ? (v('Status') as Status) : 'New';
      return {
        row: i + 2,
        date: v('Date'),
        ref: v('Ref'),
        type: v('Type'),
        name: v('Name'),
        email: v('Email'),
        phone: v('Phone'),
        instagram: v('Instagram'),
        city: v('City'),
        experience: v('Experience'),
        workshop: v('Workshop'),
        studio: v('Studio'),
        message: v('Message'),
        status,
        notes: v('Notes'),
        updated: v('Updated'),
      };
    })
    .filter((a) => a.name || a.email)
    .reverse();
}

/** Change Status and/or Notes of the row whose Ref matches (refs are unique: TTP-XXXX). */
export async function updateApplication(env: SheetsEnv, ref: string, change: { status?: string; notes?: string }) {
  const all = await listApplications(env);
  const a = all.find((x) => x.ref === ref);
  if (!a) return null;
  const status = change.status && (STATUSES as readonly string[]).includes(change.status) ? (change.status as Status) : a.status;
  const notes = typeof change.notes === 'string' ? change.notes.slice(0, 4000) : a.notes;
  const updated = stamp();
  await api(env, `/values/${range(env, `${col('Status')}${a.row}:${col('Updated')}${a.row}`)}?valueInputOption=RAW`, {
    method: 'PUT',
    body: JSON.stringify({ values: [[status, notes, updated]] }),
  });
  return { ...a, status, notes, updated };
}

/** Remove the row whose Ref matches, for good (the sheet's version history still has it). */
export async function deleteApplication(env: SheetsEnv, ref: string) {
  const a = (await listApplications(env)).find((x) => x.ref === ref);
  if (!a) return false;
  const meta = await api(env, '?fields=sheets.properties(sheetId,title)');
  const sheet = (meta.sheets as { properties: { sheetId: number; title: string } }[]).find((x) => x.properties.title === tab(env));
  if (!sheet) throw new Error(`No tab named ${tab(env)}`);
  await api(env, ':batchUpdate', {
    method: 'POST',
    body: JSON.stringify({
      requests: [{ deleteDimension: { range: { sheetId: sheet.properties.sheetId, dimension: 'ROWS', startIndex: a.row - 1, endIndex: a.row } } }],
    }),
  });
  return true;
}
