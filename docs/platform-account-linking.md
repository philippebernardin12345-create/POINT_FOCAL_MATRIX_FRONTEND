# Dual-platform account linking

The member area adds a **Mes plateformes et mes liens** section.

## Runtime configuration

Set the public MATRIX backend origin in the Cloudflare Pages frontend environment:

- `VITE_MATRIX_API_URL`: exact MATRIX backend origin, without a trailing slash or `/api`.

The existing MATRIX Supabase variables remain required:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_POINT_FOCAL_TURNSTILE_SITE_KEY`: public Turnstile site key authorized for the MATRIX frontend hostname.

## Linking flow

1. The member is already authenticated in MATRIX through Supabase Auth.
2. In the new section, the member enters their POINT FOCAL APP email and password.
3. The member completes Cloudflare Turnstile with the `auth` action. The browser sends those credentials and the one-time Turnstile token over HTTPS to the official APP login endpoint, `https://point-focal.onrender.com/api/auth/login`.
4. The short-lived APP JWT is held only in component memory and sent to MATRIX `POST /api/platform-link/verify`.
5. MATRIX validates the APP identity server-to-server through `/api/auth/platform-identity` and compares the sponsor mapping in the database.
6. The browser clears the password field after successful verification. The APP JWT is not written to localStorage or sessionStorage.

## CORS

The Cloudflare Turnstile site key must allow the deployed MATRIX frontend hostname. The deployed POINT FOCAL APP backend must allow the exact deployed MATRIX frontend origin in its `ALLOWED_ORIGINS` environment variable. The MATRIX backend must allow the exact same origin through `FRONTEND_ORIGIN`. Do not use wildcard origins.

## Security and genealogy

- No browser-supplied user UUID or sponsor UUID is trusted.
- The APP password is sent only to the official APP login endpoint over HTTPS; it is not sent to MATRIX.
- The APP access token remains in memory and is not persisted by the frontend.
- The backend and database must enforce sponsor equality.
- No sponsor, root, placement, member code, or genealogy field is edited by this feature.

## Deployment status

This is a draft feature branch. It requires the companion APP and MATRIX backend PRs, correct Render/Cloudflare environment variables, CI success, and end-to-end testing before production use.
