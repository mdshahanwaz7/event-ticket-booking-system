import dotenv from "dotenv";
import bcrypt from "bcryptjs";

dotenv.config();

// Load database only after environment variables are loaded.
const { default: pool } = await import("../src/config/database.js");

async function seedAdmin() {
    const name = process.env.ADMIN_NAME;
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (!name || !email || !password) {
        throw new Error(
            "ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD are required."
        );
    }

    if (
        password.length < 8 ||
        password.length > 72 ||
        !/[A-Z]/.test(password) ||
        !/[a-z]/.test(password) ||
        !/[0-9]/.test(password)
    ) {
        throw new Error(
            "Admin password must contain uppercase, lowercase, a number and 8-72 characters."
        );
    }

    const [existing] = await pool.execute(
        "SELECT id, role FROM users WHERE email = ?",
        [email]
    );

    if (existing.length > 0) {
        if (existing[0].role === "admin") {
            console.log("Admin account already exists.");
            return;
        }

        throw new Error(
            "This email already belongs to a normal user. Use a different admin email."
        );
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const [result] = await pool.execute(
        `INSERT INTO users (name, email, password, role)
         VALUES (?, ?, ?, 'admin')`,
        [name, email, hashedPassword]
    );

    console.log("Admin account created successfully.");
    console.log("Admin ID:", result.insertId);
    console.log("Admin Email:", email);
    console.log("Role: admin");
}

try {
    await seedAdmin();
} catch (error) {
    console.error("Admin seed failed:", error.message);
    process.exitCode = 1;
} finally {
    await pool.end();
}