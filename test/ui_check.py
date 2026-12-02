import asyncio, sys
from playwright.async_api import async_playwright
URL='http://127.0.0.1:8765/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--enable-features=SharedArrayBuffer'])
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PE '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        print('isolated', await pg.evaluate('self.crossOriginIsolated'), 'engine', await pg.evaluate('AI.ready.then(k=>k)'))
        await pg.screenshot(path='shots/a1_home.png')
        await pg.click('#tabs [data-route=road]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='shots/a2_road.png')
        # 最初の関所：駒の動き
        await pg.click('#todayGo') if False else None
        await pg.evaluate("__app.openNode(__app.ALLN[0])"); await pg.wait_for_timeout(400)
        await pg.screenshot(path='shots/a3_move.png')
        # 正解を全部タップして決定（1問目）
        ans = await pg.evaluate("(()=>{const q=document.querySelector('#lessonPrompt').textContent;return q})()")
        # 内部から答えを取る：ボード上の sel 駒の合法マス
        for k in range(4):
            await pg.evaluate("""(()=>{const sel=document.querySelector('#lessonBoard .koma.sel');})()""")
            sqs = await pg.evaluate("""(()=>{const cells=[...document.querySelectorAll('#lessonBoard .cell')];const i=cells.findIndex(c=>c.querySelector('.koma.sel'));
               const p=Shogi.emptyPos();cells.forEach((c,j)=>{const k=c.querySelector('.koma');});return i;})()""")
            break
        await b.close()
        print('errors', errs)
asyncio.run(main())
