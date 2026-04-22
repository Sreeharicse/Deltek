# Security Hardening Notes

## Previous hotspots

- `VITE_DELTEK_CLIENT_SECRET` was exposed in client bundle.
- Username/password/access token were persisted in browser `localStorage`.
- Token expiry existed but was not enforced before API usage.

## Implemented replacements

- Moved Deltek secret usage to server-only environment variables:
  - `DELTEK_CLIENT_ID`
  - `DELTEK_CLIENT_SECRET`
- Added backend proxy at `server/index.js`:
  - `POST /api/token`
  - `GET /api/deltek/*`
- Frontend now calls backend routes instead of Deltek endpoints directly.
- Access token now uses `sessionStorage` (`deltek_access_token`) and is not persisted across browser restarts.
- Credentials persistence was reduced:
  - `localStorage` keeps non-sensitive settings (`username`, `database`, `grantType`, `integrated`, `tokenExpiry`)
  - Password is kept only in memory for active session use.
- Added token expiry enforcement in `fetchFullTimesheet`.

## Residual risks

- Username is still persisted for convenience; this is lower-risk but still identifiable information.
- Any XSS can still read session storage during an active tab session.
- Production deployment must keep backend and env secrets server-side only.
