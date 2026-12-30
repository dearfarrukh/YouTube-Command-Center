"""Isolated dual-account acceptance scenarios. All requests intercepted."""
import csv, io, json, re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from zoneinfo import ZoneInfo
import openpyxl, docx
from playwright.sync_api import sync_playwright

ids = {"L":"UCuR5LROFE29HDmLEKCZwElw", "D":"UCA1s7xxtDfgaD8nsnwJWGGQ"}
names = {"L":"LEVEL 3D","D":"Data Rank Hub"}
types = ["channel_reach_basic_a1","channel_subtitles_a3","channel_end_screens_a2"]
jobs = {"L":types.copy(),"D":[]}
pages = {"L":[],"D":[]}
now=datetime.now(timezone.utc)
end=str(now.astimezone(ZoneInfo("America/Los_Angeles")).date()-timedelta(days=1))
log=[]
def inventory(key, index):
    schedule=index>=101
    status={"privacyStatus":"private" if schedule else "public","uploadStatus":"processed"}
    if schedule:
        status["publishAt"]=(now+timedelta(days=index-100)).isoformat()
    return {"id":key+str(index),"snippet":{"title":key+"-video-"+str(index),"description":"Text "+key,"tags":[key+"-tag"],"channelId":ids[key],"publishedAt":"2024-02-01T12:00:00Z"},"statistics":{"viewCount":"750"},"status":status,"contentDetails":{"duration":"PT3M"}}
def report(key,query):
    assert query["ids"]==["channel==MINE"]
    dims=query.get("dimensions",[""])[0].split(",") if "dimensions" in query else []
    fields=dims+query["metrics"][0].split(",")
    if dims==["day"] and key=="D" and query["startDate"][0].startswith("2020-01-01"):
        start=int(query["startIndex"][0])-1
        assert query["maxResults"]==["200"]
        return {"columnHeaders":[{"name":f} for f in fields],"rows":[[str(datetime(2020,1,1).date()+timedelta(days=i)) if f=="day" else 1 for f in fields] for i in range(start,min(453,start+200))]}
    count=101 if key=="D" else 1
    vals={"views":699 if key=="D" else 555,"day":end,"estimatedMinutesWatched":240,"subscribersGained":8,"subscribersLost":3,"deviceType":"TV","insightTrafficSourceType":"YT_SEARCH","audienceWatchRatio":.7,"elapsedVideoTimeRatio":.5}
    return {"columnHeaders":[{"name":f} for f in fields],"rows":[[key+str(i) if f=="video" else vals.get(f,2) for f in fields] for i in range(count if dims==["video"] else 1)]}
