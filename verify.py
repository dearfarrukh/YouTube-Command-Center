"""Isolated synthetic browser tests. Serve dist at localhost:5173. No Google requests leave the test."""
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse,parse_qs
import json, re
cid='UC'+'a'*22
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for case in ['logout','denied','wrong','extra','changed','401','403','expiry','money']:
  t=b.new_page()
  t.set_default_timeout(5000)
  calls=[]
  def mock(r):
   req=r.request
   u=urlparse(req.url)
   if u.hostname=='localhost':return r.continue_()
   if u.hostname=='accounts.google.com':
    js="""window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>o.callback({access_token:'synthetic',expires_in:TTL,scope:o.scope+EXTRA})}),revoke:()=>window.revoked=true}}}"""
    return r.fulfill(content_type='application/javascript',body=js.replace('TTL','32' if case=='expiry' else '3600').replace('EXTRA',repr(' invalid' if case=='extra' else '')))
   assert req.headers.get('authorization')=='Bearer synthetic'
   assert all(x not in req.url for x in ['synthetic','privateid',cid])
   calls.append(u.path)
   if case=='denied':return r.fulfill(status=401)
   if 'channels' in u.path:
    assert 'mine=true' in u.query
    return r.fulfill(json={'items':[{'id':cid if case!='changed' or len(calls)==1 else 'UC'+'z'*22,'snippet':{'title':'Other' if case=='wrong' else 'LEVEL 3D'},'statistics':{'viewCount':'54321'},'contentDetails':{'relatedPlaylists':{'uploads':'privateid'}}}]})
   if case in ['401','403']:return r.fulfill(status=int(case))
   if u.path=='/batch':
    body=req.post_data
    assert 'GET /youtube/v3/' in body
    if 'playlistItems' in body:
     second='pageToken=next' in body
     data={'items':[{'contentDetails':{'videoId':'second' if second else 'first'}}]}
     if not second:data['nextPageToken']='next'
    else:
     data={'items':[{'id':'second' if 'second' in body else 'first','snippet':{'channelId':cid,'title':'<img src=x onerror=alert(1)>'},'status':{'privacyStatus':'private','publishAt':'2099-12-01'},'contentDetails':{'duration':'PT3S'}}]}
    return r.fulfill(body='--test\r\n\r\nHTTP/1.1 200 OK\r\n\r\n'+json.dumps(data)+'\r\n--test--')
   q=parse_qs(u.query)
   assert q['ids']==['channel==MINE']
   cols=q['metrics'][0].split(',')
   if 'dimensions' in q:cols.insert(0,'day')
   if 'estimatedRevenue' in cols:assert case=='money'
   return r.fulfill(json={'columnHeaders':[{'name':x} for x in cols],'rows':[['2026-01-01' if x=='day' else 120 for x in cols]]})
  t.route('**/*',mock)
  t.goto('http://localhost:5173')
  t.get_by_text('Connect',exact=True).click()
  assert not calls and '1.25M' not in t.locator('body').inner_text()
  t.get_by_label('Web client ID').fill('263038842093-test.apps.googleusercontent.com')
  if case=='money':t.get_by_role('checkbox').check()
  t.get_by_text('Continue with Google').click()
  if case not in ['wrong','denied','extra']:
   t.get_by_text('Confirm LEVEL 3D',exact=True).wait_for()
   assert len(calls)==1 and '54,321' not in t.locator('body').inner_text()
   t.get_by_text('Confirm LEVEL 3D',exact=True).click()
  if case in ['logout','expiry','money']:
   t.locator('tbody tr').nth(1).wait_for()
   assert t.locator('tbody img').count()==0 and '54,321' in t.locator('body').inner_text()
   assert calls.count('/batch')==4
   if case=='logout':
    for w in [1440,390,320]:
     t.set_viewport_size({'width':w,'height':900})
     assert t.evaluate('document.body.scrollWidth')==w
   if case!='expiry':
    t.get_by_text('Log out',exact=True).click()
    assert t.evaluate('window.revoked')
  t.get_by_role('status').filter(has_text=re.compile('expired|failed|cleared')).wait_for()
  assert '54,321' not in t.locator('body').inner_text() and not t.locator('tbody').count()
  assert t.evaluate('!localStorage.length && !sessionStorage.length')
  if case=='extra':assert not calls
  if case in ['wrong','changed','denied']:assert all('channels' in x for x in calls)
  t.close()
  print(case,'PASS')
 b.close()
