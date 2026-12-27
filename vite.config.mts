import { defineConfig } from 'vite'
import vinext from 'vinext'
import nextConfig from './next.config.js'

export default defineConfig(async () => {
  process.env.WRANGLER_WRITE_LOGS ??= 'false'
  process.env.MINIFLARE_REGISTRY_PATH ??= '.wrangler/registry'
  const { cloudflare } = await import('@cloudflare/vite-plugin')

  return {
    plugins: [
      vinext({ nextConfig: { ...nextConfig, images: { ...nextConfig.images, unoptimized: true } } }),
      cloudflare({ viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] } }),
    ],
    preview: { host: '127.0.0.1', allowedHosts: ['.workers.dev'] },
  }
})
