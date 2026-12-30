# YouTube Command Center 2027

Phase 3 analytics build. The initial dashboard uses fictional fixtures. Choose **Connect** and enter the project's public OAuth web client ID at runtime. Use the approved Google account and compare the returned LEVEL 3D channel ID with YouTube Studio before confirming. Revenue access is optional.

The app uses Google Identity Services and read-only YouTube scopes. Tokens and channel results stay in memory. The Google test user list and authenticated API access control access to private results. No private data belongs in this repository.

## Build and check

With Node 24, run `npm ci` and `npm run build -- --mode pages`. Publish only the contents of dist and an empty .nojekyll file on gh-pages. The site uses relative asset paths. Keep the default Pages origin and repository path unchanged.

For local testing, run `python3 preview.py` after building. Run `python3 verify.py` with Python Playwright and Chromium installed for synthetic session and inventory tests. These checks do not establish a live connection.

The optional VITE_PREVIEW_HOST setting is for private development builds only. Leave it unset for Pages. Never supply a client secret.

## Authorization checks

The approved public LEVEL 3D channel ID is pinned in youtube.ts. Titles and handles are informational. A successful Google Identity callback alone does not authenticate a channel. The browser checks for the expected grant type, token lifetime and exact requested scopes, then sends the bearer token only in an authorization header for Google API calls. YouTube validates the token and returns the signed-in profile through channels.list with mine=true and part=id,snippet. Only one matching channel is accepted. After the owner confirms, the app rechecks identity before loading statistics. Visible sessions also recheck periodically and on return.

The old error combined expiry, authorization failures and identity validation. A past session cannot be diagnosed from that text alone. The app displays a fixed diagnostic code instead. Share only the code, never a callback URL, token, raw response, HAR file or private report.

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

## Phase 3 reporting

Use Analytics for daily, weekly, monthly and annual trends. Choose All breakdowns for less common reports. In All Videos, use Check unranked videos before sorting by least viewed. The API limits a ranked video query to 200 entries. The optional inventory check sends individual reads for unranked eligible videos. Click a video title for its history, retention, referrals, audience and age comparison. Retention is queried for one selected video at a time. Times are Pacific calendar dates.

Reports can discover and read existing channel reporting jobs. The app cannot create, replace or delete jobs. Read a compatible reach basic, subtitle or end-screen job for the selected dates, or import complete daily CSV files locally. Use the correct source unit for thumbnail CTR. For overlapping imports, the last file for each report type and day wins. Files must belong to the confirmed channel and fit the 32 MB limit. Incomplete or expired history cannot be reconstructed. Cross-origin download restrictions can require a CSV import. Separate manual Studio imports require the exact template and date range.

Exports are generated in browser memory. Excel and bundled CSV exports contain the 22 core sections plus definitions, additional available breakdowns and coverage notes. The master list includes thumbnail and watch URLs as text. The Word summary is abbreviated. A full channel export can require a retention request per video and additional requests for unranked videos. Large inventories may exceed browser memory, API quota or token lifetime. Reduce scope with individual video exports when necessary. No session, import or download is sent to another service by this app.

After building, run python3 verify.py and python3 verify_reports.py with Playwright, Chromium, openpyxl and python-docx installed. The second suite checks synthetic report combinations, CSV identity checks, CTR weighting, private video filters, export contents and mobile navigation. Both suites use synthetic data and cannot establish real account entitlements or completeness.
