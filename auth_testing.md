# Auth-Gated App Testing Playbook (Emergent Google Auth + JWT/session)

This app uses unified session tokens stored in `user_sessions`. Email/password login and
Google OAuth both create a `user_sessions` record. Frontend sends `Authorization: Bearer <session_token>`
and the backend also accepts a `session_token` httpOnly cookie.

## Step 1: Create Test User & Session
```
mongosh "$MONGO_URL" --eval '
const dbn = "DB_NAME_HERE";
const d = db.getSiblingDB(dbn);
const userId = "test-user-" + Date.now();
const token = "test_session_" + Date.now();
d.users.insertOne({ id: userId, email: "owner.test@example.com", name: "Test Owner",
  role: "OWNER", is_active: true, email_verified: true, business_id: null, created_at: new Date() });
d.user_sessions.insertOne({ user_id: userId, session_token: token,
  expires_at: new Date(Date.now()+7*24*3600*1000), created_at: new Date() });
print("token=" + token);
'
```

## Step 2: Backend API
```
curl -s "$BACKEND/api/auth/me" -H "Authorization: Bearer <token>"
```

## Step 3: Browser
Set cookie `session_token` (httpOnly, secure, sameSite=None) then navigate, OR put token in
localStorage key `db_token` which the app reads for the Authorization header.

## Super Admin
Seeded from env SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD. Login via /login then redirect to /superadmin.
