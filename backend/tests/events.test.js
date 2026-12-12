import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

import app from "../src/app.js";
import pool from "../src/config/postgres.js";

const uniqueId = randomUUID();

const adminEmail = `admin-${uniqueId}@example.com`;
const userEmail = `user-${uniqueId}@example.com`;

const eventCode = `EVT-${uniqueId.slice(0, 8).toUpperCase()}`;

const futureDate = new Date(
    Date.now() + 30 * 24 * 60 * 60 * 1000
).toISOString();

let adminToken;
let userToken;
let eventId;

const eventData = {
    eventCode,
    name: "Test Music Festival",
    description: "An event created for API testing",
    venue: "Mumbai Test Arena",
    category: "concert",
    eventDate: futureDate,
    ticketPrice: 999.00,
    totalSeats: 100
};

before(async () => {
    const hashedPassword = await bcrypt.hash(
        "TestPassword123!",
        10
    );

    const adminResult = await pool.query(
        `INSERT INTO users (name, email, password, role)
         VALUES ($1, $2, $3, 'admin')
         RETURNING id`,
        ["Test Admin", adminEmail, hashedPassword]
    );

    const userResult = await pool.query(
        `INSERT INTO users (name, email, password, role)
         VALUES ($1, $2, $3, 'user')
         RETURNING id`,
        ["Test User", userEmail, hashedPassword]
    );

    adminToken = jwt.sign(
        { id: adminResult.rows[0].id, role: "admin" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );

    userToken = jwt.sign(
        { id: userResult.rows[0].id, role: "user" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );
});

after(async () => {
    try {
        await pool.query(
            "DELETE FROM events WHERE event_code = $1",
            [eventCode]
        );

        await pool.query(
            `DELETE FROM users
             WHERE email IN ($1, $2)`,
            [adminEmail, userEmail]
        );
    } finally {
        await pool.end();
    }
});

describe("Events API", () => {

    describe("Authentication and authorization", () => {

        it("should reject event listing without a token", async () => {
            const response = await request(app)
                .get("/api/events");

            assert.equal(response.status, 401);
        });

        it("should reject event creation without a token", async () => {
            const response = await request(app)
                .post("/api/events")
                .send(eventData);

            assert.equal(response.status, 401);
        });

        it("should prevent a normal user from creating events", async () => {
            const response = await request(app)
                .post("/api/events")
                .set("Authorization", `Bearer ${userToken}`)
                .send(eventData);

            assert.equal(response.status, 403);
        });

    });

    describe("POST /api/events", () => {

        it("should allow an admin to create an event", async () => {
            const response = await request(app)
                .post("/api/events")
                .set("Authorization", `Bearer ${adminToken}`)
                .send(eventData);

            assert.equal(response.status, 201);
            assert.equal(response.body.success, true);

            eventId = response.body.event.id;
            assert.ok(eventId);
        });

        it("should reject an event with a duplicate event code", async () => {
            const response = await request(app)
                .post("/api/events")
                .set("Authorization", `Bearer ${adminToken}`)
                .send(eventData);

            assert.equal(response.status, 409);
        });

        it("should reject invalid event details", async () => {
            const response = await request(app)
                .post("/api/events")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    ...eventData,
                    ticketPrice: -100,
                    totalSeats: 0
                });

            assert.equal(response.status, 400);
        });

    });

    describe("GET /api/events", () => {

        it("should return upcoming events to an authenticated user", async () => {
            const response = await request(app)
                .get("/api/events")
                .set("Authorization", `Bearer ${userToken}`);

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);
            assert.ok(Array.isArray(response.body.events));

            const createdEvent = response.body.events.find(
                event => event.id === eventId
            );

            assert.ok(createdEvent);
        });

    });

    describe("GET /api/events/search", () => {

        it("should search events by name", async () => {
            const response = await request(app)
                .get("/api/events/search")
                .query({ name: "Test Music Festival" })
                .set("Authorization", `Bearer ${userToken}`);

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);
            assert.ok(Array.isArray(response.body.events));

            assert.ok(
                response.body.events.some(
                    event => event.id === eventId
                )
            );
        });
        it("should include events throughout the selected end date", async () => {
    const eventDay = futureDate.slice(0, 10);

    const response = await request(app)
        .get("/api/events/search")
        .query({
            startDate: eventDay,
            endDate: eventDay
        })
        .set("Authorization", `Bearer ${userToken}`);

    assert.equal(response.status, 200);

    assert.ok(
        response.body.events.some(
            event => event.id === eventId
        )
    );
});

    });
            it("should search events within a date range", async () => {
            const startDate = new Date(
                Date.now() + 29 * 24 * 60 * 60 * 1000
            ).toISOString();

            const endDate = new Date(
                Date.now() + 31 * 24 * 60 * 60 * 1000
            ).toISOString();

            const response = await request(app)
                .get("/api/events/search")
                .query({ startDate, endDate })
                .set("Authorization", `Bearer ${userToken}`);

            assert.equal(response.status, 200);

            assert.ok(
                response.body.events.some(
                    event => event.id === eventId
                )
            );
        });

        it("should exclude events outside the requested date range", async () => {
            const startDate = new Date(
                Date.now() + 31 * 24 * 60 * 60 * 1000
            ).toISOString();

            const endDate = new Date(
                Date.now() + 32 * 24 * 60 * 60 * 1000
            ).toISOString();

            const response = await request(app)
                .get("/api/events/search")
                .query({ startDate, endDate })
                .set("Authorization", `Bearer ${userToken}`);

            assert.equal(response.status, 200);

            assert.ok(
                !response.body.events.some(
                    event => event.id === eventId
                )
            );
        });

        it("should search events within a price range", async () => {
            const response = await request(app)
                .get("/api/events/search")
                .query({ minPrice: 900, maxPrice: 1000 })
                .set("Authorization", `Bearer ${userToken}`);

            assert.equal(response.status, 200);

            assert.ok(
                response.body.events.some(
                    event => event.id === eventId
                )
            );
        });

        it("should exclude events outside the requested price range", async () => {
            const response = await request(app)
                .get("/api/events/search")
                .query({ minPrice: 1000 })
                .set("Authorization", `Bearer ${userToken}`);

            assert.equal(response.status, 200);

            assert.ok(
                !response.body.events.some(
                    event => event.id === eventId
                )
            );
        });
            describe("POST /api/events/:id/add-seats", () => {

        it("should allow an admin to add seats to an event", async () => {
            const response = await request(app)
                .post(`/api/events/${eventId}/add-seats`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ seats: 25 });

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);

            const result = await pool.query(
                `SELECT total_seats, available_seats
                 FROM events
                 WHERE id = $1`,
                [eventId]
            );

            assert.equal(Number(result.rows[0].total_seats), 125);
            assert.equal(Number(result.rows[0].available_seats), 125);
        });

        it("should reject adding zero seats", async () => {
            const response = await request(app)
                .post(`/api/events/${eventId}/add-seats`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ seats: 0 });

            assert.equal(response.status, 400);
        });

        it("should prevent a normal user from adding seats", async () => {
            const response = await request(app)
                .post(`/api/events/${eventId}/add-seats`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({ seats: 25 });

            assert.equal(response.status, 403);
        });

    });

    describe("PUT /api/events/:id", () => {

        it("should allow an admin to update an event", async () => {
            const response = await request(app)
                .put(`/api/events/${eventId}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    name: "Updated Test Music Festival"
                });

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);
        });

        it("should prevent a normal user from updating an event", async () => {
            const response = await request(app)
                .put(`/api/events/${eventId}`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    name: "Unauthorized Update"
                });

            assert.equal(response.status, 403);
        });

    });

    describe("DELETE /api/events/:id", () => {

        it("should allow an admin to delete an event", async () => {
            const response = await request(app)
                .delete(`/api/events/${eventId}`)
                .set("Authorization", `Bearer ${adminToken}`);

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);
        });

    });

});