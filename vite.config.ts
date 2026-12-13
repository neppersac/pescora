import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    base: './',
    plugins: [react()],
    define: {
      __TRACE_SECRET__: JSON.stringify(env.EXPO_PUBLIC_TRACE_SECRET ?? env.VITE_TRACE_SECRET ?? ''),
    },
  }
})
