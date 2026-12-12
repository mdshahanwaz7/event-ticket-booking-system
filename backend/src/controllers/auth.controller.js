
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import pool from "../config/postgres.js";
import {
    registerSchema,
    loginSchema
} from "../validators/auth.validator.js";

// POST /api/auth/register
export const register = async (req, res) => {
    // Validate registration input.
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid registration details",
            errors: validation.error.issues.map(issue => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        });
    }

    const { name, email, password } = validation.data;

    try {
        // Hash the password before storing it.
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create a normal user account.
        // Admin accounts should be created through the protected
        // administrative setup process, not public registration.
        const result = await pool.query(
            `INSERT INTO users (
                name,
                email,
                password,
                role
            )
            VALUES ($1, $2, $3, $4)
            RETURNING
                id,
                name,
                email,
                role`,
            [name, email, hashedPassword, "user"]
        );

        return res.status(201).json({
            success: true,
            message: "User registered successfully",
            user: result.rows[0]
        });

    } catch (error) {
        // PostgreSQL unique-constraint violation.
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Email is already registered"
            });
        }

        console.error("Registration error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not register user"
        });
    }
};


// POST /api/auth/login
export const login = async (req, res) => {
    // Validate login input.
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid login details",
            errors: validation.error.issues.map(issue => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        });
    }

    const { email, password } = validation.data;

    try {
        // Retrieve the account from PostgreSQL.
        const result = await pool.query(
            `SELECT
                id,
                name,
                email,
                password,
                role
             FROM users
             WHERE email = $1`,
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const user = result.rows[0];

        // Compare the supplied password with the stored hash.
        const passwordMatches = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured");
        }

        // Generate a JWT containing the user's identity and role.
        const token = jwt.sign(
            {
                id: user.id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || "1d"
            }
        );

        // Never return the stored password hash.
        const safeUser = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        };

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: safeUser
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not log in"
        });
    }
};
