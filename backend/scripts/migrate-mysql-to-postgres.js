import mysqlPool from "../src/config/database.js";
import pgPool from "../src/config/postgres.js";

async function migrateDatabase() {
    let sourceConnection;
    let targetClient;

    let sourceTransaction = false;
    let targetTransaction = false;

    try {
        console.log("\n========== MYSQL TO POSTGRESQL MIGRATION ==========\n");

        // 1. Connect to both databases.
        sourceConnection = await mysqlPool.getConnection();
        targetClient = await pgPool.connect();

        console.log("MySQL connected.");
        console.log("PostgreSQL connected.");

        // 2. Read a consistent snapshot from MySQL.
        await sourceConnection.beginTransaction();
        sourceTransaction = true;

        const [users] = await sourceConnection.query(`
            SELECT
                id,
                name,
                email,
                password,
                role,
                DATE_FORMAT(
                    created_at,
                    '%Y-%m-%d %H:%i:%s'
                ) AS created_at
            FROM users
            ORDER BY id
        `);

        const [events] = await sourceConnection.query(`
            SELECT
                id,
                event_code,
                name,
                description,
                venue,
                category,
                DATE_FORMAT(
                    event_date,
                    '%Y-%m-%d %H:%i:%s'
                ) AS event_date,
                ticket_price,
                total_seats,
                available_seats,
                is_deleted,
                DATE_FORMAT(
                    created_at,
                    '%Y-%m-%d %H:%i:%s'
                ) AS created_at
            FROM events
            ORDER BY id
        `);

        const [bookings] = await sourceConnection.query(`
            SELECT
                id,
                user_id,
                event_id,
                tickets,
                ticket_price,
                total_price,
                status,
                DATE_FORMAT(
                    booked_at,
                    '%Y-%m-%d %H:%i:%s'
                ) AS booked_at
            FROM bookings
            ORDER BY id
        `);

        await sourceConnection.commit();
        sourceTransaction = false;

        console.log("\nMySQL records retrieved:");

        console.log("Users:", users.length);
        console.log("Events:", events.length);
        console.log("Bookings:", bookings.length);

        // 3. Start the PostgreSQL transaction.
        await targetClient.query("BEGIN");
        targetTransaction = true;

        // 4. Prevent accidental overwrite or duplicate migration.
        const targetCountsResult = await targetClient.query(`
            SELECT
                (SELECT COUNT(*) FROM users) AS users,
                (SELECT COUNT(*) FROM events) AS events,
                (SELECT COUNT(*) FROM bookings) AS bookings
        `);

        const targetCounts = targetCountsResult.rows[0];

        const targetIsEmpty = Object.values(targetCounts)
            .every(count => Number(count) === 0);

        if (!targetIsEmpty) {
            throw new Error(
                "PostgreSQL target is not empty. Migration stopped."
            );
        }

        // 5. Copy users.
        console.log("\nMigrating users...");

        for (const user of users) {
            await targetClient.query(
                `INSERT INTO users (
                    id,
                    name,
                    email,
                    password,
                    role,
                    created_at
                )
                VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                    user.id,
                    user.name,
                    user.email,
                    user.password,
                    user.role,
                    user.created_at
                ]
            );
        }

        console.log(`${users.length} users migrated.`);

        // 6. Copy events.
        console.log("\nMigrating events...");

        for (const event of events) {
            await targetClient.query(
                `INSERT INTO events (
                    id,
                    event_code,
                    name,
                    description,
                    venue,
                    category,
                    event_date,
                    ticket_price,
                    total_seats,
                    available_seats,
                    is_deleted,
                    created_at
                )
                VALUES (
                    $1, $2, $3, $4, $5, $6,
                    $7, $8, $9, $10, $11, $12
                )`,
                [
                    event.id,
                    event.event_code,
                    event.name,
                    event.description,
                    event.venue,
                    event.category,
                    event.event_date,
                    event.ticket_price,
                    event.total_seats,
                    event.available_seats,
                    event.is_deleted,
                    event.created_at
                ]
            );
        }

        console.log(`${events.length} events migrated.`);

        // 7. Copy bookings after users and events.
        console.log("\nMigrating bookings...");

        for (const booking of bookings) {
            await targetClient.query(
                `INSERT INTO bookings (
                    id,
                    user_id,
                    event_id,
                    tickets,
                    ticket_price,
                    total_price,
                    status,
                    booked_at
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                [
                    booking.id,
                    booking.user_id,
                    booking.event_id,
                    booking.tickets,
                    booking.ticket_price,
                    booking.total_price,
                    booking.status,
                    booking.booked_at
                ]
            );
        }

        console.log(`${bookings.length} bookings migrated.`);

        // 8. Reset identity sequences after preserving IDs.
        console.log("\nResetting identity sequences...");

        for (const table of ["users", "events", "bookings"]) {
            const result = await targetClient.query(
                `SELECT setval(
                    pg_get_serial_sequence($1, 'id'),
                    COALESCE(MAX(id), 1),
                    COUNT(*) > 0
                )
                FROM ${table}`,
                [`public.${table}`]
            );

            console.log(`${table} sequence reset.`);
        }

        // 9. Verify destination record counts.
        const verification = await targetClient.query(`
            SELECT
                (SELECT COUNT(*) FROM users) AS users,
                (SELECT COUNT(*) FROM events) AS events,
                (SELECT COUNT(*) FROM bookings) AS bookings
        `);

        const counts = verification.rows[0];

        if (
            Number(counts.users) !== users.length ||
            Number(counts.events) !== events.length ||
            Number(counts.bookings) !== bookings.length
        ) {
            throw new Error(
                "Migration verification failed. Record counts do not match."
            );
        }

        // 10. Commit everything only after successful verification.
        await targetClient.query("COMMIT");
        targetTransaction = false;

        console.log("\n========== MIGRATION SUCCESS ==========");

        console.table([
            {
                table: "users",
                mysql: users.length,
                postgresql: counts.users
            },
            {
                table: "events",
                mysql: events.length,
                postgresql: counts.events
            },
            {
                table: "bookings",
                mysql: bookings.length,
                postgresql: counts.bookings
            }
        ]);

        console.log("All records migrated and verified.");

    } catch (error) {
        if (targetTransaction && targetClient) {
            await targetClient.query("ROLLBACK").catch(() => {});
        }

        if (sourceTransaction && sourceConnection) {
            await sourceConnection.rollback().catch(() => {});
        }

        console.error("\nMIGRATION FAILED:");
        console.error(error.message);

        process.exitCode = 1;

    } finally {
        sourceConnection?.release();
        targetClient?.release();

        await Promise.all([
            mysqlPool.end(),
            pgPool.end()
        ]);
    }
}

await migrateDatabase();