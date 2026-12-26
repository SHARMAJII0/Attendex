import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { brotliCompressSync, gzipSync, constants } from 'node:zlib'
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Pre-compress static build assets with Brotli (and gzip fallback) for CDN delivery. */
function compressAssets() {
  return {
    name: 'attendex-compress',
    apply: 'build',
    closeBundle() {
      const root = fileURLToPath(new URL('./dist', import.meta.url))
      const exts = new Set(['.js', '.css', '.svg', '.html', '.webmanifest', '.json', '.txt'])
      let count = 0
      const walk = (dir) => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          const full = join(dir, entry.name)
          if (entry.isDirectory()) walk(full)
          else if (exts.has(extname(full)) && statSync(full).size > 1024) {
            const buf = readFileSync(full)
            writeFileSync(`${full}.br`, brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }))
            writeFileSync(`${full}.gz`, gzipSync(buf, { level: 9 }))
            count++
          }
        }
      }
      walk(root)
      console.log(`[attendex] pre-compressed ${count} assets (Brotli + gzip)`)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), compressAssets()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: false,
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-supabase': ['@supabase/supabase-js'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
})
