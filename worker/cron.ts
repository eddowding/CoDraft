type CronRoute = { path: `/${string}`; method: 'GET' | 'POST' }

export const cronRoutes: Readonly<Record<string, CronRoute>> = Object.freeze({})

export async function dispatchCron(
  expression: string,
  secret: string | undefined,
  fetchRoute: (request: Request) => Promise<Response>,
): Promise<void> {
  if (!secret?.trim()) throw new Error('CRON_SECRET is missing')
  if (!Object.prototype.hasOwnProperty.call(cronRoutes, expression)) throw new Error(`Unknown cron schedule: ${expression}`)

  const route = cronRoutes[expression]
  const request = new Request(`https://cron.internal.invalid${route.path}`, {
    method: route.method,
    headers: { Authorization: `Bearer ${secret}` },
  })
  const response = await fetchRoute(request)
  await response.body?.cancel()
  if (!response.ok) throw new Error(`Cron route failed with HTTP ${response.status}`)
}
