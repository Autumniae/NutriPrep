import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Served from https://<user>.github.io/NutriPrep/ on GitHub Pages, so assets
  // must be requested under /NutriPrep/. Change this if the repo is renamed.
  base: '/NutriPrep/',
  plugins: [react()],
})
