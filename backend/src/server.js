import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import pool from "./config/postgres.js";

const PORT = Number(process.env.PORT || 5000);

const startServer = async () => {
    try {
        await pool.query("SELECT 1");

        console.log("PostgreSQL connected successfully");

        const server = app.listen(PORT, () => {
            console.log(
                `Server running on http://localhost:${PORT}`
            );
        });

        const shutdown = async () => {
            console.log("Shutting down server...");

            server.close(async () => {
                await pool.end();
                process.exit(0);
            });
        };

        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);

    } catch (error) {
        console.error(
            "Server startup failed:",
            error.message
        );

        await pool.end();
        process.exit(1);
    }
};

startServer();
