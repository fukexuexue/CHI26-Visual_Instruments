import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://10.33.201.75:5001',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
