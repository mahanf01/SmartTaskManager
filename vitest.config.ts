import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    coverage: {
      provider: "v8",
      // Gemessen wird die Logik und die API. Nicht gemessen (siehe docs/testing.md, Kapitel 5):
      // React-Komponenten und Seiten, der Web Worker mit dem AI-Modell (ca. 118 MB, eigene Messung
      // mit npm run evaluate:ai) und reine Typdateien.
      include: ["src/**/*.ts"],
      exclude: [
        "src/**/*.test.ts",
        "src/test/**",
        "src/modules/suggestions/model.ts",
        "src/modules/suggestions/worker.ts",
        "src/lib/use-tasks.ts",
        "src/lib/task-types.ts",
        "src/modules/suggestions/protocol.ts",
      ],
      reporter: ["text", "html"],
      // Untergrenze, damit die Abdeckung nicht unbemerkt sinkt
      thresholds: { statements: 90, branches: 85, functions: 90, lines: 90 },
    },
  },
});
