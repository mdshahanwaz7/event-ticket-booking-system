# Event Ticket Booking System

A full-stack event ticket booking application built using React, Tailwind CSS, Node.js, Express.js and PostgreSQL.

Users can discover upcoming events, search and filter events, book tickets, view their bookings and cancel eligible bookings. Administrators can manage events and increase available seat capacity.

## Features

### User Features
- Registration and login with JWT authentication.
- Browse upcoming events.
- Search by event name, venue and category.
- Filter events by date range and ticket price range.
- Automatic category-based event images.
- Select ticket quantities and book events.
- View personal booking history.
- Cancel eligible bookings.
- Automatic seat restoration after cancellation.

### Admin Features
- Protected administrator dashboard.
- Create, update and delete events.
- Add seats to existing events.
- View event details, ticket prices and seat availability.

### Backend Reliability
- Password hashing using bcrypt.
- Role-based authorization.
- Input validation using Zod.
- PostgreSQL transactions.
- Row locking for concurrent booking and seat updates.
- Rollback on failed booking operations.
- Unique event codes and seat validation.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 |
| Styling | Tailwind CSS 4 |
| Build Tool | Vite |
| Routing | React Router |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Authentication | JWT |
| Password Hashing | bcryptjs |
| Validation | Zod |
| Testing | Node.js Test Runner, Supertest |

## Project Structure

```text
event-ticket-booking-system/
├── backend/
│   ├── scripts/
│   │   ├── postgres-schema.sql
│   │   ├── seed-admin.js
│   │   └── migrate-mysql-to-postgres.js
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── validators/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── utils/
│   └── package.json
├── screenshots/
├── prompts/
├── README.md
├── test-report.md
└── .gitignore
```

## Prerequisites

Install the following before running the project:

- Node.js and npm.
- PostgreSQL.
- Git.

## Backend Setup

### 1. Navigate to the backend

```powershell
cd backend
```

### 2. Install dependencies

```powershell
npm install
```

### 3. Create a PostgreSQL database

Create an empty database:

```sql
CREATE DATABASE event_ticket_booking;
```

Alternatively, using the PostgreSQL command line:

```powershell
psql -U postgres -d postgres -c "CREATE DATABASE event_ticket_booking;"
```

### 4. Create the database tables

The repository includes the PostgreSQL schema:

`backend/scripts/postgres-schema.sql`

Apply it only to a new, empty database:

```powershell
psql -U your_postgres_user -d event_ticket_booking -f scripts/postgres-schema.sql
```

Replace `your_postgres_user` with your PostgreSQL username.

**Important:** Do not execute this schema against a database that already contains the application tables.

### 5. Configure environment variables

Create a local environment file:

```powershell
Copy-Item .env.example .env
```

Update `backend/.env` with your own PostgreSQL credentials and configuration.

Required application configuration:

```env
PORT=5000
FRONTEND_URL=http://localhost:5173

PG_HOST=localhost
PG_PORT=5432
PG_USER=your_postgres_user
PG_PASSWORD=your_postgres_password
PG_DATABASE=event_ticket_booking

JWT_SECRET=your_long_random_secret
JWT_EXPIRES_IN=1d
```

For creating an initial administrator account, also configure:

```env
ADMIN_NAME=Event Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_strong_password
```

Never commit the actual `.env` file or real credentials.

The optional `DB_*` variables in `.env.example` are for the MySQL-to-PostgreSQL migration utility. The running application uses PostgreSQL.

### 6. Create an administrator account

Run:

```powershell
node scripts/seed-admin.js
```

The script checks whether the administrator email already exists before creating an account.

### 7. Start the backend server

```powershell
npm run dev
```

Backend API:

`http://localhost:5000`

Health endpoint:

`http://localhost:5000/api/health`

## Frontend Setup

Open a separate terminal from the project root.

### 1. Navigate to the frontend

```powershell
cd frontend
```

### 2. Install dependencies

```powershell
npm install
```

### 3. Configure the API URL

The frontend defaults to:

`http://localhost:5000/api`

To use another backend URL, create a frontend `.env` file containing:

```env
VITE_API_URL=http://localhost:5000/api
```

