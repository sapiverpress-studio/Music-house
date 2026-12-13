"""Browser smoke test; run against the built site or production with Playwright."""
import os, sys
from playwright.sync_api import expect, sync_playwright

site = sys.argv[1].rstrip('/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--no-sandbox'])
    tab = browser.new_page(viewport={'width': 320, 'height': 570}, is_mobile=True, has_touch=True, reduced_motion='reduce')
    routes = tab.request.get(f'{site}/zoo/routes.json').json()
    assert len(routes) == 51
    widths = [320, 393, 667]
    errors = []
    tab.on('pageerror', lambda error: errors.append(str(error)))
    for width in widths:
        tab.set_viewport_size({'width': width, 'height': 375 if width==667 else 700})
        for path in ['/zoo/'] + [r['path'] for r in routes]:
            resp = tab.goto(site + path, wait_until='domcontentloaded')
            assert resp.ok, (width, path)
            tab.evaluate('document.fonts.ready')
            assert tab.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), (width, path)
            expect(tab.locator('main h1')).to_be_visible()
    tab.set_viewport_size({'width': 320, 'height': 570})
    for route in ['p05','p31']:
        tab.goto(f'{site}/zoo/{route}/')
        launch=tab.locator('#launch-piano')
        expect(launch).to_have_attribute('aria-expanded','false')
        assert launch.bounding_box()['y'] < 570, (route,'piano button below first screen')
        launch.tap()
        expect(launch).to_have_attribute('aria-expanded','true')
        piano = tab.frame_locator('#piano-embed iframe')
        keys = piano.locator('.white-key')
        expect(keys).to_have_count(8)
        expect(piano.locator('#keyboardVolume')).to_be_visible() if route=='p05' else expect(piano.locator('#keyboardVolume')).to_be_hidden()
        keys.first.tap(position={'x':8,'y':118})
        if route=='p05':
            slider=piano.locator('#keyboardVolume')
            slider.focus()
            slider.press('Home')
            expect(piano.locator('#keyboardVolumeValue')).to_have_text('55%')
        for width,height,key_count in [(667,375,15),(320,570,8)]:
            tab.set_viewport_size({'width':width,'height':height})
            expect(keys).to_have_count(key_count)
            tab.wait_for_function('''() => {
                const f=document.querySelector('#piano-embed iframe');
                const s=f?.contentDocument?.documentElement;
                return s && s.scrollWidth <= f.clientWidth+1 && s.scrollHeight <= f.clientHeight+2;
            }''')
    tab.goto(f'{site}/keyboard/')
    expect(tab.locator('.keyboard-mode-tabs')).to_be_visible()
    expect(tab.locator('#keyboardVolume')).to_be_visible()
    assert not errors, errors
    print('51 unchanged QR destinations across 320px, 393px and landscape; piano tap, volume and rotation passed.')
