import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

import app from "../src/app.js";
import pool from "../src/config/postgres.js";

const uniqueId = randomUUID();

const userEmail = `booking-user-${uniqueId}@example.com`;
const otherEmail = `booking-other-${uniqueId}@example.com`;
const adminEmail = `booking-admin-${uniqueId}@example.com`;

const eventCode = `BOOK-${uniqueId.slice(0, 8).toUpperCase()}`;
const pastEventCode = `PAST-${uniqueId.slice(0, 8).toUpperCase()}`;
const startedEventCode = `START-${uniqueId.slice(0, 8).toUpperCase()}`;

const futureDate = new Date(
    Date.now() + 30 * 86400000
).toISOString();

const pastDate = new Date(
    Date.now() - 30 * 86400000
).toISOString();

let userId;
let otherUserId;
let adminId;

let adminToken;
let userToken;
let otherToken;

let eventId;
let pastEventId;
let startedEventId;

let bookingId;

async function createTestEvent(code, name, eventDate) {
    const result = await pool.query(
        `INSERT INTO events (
            event_code,
            name,
            description,
            venue,
            category,
            event_date,
            ticket_price,
            total_seats,
            available_seats
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
        RETURNING id`,
        [
            code,
            name,
            "Event for booking API tests",
            "Mumbai Test Arena",
            "concert",
            eventDate,
            500,
            10
        ]
    );

    return result.rows[0].id;
}