def respond(r):
    req=r.request
    u=urlparse(req.url)
    if u.hostname=="localhost":
        path=(Path("dist")/(u.path.lstrip("/") or "index.html")).resolve()
        assert path.is_relative_to(Path("dist").resolve())
        return r.fulfill(path=path)
    if u.hostname=="accounts.google.com":
        return r.fulfill(content_type="application/javascript",body="""window.count=0;window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>{window.count++;o.callback({access_token:'synthetic-'+window.pick,scope:o.scope,expires_in:3600})}})}}}""")
    if u.hostname=="yt3.ggpht.com":
        assert "authorization" not in req.headers
        return r.fulfill(content_type="image/svg+xml",body='<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"></svg>')
    key=req.headers["authorization"].split("-")[-1]
    assert key in ids and "synthetic" not in req.url
    if "channels" in u.path:
        assert "mine=true" in u.query
        return r.fulfill(json={"items":[{"id":ids[key],"snippet":{"title":names[key],"publishedAt":"2020-01-01T12:00:00Z","thumbnails":{"default":{"url":"https://yt3.ggpht.com/"+key}}},"statistics":{"viewCount":"321654" if key=="D" else "789456","subscriberCount":"101"},"contentDetails":{"relatedPlaylists":{"uploads":"test"+key}}}]})
    if u.hostname=="youtubereporting.googleapis.com":
        if req.method=="POST":
            name=json.loads(req.post_data)["reportTypeId"]
            assert key=="D" and name in types and name not in jobs[key] and u.path=="/v1/jobs"
            jobs[key].append(name)
            return r.fulfill(json={"id":"mock"})
        assert req.method=="GET"
        if "/reports" in u.path:
            assert "/jobs/"+key in u.path
        return r.fulfill(json={"jobs":[{"id":key+str(i),"reportTypeId":v} for i,v in enumerate(jobs[key])],"reportTypes":[{"id":v} for v in types],"reports":[]})
    if u.path=="/batch":
        q=parse_qs(urlparse(re.search(r"GET (\S+) HTTP",req.post_data).group(1)).query)
        if "playlistItems" in req.post_data:
            assert q["playlistId"]==["test"+key] and q["maxResults"]==["50"]
            n=int(q.get("pageToken",["0"])[0])
            pages[key].append(n)
            size=126 if key=="D" else 1
            data={"items":[{"contentDetails":{"videoId":key+str(i)}} for i in range(n,min(size,n+50))]}
            if n+50<size:
                data["nextPageToken"]=str(n+50)
        elif "videos?" in req.post_data:
            batch=q["id"][0].split(",")
            assert len(batch)<=50 and all(x.startswith(key) for x in batch)
            data={"items":[inventory(key,int(x[1:])) for x in batch]}
        else:
            assert "video=="+key in q["filters"][0]
            data=report(key,q)
        return r.fulfill(body="--test\r\nHTTP/1.1 200 OK\r\n\r\n"+json.dumps(data)+"\r\n--test--")
    assert req.method=="GET" and u.hostname=="youtubeanalytics.googleapis.com"
    return r.fulfill(json=report(key,parse_qs(u.query)))

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    t=b.new_page(viewport={"width":1440,"height":900})
    t.route("**/*",respond)
    t.on("pageerror",lambda e:log.append(str(e)))
    t.set_default_timeout(15000)
    t.goto("http://localhost:5173")
    def click(text):
        t.get_by_role("button",name=text,exact=True).first.click()
    def seen(text):
        t.get_by_text(text,exact=True).first.wait_for()
    def auth(key):
        t.evaluate("key=>window.pick=key",key)
        click("Continue with Google")
        click("Confirm "+names[key])
    def fetch(text,prefix):
        with t.expect_download(timeout=90000) as dl:
            click(text)
        assert dl.value.suggested_filename.startswith(prefix)
        return dl.value.path().read_bytes()
    click("Connect")
    auth("L")
    seen("789,456")
    seen("L-video-0")
    click("Reports")
    click("Enable Automatic Reports")
    seen("No missing supported jobs found.")
    click("Data Rank Hub")
    click("Continue with Google")
    t.get_by_text("DISCOVERY-MISMATCH",exact=False).wait_for()
    auth("D")
    seen("321,654")
    seen("D-video-0")
    assert "L-video-" not in t.content() and "789,456" not in t.content()
    assert pages["D"]==[0,50,100]
    assert t.locator(".switcher img").count()==2
    t.locator("summary").filter(has_text="Keep snapshots").click()
    t.locator("input[type=file]").set_input_files({"name":"wrong.json","mimeType":"application/json","buffer":json.dumps({"channel":ids["L"],"history":[]}).encode()})
    seen("Invalid snapshot file")
    click("Publishing Calendar")
    click("Next 90 days")
    t.get_by_text("America/New_York",exact=False).wait_for()
    assert t.locator(".agenda .Scheduled").count()==25
    seen("D-video-125")
    t.set_viewport_size({"width":390,"height":844})
    assert t.evaluate("document.body.scrollWidth===innerWidth")
    click("Menu")
    click("LEVEL 3D")
    seen("789,456")
    assert "D-video-" not in t.content()
    t.set_viewport_size({"width":1440,"height":900})
    click("Reports")
    data=fetch("Video Master List","LEVEL_3D_Video_Master_List_")
    assert b"L-video-0" in data and b"D-video-" not in data
    click("Data Rank Hub")
    seen("321,654")
    assert t.evaluate("window.count")==3
    assert pages=={"L":[0],"D":[0,50,100]}
    print("Independent authorization, mismatch, cache, pagination, mobile switching and New York schedule PASS")
    click("Reports")
    click("Enable Automatic Reports")
    seen("Confirm recurring reports for Data Rank Hub")
    assert not jobs["D"]
    click("Confirm creation as owner")
    t.get_by_text("3 jobs created",exact=False).wait_for()
    assert jobs["L"]==types and sorted(jobs["D"])==sorted(types)
    click("Enable Automatic Reports")
    seen("No missing supported jobs found.")
    csvdata=f"date,channel_id,video_id,video_thumbnail_impressions,video_thumbnail_impressions_ctr\n{end},{ids['L']},L0,100,8"
    t.locator("input[type=file]").first.set_input_files({"name":"wrong.csv","mimeType":"text/csv","buffer":csvdata.encode()})
    t.get_by_text("Read failed.",exact=False).wait_for()
    manual=f"channel_id,start,end,metric,value,unit\n{ids['L']},{str(datetime.fromisoformat(end).date()-timedelta(days=27))},{end},Unique viewers,12345,people"
    t.locator("input[type=file]").nth(1).set_input_files({"name":"wrong.csv","mimeType":"text/csv","buffer":manual.encode()})
    t.get_by_text("Read failed.",exact=False).wait_for()
    t.get_by_label("Date range").select_option("life")
    data=fetch("Video Master List","DRH_Video_Master_List_")
    rows=list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))
    assert len(rows)==126 and {v["video"] for v in rows}=={"D"+str(i) for i in range(126)}
    assert all(r["channelId"]==ids["D"] and r["channel"]==names["D"] for r in rows)
    assert rows[0]["watchHours"]=="4" and rows[0]["subscribersGained"]=="8" and rows[0]["tags"]=="D-tag"
    assert rows[0]["impressions"]==rows[0]["ctrPercent"]==""
    assert rows[-1]["scheduledAt"] and rows[-1]["status"]=="Scheduled"
    prefix="DRH_Complete_Channel_Analytics_"
    data=fetch("Excel workbook",prefix)
    wb=openpyxl.load_workbook(io.BytesIO(data),read_only=True)
    for sheet,n in [("All Videos",126),("Publishing Schedule",25),("Audience Retention",101),("Daily Performance",453),("Subscriber Growth",453)]:
        assert sum(1 for _ in wb[sheet].rows)==n+1
    doc=docx.Document(io.BytesIO(fetch("Word summary",prefix)))
    assert "Data Rank Hub" in doc.paragraphs[0].text
    click("Log out")
    assert "D-video-" not in t.content()
    click("LEVEL 3D")
    seen("789,456")
    click("Data Rank Hub")
    seen("Connect Data Rank Hub")
    assert not log and "synthetic-" not in t.evaluate("JSON.stringify(localStorage)")
    t.reload()
    click("Connect")
    seen("Connect Data Rank Hub")
    assert not t.locator(".switcher img").count()
    print("Separate jobs, wrong-channel import, lifetime CSV, workbook, Word, logout and remembered selection PASS")
    b.close()
