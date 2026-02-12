import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist",
      "scripts/**",           // Utility scripts - not production code
      "vitest.config.ts",     // Test config
      "src/integrations/supabase/types.ts",  // Auto-generated Supabase types
      "supabase/functions/**" // Deno runtime - different import semantics
    ]
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "warn",  // Downgrade to warning
      "@typescript-eslint/no-empty-object-type": "off",  // UI library patterns
      "@typescript-eslint/no-require-imports": "off",  // Edge cases in config files
    },
  },
);
