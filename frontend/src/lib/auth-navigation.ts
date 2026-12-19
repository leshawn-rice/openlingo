/** Build auth/legal links that keep a pending registration invite. */
export function authNavigationHref(
  path: '/register' | '/login' | '/terms' | '/privacy',
  invite?: string | null
): string {
  const query = new URLSearchParams()
  if (path === '/terms' || path === '/privacy') query.set('from', 'register')
  if (invite) query.set('invite', invite)
  const search = query.toString()
  return search ? `${path}?${search}` : path
}
