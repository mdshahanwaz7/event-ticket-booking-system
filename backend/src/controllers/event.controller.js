import pool from "../config/postgres.js";

import {
    createEventSchema,
    updateEventSchema
} from "../validators/event.validator.js";

function toPostgresDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        throw new Error("Invalid event date");
    }

    return date;
}

export async function createEvent(req, res) {
    const validation = createEventSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid event details",
            errors: validation.error.flatten().fieldErrors
        });
    }

    const data = validation.data;

    try {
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
            RETURNING *`,
            [
                data.eventCode,
                data.name,
                data.description ?? null,
                data.venue,
                data.category,
                toPostgresDate(data.eventDate),
                data.ticketPrice,
                data.totalSeats
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Event created successfully",
            event: result.rows[0]
        });

    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Event code already exists"
            });
        }

        console.error("Create event error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not create event"
        });
    }
}

export async function getEvents(req, res) {
    try {
        const result = await pool.query(
            `SELECT *
             FROM events
             WHERE COALESCE(is_deleted, 0) = 0
               AND event_date > CURRENT_TIMESTAMP
             ORDER BY event_date ASC`
        );

        return res.status(200).json({
            success: true,
            events: result.rows
        });

    } catch (error) {
        console.error("Get events error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not retrieve events"
        });
    }
}

export async function searchEvents(req, res) {
    try {
        const conditions = [
            "COALESCE(is_deleted, 0) = 0",
            "event_date > CURRENT_TIMESTAMP"
        ];

        const values = [];

        const allowedFilters = {
            name: "name",
            venue: "venue",
            category: "category"
        };

        for (const [key, column] of Object.entries(allowedFilters)) {
            const value = req.query[key];

            if (typeof value === "string" && value.trim()) {
                values.push(`%${value.trim()}%`);

                conditions.push(
                    `${column} ILIKE $${values.length}`
                );
            }
        }

        const result = await pool.query(
            `SELECT *
             FROM events
             WHERE ${conditions.join(" AND ")}
             ORDER BY event_date ASC`,
            values
        );

        return res.status(200).json({
            success: true,
            events: result.rows
        });

    } catch (error) {
        console.error("Search events error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not search events"
        });
    }
}

export async function updateEvent(req, res) {
    const validation = updateEventSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid event details",
            errors: validation.error.flatten().fieldErrors
        });
    }

    const data = validation.data;

    const columnMap = {
        eventCode: "event_code",
        name: "name",
        description: "description",
        venue: "venue",
        category: "category",
        eventDate: "event_date",
        ticketPrice: "ticket_price",
        totalSeats: "total_seats"
    };

    let client;

    try {
        client = await pool.connect();
        await client.query("BEGIN");

        // Lock event row to coordinate admin updates with bookings.
        const existing = await client.query(
            `SELECT *
             FROM events
             WHERE id = $1
               AND COALESCE(is_deleted, 0) = 0
             FOR UPDATE`,
            [req.params.id]
        );

        if (existing.rowCount === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        const currentEvent = existing.rows[0];

        const updates = [];
        const values = [];

        for (const [key, value] of Object.entries(data)) {
            const column = columnMap[key];

            values.push(
                key === "eventDate"
                    ? toPostgresDate(value)
                    : value
            );

            updates.push(`${column} = $${values.length}`);
        }

        if (data.totalSeats !== undefined) {
            const bookedSeats =
                currentEvent.total_seats -
                currentEvent.available_seats;

            if (data.totalSeats < bookedSeats) {
                await client.query("ROLLBACK");

                return res.status(400).json({
                    success: false,
                    message:
                        "Total seats cannot be less than already booked seats"
                });
            }

            values.push(data.totalSeats - bookedSeats);

            updates.push(
                `available_seats = $${values.length}`
            );
        }

        values.push(req.params.id);

        const updated = await client.query(
            `UPDATE events
             SET ${updates.join(", ")}
             WHERE id = $${values.length}
             RETURNING *`,
            values
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Event updated successfully",
            event: updated.rows[0]
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Event code already exists"
            });
        }

        console.error("Update event error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not update event"
        });

    } finally {
        client?.release();
    }
}

export async function deleteEvent(req, res) {
    try {
        const result = await pool.query(
            `UPDATE events
             SET is_deleted = 1
             WHERE id = $1
               AND COALESCE(is_deleted, 0) = 0
             RETURNING id`,
            [req.params.id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Event deleted successfully"
        });

    } catch (error) {
        console.error("Delete event error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not delete event"
        });
    }
}