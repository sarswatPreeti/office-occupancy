# AGENTS.md
# Read this file + SKILLS.md before writing any code. Both are mandatory.

## Project
Web-based Office Attendance & Desk Occupancy System.
- Users authenticate with Firebase Phone Auth: mobile number -> Firebase OTP -> Firebase ID token.
- Login validates an existing Firestore profile by mobile + employee ID.
- Signup is allowed only after Firebase phone verification and creates an employee Firestore profile.
- Admin roles are never self-assigned; create or update admins from trusted server-side scripts only.
- Check in -> Admin approves -> Employee selects a desk.
- Admin monitors desk occupancy and manages approvals.

## Stack
- Frontend: React + Vite + Tailwind CSS + React Router v6
- Backend: Node.js + Express
- Auth: Firebase Authentication Phone provider
- Database: Firestore
- Server SDK: Firebase Admin SDK
- HTTP client: axios
- Notifications: react-hot-toast
- Do not use Twilio, custom OTP storage, or custom JWT signing for auth.

## Folder Structure
client/src/
  pages/       -> Login.jsx, EmployeeDashboard.jsx, DeskSelection.jsx, AdminDashboard.jsx
  components/  -> DeskGrid.jsx, StatCard.jsx, ProtectedRoute.jsx, DeskCard.jsx, AttendanceTable.jsx
  context/     -> AuthContext.jsx
  hooks/       -> useAuth.js, useDesks.js, useAttendance.js
  utils/       -> api.js, dateUtils.js, firebase.js

server/
  routes/      -> auth.js, attendance.js, desks.js
  controllers/ -> authController.js, attendanceController.js, deskController.js
  middleware/  -> auth.js
  services/    -> firebase.js, firebaseConfig.js, firebaseCollections.js
  index.js

## Firestore Collections

users:
  id string | name string | employee_id string UNIQUE | mobile string UNIQUE
  role "employee" | "admin" | isActive boolean

attendance:
  user_id string | employee_id string | date timestamp | check_in timestamp
  check_out timestamp|null | status "pending"|"approved"|"rejected"
  desk_id string|null

desks:
  id string, e.g. "A1" | label string | status "free"|"occupied"
  user_id string|null | occupied_since timestamp|null

## API Endpoints

Auth:
  POST /api/auth/signup
    body: { idToken, name, mobile, employee_id }
    Verifies Firebase ID token, checks token phone_number matches mobile, creates employee profile.

  POST /api/auth/login
    body: { idToken, mobile, employee_id }
    Verifies Firebase ID token, checks token phone_number matches mobile, validates active Firestore user.

  GET /api/auth/me
    Bearer Firebase ID token required, returns current Firestore-backed user profile.

Attendance:
  POST  /api/attendance/checkin
  POST  /api/attendance/checkout
  GET   /api/attendance/my-status
  GET   /api/attendance/admin/all
  GET   /api/attendance/admin/all?date=YYYY-MM-DD
  POST  /api/attendance/admin/approve/:attendanceId
  POST  /api/attendance/admin/reject/:attendanceId

Desks:
  GET  /api/desks
  POST /api/desks/select
  POST /api/desks/:id/release

## Authentication Flow
1. User chooses Login or Sign up.
2. Client collects mobile + employee ID, and name for signup.
3. Client initializes Firebase RecaptchaVerifier and calls signInWithPhoneNumber.
4. Firebase sends the OTP. The server does not generate, store, log, or send OTPs.
5. User enters OTP and the client calls confirmationResult.confirm(code).
6. Client gets the Firebase ID token from user.getIdToken().
7. Client calls /api/auth/signup or /api/auth/login with the ID token and form fields.
8. Server verifies the ID token with Firebase Admin SDK and checks decoded phone_number.
9. Server creates or validates the Firestore user profile and returns { token, user }.
10. Client stores the Firebase ID token in localStorage and sends it as Bearer token.

## Business Rules
- Signup always creates role="employee"; admin roles require trusted server-side changes.
- Login requires a Firestore user whose mobile and employee_id both match the submitted values.
- Inactive users cannot authenticate to protected API routes.
- One employee = one desk maximum at any time.
- Must check in before selecting a desk.
- Attendance status flow: pending -> approved or rejected.
- On checkout: set check_out timestamp and set desk status="free", user_id=null.
- Employees see only their own attendance records.
- Admins see all employees, all attendance, and all desks.

## Hard Security Rules
- Never use Twilio or any non-Firebase OTP service for auth.
- Never create or query a Firestore otps collection for auth.
- Never return or log OTP values.
- Never sign custom auth JWTs with jsonwebtoken.
- Protected routes must verify Firebase ID tokens with Firebase Admin SDK.
- Server-side role checks must come from the Firestore user profile.
- Admin routes verify role==="admin" and return 403 otherwise.
- Firebase service account credentials are server-side only.
- Firebase web config can be client-side; Firebase Admin credentials cannot.

## Environment Variables

client/.env:
  VITE_FIREBASE_API_KEY=
  VITE_FIREBASE_AUTH_DOMAIN=
  VITE_FIREBASE_PROJECT_ID=
  VITE_FIREBASE_APP_ID=
  VITE_FIREBASE_STORAGE_BUCKET=
  VITE_FIREBASE_MESSAGING_SENDER_ID=
  VITE_API_BASE_URL=http://localhost:3001

server/.env:
  FIREBASE_SERVICE_ACCOUNT_PATH=./service-account.json
  # or use FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
  PORT=3001

## Seed Script
server/seed.js creates:
- sample users
- sample desks

Seeded mobile numbers must also be usable in Firebase Phone Auth for login testing.

## What NOT to Do
- No CommonJS require(); ES modules only.
- No .then() chains; use async/await.
- No inline styles; use Tailwind classes.
- No Twilio, OTP_DEV_MODE, or custom OTP APIs.
- No custom JWT signing for auth.
- No self-assigned admin signup.
- No class components.
- Never send Firebase Admin credentials to the client.
