import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Several tests start real Node processes (the CLI, the eval runner, the playground). On a loaded
    // Windows runner, process startup alone has exceeded the 5 second default.
    testTimeout: 30_000,
    reporters: ["default"],
  },
});
