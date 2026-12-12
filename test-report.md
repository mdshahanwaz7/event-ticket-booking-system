# Event Ticket Booking System - Test Report

## Backend tests

Command: `npm test -- --test-reporter=tap`

- Test suites: 16
- Total tests: 36
- Passed: 36
- Failed: 0

Note: The rollback test deliberately triggers a PostgreSQL foreign-key error to verify transaction rollback. The test passes.

## Frontend verification

| Command | Result |
|---|---|
| `npm run lint` | Passed |
| `npm run build` | Passed |

Both frontend commands completed with exit code 0.
