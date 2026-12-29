# YouTube Command Center 2027

Phase 2 test build. The initial dashboard uses fictional fixtures. Choose **Connect** and enter the project's public OAuth web client ID at runtime. Use the approved Google account and compare the returned LEVEL 3D channel ID with YouTube Studio before confirming. Revenue access is optional.

The app uses Google Identity Services and read-only YouTube scopes. Tokens and channel results stay in memory. The Google test user list and authenticated API access control access to private results. No private data belongs in this repository.

## Build and check

With Node 24, run `npm ci` and `npm run build -- --mode pages`. Publish only the contents of dist and an empty .nojekyll file on gh-pages. The site uses relative asset paths. Keep the default Pages origin and repository path unchanged.

For local testing, run `python3 preview.py` after building. Run `python3 verify.py` with Python Playwright and Chromium installed for synthetic session and inventory tests. These checks do not establish a live connection.

The optional VITE_PREVIEW_HOST setting is for private development builds only. Leave it unset for Pages. Never supply a client secret.
