export function isAdmin(user: { id: string; email?: string | null } | null): boolean {
  if (!user) return false

  const id = process.env.ADMIN_USER_ID
  if (id) return user.id === id

  // Production sets neither variable, so this default is what grants access today.
  const email = process.env.ADMIN_EMAIL || 'me@eddowding.com'
  return user.email === email
}
