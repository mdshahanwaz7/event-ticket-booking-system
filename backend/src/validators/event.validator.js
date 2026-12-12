import { z } from "zod";

const categories = [
    "concert",
    "conference",
    "sports",
    "theatre",
    "other"
];

export const createEventSchema = z.object({
    eventCode: z.string().trim().min(2).max(50),
    name: z.string().trim().min(2).max(200),
    description: z.string().optional().nullable(),
    venue: z.string().trim().min(2).max(255),
    category: z.enum(categories),
    eventDate: z.string().min(1),
    ticketPrice: z.coerce.number().nonnegative(),
    totalSeats: z.coerce.number().int().positive()
}).superRefine((data, ctx) => {
    if (Number.isNaN(Date.parse(data.eventDate))) {
        ctx.addIssue({
            code: "custom",
            path: ["eventDate"],
            message: "Invalid event date"
        });
    } else if (new Date(data.eventDate) <= new Date()) {
        ctx.addIssue({
            code: "custom",
            path: ["eventDate"],
            message: "Event date must be in the future"
        });
    }
});

export const updateEventSchema = z.object({
    eventCode: z.string().trim().min(2).max(50).optional(),
    name: z.string().trim().min(2).max(200).optional(),
    description: z.string().optional().nullable(),
    venue: z.string().trim().min(2).max(255).optional(),
    category: z.enum(categories).optional(),
    eventDate: z.string().min(1).optional(),
    ticketPrice: z.coerce.number().nonnegative().optional(),
    totalSeats: z.coerce.number().int().positive().optional()
}).strict().refine(data => Object.keys(data).length > 0, {
    message: "At least one field is required"
});
export const addSeatsSchema = z.object({
    seats: z.coerce.number().int().positive()
}).strict();