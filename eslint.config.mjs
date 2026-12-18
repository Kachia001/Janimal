import { existsSync, readFileSync } from 'node:fs'
import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettier from 'eslint-config-prettier/flat'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import vueParser from 'vue-eslint-parser'

// Nuxt generates these globals for Vue, Pinia and local composables during prepare.
const importsFile = new URL('./apps/web/.nuxt/types/imports.d.ts', import.meta.url)
const declarations = existsSync(importsFile) ? readFileSync(importsFile, 'utf8') : ''
const nuxtGlobals = Object.fromEntries(
  Array.from(declarations.matchAll(/^\s*const ([$\w]+):/gm), ([, name]) => [name, 'readonly']),
)

export default defineConfig(
  globalIgnores([
    '**/.codex/',
    '**/.idea/',
    '**/.npm-cache/',
    '**/.pnpm-store/',
    '**/.turbo/',
    '**/.nuxt/',
    '**/.output/',
    '**/.vercel/',
    '**/coverage/',
    '**/dist/',
    'apps/api/drizzle/',
  ]),
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    ignores: ['apps/web/app/**'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{ts,mts,cts,vue}'],
    extends: [tseslint.configs.recommended],
  },
  {
    files: ['apps/desktop/renderer/**/*.{ts,vue}'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['apps/web/app/**/*.{js,ts,vue}'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...nuxtGlobals,
      },
    },
  },
  {
    files: ['**/*.vue'],
    extends: [vue.configs['flat/recommended']],
    languageOptions: {
      parser: vueParser,
      parserOptions: { parser: tseslint.parser },
    },
  },
  {
    files: ['apps/web/app/{app.vue,pages/**/*.vue,layouts/**/*.vue}'],
    rules: { 'vue/multi-word-component-names': 'off' },
  },
  {
    // shadcn-vue registers its primitives with the Ui prefix in Nuxt.
    files: ['apps/web/app/components/ui/**/*.vue'],
    rules: { 'vue/multi-word-component-names': 'off', 'vue/require-default-prop': 'off' },
  },
  prettier,
)
