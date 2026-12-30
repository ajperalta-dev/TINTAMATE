import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
const server = await preview({
  preview: { host: '127.0.0.1', port: 5417, strictPort: true },
})
const browser = await chromium.launch({
  channel: process.env.BROWSER || 'msedge',
})
try {
  mkdirSync('test-results', { recursive: true })
  const p = await browser.newPage({ viewport: { width: 1366, height: 850 } })
  p.setDefaultTimeout(7500)
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(String(e))
    console.log(e)
  })
  p.on('dialog', async (d) => {
    console.log(d.message())
    await d.accept()
  })
  p.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text().slice(0, 180))
  })
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const back = () => click('Volver a la biblioteca')
  const open = (title) =>
    p.locator('.book').filter({ hasText: title }).first().click()
  const shot = (name) =>
    p.screenshot({ path: 'test-results/' + name + '.png', fullPage: true })
  await p.goto('http://127.0.0.1:5417/')
  await p.locator('.book').nth(6).waitFor()
  await p.waitForFunction(() => navigator.serviceWorker.controller)
  await shot('desktop')
  await click('Colecciones')
  await click('Yoga')
  assert.equal(await p.locator('.book').count(), 2)
  await open('Yoga Sutras')
  await p.waitForTimeout(150)
  assert((await p.locator('.page').first().innerText()).length > 50)
  await back()
  await click('Biblioteca')
  await open('Don Quijote')
  const page = p.locator('.page').first()
  await page.waitFor()
  await p.waitForTimeout(300)
  await shot('lector')
  await click('Índice')
  assert((await p.locator('dialog button').count()) > 100)
  await click('Cerrar')
  await click('Preferencias')
  await click('Noche')
  await p.getByRole('slider').first().press('ArrowRight')
  await click('Cerrar')
  await p.waitForTimeout(150)
  assert.equal(
    await page.evaluate((el) => getComputedStyle(el).fontSize),
    '22px',
  )
  assert.equal(
    await page.evaluate((el) => getComputedStyle(el).color),
    'rgb(207, 200, 184)',
  )
  await shot('noche')
  const first = await page.innerText()
  assert(first.includes('En un lugar'))
  await p.keyboard.press('ArrowRight')
  await p.waitForTimeout(180)
  const next = await page.innerText()
  assert(next.length > 50 && next !== first)
  await p.keyboard.press('ArrowLeft')
  await p.waitForTimeout(120)
  assert.equal(await page.innerText(), first)
  await p.mouse.click(1350, 400)
  await p.waitForTimeout(120)
  assert.equal(await page.innerText(), next)
  await click('Marcador')
  await page.evaluate((el) => {
    const range = document.createRange()
    range.setStart(el.firstChild, 1)
    range.setEnd(el.firstChild, 20)
    const s = getSelection()
    s.removeAllRanges()
    s.addRange(range)
  })
  await p.waitForTimeout(150)
  await click('Notas y subrayados')
  await click('Subrayar')
  await p.locator('mark').waitFor()
  await click('Notas y subrayados')
  await p.getByLabel('Nota', { exact: true }).fill('Nota local')
  await click('Guardar nota')
  await back()
  console.log('EPUB, página, marcador, subrayado y nota OK')
  await p.evaluate(() => (document.title = 'Prueba'))
  const pdf = await p.pdf({ pageRanges: '1' })
  const upload = p.locator('main input[type=file]')
  await upload.setInputFiles([
    {
      name: 'Lectura.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        'Capítulo I\n\n' + 'Una tarde de lectura. '.repeat(200),
      ),
    },
    { name: 'Prueba.pdf', mimeType: 'application/pdf', buffer: pdf },
    {
      name: 'Otro.epub',
      mimeType: 'application/epub+zip',
      buffer: readFileSync('public/1.epub'),
    },
  ])
  await p.locator('.book').nth(9).waitFor()
  await click('Opciones de Lectura')
  await p.getByLabel('Nueva colección').fill('Viajes')
  await click('Crear')
  await click('Cerrar')
  await p.context().setOffline(true)
  await p.reload()
  await p.locator('.book').nth(9).waitFor()
  await open('Don Quijote')
  await p.locator('mark').waitFor()
  assert.equal((await page.innerText()).slice(0, 60), next.slice(0, 60))
  await click('Notas y subrayados')
  await p.getByText(/Nota local/).waitFor()
  await click('Cerrar')
  await back()
  await open('Lectura')
  await page.waitFor()
  await click('Buscar')
  await p.getByPlaceholder('Buscar en el libro').fill('Una tarde')
  await p.locator('dialog button').nth(1).click()
  await back()
  await open('Prueba')
  await p.locator('canvas').waitFor()
  await click('Acercar')
  await p.getByLabel('Tema').selectOption('Noche')
  await back()
  console.log('Recarga offline, anotaciones, búsqueda TXT, PDF OK')
  await click('Copia de seguridad')
  const dl = p.waitForEvent('download')
  await click('Exportar copia')
  const path = await (await dl).path()
  await click('Cerrar')
  await click('Opciones de Lectura')
  await click('Eliminar libro')
  await p.locator('dialog').waitFor({ state: 'hidden' })
  assert.equal(await p.locator('.book').count(), 9)
  await click('Copia de seguridad')
  await p.getByLabel('Importar copia').setInputFiles(path)
  await p.locator('.book').nth(9).waitFor()
  await click('Cerrar')
  await click('Colecciones')
  await click('Viajes')
  assert.equal(await p.locator('.book').count(), 1)
  await click('Biblioteca')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot('mobile')
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  )
  await open('Lectura')
  await shot('mobile-reader')
  assert.deepEqual(errors, [])
  console.log('ZIP, eliminación, restauración, colecciones y ancho móvil OK')
} finally {
  await browser.close()
  server.httpServer.close()
}
