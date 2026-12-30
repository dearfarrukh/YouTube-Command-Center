"""Render Phase 6 with synthetic fixtures and intercept every request."""
from pathlib import Path
from datetime import timedelta
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
import verify_reports as fixture
import sys
out=Path(sys.argv[1])
out.mkdir(exist_ok=True)
base=fixture.report
def sample(url):
    result=base(url)
    q=parse_qs(urlparse(url).query)
    dims=q.get("dimensions",[""])[0]
    fields=[c["name"] for c in result["columnHeaders"]]
    kinds={"deviceType":["MOBILE","TV","DESKTOP","TABLET"],"insightTrafficSourceType":["YT_SEARCH","RELATED_VIDEO","SHORTS","EXT_URL","END_SCREEN"],"gender":["female","male","user_specified"]}
    if dims in kinds:
        result["rows"]=[[key]+[[5400,2700,1300,600,240][i] for k in fields[1:]] for i,key in enumerate(kinds[dims])]
    if dims=="day":
        data=[12,19,14,27,26,38,33,44,35,41,51,31,25,37,34,40,51,48,56,59,49,55,65,69,65,75,63,84]
        result["rows"]=[[str(fixture.today-timedelta(days=28-i)) if k=="day" else data[(i+j*5)%28] for j,k in enumerate(fields)] for i in range(28)]
    if not dims:
        prior=q["startDate"][0]<fixture.start
        values=dict(views=9300 if prior else 10240,estimatedMinutesWatched=35000 if prior else 31400,subscribersGained=65 if prior else 98,estimatedRevenue=36 if prior else 42)
        result["rows"]=[[values.get(k,v) for k,v in zip(fields,result["rows"][0])]]
    return result
fixture.report=sample
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(viewport={"width":1440,"height":960},timezone_id="Asia/Tokyo")
    errors=[];downloads=[]
    t.on("pageerror",lambda e:errors.append(str(e)))
    t.on("download",lambda d:downloads.append(d.suggested_filename))
    t.route("**/*",fixture.mock)
    t.set_default_timeout(15000)
    t.goto("http://localhost:5173")
    def click(name):
        t.get_by_role("button",name=name,exact=True).first.click()
    click("Connect")
    t.get_by_role("checkbox").check()
    click("Continue with Google")
    click("Confirm LEVEL 3D")
    t.locator(".wheel svg").nth(1).wait_for()
    t.locator(".trendline").nth(3).wait_for()
    assert "America/New_York" in t.locator(".headline").inner_text()
    def check(width,height,tag):
        t.set_viewport_size(dict(width=width,height=height))
        t.wait_for_timeout(300)
        assert t.evaluate("document.body.scrollWidth===innerWidth")
        for svg in t.locator(".wheel svg").all():
            rect=svg.bounding_box()
            assert 180<=rect["width"]<=220 and abs(rect["width"]-rect["height"])<1,rect
            assert svg.evaluate("""el=>{const a=el.getBoundingClientRect(),b=el.nextElementSibling.getBoundingClientRect();return Math.abs((a.left+a.right)-(b.left+b.right))<2&&Math.abs((a.top+a.bottom)-(b.top+b.bottom))<2}""")
        print(tag,rect["width"],rect["height"])
        t.locator(".distribution").first.evaluate("e=>e.parentElement.parentElement.scrollIntoView({block:'start'})")
        t.wait_for_timeout(300)
        t.screenshot(path=out/(tag+".png"))
    check(1440,960,"desktop")
    check(390,844,"iphone")
    t.set_viewport_size(dict(width=1440,height=960))
    t.locator(".cards").evaluate("e=>e.previousElementSibling.previousElementSibling.scrollIntoView()")
    t.wait_for_timeout(300)
    t.screenshot(path=out/"trends.png")
    assert t.locator(".cards .negative").count() and t.locator(".cards .positive").count()
    assert t.locator(".trendline").first.bounding_box()["height"]>=54
    click("Settings")
    click("Renew access")
    t.get_by_text("Access renewed",exact=False).wait_for()
    click("Dark")
    click("Audience")
    click("Devices")
    t.locator(".distribution").first.wait_for()
    t.locator(".distribution").first.evaluate("e=>e.parentElement.scrollIntoView()")
    t.wait_for_timeout(300)
    t.screenshot(path=out/"devices-dark.png")
    click("Reports")
    t.get_by_text("1 daily files loaded",exact=False).wait_for()
    click("Check for new files")
    t.get_by_text("1 daily files loaded",exact=False).wait_for()
    t.evaluate("""()=>{window.originalWorker=Worker;window.Worker=class extends Worker {postMessage(...args){setTimeout(()=>super.postMessage(...args),1000)}}}""")
    action=t.get_by_role("button",name="Video Master List",exact=True)
    with t.expect_download():
        action.evaluate("el=>{el.click();el.click();el.click()}")
        t.locator("progress").wait_for()
        assert t.locator(".exportActions button:disabled").count()==4
        assert t.locator(".exportActions .primary").inner_text()=="Video Master List"
        t.wait_for_timeout(300)
        t.screenshot(path=out/"export.png")
    action.evaluate("el=>el.click()")
    t.get_by_text("download initiated",exact=False).wait_for()
    assert len(downloads)==1 and t.locator(".exportActions .primary").count()==0
    click("CSV bundle")
    click("Cancel")
    t.get_by_text("Export cancelled.",exact=True).wait_for()
    t.evaluate("()=>{window.Worker=class {constructor(){throw Error()}}}")
    click("Word summary")
    t.get_by_role("button",name="Retry Word summary").wait_for()
    t.evaluate("()=>window.Worker=originalWorker")
    with t.expect_download():
        click("Retry Word summary")
    assert len(downloads)==2 and not errors,errors
    print("Renewal, duplicate lock, cancel, failure and retry PASS")
    b.close()
