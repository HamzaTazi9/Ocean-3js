import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Vite moet weten hoe het .vue-bestanden leest: daarvoor dient de Vue-plugin.
export default defineConfig({
  plugins: [vue()],
})
