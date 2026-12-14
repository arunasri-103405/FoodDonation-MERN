# FoodDonation — MERN Food Rescue Platform

FoodDonation is a full-stack food rescue platform that connects food donors, such as restaurants, shops and individuals, with recipient organisations and community members. It helps reduce food waste by making surplus food available to people who need it.

## Features

### Authentication and User Roles
- User registration and login using JWT authentication.
- Separate Donor and Recipient roles.
- Protected routes and role-based access.

### Donor Features
- Create food donation listings.
- Upload up to 3 food images per donation.
- Edit, cancel and delete own donations.
- View personal donation dashboard.
- View incoming recipient requests.
- Approve or reject donation requests.

### Recipient Features
- Browse available food donations.
- Search donations and filter results.
- View donation details.
- Request available food donations.
- Track request status: Pending, Approved or Rejected.
- View personal request history.

### Additional Features
- Responsive React interface.
- Dashboard summaries.
- Server-side input validation.
- Centralized error handling.
- Secure image upload validation.
- Donation visibility and pickup-address privacy controls.

## Technology Stack

- **Frontend:** React 18, Vite, React Router 7, Axios
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose 9
- **Authentication:** JWT, bcryptjs
- **Image Upload:** Multer, Sharp
- **Testing:** Node.js test runner and client tests

## Application Architecture

```text
FoodDonation-MERN/
├── client/
│   ├── public/
│   │   └── images/
│   │       └── readme/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── services/
│       └── utils/
├── server/
│   ├── src/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   └── routes/
│   ├── test/
│   └── uploads/
└── README.md
```

The React frontend communicates with the Express REST API. The backend handles authentication, validation, donation management and request workflows. MongoDB stores application data through Mongoose models.

## Application Screenshots

### Login
![Login](client/public/images/readme/login.png)

### Donor Dashboard
![Donor Dashboard](client/public/images/readme/donor-dashboard.png)

### Add Donation
![Add Donation](client/public/images/readme/add-donation.png)

### Discover Donations
![Discover Donations](client/public/images/readme/discover.png)

### Incoming Requests
![Incoming Requests](client/public/images/readme/incoming-requests.png)

### Recipient Dashboard
![Recipient Dashboard](client/public/images/readme/recipient-dashboard.png)

### My Requests
![My Requests](client/public/images/readme/my-requests.png)

## Prerequisites

- Node.js 20.19 or later
- npm
- MongoDB Atlas account or local MongoDB
- Git

## Setup and Installation

### 1. Clone the repository

```bash
git clone https://github.com/arunasri-103405/FoodDonation-MERN.git
cd FoodDonation-MERN
```

### 2. Configure the backend

```powershell
cd server
Copy-Item .env.example .env
```

Edit `server/.env` and configure:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
```

Use your own MongoDB connection string and a strong random JWT secret. Never commit your `.env` file.

### 3. Install and run the backend

```powershell
npm.cmd install
npm.cmd run dev
```

The backend API runs at:

`http://localhost:5000`

Health check:

`http://localhost:5000/api/health`

Keep the backend terminal running.

### 4. Configure and run the frontend

Open a second terminal from the project root:

```powershell
cd client
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```

Open the Vite URL shown in the terminal, normally:

`http://localhost:5173`

**Windows PowerShell note:** Use `npm.cmd` if PowerShell blocks the `npm` command because of execution policy settings.

## Main Application Workflows

1. Register and log in as a Donor.
2. Create a food donation with details and optional images.
3. Register and log in using a separate Recipient account.
4. Browse available donations through Discover.
5. Search and filter available food.
6. Submit a request for a donation.
7. Log in as the Donor and open Incoming Requests.
8. Approve or reject the recipient's request.
9. Check the updated request status from the Recipient account.

## API Overview

### Authentication
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Donations
- `GET /api/donations`
- `GET /api/donations/my`
- `GET /api/donations/:id`
- `POST /api/donations`
- `PATCH /api/donations/:id`
- `DELETE /api/donations/:id`

### Requests
- `POST /api/donations/:id/requests`
- `GET /api/requests/mine`
- `GET /api/requests/received`
- `PATCH /api/requests/:id/status`

### Dashboard
- `GET /api/dashboard/summary`

Protected endpoints require a valid JWT bearer token.

## Testing and Verification

Latest recorded verification results:

- **Backend:** 32/32 tests passed.
- **Frontend:** 3/3 tests passed.
- **Production build:** Passed.
- **Dependency audit:** No vulnerabilities reported in the recorded audits.
- **Git whitespace validation:** `git diff --check` passed.

Manual workflow verification included donation creation, image upload, Discover search, recipient requests, donor approval/rejection and updated request status.

The MongoDB transaction workflow has not yet been verified through a live replica-set integration test.

## AI Development Experience — Code0

Code0 VS Code Extension was used during development to assist with implementation, debugging, testing and code improvements. The generated changes were reviewed and tested independently.

### 1. Food Image Upload Implementation
- **Code0 assistance:** Implemented image upload handling, file validation, upload limits and frontend image previews.
- **Independent verification:** Uploaded a food image through the donation form and checked its display on the dashboard.
- **Outcome:** Food donation image upload functionality was implemented and manually verified.

### 2. Discover Search and Filtering
- **Code0 assistance:** Implemented search and filtering integration between the React frontend and backend API.
- **Independent verification:** Tested automatic search, category filtering and clearing filters.
- **Outcome:** Search and filtering functionality worked in manual checks and automated tests.

### 3. Donation Request Workflow and Privacy
- **Code0 assistance:** Helped implement request approval/rejection, donation reservation logic and pickup-address access controls.
- **Independent verification:** Tested donor and recipient accounts, request submission, approval, rejection and updated request status.
- **Outcome:** The request workflow was implemented and manually verified. Live MongoDB transaction integration testing remains outstanding.

### 4. Dependency Upgrades and Compatibility
- **Code0 assistance:** Assisted with dependency upgrades and compatibility fixes for Mongoose and React Router.
- **Independent verification:** Ran backend tests, frontend tests, dependency audits and the production build.
- **Outcome:** Tests and build passed after the upgrades.

### 5. Login Investigation and Authentication Tests
- **Code0 assistance:** Investigated the reported login issue and helped add authentication controller tests.
- **Independent verification:** Reviewed the login API response and tested successful login, incorrect password and unknown-account scenarios.
- **Outcome:** Authentication tests passed. The original reported UI issue was not reproduced conclusively, so no unconfirmed fix is claimed.

## Security Measures

- Password hashing using bcryptjs.
- JWT-based authentication.
- Role-based authorization.
- Ownership checks for donation management.
- Server-side request validation.
- Image file type and actual image content validation.
- Image size, count and dimension limits.
- Pickup-address privacy controls.
- Centralized error handling.
