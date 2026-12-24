export function isAdmin(user: { id: string; email?: string | null } | null): boolean {
  if (!user) return false

  const id = process.env.ADMIN_USER_ID
  if (id) return user.id === id

  const email = process.env.ADMIN_EMAIL
  return Boolean(email && user.email === email)
}
