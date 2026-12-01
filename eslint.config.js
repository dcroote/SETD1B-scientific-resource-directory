import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["dist/", "node_modules/", ".wrangler/"] },
  js.configs.recommended,
  {
    // The data, catalog and UI are classic scripts sharing one global scope.
    files: ["src/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser },
    },
  },
  {
    files: ["src/data.js"],
    rules: {
      "no-unused-vars": ["error", { varsIgnorePattern: "^DIRECTORY_DATA$" }],
    },
  },
  {
    files: ["src/catalog.js"],
    languageOptions: { globals: { DIRECTORY_DATA: "readonly" } },
    rules: {
      "no-unused-vars": ["error", { varsIgnorePattern: "^INV$" }],
    },
  },
  {
    files: ["src/app.js"],
    languageOptions: { globals: { INV: "readonly" } },
  },
  {
    files: ["scripts/**/*.mjs", "*.config.js", "*.config.mjs"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: { ...globals.node },
    },
  },
];
