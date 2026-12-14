// Where to go after signing in: the page that sent you to /login (kept in
// ?next= so it survives a refresh), or the dashboard. Only paths inside
// this app are allowed.
export const nextPath = (search) => {
  const next = new URLSearchParams(search).get('next') || '';
  return next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') ? next : '/dashboard';
};