before(async () => {
    const password = await bcrypt.hash(
        "TestPassword123!",
        10
    );

    const user = await pool.query(
        `INSERT INTO users (name, email, password, role)
         VALUES ($1, $2, $3, 'user')
         RETURNING id`,
        ["Booking Test User", userEmail, password]
    );

    userId = user.rows[0].id;

    const other = await pool.query(
        `INSERT INTO users (name, email, password, role)
         VALUES ($1, $2, $3, 'user')
         RETURNING id`,
        ["Other Test User", otherEmail, password]
    );

    otherUserId = other.rows[0].id;

    const admin = await pool.query(
        `INSERT INTO users (name, email, password, role)
         VALUES ($1, $2, $3, 'admin')
         RETURNING id`,
        ["Booking Test Admin", adminEmail, password]
    );

    adminId = admin.rows[0].id;

    userToken = jwt.sign(
        { id: userId, role: "user" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );

    otherToken = jwt.sign(
        { id: otherUserId, role: "user" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );

    adminToken = jwt.sign(
        { id: adminId, role: "admin" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );

    eventId = await createTestEvent(
        eventCode,
        "Booking Test Concert",
        futureDate
    );

    pastEventId = await createTestEvent(
        pastEventCode,
        "Past Test Concert",
        pastDate
    );

    startedEventId = await createTestEvent(
        startedEventCode,
        "Started Event Test",
        futureDate
    );
});

after(async () => {
    try {
        const eventIds = [
            eventId,
            pastEventId,
            startedEventId
        ].filter(Number.isInteger);

        if (eventIds.length > 0) {
            await pool.query(
                "DELETE FROM bookings WHERE event_id = ANY($1::integer[])",
                [eventIds]
            );

            await pool.query(
                "DELETE FROM events WHERE id = ANY($1::integer[])",
                [eventIds]
            );
        }

        await pool.query(
            `DELETE FROM users
             WHERE id = ANY($1::integer[])`,
            [
                [userId, otherUserId, adminId].filter(Number.isInteger)
            ]
        );
    } finally {
        await pool.end();
    }
});

describe("Bookings API", () => {

    describe("Authentication", () => {

        it("should reject booking without a token", async () => {
            const response = await request(app)
                .post(`/api/events/${eventId}/book`)
                .send({ tickets: 2 });

            assert.equal(response.status, 401);
        });

        it("should reject viewing bookings without a token", async () => {
            const response = await request(app)
                .get("/api/bookings/me");

            assert.equal(response.status, 401);
        });

    });

    describe("POST /api/events/:id/book", () => {

        it("should reject zero tickets", async () => {
            const response = await request(app)
                .post(`/api/events/${eventId}/book`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({ tickets: 0 });

            assert.equal(response.status, 400);
        });

        it("should reject a fractional ticket quantity", async () => {
            const response = await request(app)
                .post(`/api/events/${eventId}/book`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({ tickets: 1.5 });

            assert.equal(response.status, 400);
        });

        it("should reject booking more tickets than available seats", async () => {
            const response = await request(app)
                .post(`/api/events/${eventId}/book`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({ tickets: 11 });

            assert.equal(response.status, 400);
        });

        it("should reject booking for a past event", async () => {
            const response = await request(app)
                .post(`/api/events/${pastEventId}/book`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({ tickets: 1 });

            assert.equal(response.status, 400);
        });

        it("should create a booking and reduce available seats", async () => {
            const response = await request(app)
                .post(`/api/events/${eventId}/book`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({ tickets: 2 });

            assert.equal(response.status, 201);
            assert.equal(response.body.success, true);
            assert.equal(response.body.booking.tickets, 2);

            bookingId = response.body.booking.id;

            assert.ok(bookingId);

            const events = await pool.query(
                "SELECT available_seats FROM events WHERE id = $1",
                [eventId]
            );

            assert.equal(
                Number(events.rows[0].available_seats),
                8
            );
        });

    });

    describe("GET /api/bookings/me", () => {

        it("should return only the logged-in user's bookings", async () => {
            const response = await request(app)
                .get("/api/bookings/me")
                .set("Authorization", `Bearer ${userToken}`);

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);

            assert.ok(Array.isArray(response.body.bookings));

            assert.ok(
                response.body.bookings.some(
                    booking => booking.id === bookingId
                )
            );

            assert.ok(
                response.body.bookings.every(
                    booking => booking.user_id === userId
                )
            );
        });

    });

    describe("POST /api/bookings/:id/cancel", () => {

        it("should prevent another user from cancelling the booking", async () => {
            const response = await request(app)
                .post(`/api/bookings/${bookingId}/cancel`)
                .set("Authorization", `Bearer ${otherToken}`);

            assert.equal(response.status, 403);
        });

        it("should allow the booking owner to cancel", async () => {
            const response = await request(app)
                .post(`/api/bookings/${bookingId}/cancel`)
                .set("Authorization", `Bearer ${userToken}`);

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);

            const bookings = await pool.query(
                "SELECT status FROM bookings WHERE id = $1",
                [bookingId]
            );

            assert.equal(
                bookings.rows[0].status,
                "cancelled"
            );
        });

        it("should restore the event's available seats after cancellation", async () => {
            const events = await pool.query(
                "SELECT available_seats FROM events WHERE id = $1",
                [eventId]
            );

            assert.equal(
                Number(events.rows[0].available_seats),
                10
            );
        });

        it("should prevent cancelling the same booking twice", async () => {
            const response = await request(app)
                .post(`/api/bookings/${bookingId}/cancel`)
                .set("Authorization", `Bearer ${userToken}`);

            assert.equal(response.status, 400);
        });

    });

    describe("Booking reliability", () => {

        it("should prevent concurrent bookings from overselling seats", async () => {
            const attempts = [
                { token: userToken },
                { token: otherToken }
            ];

            const responses = await Promise.all(
                attempts.map(({ token }) =>
                    request(app)
                        .post(`/api/events/${eventId}/book`)
                        .set("Authorization", `Bearer ${token}`)
                        .send({ tickets: 6 })
                )
            );

            const successful = responses.filter(
                response => response.status === 201
            );

            const rejected = responses.filter(
                response => response.status === 400
            );

            assert.equal(successful.length, 1);
            assert.equal(rejected.length, 1);

            const events = await pool.query(
                "SELECT available_seats FROM events WHERE id = $1",
                [eventId]
            );

            assert.equal(
                Number(events.rows[0].available_seats),
                4
            );

            const bookings = await pool.query(
                `SELECT id, user_id, tickets
                 FROM bookings
                 WHERE event_id = $1
                   AND status = 'confirmed'`,
                [eventId]
            );

            assert.equal(bookings.rowCount, 1);
            assert.equal(bookings.rows[0].tickets, 6);

            const winnerIndex = responses.findIndex(
                response => response.status === 201
            );

            const cancelResponse = await request(app)
                .post(
                    `/api/bookings/${successful[0].body.booking.id}/cancel`
                )
                .set(
                    "Authorization",
                    `Bearer ${attempts[winnerIndex].token}`
                );

            assert.equal(cancelResponse.status, 200);

            const restoredEvents = await pool.query(
                "SELECT available_seats FROM events WHERE id = $1",
                [eventId]
            );

            assert.equal(
                Number(restoredEvents.rows[0].available_seats),
                10
            );
        });

        it("should prevent concurrent cancellation from restoring seats twice", async () => {
            const bookingResponse = await request(app)
                .post(`/api/events/${eventId}/book`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({ tickets: 2 });

            assert.equal(bookingResponse.status, 201);

            const newBookingId = bookingResponse.body.booking.id;

            const responses = await Promise.all([
                request(app)
                    .post(`/api/bookings/${newBookingId}/cancel`)
                    .set("Authorization", `Bearer ${userToken}`),

                request(app)
                    .post(`/api/bookings/${newBookingId}/cancel`)
                    .set("Authorization", `Bearer ${userToken}`)
            ]);

            const successful = responses.filter(
                response => response.status === 200
            );

            const rejected = responses.filter(
                response => response.status === 400
            );

            assert.equal(successful.length, 1);
            assert.equal(rejected.length, 1);

            const events = await pool.query(
                "SELECT available_seats FROM events WHERE id = $1",
                [eventId]
            );

            assert.equal(
                Number(events.rows[0].available_seats),
                10
            );

            const bookings = await pool.query(
                "SELECT status FROM bookings WHERE id = $1",
                [newBookingId]
            );

            assert.equal(
                bookings.rows[0].status,
                "cancelled"
            );
        });

        it("should roll back seat deductions when booking creation fails", async () => {
            const rollbackEmail =
                `booking-rollback-${randomUUID()}@example.com`;

            const user = await pool.query(
                `INSERT INTO users (name, email, password, role)
                 VALUES ($1, $2, $3, 'user')
                 RETURNING id`,
                [
                    "Rollback Test User",
                    rollbackEmail,
                    "unused-test-password"
                ]
            );

            const temporaryUserId = user.rows[0].id;

            const invalidUserToken = jwt.sign(
                {
                    id: temporaryUserId,
                    role: "user"
                },
                process.env.JWT_SECRET,
                { expiresIn: "1h" }
            );

            // Delete the user so that the booking's foreign key fails.
            await pool.query(
                "DELETE FROM users WHERE id = $1",
                [temporaryUserId]
            );

            const response = await request(app)
                .post(`/api/events/${eventId}/book`)
                .set("Authorization", `Bearer ${invalidUserToken}`)
                .send({ tickets: 1 });

            assert.equal(response.status, 500);

            const events = await pool.query(
                "SELECT available_seats FROM events WHERE id = $1",
                [eventId]
            );

            assert.equal(
                Number(events.rows[0].available_seats),
                10
            );

            const bookings = await pool.query(
                "SELECT id FROM bookings WHERE user_id = $1",
                [temporaryUserId]
            );

            assert.equal(bookings.rowCount, 0);
        });

        it("should prevent cancellation after an event has started", async () => {
            const bookingResponse = await request(app)
                .post(`/api/events/${startedEventId}/book`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({ tickets: 1 });

            assert.equal(bookingResponse.status, 201);

            const startedBookingId =
                bookingResponse.body.booking.id;

            // Simulate the event reaching its start time.
            await pool.query(
                "UPDATE events SET event_date = $1 WHERE id = $2",
                [pastDate, startedEventId]
            );

            const response = await request(app)
                .post(`/api/bookings/${startedBookingId}/cancel`)
                .set("Authorization", `Bearer ${userToken}`);

            assert.equal(response.status, 400);

            const bookings = await pool.query(
                "SELECT status FROM bookings WHERE id = $1",
                [startedBookingId]
            );

            assert.equal(
                bookings.rows[0].status,
                "confirmed"
            );

            const events = await pool.query(
                "SELECT available_seats FROM events WHERE id = $1",
                [startedEventId]
            );

            assert.equal(
                Number(events.rows[0].available_seats),
                9
            );
        });

    });

});