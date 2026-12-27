import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET as adminAuth } from '@/app/api/admin/auth/route'
import { GET as adminStats } from '@/app/api/admin/stats/route'
import { POST as aiTidyContent } from '@/app/api/ai-tidy-content/route'
import { POST as tidyContent } from '@/app/api/tidy-content/route'
import { isAdmin } from '@/lib/admin'
import { clientIp, isDevelopment } from '@/lib/platform'
import { rateLimit } from '@/lib/rate-limit'
import { middleware } from '@/middleware'
import { cronRoutes, dispatchCron } from '@/worker/cron'
import { secureResponse } from '@/worker/response'

const { getUser, single, createServiceSupabase } = vi.hoisted(() => ({
  getUser: vi.fn(),
  single: vi.fn(),
  createServiceSupabase: vi.fn(),
}))

vi.mock('@/lib/supabase-server', () => ({
  createServerSupabase: async () => ({ auth: { getUser } }),
}))
vi.mock('@/lib/supabase', () => ({ createServiceSupabase }))
vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: { getUser },
    from: () => ({ select: () => ({ eq: () => ({ single }) }) }),
  }),
}))

const user = { id: 'fake-id', email: 'fake-user@example.invalid' }
const base = 'https://example.invalid'

beforeEach(() => {
  vi.resetAllMocks()
  getUser.mockResolvedValue({ data: { user: null } })
  vi.stubEnv('ADMIN_USER_ID', undefined)
  vi.stubEnv('ADMIN_EMAIL', undefined)
})

describe('middleware', () => {
  it('sends auth codes to the callback and preserves the query', async () => {
    const response = await middleware(new NextRequest(base + '/public/test?code=fake'))
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(base + '/auth/callback?code=fake')
  })

  it('redirects anonymous users from private pages', async () => {
    const response = await middleware(new NextRequest(base + '/dashboard'))
    expect(response.headers.get('location')).toBe(base + '/auth')
  })

  it('allows anonymous access to public documents', async () => {
    single.mockResolvedValue({ data: { is_public: true } })
    const response = await middleware(new NextRequest(base + '/public/test'))
    expect(response.headers.get('x-middleware-next')).toBe('1')
  })

  it('redirects signed-in users from auth to the dashboard', async () => {
    getUser.mockResolvedValue({ data: { user } })
    const response = await middleware(new NextRequest(base + '/auth'))
    expect(response.headers.get('location')).toBe(base + '/dashboard')
  })
})

describe('admin auth', () => {
  it('requires an authenticated user', async () => {
    vi.stubEnv('ADMIN_USER_ID', user.id)
    expect((await adminAuth()).status).toBe(401)
    expect((await adminStats()).status).toBe(401)
  })

  it('uses the built-in default when no admin setting exists, and refuses anybody else', async () => {
    getUser.mockResolvedValue({ data: { user: { ...user, email: 'me@eddowding.com' } } })
    expect(await (await adminAuth()).json()).toMatchObject({ isAdmin: true })
    getUser.mockResolvedValue({ data: { user } })
    expect(await (await adminAuth()).json()).toMatchObject({ isAdmin: false })
    expect((await adminStats()).status).toBe(401)
    expect(createServiceSupabase).not.toHaveBeenCalled()
  })

  it('honours a configured email and gives the configured ID precedence', () => {
    vi.stubEnv('ADMIN_EMAIL', user.email)
    expect(isAdmin(user)).toBe(true)
    vi.stubEnv('ADMIN_USER_ID', 'some-other-user')
    expect(isAdmin(user)).toBe(false)
    vi.stubEnv('ADMIN_USER_ID', user.id)
    expect(isAdmin(user)).toBe(true)
  })

  it('compares configured identities exactly and never bypasses a configured ID', () => {
    vi.stubEnv('ADMIN_EMAIL', ` ${user.email} `)
    expect(isAdmin(user)).toBe(false)
    vi.stubEnv('ADMIN_EMAIL', user.email)
    vi.stubEnv('ADMIN_USER_ID', ` ${user.id} `)
    expect(isAdmin(user)).toBe(false)
    vi.stubEnv('ADMIN_USER_ID', ' ')
    expect(isAdmin(user)).toBe(false)
  })
})

