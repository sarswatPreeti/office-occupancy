# Project Skills & Conventions

## Tech Stack
- Frontend: React 18 + Vite + Tailwind CSS + react-router-dom v6
- Backend: Node.js + Express + Firebase Admin SDK
- Database: Firestore
- Auth: Firebase Authentication Phone provider
- Client auth SDK: firebase
- State: React Context API + useState/useEffect

## Auth Conventions
- Firebase Phone Auth is the only OTP provider.
- The client sends OTPs with signInWithPhoneNumber and verifies them with confirmationResult.confirm(code).
- The server never generates, stores, logs, or sends OTPs.
- The server verifies Firebase ID tokens with Firebase Admin SDK.
- Do not use Twilio, jsonwebtoken, express-rate-limit OTP throttling, or an otps collection.
- Store the Firebase ID token in localStorage as token.
- Protected API requests send Authorization: Bearer <Firebase ID token>.
- Server-side authorization loads role from Firestore, not from client input.

## Code Conventions
- Use async/await, never .then() chains.
- Always validate request bodies before processing.
- Wrap Firestore operations in try/catch and return clear errors.
- Use named exports for utilities and default exports for React components.
- Component files: PascalCase.jsx.
- Utility files: camelCase.js.
- API errors use { error: string }.
- Successful auth responses use { token, user }.

## Security Rules
- Firebase Admin credentials stay server-side only.
- Firebase web config may be used client-side.
- Signup always creates role="employee".
- Admin role changes must happen in trusted server-side scripts or Firestore admin tooling.
- Admin routes must check role === "admin".
- Inactive Firestore users cannot access protected routes.
- Never return OTP values in any response.
- Never log OTP values.

## Firestore Rules
- users is the source of truth for employee_id, mobile, role, and isActive.
- Use mobile + employee_id for login profile validation.
- Use phone_number from the verified Firebase ID token to bind auth identity to the submitted mobile.
- Use transactions when updating desk + attendance together.
- Query today's attendance by start-of-day through end-of-day timestamps.
- Keep one active occupied desk per user.

## UI Conventions
- Green (#22c55e) = free/success.
- Red (#ef4444) = occupied/error.
- Amber (#f59e0b) = pending.
- Blue (#3b82f6) = info.
- All forms show loading state during API calls.
- All errors and success messages use react-hot-toast.
- Mobile-first responsive design, minimum width 320px.

## File Structure
client/src/
  pages/       -> Login, EmployeeDashboard, DeskSelection, AdminDashboard
  components/  -> DeskGrid, StatCard, ProtectedRoute, DeskCard, AttendanceTable
  context/     -> AuthContext.jsx
  hooks/       -> useAuth.js, useDesks.js, useAttendance.js
  utils/       -> api.js, dateUtils.js, firebase.js

server/
  routes/      -> auth.js, attendance.js, desks.js
  controllers/ -> authController.js, attendanceController.js, deskController.js
  middleware/  -> auth.js
  services/    -> firebase.js, firebaseConfig.js, firebaseCollections.js
