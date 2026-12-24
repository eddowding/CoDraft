import handler from 'vinext/server/app-router-entry'
import { dispatchCron } from './cron'
import { secureResponse } from './response'

type Env = NonNullable<Parameters<typeof handler.fetch>[1]> & { CRON_SECRET?: string }
type Context = NonNullable<Parameters<typeof handler.fetch>[2]>

export default {
  async fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    try {
      if (env.ASSETS && new URL(request.url).pathname.startsWith('/_next/static/') &&
          (request.method === 'GET' || request.method === 'HEAD')) {
        const asset = await env.ASSETS.fetch(request)
        if (asset.ok || asset.status === 304) {
          const response = secureResponse(request, asset)
          response.headers.set('Cache-Control', 'public, max-age=31536000, immutable')
          return response
        }
        await asset.body?.cancel()
      }
      return secureResponse(request, await handler.fetch(request, env, ctx))
    } catch (error) {
      console.error('Worker request failed', error)
      return secureResponse(request, new Response('Internal Server Error', { status: 500 }))
    }
  },
  async scheduled(event: { cron: string }, env: Env, ctx: Context): Promise<void> {
    try {
      await dispatchCron(event.cron, env.CRON_SECRET, (request) => handler.fetch(request, env, ctx))
    } catch (error) {
      console.error('Scheduled job failed', error)
      throw error
    }
  },
}
