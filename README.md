# YouTube Command Center 2027

Phase 2 test build. The initial dashboard uses fictional fixtures. Choose **Connect** and enter the project's public OAuth web client ID at runtime. Use the approved Google account and compare the returned LEVEL 3D channel ID with YouTube Studio before confirming. Revenue access is optional.

The app uses Google Identity Services and read-only YouTube scopes. Tokens and channel results stay in memory. The Google test user list and authenticated API access control access to private results. No private data belongs in this repository.

## Build and check

With Node 24, run `npm ci` and `npm run build -- --mode pages`. Publish only the contents of dist and an empty .nojekyll file on gh-pages. The site uses relative asset paths. Keep the default Pages origin and repository path unchanged.

For local testing, run `python3 preview.py` after building. Run `python3 verify.py` with Python Playwright and Chromium installed for synthetic session and inventory tests. These checks do not establish a live connection.

The optional VITE_PREVIEW_HOST setting is for private development builds only. Leave it unset for Pages. Never supply a client secret.

## Phase 2.1 authorization checks

The approved public LEVEL 3D channel ID is pinned in youtube.ts. Titles and handles are informational. A successful Google Identity callback alone does not authenticate a channel. The browser checks for the expected grant type, token lifetime and exact requested scopes, then sends the bearer token only in an authorization header for Google API calls. YouTube validates the token and returns the signed-in profile through channels.list with mine=true and part=id,snippet. Only one matching channel is accepted. After the owner confirms, the app rechecks identity before loading statistics. Visible sessions also recheck periodically and on return.

The old error combined expiry, authorization failures and identity validation. A past session cannot be diagnosed from that text alone. Phase 2.1 displays a fixed diagnostic code instead. Share only the code, never a callback URL, token, raw response, HAR file or private report.

| Code prefix | What was being checked |
| --- | --- |
| GIS | Google consent, callback, lifetime and read-only scopes |
| DISCOVERY | Initial authorized YouTube channel |
| CONFIRM / SNAPSHOT | Rechecked identity or requested the channel snapshot |
| RECHECK | Periodic or visibility-triggered authorization check |
| UPLOADS / VIDEOS | Inventory reads |
| ANALYTICS | Read-only Analytics report |
| SESSION-TIME | Local session reached the 30-second safety margin |

MISMATCH means the ID differs from the pinned channel. EMPTY indicates no channel was returned. A 401 indicates token rejection. A 403 may indicate insufficient permissions, an API configuration issue, a quota limit or another refusal. Unrecognized server error messages are never echoed.
