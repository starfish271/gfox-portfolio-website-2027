/* =====================================================================
   MESSAGES: where fridge-magnet notes and emails from the stairs go.

   GitHub Pages can't store anything by itself, so messages are sent to a
   free Supabase database. Only you can read them, on admin.html.
   Setup steps are in README.md → "Fridge messages + email".

   Until it's set up, the site runs in DEMO mode: messages are only kept
   in the visitor's own browser, so nothing reaches you yet.
   ===================================================================== */
export const BACKEND = {
  supabaseUrl: '',      // e.g. 'https://abcdefgh.supabase.co'
  supabaseAnonKey: '',  // the "anon public" key (safe to publish; your database rules protect the data)
  adminEmail: '',       // the email you'll sign in to admin.html with
  table: 'messages',
};

export const isLive = () => !!(BACKEND.supabaseUrl && BACKEND.supabaseAnonKey);

/** kind: 'fridge' | 'email' */
export async function sendMessage({ kind, body, from = '', subject = '' }) {
  body = String(body).slice(0, 4000);
  if (!body.trim()) throw new Error('empty');
  const row = { kind, body, sender: String(from).slice(0, 200), subject: String(subject).slice(0, 200) };
  if (!isLive()) {
    const box = JSON.parse(localStorage.getItem('gwyn-demo-outbox') || '[]');
    box.unshift({ ...row, created_at: new Date().toISOString(), id: Date.now() });
    localStorage.setItem('gwyn-demo-outbox', JSON.stringify(box.slice(0, 50)));
    return { demo: true };
  }
  const res = await fetch(`${BACKEND.supabaseUrl}/rest/v1/${BACKEND.table}`, {
    method: 'POST',
    headers: {
      apikey: BACKEND.supabaseAnonKey,
      Authorization: `Bearer ${BACKEND.supabaseAnonKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error('send failed ' + res.status);
  return { demo: false };
}
