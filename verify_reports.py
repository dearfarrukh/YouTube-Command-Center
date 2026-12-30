"""Offline Phase 4 journeys. Intercept every URL. All data is synthetic."""

from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import json, re, zipfile, csv, io
import openpyxl, docx

cid = "UCuR5LROFE29HDmLEKCZwElw"
today = datetime.now(ZoneInfo("America/Los_Angeles")).date()
end = str(today - timedelta(days=1))
start = str(today - timedelta(days=28))


created=[]
def reach(channel=cid):
    return f"date,channel_id,video_id,video_thumbnail_impressions,video_thumbnail_impressions_ctr\n{end},{channel},first,100,2\n{end},{channel},second,300,6"


def report(url):
    q = parse_qs(urlparse(url).query)
    assert q["ids"] == ["channel==MINE"]
    dims = q.get("dimensions", [""])[0].split(",") if q.get("dimensions") else []
    keys = dims + q["metrics"][0].split(",")
    v = {
        "country": "US",
        "ageGroup": "age25-34",
        "gender": "female",
        "insightTrafficSourceDetail": "synthetic term",
        "day": end,
        "estimatedMinutesWatched": 360,
        "subscribersGained": 12,
        "subscribersLost": 3,
        "views": 121,
        "averageViewPercentage": 65,
        "video": "first",
        "elapsedVideoTimeRatio": 0.5,
        "audienceWatchRatio": 0.75,
        "deviceType": "MOBILE",
        "viewerPercentage": 53.4,
    }
    if "insightTrafficSourceDetail" in dims:
        assert q["maxResults"] == ["25"] and q["sort"] == ["-views"]
    if "elapsedVideoTimeRatio" in dims:
        assert "video==" in q["filters"][0]
    if "video" in dims:
        assert q["maxResults"] == ["200"]
    return {
        "columnHeaders": [{"name": k} for k in keys],
        "rows": [[v.get(k, 7) for k in keys]],
    }


def mock(r):
    req = r.request
    u = urlparse(req.url)
    if u.hostname == "localhost":
        path = (Path("dist") / (u.path.lstrip("/") or "index.html")).resolve()
        assert path.is_relative_to(Path("dist").resolve())
        return r.fulfill(path=path)
    if u.hostname == "accounts.google.com":
        return r.fulfill(
            content_type="application/javascript",
            body="""window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>o.callback({access_token:'synthetic',expires_in:3600,scope:o.scope})}),revoke:()=>{}}}}""",
        )
    if u.hostname=="i.ytimg.com":
        assert "authorization" not in req.headers and "referer" not in req.headers
        return r.fulfill(content_type="image/svg+xml",body='<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#403384"/></svg>')
    assert req.headers.get("authorization") == "Bearer synthetic"
    assert "synthetic" not in req.url and "first" not in req.url
    if u.hostname == "youtubereporting.googleapis.com":
        if req.method=="POST":
            body=json.loads(req.post_data)
            assert u.path=="/v1/jobs" and body["reportTypeId"]=="channel_subtitles_a3" and not created
            created.append(dict(body,id="added"))
            return r.fulfill(json=created[0])
        assert req.method == "GET"
        if "media" in u.path:
            return r.fulfill(body=reach(), content_type="text/csv")
        return r.fulfill(
            json={
                "reportTypes": [{"id":"channel_subtitles_a3"},{"id":"channel_subtitles_a2"},{"id":"channel_unknown_a1"},{"id": "channel_reach_basic_a1"}],
                "jobs": created+[
                    {
                        "id": "test",
                        "reportTypeId": "channel_reach_basic_a1",
                        "name": "Existing job",
                    }
                ],
                "reports": [
                    {
                        "id": "testfile",
                        "startTime": end + "T08:00:00Z",
                        "downloadUrl": "https://youtubereporting.googleapis.com/v1/media/test",
                    }
                ],
            }
        )
    if "channels" in u.path:
        return r.fulfill(
            json={
                "items": [
                    {
                        "id": cid,
                        "snippet": {
                            "title": "LEVEL 3D",
                            "publishedAt": "2020-01-01T12:00:00Z",
                        },
                        "statistics": {"viewCount": "43210", "subscriberCount": "321"},
                        "contentDetails": {"relatedPlaylists": {"uploads": "test"}},
                    }
                ]
            }
        )
    if u.path == "/batch":
        payload = req.post_data
        if u.hostname == "youtubeanalytics.googleapis.com":
            inner = re.search(r"GET (\S+) HTTP", payload).group(1)
            result = report(inner)
        elif "playlistItems" in payload:
            result = {
                "items": [
                    {"contentDetails": {"videoId": id}} for id in ["first", "second"]
                ]
            }
        else:
            result = {
                "items": [
                    {
                        "id": id,
                        "snippet": {
                            "channelId": cid,
                            "title": "=SUM(A1)" if id == "second" else "Space science",
                            "publishedAt": "2022-01-01T12:00:00Z",
                            "description": "<b>text</b>", "thumbnails":{"medium":{"url":"https://i.ytimg.com/vi/test/mqdefault.jpg"}},
                        },
                        "status": {
                            "privacyStatus": "public",
                            "uploadStatus": "processed",
                        },
                        "statistics": {"viewCount": "1234"},
                        "contentDetails": {"duration": "PT3M"},
                    }
                    for id in ["first", "second"]
                ]
            }
        return r.fulfill(
            body="--test\r\nHTTP/1.1 200 OK\r\n\r\n"
            + json.dumps(result)
            + "\r\n--test--"
        )
    assert req.method == "GET"
    return r.fulfill(json=report(req.url))


