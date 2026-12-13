# FoodDonation — MERN Food Rescue Platform

A full-stack food donation platform connecting donors (restaurants, shops and individuals) with recipient organisations and community members.

## Features
- JWT authentication: register, login and current-user session
- Donor and recipient roles
- Create, browse, update and cancel food donations
- Request available donations; donors can approve or reject requests
- Dashboard summaries and personal donation/request views
- Server-side validation, centralized error handling and protected routes
- Responsive React interface

## Stack
MongoDB, Express, React (Vite), Node.js, Mongoose, JWT, bcryptjs, Axios.

## Requirements
- Node.js 20+ (Node 26 is also suitable)
- npm
- MongoDB Atlas account or local MongoDB

## 1. Configure the backend
Open a terminal in the project root:

```powershell
cd server
Copy-Item .env.example .env
```

Edit `server/.env` and set `MONGO_URI` and a long random `JWT_SECRET`.
For MongoDB Atlas, create a database user, allow your current IP in Network Access, and paste the connection string into `MONGO_URI`.

## 2. Install and run the backend
```powershell
npm.cmd install
npm.cmd run dev
```
The API runs at `http://localhost:5000`. Health check: `http://localhost:5000/api/health`.

Keep this terminal open.

## 3. Install and run the frontend
Open a second VS Code terminal:

```powershell
cd client
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```
Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## Windows PowerShell note
If `npm` is blocked with an execution-policy message, use `npm.cmd` instead. This avoids changing your PowerShell execution policy.

## Main workflows
1. Register as a **Donor** to publish surplus food.
2. Register another account as a **Recipient** to browse and request food.
3. Sign back in as the donor and open **Requests** to approve or reject incoming requests.
4. Donation owners can edit or cancel their own active listings.

## API overview
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/donations`, `GET /api/donations/:id`
- `POST /api/donations`, `PATCH /api/donations/:id`, `DELETE /api/donations/:id`
- `POST /api/donations/:id/requests`
- `GET /api/requests/mine`, `GET /api/requests/received`
- `PATCH /api/requests/:id/status`
- `GET /api/dashboard/summary`

All routes except registration, login, health and public donation browsing require `Authorization: Bearer <token>` as applicable.

## Testing checklist
- [ ] Register donor and recipient accounts
- [ ] Log in and refresh the browser; session remains active
- [ ] Create a donation with valid details
- [ ] Confirm invalid/expired quantities are rejected
- [ ] Browse and filter active donations
- [ ] Request a donation as recipient
- [ ] Approve/reject the request as donor
- [ ] Confirm users cannot edit another user's donation
- [ ] Confirm API returns useful errors for invalid IDs and missing fields

## Code0 development log
Complete this section honestly as you work in Code0. Record the actual prompt, what Code0 suggested, what you independently checked, and the result.
1. **Project architecture:** [Add the actual Code0 interaction and verification.]
2. **Donation API:** [Add the actual Code0 interaction and verification.]
3. **React donation form:** [Add the actual Code0 interaction and verification.]
4. **Validation/debugging:** [Add the actual Code0 interaction and verification.]
5. **Testing/refactoring:** [Add the actual Code0 interaction and verification.]

Do not claim Code0 performed work unless you actually used it and independently checked the output.

## Current limitations
- No email/OTP verification, password reset or image upload.
- No live chat, maps, payment or delivery tracking.
- This is an assessment MVP; add production-grade logging, rate limiting strategy, automated tests and deployment secrets before public production use.
