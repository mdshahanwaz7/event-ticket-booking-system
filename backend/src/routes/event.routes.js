import { Router } from "express";

import {
    createEvent,
    addSeats,
    getEvents,
    searchEvents,
    updateEvent,
    deleteEvent
} from "../controllers/event.controller.js";

import {
    bookEvent
} from "../controllers/booking.controller.js";

import {
    authenticateToken,
    requireAdmin
} from "../middleware/auth.middleware.js";

const router = Router();

router.use(authenticateToken);

router.get("/search", searchEvents);
router.get("/", getEvents);

// Booking endpoint
router.post("/:id/book", bookEvent);

// Admin-only event management
router.post("/", requireAdmin, createEvent);
router.put("/:id", requireAdmin, updateEvent);
router.delete("/:id", requireAdmin, deleteEvent);
router.post("/:id/add-seats", requireAdmin, addSeats);

export default router;