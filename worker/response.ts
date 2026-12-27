export function secureResponse(request: Request, response: Response): Response {
  const result = new Response(response.body, response)
  result.headers.set('Strict-Transport-Security', 'max-age=63072000')

  // An app shell, redirect or cookie update can depend on auth middleware.
  if (/\bs-maxage\s*=/i.test(result.headers.get('Cache-Control') ?? '') ||
      result.headers.has('Location') || result.headers.has('Set-Cookie')) {
    result.headers.set('Cache-Control', 'private, no-store')
  }

  const hostname = new URL(request.url).hostname.replace(/\.$/, '')
  if (hostname.endsWith('.workers.dev')) {
    result.headers.set('X-Robots-Tag', 'noindex, nofollow')
  }

  return result
}
