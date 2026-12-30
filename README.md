# YouTube Command Center 2027

Phase 6 dual-channel analytics build. The initial dashboard uses fictional fixtures. Choose **Connect** to use the configured public OAuth web client ID. Use the approved Google account and compare the returned channel ID with YouTube Studio before confirming. Revenue access is optional.

The app uses Google Identity Services and read-only YouTube scopes. Tokens and channel results stay in memory. The Google test user list and authenticated API access control access to private results. No private data belongs in this repository.

## Build and check

With Node 24, run `npm ci` and `npm run build -- --mode pages`. Publish only the contents of dist and an empty .nojekyll file on gh-pages. The site uses relative asset paths. Keep the default Pages origin and repository path unchanged.

For local testing, run `python3 preview.py` after building. Run `python3 verify.py` with Python Playwright and Chromium installed for synthetic session and inventory tests. These checks do not establish a live connection.

The optional VITE_PREVIEW_HOST setting is for private development builds only. Leave it unset for Pages. Never supply a client secret.

## Authorization checks

The two approved public channel IDs are pinned in channels.ts and verified independently by youtube.ts. Titles and handles are informational. A successful Google Identity callback alone does not authenticate a channel. The browser checks for the expected grant type, token lifetime and exact requested scopes, then sends the bearer token only in an authorization header for Google API calls. YouTube validates the token and returns the signed-in profile through channels.list with mine=true and part=id,snippet. Only one matching channel is accepted. After the owner confirms, the app rechecks identity before loading statistics. Visible sessions also recheck periodically and on return.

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

## Phase 6 reporting

Use Analytics for daily, weekly, monthly and annual trends. Choose All breakdowns for less common reports. In All Videos, use Check unranked videos before sorting by least viewed. The API limits a ranked video query to 200 entries. The optional inventory check sends individual reads for unranked eligible videos. Click a video title for its history, retention, referrals, audience and age comparison. Retention is queried for one selected video at a time. Times are Pacific calendar dates.

Existing supported files load into session memory after channel confirmation. **Enable Automatic Reports** discovers missing daily reports. Only **Confirm creation as owner** requests new recurring jobs from Google. A Web Lock serializes creation on this origin within one browser profile. The client rechecks available types and jobs, skips existing families and does not retry a creation request. Avoid concurrent activation on different devices. No video writes, job replacements or deletions are supported. Read a compatible reach basic, subtitle or end-screen job for the selected dates, or import complete daily CSV files locally. Use the correct source unit for thumbnail CTR. For overlapping imports, the last file for each report type and day wins. Files must belong to the confirmed channel and fit the 32 MB limit. Incomplete or expired history cannot be reconstructed. Cross-origin download restrictions can require a CSV import. Separate manual Studio imports require the exact template and date range.

Exports are generated in browser memory. Excel and bundled CSV exports contain the 22 core sections plus definitions, additional available breakdowns and coverage notes. The master list includes thumbnail and watch URLs as text. The Word summary is abbreviated. A full channel export can require a retention request per video and additional requests for unranked videos. Large inventories may exceed browser memory, API quota or token lifetime. Reduce scope with individual video exports when necessary. No session, import or download is sent to another service by this app.

After building, run python3 verify.py and python3 verify_reports.py with Playwright, Chromium, openpyxl and python-docx installed. The second suite checks synthetic report combinations, CSV identity checks, CTR weighting, private video filters, export contents and mobile navigation. Both suites use synthetic data and cannot establish real account entitlements or completeness.


## Coverage and privacy

