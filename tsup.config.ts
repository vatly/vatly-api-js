import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    webhooks: "src/webhooks/index.ts",
  },
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  sourcemap: true,
  // One shared chunk, so both entries throw the same error classes (instanceof works across them).
  splitting: true,
  treeshake: true,
  target: "es2022",
  platform: "neutral",
});
