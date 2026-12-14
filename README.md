# FoodDonation

FoodDonation is a MERN food-rescue application that helps restaurants, shops, individuals, and community organizations share surplus food. It provides a way for donors to publish food that is available for pickup and for recipients to find and request it.

## Features

### Donors
- Register and sign in with a donor account.
- Create donations with food details, quantity, pickup location, and deadline.
- Attach up to three JPEG, PNG, or WEBP images to a donation.
- View and edit their own available donations, including adding or removing images.
- Cancel a donation or permanently delete it.
- Review recipient requests; approving one reserves the donation and rejects other pending requests.

### Recipients
- Register and sign in with a recipient account.
- Browse available, unexpired donations and filter by food name/description, city, or category.
- Request a donation and see pending, approved, rejected, or cancelled request status.
- Request again when a previous request was rejected or cancelled and the donation is still available.
- View pickup details only after the donor approves their request.

## Technology

- **MongoDB** with **Mongoose 9**
- **Express 4** and **Node.js**
- **React 18** with **Vite**
- React Router 7, Axios, Multer, Sharp, JWT, and bcryptjs

## Architecture

The client is a Vite React single-page application. It calls the Express JSON API; Mongoose stores users, donations, and food requests in MongoDB. Donor-uploaded images are stored on the server filesystem.

```text
.
├── client/
│   ├── public/                 # Static client assets
│   └── src/
│       ├── components/         # Shared UI, navigation, donation cards
│       ├── context/            # Authentication state
│       ├── pages/              # Login, dashboards, Discover, donations, requests
│       ├── services/           # API client
│       └── utils/              # Client helpers and unit tests
├── server/
│   ├── src/
│   │   ├── config/             # MongoDB connection
│   │   ├── controllers/        # API handlers
│   │   ├── middleware/        # Authentication, uploads, error handling
│   │   ├── models/             # Mongoose schemas
│   │   ├── routes/             # Express route definitions
│   │   └── utils/
│   ├── test/                   # Node.js automated tests
│   └── uploads/                # Runtime donor image storage (git-ignored)
└── README.md
```

## Application Screenshots

### Login & Registration
![Login & Registration](client/public/images/readme/login.png)

### Donor Dashboard
![Donor Dashboard](client/public/images/readme/donor-dashboard.png)

### Add Donation
![Add Donation](client/public/images/readme/add-donation.png)

### Discover Available Food
![Discover Available Food](client/public/images/readme/discover.png)

### Incoming Requests
![Incoming Requests](client/public/images/readme/incoming-requests.png)

### Recipient Dashboard
![Recipient Dashboard](client/public/images/readme/recipient-dashboard.png)

### My Requests
![My Requests](client/public/images/readme/my-requests.png)

## Prerequisites

- Node.js **20.19 or newer** and npm
- MongoDB (Atlas or local)
- A MongoDB replica set or sharded cluster for request approval transactions. A standalone local MongoDB server does not support this operation.

## Setup

### 1. Configure the backend

From the project root, copy the example environment file:

```powershell
Copy-Item server\.env.example server\.env
```

Set these variables in `server/.env`. Use your own MongoDB connection string and a newly generated, long random JWT secret; do not commit `.env`.

```dotenv
PORT=5000
NODE_ENV=development
MONGO_URI=<replica-set-enabled MongoDB connection string>
JWT_SECRET=<long random secret>
CLIENT_URL=http://localhost:5173
```

For Atlas, use the connection string for a deployment that supports transactions and configure its database user and network access. For local MongoDB, configure a replica set before using donor approval.

Install dependencies and start the API:

```powershell
Set-Location server
npm.cmd install
npm.cmd run dev
```

The API listens on port `5000` by default. Its health endpoint is `http://localhost:5000/api/health`.

### 2. Configure and run the frontend

Open a second terminal at the project root:

```powershell
Copy-Item client\.env.example client\.env
Set-Location client
npm.cmd install
npm.cmd run dev
```

`VITE_API_URL` defaults to `http://localhost:5000/api`. Open the Vite URL printed in the terminal (normally `http://localhost:5173`).

