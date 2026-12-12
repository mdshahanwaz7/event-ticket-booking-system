
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import app from "../src/app.js";
import pool from "../src/config/postgres.js";

const testEmail = `test-${Date.now()}@example.com`;
const testPassword = "StrongPass123!";

after(async () => {
    try {
        await pool.query(
            "DELETE FROM users WHERE email = $1",
            [testEmail]
        );
    } finally {
        await pool.end();
    }
});

describe("Authentication API", () => {

    describe("POST /api/auth/register", () => {

        it("should reject an invalid email", async () => {
            const response = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Test User",
                    email: "invalid-email",
                    password: testPassword
                });

            assert.equal(response.status, 400);
        });

        it("should reject a weak password", async () => {
            const response = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Test User",
                    email: testEmail,
                    password: "123"
                });

            assert.equal(response.status, 400);
        });

        it("should reject missing registration fields", async () => {
            const response = await request(app)
                .post("/api/auth/register")
                .send({
                    email: testEmail
                });

            assert.equal(response.status, 400);
        });

        it("should register a user successfully", async () => {
            const response = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Test User",
                    email: testEmail,
                    password: testPassword
                });

            assert.equal(response.status, 201);
            assert.equal(response.body.success, true);
            assert.equal(response.body.user.email, testEmail);
            assert.equal(response.body.user.name, "Test User");
            assert.equal(response.body.user.role, "user");
            assert.equal(response.body.user.password, undefined);

            // Verify the user directly in PostgreSQL.
            const usersResult = await pool.query(
                `SELECT password
                 FROM users
                 WHERE email = $1`,
                [testEmail]
            );

            assert.equal(usersResult.rows.length, 1);

            const storedPassword = usersResult.rows[0].password;

            // Ensure the password is hashed.
            assert.notEqual(storedPassword, testPassword);

            const passwordMatches = await bcrypt.compare(
                testPassword,
                storedPassword
            );

            assert.equal(passwordMatches, true);
        });

        it("should reject duplicate email registration", async () => {
            const response = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Another User",
                    email: testEmail,
                    password: testPassword
                });

            assert.equal(response.status, 409);
            assert.equal(response.body.success, false);
        });
    });

    describe("POST /api/auth/login", () => {

        it("should reject missing login credentials", async () => {
            const response = await request(app)
                .post("/api/auth/login")
                .send({
                    email: testEmail
                });

            assert.equal(response.status, 400);
        });

        it("should log in successfully and return a valid JWT", async () => {
            const response = await request(app)
                .post("/api/auth/login")
                .send({
                    email: testEmail,
                    password: testPassword
                });

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);
            assert.ok(response.body.token);
            assert.equal(response.body.user.email, testEmail);

            const decoded = jwt.verify(
                response.body.token,
                process.env.JWT_SECRET
            );

            assert.equal(decoded.role, "user");
            assert.equal(decoded.id, response.body.user.id);
        });

        it("should reject an incorrect password", async () => {
            const response = await request(app)
                .post("/api/auth/login")
                .send({
                    email: testEmail,
                    password: "WrongPassword123!"
                });

            assert.equal(response.status, 401);
            assert.equal(response.body.success, false);
        });

        it("should reject an unregistered email", async () => {
            const response = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "unknown-user@example.com",
                    password: testPassword
                });

            assert.equal(response.status, 401);
        });
    });
});
