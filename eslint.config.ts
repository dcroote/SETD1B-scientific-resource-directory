import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  { ignores: ["dist/", "dist-example/", "node_modules/", ".wrangler/"] },
  {
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
  },
  {
    files: ["**/*.test.ts"],
    rules: {
      // The Node test runner schedules top-level tests after the file registers them.
      "@typescript-eslint/no-floating-promises": [
        "error",
        {
          allowForKnownSafeCalls: [
            { from: "package", package: "@types/node", name: "test" },
            { from: "package", package: "@types/node", name: "describe" },
          ],
        },
      ],
    },
  },
]);