- LEVEL 3D and Data Rank Hub have independent, in-memory sessions. Choose a channel from the live sidebar or sign-in selector. Each channel needs a separate authorization and owner confirmation. The selector shows initials until Google returns the verified channel logo. Switching removes inactive results from the page, cancels an active export and rechecks the returning session before revealing its workspace. Each workspace owns its API client, token timer, report cache, files, Studio imports, snapshots and preferences.
- The last selected channel and non-sensitive settings are the only persistent preferences. Log out clears the selected session. Back to demo closes both sessions. A browser reload requires fresh authorization. Google selects the account. The app does not request email access or use email to establish channel ownership.
- Log out ends the local session. Disconnect additionally requests Google revocation, which can affect other devices. Browser preferences use a channel-specific allowlist for theme, sign-in prompt, date and timezone settings, targets, refresh and download choices. No email, credentials, private reports or access tokens are stored. Automatic persistent sign-in and unattended collection would require additional infrastructure or a different authorization flow. Neither is enabled.
- The YouTube Analytics [time dimensions](https://developers.google.com/youtube/analytics/dimensions) do not provide Studio's hourly real-time report. Latest totals come from Data API counters. The optional 50-hour JSON file holds public video and channel counters. Use only your own files. Imported samples are unverified. A 48-hour estimate needs two snapshots 48 hours apart within ten minutes. Each bar needs adjacent boundary samples. The top three require the same currently public videos at both endpoints. Timing, adjustments, visibility changes and new uploads can produce differences from Studio. No interpolation or background collection occurs.
- Analytics dates use Pacific time. New York and UTC are available for publication times. Relaunch is a view filter only. Use Lifetime for all available dates. A delayed or incomplete period can differ from a snapshot, even for lifetime. A cumulative subscriber curve begins at zero change and excludes unreported days. YPP targets are editable and require manually verified eligible hours. They do not establish eligibility.
- The Google [report schemas](https://developers.google.com/youtube/reporting/v1/reports/channel_reports) used are reach basic, end screens and subtitles. Basic reach avoids overlapping dimension slices. Automatic CTR imports use percentage points based on the metric definition. Confirm units against the first live file. The manual loader can normalize fractional inputs. Aggregate rates require a CTR for every positive impression count. Files can expire or be replaced. Keep owner-controlled exports private, refresh or delete stale data under [YouTube developer policies](https://developers.google.com/youtube/terms/developer-policies), and remove local copies separately. Logout cannot erase files you downloaded.
- Device tests use synthetic channel responses in Chromium. Run `node verify_large.mjs /tmp/synthetic-export.xlsx` with an unused output filename for a local export benchmark. The test supplies 300 generated videos and five years of daily records and makes no YouTube requests. Timings exclude network, account limits and Google processing.
- Geography uses Natural Earth via world-atlas. Small territories may only appear in the ranked list. Suggested videos show titles and thumbnails when matching accessible metadata is available.


## Data Rank Hub activation

Use the same Google Cloud project, web client and registered Pages origin. If the app's external audience is in Testing, add the second Google account to Google Auth Platform → Audience → Test users. Ensure the account has access to the channel in YouTube. No client secret, new API scope or account address belongs in the app. Use the regular browser rather than an embedded sign-in window.

1. Choose Connect, then Data Rank Hub. Choose the intended account and YouTube profile. Verify the channel ID against Studio and confirm. Monetary access is optional.
2. In Publishing Calendar, the default DRH zone is New York. Next 90 days covers today and the next 89 local dates. It lists scheduled uploads only. Month and List also include published videos and show dates without uploads. The calendar has no write controls.
3. In Reports, choose Lifetime for all available history or set a specific reporting window. Each file includes a channel prefix, period and UTC generation date. The video list includes scheduled and unpublished uploads even when the analytics period is shorter. Blank metrics are unavailable. The list includes period views and lifetime counters separately.
4. Enable Automatic Reports reviews the active profile's missing supported jobs. Confirm only when the correct channel name appears. No job is created by signing in, switching or downloading. A separate authorization is needed to access the other channel's jobs.
5. Run `python3 verify_dual.py` after a Pages build. This uses mocked Google responses to exercise account mismatch, session switching, inventory and daily pagination, upcoming dates, import isolation, job approvals and channel-specific exports. It cannot establish real Google account permissions or file availability.

## Phase 6 stabilization

The live session can be renewed from Settings and in the last five minutes before expiration. Renewal requires a Google popup and checks scopes and the signed-in channel again before replacing the in-memory grant. No background credential storage is enabled. Use Safari → Share → Add to Home Screen to install the online app. No service worker caches authenticated responses.

New profiles default to New York display time. Existing saved choices are honored. YouTube Analytics dates remain Pacific and machine-readable timestamps marked UTC remain UTC. Reports → Check for new files reads existing jobs. New daily files supersede earlier matching dates. Verify the source CTR unit against Studio when a real file arrives.

The Retention Coverage worksheet flags skipped and missing videos. A separate watch-ratio query is attempted when the segment response omits that metric. Empty results do not establish zero retention. Export controls show the active format, progress, cancellation and retry. The selected download briefly locks after initiation. Browser download completion remains under the control of the device.

Run `python3 verify_ui.py /tmp/cc-screenshots` on a Pages build for synthetic screenshots, dimensions, duplicate download protection, cancellation and renewal tests. Keep output files outside the repository.