describe('platform and rate limit', () => {
  it('keeps development behavior disabled with unknown or missing environments', () => {
    vi.stubEnv('NODE_ENV', undefined)
    vi.stubEnv('APP_PLATFORM', undefined)
    vi.stubEnv('VERCEL', undefined)
    expect(isDevelopment()).toBe(false)
    expect(clientIp(new Headers({ 'x-forwarded-for': '192.0.2.1' }))).toBeUndefined()
    vi.stubEnv('NODE_ENV', 'preview')
    expect(isDevelopment()).toBe(false)
  })

  it('isolates Cloudflare and Vercel IP headers', () => {
    const headers = new Headers({ 'cf-connecting-ip': '192.0.2.1', 'x-forwarded-for': '192.0.2.2' })
    vi.stubEnv('APP_PLATFORM', 'cloudflare')
    expect(clientIp(headers)).toBe('192.0.2.1')
    vi.stubEnv('APP_PLATFORM', undefined)
    vi.stubEnv('VERCEL', '1')
    expect(clientIp(headers)).toBe('192.0.2.2')
    expect(clientIp(new Headers({ 'cf-connecting-ip': '192.0.2.1' }))).toBeUndefined()
  })

  it('allows requests with no configured Redis on either runtime', async () => {
    vi.stubEnv('APP_PLATFORM', undefined)
    vi.stubEnv('KV_REST_API_URL', undefined)
    vi.stubEnv('KV_REST_API_TOKEN', undefined)
    expect(await rateLimit('fixture', 3)).toMatchObject({ success: true, limit: 3, remaining: 3 })
    vi.stubEnv('APP_PLATFORM', 'cloudflare')
    vi.stubEnv('KV_REST_API_URL', 'http://127.0.0.1:9')
    vi.stubEnv('KV_REST_API_TOKEN', 'fake-token')
    expect(await rateLimit('fixture', 3)).toMatchObject({ success: true, limit: 3, remaining: 3 })
  })
})

describe('tidy content', () => {
  const input = (body: object) => new NextRequest(base + '/api/tidy-content', {
    method: 'POST', body: JSON.stringify(body),
  })

  it('refuses AI tidy when signed out', async () => {
    expect((await aiTidyContent(input({ content: 'fixture' }))).status).toBe(401)
  })

  it('rejects missing, empty and non-string content', async () => {
    getUser.mockResolvedValue({ data: { user } })
    for (const body of [{}, { content: '' }, { content: 123 }]) {
      expect((await tidyContent(input(body))).status).toBe(400)
      expect((await aiTidyContent(input(body))).status).toBe(400)
    }
  })

  it('normalizes valid input without an external call', async () => {
    const response = await tidyContent(input({ content: '   SAMPLE TITLE\r\n\r\n   Example   ' }))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ tidiedContent: '# Sample Title\n\nExample' })
  })

  it('reports missing AI credentials at request time', async () => {
    getUser.mockResolvedValue({ data: { user } })
    vi.stubEnv('OPENROUTER_API_KEY', undefined)
    const response = await aiTidyContent(input({ content: 'fixture' }))
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'OpenRouter API key not configured' })
  })
})

describe('Worker', () => {
  it('applies noindex only to workers.dev subdomains', () => {
    for (const host of ['codraft.fixture.workers.dev', 'codraft.fixture.workers.dev.']) {
      const response = secureResponse(new Request('https://' + host), Response.redirect(base))
      expect(response.status).toBe(302)
      expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
      expect(response.headers.get('strict-transport-security')).toBe('max-age=63072000')
    }
    for (const host of ['ministryforthefuture.org', 'workers.dev', 'fake.workers.dev.example.invalid']) {
      const response = secureResponse(new Request('https://' + host), new Response(null, { status: 404 }))
      expect(response.headers.has('x-robots-tag')).toBe(false)
      expect(response.headers.get('strict-transport-security')).toBe('max-age=63072000')
    }
  })

  it('rejects missing secrets and unmapped schedules before dispatch', async () => {
    const fetchRoute = vi.fn()
    expect(Object.keys(cronRoutes)).toEqual([])
    await expect(dispatchCron('* * * * *', undefined, fetchRoute)).rejects.toThrow('CRON_SECRET is missing')
    await expect(dispatchCron('* * * * *', 'fake-secret', fetchRoute)).rejects.toThrow('Unknown cron schedule')
    expect(fetchRoute).not.toHaveBeenCalled()
  })

  it('prevents shared caching of auth-dependent responses and preserves hashed asset caching', () => {
    const request = new Request(base)
    for (const response of [
      Response.redirect(base + '/auth'),
      new Response(null, { headers: { 'Cache-Control': 's-maxage=31536000' } }),
      new Response(null, { headers: { 'Set-Cookie': 'fixture=value' } }),
    ]) {
      expect(secureResponse(request, response).headers.get('Cache-Control')).toBe('private, no-store')
    }
    const cacheControl = 'public, max-age=31536000, immutable'
    const asset = new Response(null, { headers: { 'Cache-Control': cacheControl } })
    expect(secureResponse(request, asset).headers.get('Cache-Control')).toBe(cacheControl)
  })
})
