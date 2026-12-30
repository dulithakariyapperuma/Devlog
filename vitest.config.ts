import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Each database test file starts its own Postgres in this process. Run a
    // few at a time: all of them at once runs the machine out of memory, and
    // the files that lose the race fail for no reason of their own.
    maxWorkers: 4,
    poolOptions: { forks: { maxForks: 4 } },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
