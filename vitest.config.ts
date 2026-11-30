import path from "node:path";
import { defineConfig } from "vitest/config";

const srcAlias = path.resolve(import.meta.dirname, "./src");

export default defineConfig({
  test: {
    projects: [
      {
        resolve: {
          alias: {
            "@": srcAlias,
          },
        },
        test: {
          name: "unit",
          environment: "node",
          include: ["tests/unit/**/*.test.{ts,tsx}"],
        },
      },
      {
        resolve: {
          alias: {
            "@": srcAlias,
          },
        },
        test: {
          name: "integration",
          environment: "node",
          include: ["tests/integration/**/*.test.{ts,tsx}"],
          testTimeout: 30_000,
        },
      },
    ],
  },
});