### 4. Start the frontend

```powershell
npm run dev
```

Open:

`http://localhost:5173`

## Available Scripts

### Backend

Run these commands from the `backend` directory.

| Command | Description |
|---|---|
| `npm run dev` | Start backend with Nodemon |
| `npm start` | Start backend |
| `npm test` | Run backend tests |

### Frontend

Run these commands from the `frontend` directory.

| Command | Description |
|---|---|
| `npm run dev` | Start Vite development server |
| `npm run build` | Build production frontend |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |

## API Endpoints

All event and booking endpoints require authentication unless specified otherwise.

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Log in a user |

### Events

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/events` | Authenticated | List upcoming events |
| GET | `/api/events/search` | Authenticated | Search and filter events |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/:id` | Admin | Update an event |
| DELETE | `/api/events/:id` | Admin | Delete an event |
| POST | `/api/events/:id/add-seats` | Admin | Add event seats |
| POST | `/api/events/:id/book` | Authenticated | Book tickets |

### Search Parameters

The event search endpoint supports:

- `name`
- `venue`
- `category`
- `startDate`
- `endDate`
- `minPrice`
- `maxPrice`

Example:

```text
/api/events/search?category=concert&minPrice=100&maxPrice=1000
```

Date filters accept ISO date or date-time values. Date-only end dates include the entire selected day.

### Bookings

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/bookings/me` | View the logged-in user's bookings |
| POST | `/api/bookings/:id/cancel` | Cancel an eligible booking |

## Booking Business Rules

- Ticket quantity must be a positive whole number.
- A booking cannot exceed available seats.
- Past events cannot be booked.
- Booking records retain the ticket price at booking time.
- A user can only cancel their own booking.
- A booking cannot be cancelled twice.
- Cancellation is allowed only before the event starts.
- Cancelled tickets are returned to event availability.
- Concurrent booking operations must not oversell seats.

## Testing

Backend tests use Node.js's built-in test runner and Supertest.

Run backend tests:

```powershell
cd backend
npm test
```

Run frontend lint:

```powershell
cd frontend
npm run lint
```

Create a production frontend build:

```powershell
npm run build
```

Refer to [test-report.md](./test-report.md) for the recorded test results.

## Application Screenshots

Screenshots of the final application should be maintained in the `screenshots/` folder.

Planned evidence:

| Screenshot | Description |
|---|---|
| `events-search.png` | Events page with search and filters |
| `my-bookings.png` | User booking management |
| `admin-seat-management.png` | Admin dashboard and seat management |

*Replace this planned evidence section with actual screenshots when they have been saved in the repository.*

## My AI Usage

### AI Tools Used

ChatGPT was used as an AI development assistant during this project.

### How AI Was Used

ChatGPT assisted with:

- Understanding and breaking down the assessment requirements.
- Discussing backend API structure and implementation.
- Writing and improving backend test cases.
- Debugging authentication, event and booking workflows.
- Implementing and verifying event date-range and price-range filtering.
- Implementing the administrator add-seats functionality.
- Reviewing PostgreSQL transaction and concurrency behavior.
- Improving React component structure and responsive layouts.
- Diagnosing frontend lint and production build issues.
- Preparing technical documentation and test reports.

### Reflection on AI Usage

AI assistance helped accelerate development, debugging and test creation. It was used as a development aid rather than a replacement for verification.

Code changes were reviewed and tested locally. Backend test results, frontend lint results, production builds and application behavior were checked during development.

The project was refined through an iterative process of inspecting existing code, identifying issues, writing tests, implementing changes and verifying the results.

### AI Co-authorship

AI-assisted Git commits include the co-author trailer specified by the assessment.

### AI Conversation History

Complete AI conversation history for this assessment must be maintained in the root `prompts/` folder, following the assessment's AI usage policy.

The conversation history should contain complete, unedited copies or exports of the relevant AI sessions, subject only to the assessment's permitted redactions.

### Git and Version Control

The project uses Git for source control.

Repository:

[Event Ticket Booking System – GitHub](https://github.com/mdshahanwaz7/event-ticket-booking-system)

The repository is maintained with descriptive commits and AI co-author attribution for AI-assisted commits.
