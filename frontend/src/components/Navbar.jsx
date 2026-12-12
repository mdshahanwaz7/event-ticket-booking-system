
import {
    Link,
    NavLink,
    useNavigate
} from "react-router-dom";

import { useAuth } from "../context/useAuth";

export default function Navbar() {
    const { user, isAuthenticated, logout } = useAuth();
    const navigate = useNavigate();

    function handleLogout() {
        logout();
        navigate("/login", { replace: true });
    }

    const navClass = ({ isActive }) =>
        `text-sm font-semibold transition ${
            isActive
                ? "text-violet-700"
                : "text-slate-600 hover:text-violet-700"
        }`;

    return (
        <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
            <div className="flex h-18 w-full items-center justify-between px-4 sm:px-6 lg:px-10 2xl:px-14">

                <Link to="/events" className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-xl font-black text-white shadow-lg shadow-violet-200">
                        E
                    </div>

                    <span className="text-xl font-extrabold tracking-tight text-slate-900">
                        Event<span className="text-violet-600">Hub</span>
                    </span>
                </Link>

                <nav className="flex items-center gap-4 sm:gap-7">
                    {isAuthenticated ? (
                        <>
                            <NavLink to="/events" className={navClass}>
                                Events
                            </NavLink>

                            {user?.role !== "admin" && (
                                <NavLink to="/my-bookings" className={navClass}>
                                    My Bookings
                                </NavLink>
                            )}

                            {user?.role === "admin" && (
                                <NavLink to="/admin" className={navClass}>
                                    Admin
                                </NavLink>
                            )}

                            <div className="hidden h-8 w-px bg-slate-200 sm:block" />

                            <span className="hidden text-sm font-semibold text-slate-700 sm:block">
                                {user?.name}
                            </span>

                            <button
                                onClick={handleLogout}
                                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            >
                                Logout
                            </button>
                        </>
                    ) : (
                        <>
                            <NavLink to="/login" className={navClass}>
                                Login
                            </NavLink>

                            <Link
                                to="/register"
                                className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-violet-200 transition hover:bg-violet-700"
                            >
                                Get Started
                            </Link>
                        </>
                    )}
                </nav>
            </div>
        </header>
    );
}
