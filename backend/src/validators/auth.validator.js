import { z } from "zod";

export const registerSchema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(150),
    password: z.string()
        .min(8)
        .max(72)
        .regex(/[A-Z]/, "Password needs an uppercase letter")
        .regex(/[a-z]/, "Password needs a lowercase letter")
        .regex(/[0-9]/, "Password needs a number")
});

export const loginSchema = z.object({
    email: z.string().trim().email().max(150),
    password: z.string().min(1)
});