For a production client bundle, run `npm.cmd run build` from `client`. The backend can be started with `npm.cmd start` from `server`.

## API overview

Protected endpoints require `Authorization: Bearer <token>`. Public donation listing is limited to available donations whose pickup deadline has not passed. `GET /api/donations` accepts optional `q`, `city`, and `foodType` query parameters.

| Method and path | Access | Purpose |
|---|---|---|
| `POST /api/auth/register` | Public | Register a donor or recipient |
| `POST /api/auth/login` | Public | Sign in and receive a JWT |
| `GET /api/auth/me` | Authenticated | Get the current user |
| `GET /api/donations` | Public | Browse and filter available donations |
| `GET /api/donations/:id` | Public; optional authentication | Get donation details; pickup address is restricted |
| `GET /api/donations/my` | Donor | List the signed-in donor's donations |
| `POST /api/donations` | Donor | Create a donation; accepts multipart fields and optional `images` files |
| `PATCH /api/donations/:id` | Owning donor | Edit an available donation and its images |
| `POST /api/donations/:id/cancel` | Owning donor | Cancel an available donation |
| `DELETE /api/donations/:id` | Owning donor | Cancel an available donation |
| `DELETE /api/donations/:id/permanent` | Owning donor | Permanently delete a donation and its requests |
| `POST /api/donations/:id/requests` | Recipient | Request an available donation |
| `GET /api/requests/mine` | Authenticated | List requests submitted by the current recipient |
| `GET /api/requests/received` | Authenticated | List requests for donations owned by the current user |
| `PATCH /api/requests/:id/status` | Owning donor | Approve or reject a pending request |
| `GET /api/dashboard/summary` | Authenticated | Get dashboard counts |
| `GET /api/health` | Public | Check API health |

Image uploads accept at most three images, 5 MB each, in JPEG, PNG, or WEBP format.

## Tests and verification

Run the backend tests from `server`:

```powershell
Set-Location server
node --test
```

Run the available client unit tests and production build from `client`:

```powershell
Set-Location client
node --test src/utils/requestStatus.test.js
npm.cmd run build
```

Check dependencies with `npm.cmd audit` from each of the `server` and `client` directories.

**Verified in the current working tree:** backend tests passed **32/32**; client unit tests passed **3/3**; the client production build succeeded; `npm audit` reported **0 vulnerabilities** for both server and client. The backend tests are automated tests and do not connect to a live MongoDB deployment. Browser end-to-end testing has not been verified.

## AI Development Experience

The following examples describe Code0-assisted work in this project. Verification is stated only where it was recorded; automated tests run with mocked data are not live service or database tests.

### 1. Food image uploads and donation image management

- **Task:** Add image uploads to donor donations.
- **How Code0 assisted:** Implemented upload limits and JPEG/PNG/WEBP content validation, donor authorization, image URL storage, and the frontend selection, preview, removal, and submission flow.
- **What I independently verified:** I manually uploaded a food image and confirmed that it appeared on the donor dashboard.
- **Outcome:** The manual upload check confirmed the image appeared in the donor workflow. The automated upload and donation-management tests are included in the backend suite, which passed 32/32; the client production build succeeded.
- **Relevant files:** `server/src/middleware/uploadMiddleware.js`, `server/src/routes/donationRoutes.js`, `server/src/controllers/donationController.js`, `server/src/models/Donation.js`, `server/test/uploadSecurity.test.js`, `server/test/donationManagement.test.js`, `client/src/pages/NewDonation.jsx`, `client/src/components/DonationCard.jsx`, `client/src/services/api.js`.

### 2. Discover search and filter behavior

- **Task:** Restore Discover search and filters and make search return matching donations.
- **How Code0 assisted:** Connected food-name and city inputs to the API, implemented case-insensitive title and description matching, and made Clear Filters request results with cleared values.
- **What I independently verified:** I manually verified that Discover search automatically filters donations as I type.
- **Outcome:** Automated tests cover “Cakes,” “apples,” a nonexistent search term, category filtering, and unfiltered results. The client production build succeeded.
- **Relevant files:** `client/src/pages/Discover.jsx`, `client/src/styles.css`, `client/src/services/api.js`, `server/src/controllers/donationController.js`, `server/test/donationVisibility.test.js`.

