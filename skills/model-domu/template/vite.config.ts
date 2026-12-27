import { defineConfig, type Plugin } from 'vite'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Při vývoji (npm run dev) ukládá prohlížeč rozmístění nábytku rovnou do src/dum/nabytek.json,
 * takže úpravy myší zůstanou v projektu (a v gitu). Ve zveřejněné verzi se ukládají jen do prohlížeče.
 */
function ukladaniNabytku(): Plugin {
  return {
    name: 'ukladani-nabytku',
    configureServer(server) {
      server.middlewares.use('/__model/nabytek', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          return res.end()
        }
        let telo = ''
        req.on('data', (c) => (telo += c))
        req.on('end', () => {
          try {
            const data = JSON.parse(telo)
            if (!Array.isArray(data)) throw new Error('čekám pole položek')
            const radky = data.map((p: Record<string, unknown>) => '  ' + JSON.stringify(p))
            fs.writeFileSync(path.resolve(__dirname, 'src/dum/nabytek.json'), `[\n${radky.join(',\n')}\n]\n`)
            res.end('ok')
          } catch (e) {
            res.statusCode = 400
            res.end(String(e))
          }
        })
      })
    },
  }
}

function bezOkoli(): Plugin {
  let dist = ''
  return {
    name: 'bez-okoli',
    configResolved: (c) => void (dist = path.resolve(c.root, c.build.outDir)),
    closeBundle: () => fs.rmSync(path.join(dist, 'okoli'), { recursive: true, force: true }),
  }
}

/** Okolí prozrazuje, kde dům stojí – do webu jde jen na výslovné přání: npm run build:s-okolim */
export default defineConfig(({ command, mode }) => {
  const okoli = command === 'serve' || (mode === 's-okolim' && fs.existsSync(path.resolve(__dirname, 'public/okoli/okoli.json')))
  return {
    plugins: [ukladaniNabytku(), ...(command === 'build' && !okoli ? [bezOkoli()] : [])],
    base: './',
    server: { host: true },
    define: { __OKOLI__: JSON.stringify(okoli) },
  }
})
