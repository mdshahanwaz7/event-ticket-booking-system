import pool from "../config/postgres.js";

import {
    createEventSchema,
    addSeatsSchema,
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

        // Text filters
        for (const [key, column] of Object.entries(allowedFilters)) {
            const value = req.query[key];

            if (value === undefined) continue;

            if (typeof value !== "string") {
                return res.status(400).json({
                    success: false,
                    message: `Invalid ${key} filter`
                });
            }

            if (value.trim()) {
                values.push(`%${value.trim()}%`);

                conditions.push(
                    `${column} ILIKE $${values.length}`
                );
            }
        }

        // Date filters
        // Date filters
for (const key of ["startDate", "endDate"]) {
    const value = req.query[key];

    if (value === undefined || value === "") continue;

    if (typeof value !== "string") {
        return res.status(400).json({
            success: false,
            message: `Invalid ${key}`
        });
    }

    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
    const date = new Date(value);

    if (
        Number.isNaN(date.getTime()) ||
        (dateOnly && date.toISOString().slice(0, 10) !== value)
    ) {
        return res.status(400).json({
            success: false,
            message: `Invalid ${key}`
        });
    }

    values.push(dateOnly ? value : date);

    const parameter = `$${values.length}`;

    if (key === "startDate") {
        conditions.push(
            dateOnly
                ? `event_date >= ${parameter}::date`
                : `event_date >= ${parameter}`
        );
    } else {
        conditions.push(
            dateOnly
                ? `event_date < (${parameter}::date + INTERVAL '1 day')`
                : `event_date <= ${parameter}`
        );
    }
}

        if (
            req.query.startDate &&
            req.query.endDate &&
            new Date(req.query.startDate) >
                new Date(req.query.endDate)
        ) {
            return res.status(400).json({
                success: false,
                message: "Start date cannot be after end date"
            });
        }

        // Price filters
        for (const key of ["minPrice", "maxPrice"]) {
            const value = req.query[key];

            if (value === undefined || value === "") continue;

            const price = Number(value);

            if (!Number.isFinite(price) || price < 0) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid ${key}`
                });
            }

            values.push(price);

            conditions.push(
                key === "minPrice"
                    ? `ticket_price >= $${values.length}`
                    : `ticket_price <= $${values.length}`
            );
        }

        if (
            req.query.minPrice !== undefined &&
            req.query.maxPrice !== undefined &&
            req.query.minPrice !== "" &&
            req.query.maxPrice !== "" &&
            Number(req.query.minPrice) > Number(req.query.maxPrice)
        ) {
            return res.status(400).json({
                success: false,
                message: "Minimum price cannot exceed maximum price"
            });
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
export async function addSeats(req, res) {
    const validation = addSeatsSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Seat quantity must be a positive integer",
            errors: validation.error.flatten().fieldErrors
        });
    }

    const eventId = Number(req.params.id);

    if (!Number.isSafeInteger(eventId) || eventId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid event ID"
        });
    }

    let client;

    try {
        client = await pool.connect();

        await client.query("BEGIN");

        // Lock the event row to prevent concurrent seat updates.
        const existing = await client.query(
            `SELECT id
             FROM events
             WHERE id = $1
               AND COALESCE(is_deleted, 0) = 0
             FOR UPDATE`,
            [eventId]
        );

        if (existing.rowCount === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        const updated = await client.query(
            `UPDATE events
             SET total_seats = total_seats + $1,
                 available_seats = available_seats + $1
             WHERE id = $2
             RETURNING *`,
            [validation.data.seats, eventId]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Seats added successfully",
            event: updated.rows[0]
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        if (error.code === "22003") {
            return res.status(400).json({
                success: false,
                message: "Seat count exceeds the supported limit"
            });
        }

        console.error("Add seats error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not add seats"
        });

    } finally {
        client?.release();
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