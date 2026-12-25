import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  for (const reducedMotion of ['no-preference','reduce']) {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion})
    const errors = []
    page.on('pageerror',error=>errors.push(error))
    await page.goto('http://localhost:5173')
    const check = async index => {
      await page.waitForSelector('section:nth-child('+index+'):visible',{timeout:5000})
      assert.equal(await page.innerText('#progress strong'),'0'+index)
    }
    await check(1)
    const client = await page.context().newCDPSession(page)
    for (const [type,y] of [['touchStart',550],['touchMove',210],['touchEnd',0]]) {
      await client.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:150,y}]:[]})
    }
    await check(2)
    await page.keyboard.press('ArrowDown')
    await check(3)
    await page.click('#next')
    await check(4)
    await page.click('#menu')
    await page.click('nav button:first-child')
    await check(1)
    await page.click('#sound')
    assert.equal(await page.innerText('#sound'),'SOUND ON')
    await page.click('#sound')
    await page.setViewportSize({width:1440,height:900})
    await page.mouse.wheel(0,100)
    await check(2)
    assert.deepEqual(errors,[])
    console.log(reducedMotion,'passed')
    await page.close()
  }
} finally {
  await browser.close()
}
