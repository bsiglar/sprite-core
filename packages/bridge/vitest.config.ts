import { defineConfig } from "vitest/config";

// Room for a slow Windows computer in CI, where a test took 5 seconds that normally takes one.
export default defineConfig({ test: { testTimeout: 20_000, hookTimeout: 20_000 } });
