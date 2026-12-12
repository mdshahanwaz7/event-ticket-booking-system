
import pool from "../config/postgres.js";

// POST /api/events/:id/book
// Create a booking and reduce the event's available seats.
export const bookEvent = async (req, res) => {
    const userId = Number(req.user?.id);
    const eventId = Number(req.params.id);
    const tickets = Number(req.body?.tickets);

    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(401).json({
            success: false,
            message: "Invalid user authentication"
        });
    }

    if (!Number.isInteger(eventId) || eventId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid event ID"
        });
    }

    if (!Number.isInteger(tickets) || tickets <= 0) {
        return res.status(400).json({
            success: false,
            message: "Ticket quantity must be a positive whole number"
        });
    }

    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        // Lock the event to prevent concurrent bookings from
        // overselling the available seats.
        const eventResult = await client.query(
            `SELECT
                id,
                ticket_price,
                available_seats,
                is_deleted,
                (event_date > CURRENT_TIMESTAMP) AS is_upcoming
             FROM events
             WHERE id = $1
             FOR UPDATE`,
            [eventId]
        );

        if (eventResult.rowCount === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        const event = eventResult.rows[0];

        if (Number(event.is_deleted) === 1) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        if (event.is_upcoming !== true) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Cannot book tickets for a past or started event"
            });
        }

        if (Number(event.available_seats) < tickets) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Not enough seats available"
            });
        }

        // Deduct the seats inside the same transaction.
        const seatUpdate = await client.query(
            `UPDATE events
             SET available_seats = available_seats - $1
             WHERE id = $2
               AND available_seats >= $1
               AND event_date > CURRENT_TIMESTAMP
               AND COALESCE(is_deleted, 0) = 0
             RETURNING id`,
            [tickets, eventId]
        );

        if (seatUpdate.rowCount !== 1) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Unable to reserve the requested seats"
            });
        }

        // Preserve the ticket price at the time of booking.
        const ticketPrice = Number(event.ticket_price);
        const totalPrice = (ticketPrice * tickets).toFixed(2);

        // Insert the booking and retrieve its generated ID.
        const bookingResult = await client.query(
            `INSERT INTO bookings (
                user_id,
                event_id,
                tickets,
                ticket_price,
                total_price
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING
                id,
                user_id,
                event_id,
                tickets,
                ticket_price,
                total_price,
                status,
                booked_at`,
            [userId, eventId, tickets, ticketPrice, totalPrice]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: "Booking created successfully",
            booking: bookingResult.rows[0]
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Create booking error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not create booking"
        });

    } finally {
        client?.release();
    }
};


// GET /api/bookings/me
// Return bookings belonging only to the logged-in user.
export const getMyBookings = async (req, res) => {
    const userId = Number(req.user?.id);

    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(401).json({
            success: false,
            message: "Invalid user authentication"
        });
    }

    try {
        const result = await pool.query(
            `SELECT
                b.id,
                b.user_id,
                b.event_id,
                b.tickets,
                b.ticket_price,
                b.total_price,
                b.status,
                b.booked_at,
                e.name AS event_name,
                e.description AS event_description,
                e.venue,
                e.category,
                e.event_date
             FROM bookings b
             INNER JOIN events e
                ON e.id = b.event_id
             WHERE b.user_id = $1
             ORDER BY b.booked_at DESC`,
            [userId]
        );

        return res.status(200).json({
            success: true,
            bookings: result.rows
        });

    } catch (error) {
        console.error("Get bookings error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not retrieve bookings"
        });
    }
};


// POST /api/bookings/:id/cancel
// Cancel a booking, but only when the logged-in user owns it
// and the associated event has not started.
export const cancelBooking = async (req, res) => {
    const userId = Number(req.user?.id);
    const bookingId = Number(req.params.id);

    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(401).json({
            success: false,
            message: "Invalid user authentication"
        });
    }

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid booking ID"
        });
    }

    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        // Lock the booking row to prevent duplicate cancellation.
        const bookingResult = await client.query(
            `SELECT
                id,
                user_id,
                event_id,
                tickets,
                status
             FROM bookings
             WHERE id = $1
             FOR UPDATE`,
            [bookingId]
        );

        if (bookingResult.rowCount === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookingResult.rows[0];

        // Only the booking owner can cancel the booking.
        if (Number(booking.user_id) !== userId) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(403).json({
                success: false,
                message: "You cannot cancel another user's booking"
            });
        }

        // Prevent cancellation of an already cancelled booking.
        if (booking.status !== "confirmed") {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Booking has already been cancelled"
            });
        }

        // Lock the associated event and check whether it has started.
        const eventResult = await client.query(
            `SELECT
                id,
                event_date,
                total_seats,
                available_seats,
                (event_date > CURRENT_TIMESTAMP) AS is_upcoming
             FROM events
             WHERE id = $1
             FOR UPDATE`,
            [booking.event_id]
        );

        if (eventResult.rowCount === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Associated event not found"
            });
        }

        const event = eventResult.rows[0];

        if (event.is_upcoming !== true) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Cannot cancel booking after the event has started"
            });
        }

        // Update the booking status.
        const cancelResult = await client.query(
            `UPDATE bookings
             SET status = 'cancelled'
             WHERE id = $1
               AND status = 'confirmed'
             RETURNING id`,
            [bookingId]
        );

        if (cancelResult.rowCount !== 1) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Booking could not be cancelled"
            });
        }

        // Restore the booked seats without exceeding event capacity.
        await client.query(
            `UPDATE events
             SET available_seats = LEAST(
                 total_seats,
                 available_seats + $1
             )
             WHERE id = $2`,
            [booking.tickets, booking.event_id]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        return res.status(200).json({
            success: true,
            message: "Booking cancelled successfully"
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Cancel booking error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not cancel booking"
        });

    } finally {
        client?.release();
    }
};
