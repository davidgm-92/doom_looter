import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const cached = process.env.LOCALAPPDATA + '/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe'
const executablePath = process.env.CHROMIUM_PATH || (existsSync(cached) ? cached : undefined)
const browser = await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
const page = await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
page.on('pageerror', e=>errors.push(e.message))
mkdirSync('evidence',{recursive:true})
const shot = name=>page.screenshot({path:'evidence/'+name+'.jpg',quality:94})
const state=()=>page.evaluate(()=>({...document.querySelector('.hud')?.dataset, prompt:document.querySelector('.prompt')?.textContent}))
const tick=async n=>{for(let i=0;i<n;i++) await page.clock.fastForward(90)}
const move=async (keys,n)=>{
  for (const k of keys) await page.keyboard.down(k)
  await tick(n)
  for (const k of keys) await page.keyboard.up(k)
}
async function jump(label,frames) {
  const start = await state()
  console.log('before',start)
  assert.ok(start.prompt?.includes('Saltar '+label))
  await page.keyboard.press('Space')
  await tick(frames)
  await page.mouse.click(830,320)
  await tick(1)
  const mid=await state()
  console.log('mid',mid)
  assert.equal(mid.vault,'true')
  assert.equal(mid.ready,'false')
  assert.equal(mid.mag,start.mag)
  await shot(label==='valla'?'salto-valla':'salto-capo')
  await tick(frames+2)
  const end=await state()
  assert.equal(end.vault,'false')
  assert.equal(end.ready,'true')
  return end
}
async function start(){
  await page.goto('http://127.0.0.1:3127/')
  await page.waitForSelector('canvas[data-assets]',{timeout:30000})
  const button = page.getByRole('button',{name:'Iniciar incursión'})
  await button.waitFor()
  await button.evaluate(b=>b.click())
  await tick(2)
}
try{
  const time=new Date('2026-01-03T11:00:00')
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(+time+1000))
  await start()
  await move('wd',8)
  const hood=await jump('capó',4)
  assert.ok(+hood.x>2.5)
  await move('sd',15)
  const rail=await jump('valla',3)
  assert.ok(+rail.z < -5)
  await page.mouse.click(830,320)
  await tick(1)
  assert.equal((await state()).mag,'6')
  console.log('OK · Both vaults and shot after landing')
  await start()
  await move('sd',27)
  await tick(1)
  const face = async ()=>{
    const targets=await page.locator('.enemy').evaluateAll(nodes=>nodes.map(el=>[parseFloat(el.style.left),parseFloat(el.style.top)+36]))
    const distance=([x,y])=>Math.hypot(x-640,(y-344)/0.65)
    const p=targets.sort((a,b)=>distance(a)-distance(b))[0]
    console.log('target',p,'player',await state())
    assert.ok(p)
    await page.mouse.move(...p)
  }
  await face()
  await page.keyboard.press('f')
  await tick(7)
  await face()
  await page.keyboard.press('f')
  await tick(8)
  await shot('cadaver')
  assert.match((await state()).prompt,/Registrar cadáver/)
  await page.keyboard.press('e')
  await tick(1)
  await page.keyboard.press('e')
  await tick(1)
  assert.match(await page.locator('.vitals').innerText(),/×3.*Piezas ×2/i)
  await shot('registrado')
  assert.deepEqual(errors,[])
  console.log('OK · Loot once and keep body')
} catch(error) {
  console.log(await state(),errors)
  await shot('salto-prueba')
  throw error
}finally{await browser.close()}
