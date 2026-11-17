import path from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(root, "src")
    }
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text-summary"],
      include: [
        "src/lib/**/*.ts",
        "src/utils/alerts.ts",
        "src/i18n/index.ts",
        "src/i18n/useI18n.ts",
        "src/middleware.ts",
        "src/app/api/**/*.ts",
        "src/app/sitemap.ts",
        "src/app/robots.ts",
        "src/app/manifest.ts",
        "src/components/build/useHotScene.ts"
      ],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100
      }
    }
  }
})
