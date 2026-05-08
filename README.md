# Office Attendance & Desk Occupancy System

Full-stack office attendance and desk occupancy app. Employees sign in with Firebase Phone Auth, check in, wait for admin approval, choose a desk, and check out when they leave. Admins approve or reject attendance, monitor desk usage, export records, and use the built-in assistant for quick answers.

## Features

- Firebase Phone Auth login and employee signup.
- Firestore-backed users, attendance records, and desk occupancy.
- Employee dashboard with status, check-in/check-out, desk selection, history, profile, logout, and theme mode.
- Admin dashboard with approval workflow, live desk map, summary stats, CSV export, and charts.
- Firestore real-time desk updates with `onSnapshot`.
- Light and dark theme toggle.
- In-app Office AI assistant that answers from protected app data, such as occupied seats, free desks, present employees, pending approvals, and personal attendance history.

The assistant is rule-based and privacy-safe. It does not call an external AI API or send office data outside the app.

## Tech Stack

- Client: React, Vite, Tailwind CSS, React Router, Axios, Firebase Web SDK, react-hot-toast
- Server: Node.js, Express, Firebase Admin SDK
- Auth: Firebase Authentication Phone provider
- Database: Firestore
- Realtime: Firestore listeners

## Project Structure

```text
client/
  src/
    components/  Shared UI, layout, desk grid, assistant, protected routes
    context/     Auth and theme providers
    hooks/       App hooks
    pages/       Login, employee, desk selection, admin, profile
    utils/       API, auth, Firebase, metrics, assistant, tests

server/
  controllers/   Route handlers
  middleware/    Firebase token and role checks
  routes/        Auth, attendance, desks
  services/      Firebase Admin and Firestore helpers
  utils/         Server utilities
```

## Local Setup

1. Install dependencies from the repository root:

```bash
npm install --prefix client
npm install --prefix server
```

2. Create and configure Firebase:

- Create a Firebase project.
- Enable the Phone provider in Firebase Authentication.
- Create a Firestore database.
- Register a Firebase web app and copy its web config values.
- Create a Firebase Admin service account JSON for the server.
- For local testing without real SMS, add test phone numbers in Firebase Authentication.

3. Create `client/.env`:

```bash
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_API_URL=http://localhost:3001
VITE_API_BASE_URL=http://localhost:3001
```

4. Create `server/.env`:

```bash
FIREBASE_SERVICE_ACCOUNT_PATH=./service-account.json
PORT=3001
```

You can use environment variables instead of a JSON file:

```bash
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
PORT=3001
```

5. Seed Firestore:

```bash
npm run seed --prefix server
```

Seeded users must use phone numbers that Firebase Phone Auth can verify.

## Development

Run the server:

```bash
npm run server:dev
```

Run the client in another terminal:

```bash
npm run client:dev
```

Open the Vite URL shown in the client terminal. The server defaults to `http://localhost:3001`.

## Testing

Run server tests:

```bash
npm test --prefix server
```

Run client utility tests:

```bash
node --test client/src/utils/*.test.js
```

Build the client:

```bash
npm run build
```

## Production

Update `client/.env.production`:

```bash
VITE_API_URL=https://your-api.com
```

Build the React app:

```bash
npm run build
```

Start Express in production so it serves `client/dist`:

```bash
NODE_ENV=production npm start
```

PowerShell:

```powershell
$env:NODE_ENV='production'; npm start
```

Docker:

```bash
docker build -f server/Dockerfile -t office-occupancy .
docker run -p 3001:3001 --env-file server/.env office-occupancy
```

Service account JSON files are intentionally ignored by git and Docker. For deployment, provide Firebase Admin credentials through environment variables or mount a service account JSON file and set `FIREBASE_SERVICE_ACCOUNT_PATH`.

## Render Deployment

Use these service settings on Render:

```text
Language: Node
Branch: main
Root Directory: leave empty
Build Command: npm run render-build
Start Command: npm start
```

`render-build` intentionally installs client devDependencies because Tailwind, PostCSS, and Vite are build-time tools. If `NODE_ENV=production` is set on Render, a plain `npm install --prefix client` can skip those packages and fail with `Cannot find module 'tailwindcss'`.

Set Firebase credentials in Render Environment Variables, not in git. The most reliable hosted option is a base64-encoded service account JSON:

```text
NODE_ENV=production
FIREBASE_SERVICE_ACCOUNT_JSON_BASE64=
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_API_URL=https://your-render-service.onrender.com
```

PowerShell command to create the base64 value from your local JSON file:

```powershell
[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((Get-Content -Raw .\server\service-account.json)))
```

Do not set `FIREBASE_SERVICE_ACCOUNT_PATH` on Render unless you have mounted a JSON file there. If you use `FIREBASE_SERVICE_ACCOUNT_JSON_BASE64`, you do not need `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, or `FIREBASE_PRIVATE_KEY`.

## API Reference

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | No | Server health check |
| POST | `/api/auth/signup` | Firebase ID token in body | Create an employee profile after Firebase phone verification |
| POST | `/api/auth/login` | Firebase ID token in body | Validate mobile and employee ID against Firestore |
| POST | `/api/auth/logout` | No | Logout acknowledgement |
| GET | `/api/auth/me` | Bearer Firebase ID token | Return current Firestore-backed user profile |
| POST | `/api/attendance/checkin` | Bearer token | Create a pending attendance record |
| POST | `/api/attendance/checkout` | Bearer token | Check out and release the assigned desk |
| GET | `/api/attendance/my-status` | Bearer token | Return the logged-in user's attendance status for today |
| GET | `/api/attendance/my-history?limit=30` | Bearer token | Return the logged-in user's attendance history |
| GET | `/api/attendance/admin/all` | Admin | Return today's attendance records |
| GET | `/api/attendance/admin/all?date=YYYY-MM-DD` | Admin | Return attendance records for a date |
| POST | `/api/attendance/admin/approve/:attendanceId` | Admin | Approve attendance and allow desk selection |
| POST | `/api/attendance/admin/reject/:attendanceId` | Admin | Reject attendance |
| GET | `/api/desks` | Bearer token | Return desks with occupancy status |
| POST | `/api/desks/select` | Bearer token | Select a free desk for approved attendance |
| POST | `/api/desks/:id/release` | Bearer token | Release a desk |

## Auth Notes

The server never generates, stores, logs, or sends OTP values. Firebase Phone Auth sends and verifies OTPs on the client. The client sends the Firebase ID token to Express, and protected routes verify that token with Firebase Admin SDK before reading the Firestore user profile and role.

Signup always creates employee accounts. Admin users must be created or promoted through trusted server-side scripts or Firebase/Firestore admin tooling.

## Git And Secrets

Do not commit:

- `client/.env`
- `server/.env`
- Firebase service account JSON files
- `node_modules`
- build output such as `client/dist`
- logs and coverage output
