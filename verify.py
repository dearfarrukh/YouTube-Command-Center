"""Isolated synthetic browser tests. Run from a built project directory. No Google requests leave the test."""

from playwright.sync_api import sync_playwright
from urllib.parse import urlparse, parse_qs
import json
from pathlib import Path

cid = "UCuR5LROFE29HDmLEKCZwElw"
# Reserved for future integration. Must fail authentication in Phase 2.1.
data_rank_hub = "UCA1s7xxtDfgaD8nsnwJWGGQ"
errors = {
    "data-rank-hub": "DISCOVERY-MISMATCH",
    "wrong": "DISCOVERY-MISMATCH",
    "denied": "DISCOVERY-401",
    "extra": "GIS-EXTRA",
    "changed": "CONFIRM-MISMATCH",
    "expiry": "SESSION-TIME",
    "money": "Local session cleared",
    "logout": "Local session cleared",
    "missing": "GIS-ANALYTICS",
    "empty": "DISCOVERY-EMPTY",
    "multi": "DISCOVERY-MULTIPLE",
    "badid": "DISCOVERY-ID",
    "declined": "GIS-DENIED",
    "expired": "GIS-LIFETIME",
    "badtoken": "GIS-TOKEN",
    "quota": "DISCOVERY-403-QUOTA",
    "disabled": "DISCOVERY-403-DISABLED",
    "scope": "DISCOVERY-403-SCOPE",
    "revoked": "RECHECK-401",
    "batch": "UPLOADS-403-DENIED",
    "401": "ANALYTICS-401",
    "403": "ANALYTICS-403-DENIED",
    "network": "DISCOVERY-NETWORK",
    "changed-title": "Local session cleared",
}
pre = {
    "data-rank-hub",
    "wrong",
    "denied",
    "extra",
    "empty",
    "multi",
    "badid",
    "declined",
    "expired",
    "badtoken",
    "quota",
    "disabled",
    "scope",
    "missing",
    "network",
}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    context = b.new_context()
    for case in errors:
        t = context.new_page()
        t.set_default_timeout(5000)
        calls = []
        logs = []
        t.on("console", lambda m: logs.append(m.text))
        scopes = [
            "https://www.googleapis.com/auth/" + s
            for s in ["youtube.readonly", "yt-analytics.readonly"]
        ]
        if case == "money":
            scopes.append(
                "https://www.googleapis.com/auth/yt-analytics-monetary.readonly"
            )

        def mock(r):
            req = r.request
            u = urlparse(req.url)
            if u.hostname == "localhost":
                path = (Path("dist") / (u.path.lstrip("/") or "index.html")).resolve()
                assert path.is_relative_to(Path("dist").resolve())
                return r.fulfill(path=path)
            if u.hostname == "accounts.google.com":
                grant = dict(
                    access_token="synthetic",
                    expires_in={"expired": 15, "expiry": 32}.get(case, "3600"),
                    scope="  " + "  ".join(scopes[::-1]) + "  ",
                    token_type="Bearer",
                )
                if case == "declined":
                    grant = {"error": "access_denied", "error_description": "privateid"}
                if case == "missing":
                    grant["scope"] = scopes[0]
                if case == "extra":
                    grant["scope"] += " unexpected"
                if case == "badtoken":
                    grant.pop("access_token")
                js = """window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>{window.client=o.client_id;window.scopes=o.scope;window.include=o.include_granted_scopes;o.callback(GRANT)}}),revoke:()=>window.revoked=true}}}"""
                return r.fulfill(
                    content_type="application/javascript",
                    body=js.replace("GRANT", json.dumps(grant)),
                )
            assert req.headers.get("authorization") == "Bearer synthetic"
            assert all(x not in req.url for x in ["synthetic", "privateid", cid, data_rank_hub])
            if u.hostname=="youtubereporting.googleapis.com":
                assert req.method=="GET" and u.path=="/v1/jobs"
                return r.fulfill(json={})
            calls.append(u.path)
            if case == "denied":
                return r.fulfill(status=401)
            if "channels" in u.path:
                params = parse_qs(u.query)
                parts = params["part"][0].split(",")
                assert (
                    params["mine"] == ["true"] and "id" in parts and "snippet" in parts
                )
                phase = calls.count(u.path)
                assert ("statistics" in parts) == (phase == 3)
                if case == "network":
                    return r.abort()
                if case == "revoked" and phase > 3:
                    return r.fulfill(status=401)
                if case in ["quota", "disabled", "scope"]:
                    reason = {
                        "quota": "quotaExceeded",
                        "disabled": "accessNotConfigured",
                        "scope": "insufficientPermissions",
                    }[case]
                    return r.fulfill(
                        status=403,
                        json={
                            "error": {
                                "errors": [{"reason": reason}],
                                "message": "privateid",
                            }
                        },
                    )
                item = {
                    "id": cid,
                    "snippet": {
                        "title": " Level 3d  "
                        if case == "changed-title"
                        else "LEVEL 3D"
                    },
                }
                if case == "data-rank-hub":
                    item["id"] = data_rank_hub
                if case == "wrong" or (phase > 1 and case == "changed"):
                    item["id"] = "UC" + "z" * 22
                if case == "badid":
                    item.pop("id")
                if "statistics" in parts:
                    item.update(
                        statistics={"viewCount": "54321"},
                        contentDetails={"relatedPlaylists": {"uploads": "privateid"}},
                    )
                return r.fulfill(
                    json={
                        "items": []
                        if case == "empty"
                        else [item, item]
                        if case == "multi"
                        else [item]
                    }
                )
            if u.path == "/batch":
                body = req.post_data
                assert "GET /youtube/v3/" in body
                if case == "batch":
                    return r.fulfill(
                        body="--test\r\nHTTP/1.1 403 Forbidden\r\n\r\n{}\r\n--test--"
                    )
                if "playlistItems" in body:
                    second = "pageToken=next" in body
                    data = {
                        "items": [
                            {
                                "contentDetails": {
                                    "videoId": "second" if second else "first"
                                }
                            }
                        ]
                    }
                    if not second:
                        data["nextPageToken"] = "next"
                else:
                    data = {
                        "items": [
                            {
                                "id": "second" if "second" in body else "first",
                                "snippet": {
                                    "channelId": cid,
                                    "title": "<img src=x onerror=alert(1)>",
                                },
                                "status": {
                                    "privacyStatus": "private",
                                    "publishAt": "2099-12-01",
                                },
                                "contentDetails": {"duration": "PT3S"},
                            }
                        ]
                    }
                return r.fulfill(
                    body="--test\r\n\r\nHTTP/1.1 200 OK\r\n\r\n"
                    + json.dumps(data)
                    + "\r\n--test--"
                )
            if case in ["401", "403"]:
                return r.fulfill(status=int(case))
            q = parse_qs(u.query)
            assert q["ids"] == ["channel==MINE"]
            cols = q["metrics"][0].split(",")
            if "dimensions" in q:
                cols.insert(0, "day")
            if "estimatedRevenue" in cols:
                assert case == "money"
            return r.fulfill(
                json={
                    "columnHeaders": [{"name": x} for x in cols],
                    "rows": [["2026-01-01" if x == "day" else 120 for x in cols]],
                }
            )

        t.route("**/*", mock)
        t.goto("http://localhost:5173")
        t.get_by_text("Connect", exact=True).click()
        assert not calls and "1.25M" not in t.locator("body").inner_text()
        assert not t.get_by_label("Web client ID").count()
        if case == "money":
            t.get_by_role("checkbox").check()
        t.get_by_text("Continue with Google").click()
        assert (
            t.evaluate("window.client").endswith(".apps.googleusercontent.com") and t.evaluate("window.scopes").split() == scopes
            and t.evaluate("window.include") is False
        )
        if case not in pre:
            t.get_by_text("Confirm LEVEL 3D", exact=True).wait_for()
            assert len(calls) == 1 and "54,321" not in t.locator("body").inner_text()
            t.get_by_text("Confirm LEVEL 3D", exact=True).click()
        if case in ["logout", "expiry", "money", "changed-title", "revoked"]:
            t.get_by_text("54,321",exact=True).first.wait_for()
            assert "onerror" not in t.locator("body").inner_text()
            t.locator("nav").get_by_role("button",name="All Videos").click()
            assert t.get_by_label("Visibility").input_value()=="Published"
            t.get_by_label("Visibility").select_option("All")
            t.locator("tbody tr").nth(1).wait_for()
            assert (
                t.locator("tbody img").count() == 0
                and "onerror" in t.locator("body").inner_text()
            )
            assert calls.count("/batch") == 4
            if case == "logout":
                for w in [1440, 390, 320]:
                    t.set_viewport_size({"width": w, "height": 900})
                    assert t.evaluate("document.body.scrollWidth") == w
            if case == "revoked":
                t.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
            elif case != "expiry":
                t.get_by_text("Disconnect", exact=True).click()
                assert t.evaluate("window.revoked")
        t.get_by_role("status").filter(has_text=errors[case]).wait_for()
        assert (
            "54,321" not in t.locator("body").inner_text()
            and not t.locator("tbody").count()
        )
        assert t.evaluate("!localStorage.length && !sessionStorage.length")
        if errors[case].startswith("GIS-"):
            assert not calls
        for marker in ["synthetic", "privateid", cid, data_rank_hub]:
            assert marker not in t.locator("body").inner_text() + " ".join(logs)
        if case in pre or case == "changed":
            assert all("channels" in x for x in calls)
        t.close()
        print(case, "PASS")
    b.close()