### 3. Request lifecycle, pickup privacy, and concurrent approval

- **Task:** Protect pickup-address privacy and prevent multiple requests from reserving the same donation.
- **How Code0 assisted:** Implemented transactional approval and reservation, rejected competing pending requests, added request retry rules, and limited pickup-address visibility to donors and approved recipients.
- **What I independently verified:** I manually tested recipient registration and login, submitting requests, donor approval and rejection, approved status, and reserved donations disappearing from Discover.
- **Outcome:** The manual workflow and automated backend tests cover the request lifecycle. The automated tests mock transaction behavior; no integration test has verified MongoDB transactions against a live replica-set deployment.
- **Relevant files:** `server/src/controllers/requestController.js`, `server/src/controllers/donationController.js`, `server/test/requestWorkflow.test.js`, `server/test/donationVisibility.test.js`, `client/src/pages/Dashboard.jsx`, `client/src/utils/requestStatus.js`, `client/src/utils/requestStatus.test.js`.

### 4. Dependency security and compatibility upgrades

- **Task:** Upgrade vulnerable or outdated server and client routing dependencies while preserving compatibility.
- **How Code0 assisted:** Upgraded Mongoose to 9.13.4 and React Router packages to 7.18.7, adapting the Mongoose save hook, update options, and router imports.
- **What I independently verified:** I selected the target versions and provided the local Node.js version information. The recorded test, audit, and build checks were run during development, not as separate deployment checks.
- **Outcome:** Backend tests passed 32/32, client tests passed 3/3, the production build succeeded, and server and client audits each reported zero vulnerabilities. No deployment-environment test is recorded.
- **Relevant files:** `server/package.json`, `server/package-lock.json`, `server/src/models/User.js`, `server/src/controllers/requestController.js`, `server/test/requestWorkflow.test.js`, `client/package.json`, `client/package-lock.json`, `client/src/App.jsx`, `client/src/components/ProtectedRoute.jsx`, `client/src/components/Shell.jsx`, `client/src/main.jsx`, `client/src/pages/AuthPage.jsx`.

### 5. Login failure investigation and test coverage

- **Task:** Investigate why the frontend displayed an invalid-credentials message despite a successful login response.
- **How Code0 assisted:** Traced the login response through the backend controller and frontend authentication context, then added tests for successful login, an incorrect password, and an unknown account.
- **What I independently verified:** I reported that Atlas connected and the login endpoint returned HTTP 200 while the frontend still displayed an error. No existing database records were changed.
- **Outcome:** The inspected backend response shape matches what the frontend expects, but the reported UI failure was not reproduced from the available code. No confirmed application-code fix was made. The automated controller tests use mocked users and do not test a real account or database.
- **Relevant files:** `server/src/controllers/authController.js`, `server/src/models/User.js`, `server/test/authController.test.js`, `client/src/context/AuthContext.jsx`, `client/src/pages/AuthPage.jsx`.

## Security measures

- Passwords are hashed with bcryptjs; authenticated sessions use JWTs.
- Backend middleware checks authentication, roles, and donation ownership for protected operations.
- Helmet security headers, configured CORS, centralized error handling, and rate limits are enabled.
- Image uploads have file count and size limits, MIME and image-content validation, and generated filenames.
- Public donation responses omit pickup addresses; only the donor and a recipient with an approved request can access them.
- Request approval uses a MongoDB transaction and conditional updates to avoid reserving a donation for more than one request.

Uploaded images are served as static files from `/uploads`; the image URLs are public. Use persistent storage in deployments where the server filesystem is ephemeral.

## Known limitations

- Approval transactions require a MongoDB replica set or sharded cluster.
- Uploaded images use local disk storage and are not private; production deployments may need persistent or external storage and access controls.
- Automated tests do not replace live MongoDB transaction testing or browser end-to-end testing.
- The project does not provide email verification, password reset, chat, maps, payments, or delivery tracking.
