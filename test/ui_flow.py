import asyncio
from playwright.async_api import async_playwright
URL='http://127.0.0.1:8765/index.html'
async def sheet_next(pg):
    await pg.wait_for_selector('#sheet.on', timeout=5000); await pg.click('#shGo'); await pg.wait_for_timeout(150)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PE '+str(e)))
        pg.on('response', lambda r: errs.append('404 '+r.url) if r.status==404 else None)
        await pg.goto(URL); await pg.wait_for_timeout(800)
        # 1) 今日の稽古 → 駒の動き
        await pg.click('#todayGo'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='shots/b1_move.png')
        n=0
        while await pg.evaluate("document.getElementById('vLesson').classList.contains('on') && !!__app.L && !!__app.L.q") and n<20:
            ans = await pg.evaluate("__app.L.q.ans")
            for k,s in enumerate(ans):
                await pg.evaluate(f"__app.L.onSq({s})")
            if n==1: await pg.screenshot(path='shots/b2_picked.png')
            await pg.click('#lessonCheck'); await pg.wait_for_timeout(200)
            if n==1: await pg.screenshot(path='shots/b3_sheet.png')
            await sheet_next(pg); n+=1
            if await pg.is_visible('#modal.on'): break
        await pg.wait_for_timeout(400)
        await pg.screenshot(path='shots/b4_clear.png')
        print('road', await pg.evaluate("JSON.stringify(__app.save().road)"), 'streak', await pg.evaluate("__app.save().streak.n"))
        # 2) 持ち駒クイズ
        await pg.click('#modal [data-v=road]'); await pg.wait_for_timeout(300)
        await pg.evaluate("__app.openNode(__app.ALLN.find(n=>n.id==='dr1'))"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='shots/b5_drop.png')
        for k in range(9):
            legal = await pg.evaluate("__app.L.q.legal")
            if k==0 or k==1: legal = not legal  # わざと2問まちがえる
            await pg.click('#oxO' if legal else '#oxX'); await pg.wait_for_timeout(150)
            if k==0: await pg.screenshot(path='shots/b6_drop_ng.png')
            await sheet_next(pg)
            if await pg.is_visible('#modal.on'): break
        await pg.wait_for_timeout(300); await pg.screenshot(path='shots/b7_drop_end.png')
        await pg.click('#modal [data-v=road]') if await pg.is_visible('#modal [data-v=road]') else None
        # 3) 頭金ドリル
        await pg.evaluate("__app.openNode(__app.ALLN.find(n=>n.fam==='頭金'))"); await pg.wait_for_timeout(500)
        for k in range(10):
            a = await pg.evaluate("__app.T && __app.T.z && __app.T.z.a")
            if not a: break
            if k==3:
                await pg.click('#tsSkip'); await pg.wait_for_timeout(300); await pg.screenshot(path='shots/b8_ts_wrong.png'); await sheet_next(pg); continue
            if '*' in a:
                t={'P':1,'L':2,'N':3,'S':4,'G':5,'B':6,'R':7}[a[0]]
                await pg.evaluate(f"__app.T.picker.tapHand({t})"); await pg.evaluate(f"__app.T.picker.tapSq(Shogi.usiSq('{a[2:]}'))")
            else:
                await pg.evaluate(f"__app.T.picker.tapSq(Shogi.usiSq('{a[:2]}'))"); await pg.evaluate(f"__app.T.picker.tapSq(Shogi.usiSq('{a[2:4]}'))")
                if await pg.is_visible('#promo.on'): await pg.click('#pYes' if a.endswith('+') else '#pNo')
            await pg.wait_for_timeout(900)
        await pg.wait_for_timeout(800); await pg.screenshot(path='shots/b9_ts_end.png')
        print('road2', await pg.evaluate("JSON.stringify(__app.save().road)"))
        if await pg.is_visible('#modal.on'): await pg.click('#modal [data-v=road]')
        # 4) AI対局（練習）
        await pg.evaluate("__app.startMatch({level:3, side:0, practice:true})"); await pg.wait_for_timeout(2300)
        await pg.screenshot(path='shots/c1_match.png')
        for mv in ['7g7f','2g2f','2f2e','6i7h','3i4h','5i6h']:
            await pg.wait_for_function("__app.G && __app.G.pos.side===__app.G.me && !__app.G.picker.lock", timeout=20000)
            ok = await pg.evaluate(f"(()=>{{const G=__app.G;const m=Shogi.legal(G.pos).find(x=>Shogi.moveUsi(x)==='{mv}');if(!m)return false;G.picker.tapSq(m.from);return true}})()")
            if not ok:
                mv = await pg.evaluate("Shogi.moveUsi(Shogi.legal(__app.G.pos).filter(m=>!m.drop)[0])")
                await pg.evaluate(f"__app.G.picker.tapSq(Shogi.usiSq('{mv[:2]}'))")
            await pg.evaluate(f"__app.G.picker.tapSq(Shogi.usiSq('{mv[2:4]}'))")
            if await pg.is_visible('#promo.on'): await pg.click('#pNo')
            await pg.wait_for_timeout(1700)
        await pg.screenshot(path='shots/c2_match_mid.png')
        print('recs', await pg.evaluate("JSON.stringify(__app.G.recs.filter(r=>r.side===__app.G.me).map(r=>[r.ja,r.grade,r.loss]))"))
        await pg.click('#bHint'); await pg.wait_for_timeout(1500); await pg.screenshot(path='shots/c3_hint.png')
        await pg.click('#bResign'); await pg.wait_for_timeout(200); await pg.click('#modal [data-v=yes]'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='shots/c4_end.png')
        await pg.click('#modal [data-v=review]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='shots/c5_review.png', full_page=True)
        await pg.goto(URL+'#home'); await pg.wait_for_timeout(800); await pg.screenshot(path='shots/c6_home2.png')
        print('errors', errs)
        await b.close()
asyncio.run(main())
