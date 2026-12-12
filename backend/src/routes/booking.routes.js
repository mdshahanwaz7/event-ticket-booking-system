import { Router } from "express";

import {
    getMyBookings,
    cancelBooking
} from "../controllers/booking.controller.js";

import {
    authenticateToken
} from "../middleware/auth.middleware.js";

const router = Router();

router.use(authenticateToken);

router.get("/me", getMyBookings);

router.post("/:id/cancel", cancelBooking);

export default router;