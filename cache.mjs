import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true })
  .filter((f) => statSync('dist/' + f).isFile() && f !== 'sw.js')
  .map((f) => '/' + f.replaceAll('\\', '/'))
const hash = createHash('sha256')
for (const f of files) hash.update(f).update(readFileSync('dist' + f))
const sw = readFileSync('scripts/sw.js', 'utf8')
writeFileSync(
  'dist/sw.js',
  'const CACHE="tintamate-' +
    hash.update(sw).digest('hex').slice(0, 16) +
    '",FILES=' +
    JSON.stringify(files) +
    ';\n' +
    sw,
)
