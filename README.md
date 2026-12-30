# G4S Smart Security — prototype v0.1

A mobile-friendly security workforce management prototype.

## Included in this version
- Firebase Email/Password login
- Role-aware dashboard (admin, site in-charge, supervisor, assistant supervisor, guard)
- Basic attendance check-in/check-out
- Admin employee profile management
- Firestore security rules

## Not included yet
Duty roster, leave, incident reporting, patrol checkpoints, handover, payroll, notifications, PDF/CSV reports and analytics are future modules. Do not treat this prototype as a production security or workforce system.

## Firebase setup
1. Enable Email/Password in Firebase Authentication.
2. Create a Cloud Firestore database.
3. Deploy the rules from `firestore.rules`.
4. Add your web app configuration in `js/firebase-config.js`.
5. Create the first admin account in Firebase Authentication. Then create `users/{AUTH_UID}` in Firestore with:
   - `name`: string
   - `employeeId`: string
   - `siteId`: string
   - `role`: `admin`
   - `active`: `true`

The first admin profile must be provisioned through the Firebase Console or a trusted admin process; public self-registration is intentionally not provided.

## GitHub Pages
The app files are at the repository root. In GitHub, open Settings → Pages → Deploy from a branch → select `main` and `/(root)`.

In Firebase Authentication → Settings → Authorized domains, add your GitHub Pages hostname.

## Security notes
- Firebase web configuration is client-side project identification, not an authorization boundary.
- Firestore Security Rules are the actual data access boundary.
- Never commit service-account JSON, private keys, passwords or other server credentials.
- Use test data until the project has been reviewed and approved by the organization whose workflows or branding it represents.
- Attendance timestamps are server-generated; Bangladesh date calculation uses UTC+6.
