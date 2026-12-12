# Event Ticket Booking System - Test Report

## Backend Test Results

Command: `npm test`

| Metric | Result |
|---|---:|
| Test suites | 17 |
| Total tests | 44 |
| Passed | 44 |
| Failed | 0 |
| Skipped | 0 |

### Test coverage

- User registration and login
- Authentication and authorization
- Event creation, updating and deletion
- Event search by name, venue and category
- Date-range and price-range filtering
- Inclusive end-date filtering
- Ticket booking and cancellation
- Seat availability and restoration
- Admin seat additions
- Concurrent booking and cancellation
- Transaction rollback

Note: The rollback test deliberately triggers a PostgreSQL foreign-key violation to verify that booking failures do not leave seat deductions in place. The test passes.

## Frontend Verification

| Command | Result |
|---|---|
| `npm run lint` | Passed |
| `npm run build` | Passed |

The frontend lint and production build completed successfully.
