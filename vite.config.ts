import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Limite ce que la page peut charger et contacter : un script injecté ne pourrait pas envoyer la
 * session ailleurs. GitHub Pages ne permet pas d'en-tête HTTP, d'où la balise. Les styles en ligne
 * sont nécessaires à Radix et Sonner.
 */
function contentSecurityPolicy(api: string): Plugin {
  const policy = [
    "default-src 'self'",
    `connect-src 'self' ${api}`,
    "img-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig(({ mode }) => ({
  // Chemins relatifs : le même paquet fonctionne sous /MyBudget/ et à la racine du domaine.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_SUPABASE_URL ?? ''),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: { include: ['src/**/*.test.ts'] },
}));
