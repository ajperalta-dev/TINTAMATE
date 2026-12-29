import tailwind from '@tailwindcss/vite'
import { cpSync } from 'node:fs'
const assets = ['cmaps', 'wasm', 'standard_fonts']
for (const dir of assets)
  cpSync('node_modules/pdfjs-dist/' + dir, 'public/' + dir, { recursive: true })
export default { plugins: [tailwind()], build: { target: 'es2022' } }
