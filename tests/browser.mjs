import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname } from 'node:path'
import assert from 'node:assert/strict'

const types = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.woff2':'font/woff2', '.svg':'image/svg+xml' }
const server = createServer(async (req,res) => {
  const match = /^\/patho-slide\/((?:assets\/)?[A-Za-z0-9_.-]*)$/.exec(req.url)
  const file = match?.[1] || 'index.html'
  try {
    if (!match || !types[extname(file)]) throw new Error()
    const data = await readFile(new URL('../dist/' + file,import.meta.url))
    res.writeHead(200, {'Content-Type':types[extname(file)]}).end(data)
  } catch { res.writeHead(404).end() }
})
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args:['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({reducedMotion:'reduce', viewport:{width:1440,height:900}})
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (!r.ok() && r.status() !== 304) errors.push(r.url()) })
  await page.goto('http://127.0.0.1:' + server.address().port + '/patho-slide/')
  const button = name => page.getByRole('button',{name,exact:true})
  const click = name => button(name).click()
  const slider = name => page.getByRole('slider',{ name,exact:true })
  const slide = page.locator('.slide canvas')
  const model = page.locator('.model canvas')
  const waitFrame = () => page.waitForFunction(() => {
    const c = document.querySelector('.slide canvas')
    return c.width > c.clientWidth && c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3] !== 0
  })
  await waitFrame()
  const digest = () => slide.evaluate(c => c.toDataURL().slice(-1400))
  const first = await digest()
  assert.ok(await model.evaluate(c => c.width > 300))
  const box = await model.boundingBox()
  await page.mouse.move(box.x + box.width*.5,box.y + box.height*.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width*.63,box.y + box.height*.43,{steps:4})
  await page.mouse.up()
  assert.equal(await digest(), first)
  await click('시점 복원')
  await click('슬라이드 고정')
  await click('종단면')
  assert.equal(await slider('절단 각도').inputValue(),'90')
  assert.equal(await digest(), first)
  await click('절단면 다시 연동')
  await click('PAS')
  await page.getByRole('switch',{name:'구조 표시'}).click()
  await button('점액').waitFor()
  await click('점액')
  await page.getByRole('dialog').waitFor()
  await page.keyboard.press('Escape')
  await waitFrame()
  assert.notEqual(await digest(),first)
  await page.getByRole('switch',{name:'구조 표시'}).click()
  await click('사선면')
  await slider('절단 각도').press('ArrowLeft')
  await slider('미세 초점').press('ArrowRight')
  await click('400×')
  await click('관찰 저장')
  await page.getByRole('textbox').fill('점액 관찰')
  await click('저장')
  await page.reload()
  await click('관찰 기록')
  await page.getByText('점액 관찰').click()
  assert.equal(await slider('절단 각도').inputValue(),'44')
  assert.equal(await slider('미세 초점').inputValue(),'1')
  assert.equal(await button('400×').getAttribute('aria-pressed'),'true')
  assert.equal(await button('PAS').getAttribute('aria-pressed'),'true')
  await click('초기화')
  await waitFrame()
  const rect = await slide.boundingBox()
  await slide.click({position:{x:rect.width*.625,y:rect.height*.5}})
  await page.locator('.chosen').waitFor()
  await page.locator('.highlight').waitFor()
  await page.locator('.chosen').click()
  await click('학습 목록')
  await page.getByText('술잔세포',{exact:true}).click()
  assert.equal(await button('PAS').getAttribute('aria-pressed'),'true')
  await click('다크 모드')
  await click('2D 슬라이드 전체 화면')
  assert.equal((await slide.boundingBox()).width,1440)
  await page.keyboard.press('Escape')
  await click('라이트 모드')
  for (const width of [320,375,390,760,768,1024,1280,1440]) {
    await page.setViewportSize({width,height:844})
    await page.waitForTimeout(100)
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth), 'page overflow at ' + width)
    assert.ok(await page.locator('.control-row').evaluateAll(rows => rows.every(row => row.scrollWidth <= row.clientWidth + 1)), 'control overflow at ' + width)
  }
  assert.deepEqual(errors,[])
  console.log('Passed: /patho-slide/ assets, camera, freeze, stain, labels, note restore, selection, lesson, theme, fullscreen, 8 widths')
} finally {
  await browser.close()
  server.close()
}
