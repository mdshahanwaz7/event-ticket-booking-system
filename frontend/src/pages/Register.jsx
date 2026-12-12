import { useState } from "react";

import {
    Link,
    Navigate,
    useNavigate
} from "react-router-dom";

import { useAuth } from "../context/useAuth";
import Alert from "../components/Alert";

export default function Register() {
    const { register, isAuthenticated, user } = useAuth();
    const navigate = useNavigate();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    if (isAuthenticated) {
        return (
            <Navigate
                to={user?.role === "admin" ? "/admin" : "/events"}
                replace
            />
        );
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);

        try {
            const response = await register(
                name.trim(),
                email.trim(),
                password
            );

            navigate("/login", {
                replace: true,
                state: {
                    message: response.message ||
                        "Registration successful."
                }
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="mx-auto flex min-h-[75vh] max-w-xl items-center justify-center">
            <div className="w-full rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/50 sm:p-9">

                <p className="text-xs font-extrabold tracking-[0.2em] text-violet-600">
                    JOIN EVENTHUB
                </p>

                <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-900">
                    Create your account
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                    Join us and start discovering unforgettable events.
                </p>

                {error && (
                    <div className="mt-5">
                        <Alert>{error}</Alert>
                    </div>
                )}

                <form
                    onSubmit={handleSubmit}
                    className="mt-7 space-y-5"
                >
                    <div>
                        <label htmlFor="name" className="mb-2 block text-sm font-bold text-slate-700">
                            Full name
                        </label>

                        <input
                            id="name"
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="Your full name"
                            minLength={2}
                            maxLength={100}
                            autoComplete="name"
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                            required
                        />
                    </div>

                    <div>
                        <label htmlFor="register-email" className="mb-2 block text-sm font-bold text-slate-700">
                            Email address
                        </label>

                        <input
                            id="register-email"
                            type="email"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            autoComplete="email"
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                            required
                        />
                    </div>

                    <div>
                        <label htmlFor="register-password" className="mb-2 block text-sm font-bold text-slate-700">
                            Password
                        </label>

                        <input
                            id="register-password"
                            type="password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="Create a strong password"
                            minLength={8}
                            maxLength={72}
                            pattern="(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9]).{8,72}"
                            autoComplete="new-password"
                            title="Use uppercase, lowercase, a number and at least 8 characters."
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                            required
                        />
                    </div>

                    <div>
                        <label htmlFor="confirm-password" className="mb-2 block text-sm font-bold text-slate-700">
                            Confirm password
                        </label>

                        <input
                            id="confirm-password"
                            type="password"
                            value={confirmPassword}
                            onChange={e => setConfirmPassword(e.target.value)}
                            placeholder="Enter your password again"
                            autoComplete="new-password"
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                            required
                        />
                    </div>

                    <p className="text-xs leading-5 text-slate-400">
                        Password requires at least 8 characters, an uppercase
                        letter, a lowercase letter and a number.
                    </p>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-xl bg-violet-600 py-3.5 font-bold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700 disabled:opacity-60"
                    >
                        {loading ? "Creating account..." : "Create Account"}
                    </button>
                </form>

                <p className="mt-7 text-center text-sm text-slate-500">
                    Already registered?
                    {" "}
                    <Link
                        to="/login"
                        className="font-bold text-violet-700 hover:underline"
                    >
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    );
}
