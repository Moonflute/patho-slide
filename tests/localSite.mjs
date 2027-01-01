import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, resolve } from 'node:path'

export async function localSite(root=process.env.TEST_ROOT||'dist',tileReference) {
  if (process.env.VERIFY_PAGES) {
    const browser=await chromium.launch({
      executablePath:process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
      proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined,
      args:['--enable-unsafe-swiftshader']
    })
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:900}})
    return {page,url:'https://moonflute.github.io/patho-slide/',close:()=>browser.close()}
  }
  const types = { '.txt':'text/plain', '.avif':'image/avif', '.wasm':'application/wasm', '.vol':'application/octet-stream', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.woff2':'font/woff2', '.svg':'image/svg+xml' }
  const server = createServer(async (req,res) => {
    const match = /^\/patho-slide\/((?:(?:assets|specimens|specimens\/cases|specimens\/crypt|specimens\/plexus|lesions|wsi|wsi\/[a-z]+\/(?:[0-6]|detail)\/[0-9]+)\/)?[A-Za-z0-9_.-]*)$/.exec(req.url)
    const file = match?.[1] || 'index.html'
    try {
      if (!match || !types[extname(file)]) throw new Error()
      // An optional local benchmark can replay the WebP bytes archived by
      // promote.mjs under the same requested path and with their actual MIME.
      const original = tileReference && /^wsi\/[a-z]+\/(?:detail|[1-6])\/\d+\/\d+\.avif$/.test(file)
        ? tileReference(file.slice(4,-5)+'.webp') : undefined
      const path = original || resolve(typeof root==='function'?root():root,file)
      const data = await readFile(path)
      res.writeHead(200, {'Content-Type':types[extname(path)]}).end(data)
    } catch { res.writeHead(404).end() }
  })
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  const browser = await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args:['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({reducedMotion:'reduce', viewport:{width:1440,height:900}})
  if(process.env.BROWSER_TIMEOUT)page.setDefaultTimeout(Number(process.env.BROWSER_TIMEOUT))
  const url = 'http://127.0.0.1:' + server.address().port + '/patho-slide/'
  return {page,url, async close(){ await browser.close(); server.close() }}
}
