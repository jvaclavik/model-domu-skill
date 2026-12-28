// Sestaví ukázkový web do demo/dist: úvodní stránka + živý model ukázkového domu ze šablony skillu.
//   node demo/sestav.mjs            sestavit
//   node demo/sestav.mjs --nahled   sestavit a otevřít v prohlížeči
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DEMO = path.dirname(fileURLToPath(import.meta.url))
const SABLONA = path.join(DEMO, '../skills/model-domu/template')
const DIST = path.join(DEMO, 'dist')
const spust = (prikaz) => execSync(prikaz, { cwd: SABLONA, stdio: 'inherit' })

if (!fs.existsSync(path.join(SABLONA, 'node_modules'))) spust('npm ci')
fs.rmSync(DIST, { recursive: true, force: true })
spust('npm run typecheck')
// běžné sestavení: skutečné okolí, pokud by ho někdo v šabloně měl, se do webu nedostane
spust(`npx vite build --outDir "${path.join(DIST, 'model')}" --emptyOutDir`)

for (const co of ['styl.css', 'demo.js', 'pismo', 'obrazky']) fs.cpSync(path.join(DEMO, co), path.join(DIST, co), { recursive: true })

// obrázek pro náhled odkazu potřebuje celou adresu webu; Vercel a Netlify ji prozradí samy
const { ADRESA_WEBU, VERCEL_PROJECT_PRODUCTION_URL, URL: NETLIFY } = process.env
const adresa = (ADRESA_WEBU || (VERCEL_PROJECT_PRODUCTION_URL && `https://${VERCEL_PROJECT_PRODUCTION_URL}`) || NETLIFY || '').replace(/\/$/, '')
const html = fs.readFileSync(path.join(DEMO, 'index.html'), 'utf8')
fs.writeFileSync(path.join(DIST, 'index.html'), html.replace('<!-- og:image -->', adresa ? `<meta property="og:image" content="${adresa}/obrazky/dum.jpg" />` : ''))

console.log(`\nHotovo: ${path.relative(process.cwd(), DIST) || '.'}`)
if (process.argv.includes('--nahled')) spust(`npx vite preview --outDir "${DIST}" --open`)
