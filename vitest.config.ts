import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"], // nos tests uniquement, pas la recette du kit
    pool: "vmThreads", // les pools par défaut plantent sur certaines machines
  },
});
