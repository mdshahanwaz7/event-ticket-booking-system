
import { useCallback, useEffect, useState } from "react";

import {
    bookingApi
} from "../services/api";

import { formatDate } from "../utils/dateUtils";

import Loading from "../components/Loading";
import Alert from "../components/Alert";

export default function Mybooking() {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [cancellingId, setCancellingId] = useState(null);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const fetchBookings = useCallback(async () => {
        return bookingApi.getMyBookings();
    }, []);

    const loadBookings = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await fetchBookings();
            setBookings(response.bookings || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [fetchBookings]);

    useEffect(() => {
        let active = true;

        fetchBookings()
            .then((response) => {
                if (active) {
                    setBookings(response.bookings || []);
                }
            })
            .catch((err) => {
                if (active) {
                    setError(err.message);
                }
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, [fetchBookings]);

    async function handleCancel(bookingId) {
        const confirmed = window.confirm(
            "Are you sure you want to cancel this booking?"
        );

        if (!confirmed) return;

        setCancellingId(bookingId);
        setError("");
        setMessage("");

        try {
            const response = await bookingApi.cancelBooking(bookingId);

            setMessage(
                response.message || "Booking cancelled successfully."
            );

            await loadBookings();
        } catch (err) {
            setError(err.message);
        } finally {
            setCancellingId(null);
        }
    }

    const confirmedCount = bookings.filter(
        booking => booking.status === "confirmed"
    ).length;

    const cancelledCount = bookings.filter(
        booking => booking.status === "cancelled"
    ).length;

    if (loading) {
        return <Loading text="Loading your bookings..." />;
    }

    return (
        <div className="space-y-8">

            <section>
                <p className="text-xs font-extrabold tracking-[0.2em] text-violet-600">
                    YOUR ACCOUNT
                </p>

                <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
                    My Bookings
                </h1>

                <p className="mt-3 text-slate-500">
                    View and manage all your event reservations.
                </p>
            </section>

            {error && <Alert>{error}</Alert>}
            {message && <Alert type="success">{message}</Alert>}

            <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-medium text-slate-500">
                        Total bookings
                    </p>

                    <p className="mt-2 text-3xl font-black text-slate-900">
                        {bookings.length}
                    </p>
                </div>

                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5">
                    <p className="text-sm font-medium text-emerald-700">
                        Confirmed
                    </p>

                    <p className="mt-2 text-3xl font-black text-emerald-800">
                        {confirmedCount}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-medium text-slate-500">
                        Cancelled
                    </p>

                    <p className="mt-2 text-3xl font-black text-slate-500">
                        {cancelledCount}
                    </p>
                </div>
            </div>

            {bookings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                    <span className="text-5xl">🎫</span>

                    <h2 className="mt-5 text-xl font-bold text-slate-900">
                        No bookings yet
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                        Your event reservations will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {bookings.map(booking => (
                        <article
                            key={booking.id}
                            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div>
                                    <p className="text-xs font-bold tracking-wider text-violet-600">
                                        BOOKING #{booking.id}
                                    </p>

                                    <h2 className="mt-2 text-xl font-bold text-slate-900">
                                        {booking.event_name || `Event #${booking.event_id}`}
                                    </h2>

                                    <p className="mt-2 text-sm text-slate-500">
                                        {booking.event_code}
                                    </p>
                                </div>

                                <span className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize ${
                                    booking.status === "confirmed"
                                        ? "bg-emerald-100 text-emerald-700"
                                        : "bg-slate-100 text-slate-600"
                                }`}>
                                    {booking.status}
                                </span>
                            </div>

                            <div className="mt-6 grid grid-cols-2 gap-5 border-t border-slate-100 pt-5 md:grid-cols-4">
                                <div>
                                    <p className="text-xs text-slate-400">
                                        Tickets
                                    </p>

                                    <p className="mt-1 font-bold text-slate-800">
                                        {booking.tickets}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-slate-400">
                                        Total price
                                    </p>

                                    <p className="mt-1 font-bold text-slate-800">
                                        ₹{Number(booking.total_price).toLocaleString("en-IN")}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-slate-400">
                                        Venue
                                    </p>

                                    <p className="mt-1 font-semibold text-slate-800">
                                        {booking.venue}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-slate-400">
                                        Event date
                                    </p>

                                    <p className="mt-1 font-semibold text-slate-800">
                                        {formatDate(booking.event_date)}
                                    </p>
                                </div>
                            </div>

                            {booking.status === "confirmed" && (
                                <div className="mt-5 flex justify-end">
                                    <button
                                        onClick={() => handleCancel(booking.id)}
                                        disabled={cancellingId === booking.id}
                                        className="rounded-xl border border-red-200 px-5 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                    >
                                        {cancellingId === booking.id
                                            ? "Cancelling..."
                                            : "Cancel Booking"}
                                    </button>
                                </div>
                            )}
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}
