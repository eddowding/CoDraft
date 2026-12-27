export function isDevelopment(): boolean {
  return process.env.NODE_ENV === 'development'
}

export function isCloudflare(): boolean {
  return process.env.APP_PLATFORM === 'cloudflare'
}

export function clientIp(headers: Headers): string | undefined {
  if (isCloudflare()) return headers.get('cf-connecting-ip')?.trim() || undefined

  if (process.env.VERCEL === '1') {
    return headers.get('x-forwarded-for')?.split(',').pop()?.trim() || undefined
  }
}

export function redisRateLimitConfig() {
  if (isCloudflare()) return null

  const url = process.env.KV_REST_API_URL
  const token = process.env.KV_REST_API_TOKEN
  return url && token ? { url, token } : null
}
