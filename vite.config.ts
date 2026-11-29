import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { readAuthConfig } from './src/adapters/supabase/config.ts';

export default defineConfig(({ command, mode }) => {
  const { missing, invalid } = readAuthConfig(loadEnv(mode, '.', 'VITE_'));
  if (invalid.length) {
    throw new Error(`Configuración pública inválida: ${invalid.join(', ')}`);
  }
  if (command === 'build' && mode === 'cloudflare' && missing.length) {
    throw new Error(`Variables de Workers Builds pendientes: ${missing.join(', ')}`);
  }
  return { plugins: [react()] };
});
