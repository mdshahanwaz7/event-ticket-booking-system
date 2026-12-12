import { useState } from "react";

import {
    Link,
    Navigate,
    useLocation,
    useNavigate
} from "react-router-dom";

import { useAuth } from "../context/useAuth";
import Alert from "../components/Alert";

export default function Login() {
    const { login, isAuthenticated, user } = useAuth();

    const navigate = useNavigate();
    const location = useLocation();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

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
        setLoading(true);

        try {
            const result = await login(email.trim(), password);

            const previousPage = location.state?.from?.pathname;

            navigate(
                result.user.role === "admin"
                    ? "/admin"
                    : previousPage || "/events",
                { replace: true }
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="mx-auto grid min-h-[75vh] max-w-5xl items-center gap-10 md:grid-cols-2">

            <div className="hidden md:block">
                <div className="inline-flex rounded-full bg-violet-100 px-4 py-2 text-xs font-bold tracking-widest text-violet-700">
                    YOUR NEXT EXPERIENCE
                </div>

                <h1 className="mt-6 text-5xl leading-tight font-black tracking-tight text-slate-900">
                    Great events.
                    <span className="block text-violet-600">
                        Unforgettable moments.
                    </span>
                </h1>

                <p className="mt-6 max-w-md text-lg leading-8 text-slate-500">
                    Sign in to discover events, reserve your tickets
                    and manage your bookings in one place.
                </p>

                <div className="mt-10 flex gap-3">
                    <div className="h-2 w-16 rounded-full bg-violet-600" />
                    <div className="h-2 w-8 rounded-full bg-violet-200" />
                    <div className="h-2 w-8 rounded-full bg-violet-200" />
                </div>
            </div>

            <div className="mx-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/60 sm:p-9">
                <div className="mb-7">
                    <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-2xl text-violet-700">
                        ✦
                    </div>

                    <p className="text-xs font-extrabold tracking-[0.2em] text-violet-600">
                        WELCOME BACK
                    </p>

                    <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-900">
                        Sign in
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                        Enter your details to continue.
                    </p>
                </div>

                {location.state?.message && (
                    <div className="mb-5">
                        <Alert type="success">
                            {location.state.message}
                        </Alert>
                    </div>
                )}

                {error && (
                    <div className="mb-5">
                        <Alert>{error}</Alert>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label
                            htmlFor="email"
                            className="mb-2 block text-sm font-bold text-slate-700"
                        >
                            Email address
                        </label>

                        <input
                            id="email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                            required
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="password"
                            className="mb-2 block text-sm font-bold text-slate-700"
                        >
                            Password
                        </label>

                        <input
                            id="password"
                            type="password"
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-xl bg-violet-600 py-3.5 font-bold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loading ? "Signing in..." : "Sign In"}
                    </button>
                </form>

                <p className="mt-7 text-center text-sm text-slate-500">
                    Don't have an account?
                    {" "}
                    <Link
                        to="/register"
                        className="font-bold text-violet-700 hover:underline"
                    >
                        Create account
                    </Link>
                </p>
            </div>
        </div>
    );
}