if __name__=="__main__":
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    t = b.new_page()
    issues = []
    t.on("pageerror", lambda err: issues.append(str(err)))
    t.route("**/*", mock)
    t.set_default_timeout(15000)
    t.goto("http://localhost:5173")

    def click(s):
        t.get_by_role("button",name=s,exact=True).first.click()

    def nav(s):
        t.locator("nav").get_by_role("button", name=s, exact=True).click()

    def seen(s):
        t.get_by_text(s, exact=True).first.wait_for()

    click("Connect")
    assert not t.get_by_label("Web client ID").count()
    t.get_by_role("checkbox").check()
    click("Continue with Google")
    click("Confirm LEVEL 3D")
    seen("Space science")
    t.locator(".cards strong").filter(has_text="121").wait_for()
    assert [x.strip() for x in t.locator(".cards strong").all_text_contents()] == [
        "121",
        "6",
        "9",
        "7",
    ]
    assert t.locator(".release img").count()==2
    t.set_viewport_size({"width":1440,"height":950})
    t.wait_for_timeout(350)
    t.screenshot(path="/tmp/live4.png")
    t.set_viewport_size({"width":390,"height":844})
    t.screenshot(path="/tmp/mobile4.png")
    t.set_viewport_size({"width":1440,"height":950})
    t.locator("summary").filter(has_text="Keep snapshots").click()
    import time
    history={"channel":cid,"history":[{"at":int(time.time()*1000)-48*3600000,"views":41200,"items":{"first":1000}}]}
    t.locator('input[type=file]').set_input_files({"name":"data.json","mimeType":"application/json","buffer":json.dumps(history).encode()})
    seen("2,010")
    t.get_by_label("Date range").select_option("7")
    t.get_by_label("Interval").select_option("Monthly")
    t.get_by_label("Date range").select_option("28")
    nav("Audience")
    t.locator(".atlas").wait_for()
    t.locator(".leaders").get_by_text("🇺🇸 United States",exact=False).first.wait_for()
    click("Demographics")
    seen("age25-34")
    click("Devices")
    seen("Mobile")
    nav("Traffic Sources")
    click("Search terms")
    seen("synthetic term")
    nav("Video Retention")
    t.get_by_text("Watch (%) 75",exact=False).first.wait_for()
    t.get_by_label("Compare with").select_option("second")
    t.get_by_label("Comparison position").wait_for()
    nav("All Videos")
    click("Space science")
    click("Retention")
    t.get_by_text("Watch (%) 75",exact=False).first.wait_for()

    def fetch(label):
        with t.expect_download(timeout=60000) as dl:
            click(label)
        return dl.value.path().read_bytes()

    def book(raw):
        return openpyxl.load_workbook(io.BytesIO(raw))

    def rows(wb, name):
        it = iter(wb[name].values)
        cols = next(it)
        return [dict(zip(cols, x)) for x in it]

    assert len(rows(book(fetch("Excel workbook")), "All Videos")) == 1
    print("Dashboard, intervals, reports and video export PASS")
    nav("Reports")
    assert not created
    t.get_by_text("1 daily files loaded",exact=False).wait_for()
    click("Enable Automatic Reports")
    seen("channel_subtitles_a3")
    assert not created
    click("Confirm creation as owner")
    t.get_by_text("1 jobs created",exact=False).wait_for()
    click("Enable Automatic Reports")
    seen("No missing supported jobs found.")
    assert len(created)==1
    click("Discover reports and jobs")
    t.get_by_label("Reporting job").select_option("test")
    click("Read selected period")
    t.get_by_text("1 days read", exact=False).wait_for()
    files = t.locator("input[type=file]")

    def upload(i, data):
        files.nth(i).set_input_files(
            {"name": "demo.csv", "mimeType": "text/csv", "buffer": data.encode()}
        )

    upload(0, reach("other"))
    t.get_by_text("Read failed.", exact=False).wait_for()
    upload(0, reach())
    t.get_by_text("1 daily files imported.", exact=False).wait_for()
    upload(
        1,
        f"channel_id,start,end,metric,value,unit\n{cid},{start},{end},Unique viewers,101,people",
    )
    seen("Unique viewers")
    workbook = book(fetch("Excel workbook"))
    assert len(workbook.sheetnames) >= 22
    summary = rows(workbook, "Channel Summary")[2]
    assert (
        summary["impressions"] == 400
        and summary["ctrPercent"] == 5
        and summary["netSubscribers"] == 9
        and summary["watchHours"] == 6
    )
    assert rows(workbook, "Manual Studio")[0]["value"] == 101
    assert len(rows(workbook, "Audience Retention")) == 2
    assert rows(workbook, "Demographics")[0]["viewerPercentage"] == 53.4
    assert (
        rows(workbook, "Search Terms")[0]["insightTrafficSourceDetail"]
        == "synthetic term"
    )
    assert all(c.data_type != "f" for sheet in workbook for row in sheet for c in row)
    data = fetch("CSV bundle")
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert z.testzip() == None
        assert "'=SUM(A1)" in z.read("All Videos.csv").decode()
    assert (
        "LEVEL 3D"
        in docx.Document(io.BytesIO(fetch("Word summary"))).paragraphs[0].text
    )
    assert (
        len(
            list(
                csv.DictReader(
                    io.StringIO(fetch("Video Master List").decode("utf-8-sig"))
                )
            )
        )
        == 2
    )
    print("Bulk, manual, weighted CTR and exports PASS", len(workbook.sheetnames))
    for page in [
        "Reports",
        "Audience",
        "Traffic Sources",
        "Video Retention",
        "Subscribers",
        "Monetization",
        "Analytics",
        "Publishing Calendar",
        "All Videos",
        "Dashboard",
    ]:
        nav(page)
        t.set_viewport_size({"width": 390, "height": 900})
        assert t.evaluate("document.body.scrollWidth") == 390, page
        t.set_viewport_size({"width": 1440, "height": 900})
    nav("Publishing Calendar")
    click("Week")
    click("Today")
    click("List")
    click("Month")
    nav("Settings")
    t.get_by_label("Display timezone").select_option("America/New_York")
    click("Dark")
    nav("Publishing Calendar")
    t.get_by_text("America/New_York",exact=False).wait_for()
    nav("Dashboard")
    click("Refresh now ↻")
    t.locator(".release").first.wait_for()
    assert not issues, issues
    click("Log out")
    assert "Space science" not in t.locator("body").inner_text()
    print("Responsive layouts and logout PASS")
    b.close()
