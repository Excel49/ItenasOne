# ITENAS ONE Web

React 18 + Vite frontend, JavaScript, Axios, and Lucide icons. Dashboard and service pages use API Gateway requests; there is no seeded/demo record fallback.

## Local run

```powershell
npm ci
npm run dev
```

Set `VITE_API_BASE_URL` in a local `.env` if Gateway does not use `http://localhost:3000/api/v1`. The API must be running and database migrations applied. `npm run build` builds production assets.

## Available screens and role access

- All accounts: dashboard and profile.
- MHS: complaints, ticket tracking, Lost & Found reports/claims, directory, and notifications.
- DSN: dashboard, profile, and public directory. Additional privileges remain pending policy confirmation.
- PTG: complaint queue and status transitions permitted for the assigned unit/officer, directory, and notifications.
- ADM: complaint/category management, assignment, Lost & Found claim management, directory management, notifications, and user/role management.

Registration creates an MHS account. File inputs accept JPEG/PNG and the backend enforces a 5 MB limit. Access and refresh tokens are held in `sessionStorage`; refresh tokens rotate and the API Gateway checks server-side session revocation. Logout revokes the active session.

## Configuration and Docker

`Dockerfile` builds static assets and serves them through Nginx. Root Docker Compose publishes the web app on `http://localhost:5173`. The Docker build receives `WEB_API_BASE_URL` at build time. Never put credentials into frontend environment values; Vite embeds them in browser assets.
