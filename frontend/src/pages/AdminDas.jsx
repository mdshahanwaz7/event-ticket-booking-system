
import { useCallback, useEffect, useState } from "react";

import {
    adminApi,
    eventApi
} from "../services/api";

import Loading from "../components/Loading";
import Alert from "../components/Alert";

import { formatDate } from "../utils/dateUtils";

const initialForm = {
    eventCode: "",
    name: "",
    description: "",
    venue: "",
    category: "concert",
    eventDate: "",
    ticketPrice: "500",
    totalSeats: "100"
};

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100";

function toLocalInput(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    const adjusted = new Date(
        date.getTime() - date.getTimezoneOffset() * 60000
    );

    return adjusted.toISOString().slice(0, 16);
}

export default function AdminDas() {
    const [events, setEvents] = useState([]);
    const [form, setForm] = useState(initialForm);

    const [editingId, setEditingId] = useState(null);
    const [seatAmounts, setSeatAmounts] = useState({});
const [addingSeatsId, setAddingSeatsId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const fetchEvents = useCallback(async () => {
        return eventApi.getEvents();
    }, []);

    const loadEvents = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await fetchEvents();
            setEvents(response.events || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [fetchEvents]);

    useEffect(() => {
        let active = true;

        fetchEvents()
            .then(response => {
                if (active) {
                    setEvents(response.events || []);
                }
            })
            .catch(err => {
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
    }, [fetchEvents]);

    function updateForm(e) {
        setForm(previous => ({
            ...previous,
            [e.target.name]: e.target.value
        }));
    }

    function resetForm() {
        setForm(initialForm);
        setEditingId(null);
    }

    function handleEdit(event) {
        setEditingId(event.id);

        setForm({
            eventCode: event.event_code,
            name: event.name,
            description: event.description || "",
            venue: event.venue,
            category: event.category,
            eventDate: toLocalInput(event.event_date),
            ticketPrice: String(event.ticket_price),
            totalSeats: String(event.total_seats)
        });

        setMessage("");
        setError("");

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    async function handleSubmit(e) {
        e.preventDefault();

        setError("");
        setMessage("");

        if (!form.eventDate) {
            setError("Please select an event date.");
            return;
        }

        const selectedDate = new Date(form.eventDate);

        if (
            Number.isNaN(selectedDate.getTime()) ||
            selectedDate <= new Date()
        ) {
            setError("Event date must be in the future.");
            return;
        }

        if (
            !Number.isFinite(Number(form.ticketPrice)) ||
            Number(form.ticketPrice) < 0
        ) {
            setError("Enter a valid ticket price.");
            return;
        }

        if (
            !Number.isInteger(Number(form.totalSeats)) ||
            Number(form.totalSeats) <= 0
        ) {
            setError("Total seats must be a positive integer.");
            return;
        }

        const payload = {
            eventCode: form.eventCode.trim(),
            name: form.name.trim(),
            description: form.description.trim(),
            venue: form.venue.trim(),
            category: form.category,
            eventDate: selectedDate.toISOString(),
            ticketPrice: Number(form.ticketPrice),
            totalSeats: Number(form.totalSeats)
        };

        setSaving(true);

        try {
            const response = editingId
                ? await adminApi.updateEvent(editingId, payload)
                : await adminApi.createEvent(payload);

            setMessage(
                response.message ||
                (editingId
                    ? "Event updated successfully."
                    : "Event created successfully.")
            );

            resetForm();
            await loadEvents();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(eventId) {
        const confirmed = window.confirm(
            "Are you sure you want to delete this event?"
        );

        if (!confirmed) return;

        setDeletingId(eventId);
        setError("");
        setMessage("");

        try {
            const response = await adminApi.deleteEvent(eventId);

            setMessage(response.message || "Event deleted successfully.");

            if (editingId === eventId) {
                resetForm();
            }

            await loadEvents();
        } catch (err) {
            setError(err.message);
        } finally {
            setDeletingId(null);
        }
    }
    async function handleAddSeats(eventId) {
    const seats = Number(seatAmounts[eventId]);

    if (!Number.isSafeInteger(seats) || seats <= 0) {
        setError("Enter a positive whole number of seats.");
        return;
    }

    setAddingSeatsId(eventId);
    setError("");
    setMessage("");

    try {
        const response = await adminApi.addSeats(eventId, seats);

        setMessage(response.message || "Seats added successfully.");

        setSeatAmounts(previous => ({
            ...previous,
            [eventId]: ""
        }));

        await loadEvents();

    } catch (err) {
        setError(err.message);
    } finally {
        setAddingSeatsId(null);
    }
}

    const totalSeats = events.reduce(
        (sum, event) => sum + Number(event.total_seats),
        0
    );

    return (
        <div className="space-y-8">

            <section className="rounded-3xl bg-gradient-to-r from-slate-950 to-violet-950 p-8 text-white sm:p-10">
                <p className="text-xs font-bold tracking-[0.2em] text-violet-300">
                    ADMINISTRATION
                </p>

                <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
                    Event Management
                </h1>

                <p className="mt-3 text-sm leading-6 text-slate-300">
                    Create, update and manage events in your booking system.
                </p>
            </section>

            {error && <Alert>{error}</Alert>}
            {message && <Alert type="success">{message}</Alert>}

            <section className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">
                        Upcoming events
                    </p>
                    <p className="mt-2 text-3xl font-black text-slate-900">
                        {events.length}
                    </p>
                </div>

                <div className="rounded-2xl border border-violet-100 bg-violet-50 p-5">
                    <p className="text-sm text-violet-700">
                        Total listed seats
                    </p>
                    <p className="mt-2 text-3xl font-black text-violet-900">
                        {totalSeats.toLocaleString("en-IN")}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">
                        Management access
                    </p>
                    <p className="mt-2 text-xl font-black text-emerald-700">
                        Administrator
                    </p>
                </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-xs font-bold tracking-widest text-violet-600">
                            EVENT DETAILS
                        </p>

                        <h2 className="mt-2 text-2xl font-black text-slate-900">
                            {editingId ? "Update Event" : "Create New Event"}
                        </h2>
                    </div>

                    {editingId && (
                        <button
                            type="button"
                            onClick={resetForm}
                            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
                        >
                            Cancel Edit
                        </button>
                    )}
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="grid gap-5 sm:grid-cols-2"
                >
                    <div>
                        <label className="mb-2 block text-sm font-bold text-slate-700">
                            Event Code
                        </label>

                        <input
                            name="eventCode"
                            value={form.eventCode}
                            onChange={updateForm}
                            placeholder="EVT-001"
                            minLength={2}
                            maxLength={50}
                            className={inputClass}
                            required
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-bold text-slate-700">
                            Event Name
                        </label>

                        <input
                            name="name"
                            value={form.name}
                            onChange={updateForm}
                            placeholder="Summer Music Festival"
                            minLength={2}
                            maxLength={200}
                            className={inputClass}
                            required
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-bold text-slate-700">
                            Venue
                        </label>

                        <input
                            name="venue"
                            value={form.venue}
                            onChange={updateForm}
                            placeholder="Mumbai Arena"
                            minLength={2}
                            maxLength={255}
                            className={inputClass}
                            required
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-bold text-slate-700">
                            Category
                        </label>

                        <select
                            name="category"
                            value={form.category}
                            onChange={updateForm}
                            className={inputClass}
                        >
                            <option value="concert">Concert</option>
                            <option value="conference">Conference</option>
                            <option value="sports">Sports</option>
                            <option value="theatre">Theatre</option>
                            <option value="other">Other</option>
                        </select>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-bold text-slate-700">
                            Event Date and Time
                        </label>

                        <input
                            type="datetime-local"
                            name="eventDate"
                            value={form.eventDate}
                            onChange={updateForm}
                            className={inputClass}
                            required
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-bold text-slate-700">
                            Ticket Price (₹)
                        </label>

                        <input
                            type="number"
                            name="ticketPrice"
                            value={form.ticketPrice}
                            onChange={updateForm}
                            min="0"
                            step="0.01"
                            className={inputClass}
                            required
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-bold text-slate-700">
                            Total Seats
                        </label>

                        <input
                            type="number"
                            name="totalSeats"
                            value={form.totalSeats}
                            onChange={updateForm}
                            min="1"
                            step="1"
                            className={inputClass}
                            required
                        />
                    </div>

                    <div className="sm:col-span-2">
                        <label className="mb-2 block text-sm font-bold text-slate-700">
                            Description
                        </label>

                        <textarea
                            name="description"
                            value={form.description}
                            onChange={updateForm}
                            rows="3"
                            placeholder="Describe your event..."
                            className={`${inputClass} resize-y`}
                        />
                    </div>

                    <div className="sm:col-span-2">
                        <button
                            type="submit"
                            disabled={saving}
                            className="rounded-xl bg-violet-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700 disabled:opacity-60"
                        >
                            {saving
                                ? "Saving..."
                                : editingId
                                    ? "Update Event"
                                    : "Create Event"}
                        </button>
                    </div>
                </form>
            </section>

            <section>
                <div className="mb-5 flex items-center justify-between gap-3">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900">
                            Manage Events
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Manage your upcoming events.
                        </p>
                    </div>

                    <button
                        onClick={loadEvents}
                        disabled={loading}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-white disabled:opacity-50"
                    >
                        Refresh
                    </button>
                </div>

                {loading ? (
                    <Loading text="Loading events..." />
                ) : events.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
                        <p className="font-semibold text-slate-700">
                            No upcoming events available.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                        <table className="w-full min-w-[850px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs font-bold tracking-wide text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-4">Event</th>
                                    <th className="px-5 py-4">Category</th>
                                    <th className="px-5 py-4">Date</th>
                                    <th className="px-5 py-4">Price</th>
                                    <th className="px-5 py-4">Seats</th>
                                    <th className="px-5 py-4">Actions</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {events.map(event => (
                                    <tr key={event.id} className="hover:bg-slate-50">
                                        <td className="px-5 py-4">
                                            <p className="font-bold text-slate-900">
                                                {event.name}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                {event.event_code}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4 capitalize text-slate-600">
                                            {event.category}
                                        </td>

                                        <td className="px-5 py-4 text-slate-600">
                                            {formatDate(event.event_date)}
                                        </td>

                                        <td className="px-5 py-4 font-semibold text-slate-800">
                                            ₹{Number(event.ticket_price).toLocaleString("en-IN")}
                                        </td>

                                        <td className="px-5 py-4 text-slate-600">
                                            {event.available_seats}/{event.total_seats}
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="flex gap-2"><input
    type="number"
    min="1"
    step="1"
    value={seatAmounts[event.id] ?? ""}
    onChange={e =>
        setSeatAmounts(previous => ({
            ...previous,
            [event.id]: e.target.value
        }))
    }
    placeholder="Seats"
    aria-label={`Seats to add for ${event.name}`}
    className="w-20 rounded-lg border border-slate-200 px-2 py-2 text-xs"
/>

<button
    type="button"
    onClick={() => handleAddSeats(event.id)}
    disabled={addingSeatsId === event.id}
    className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
>
    {addingSeatsId === event.id ? "Adding..." : "Add Seats"}
</button>

                                                <button
                                                    onClick={() => handleEdit(event)}
                                                    className="rounded-lg bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700 hover:bg-violet-100"
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    onClick={() => handleDelete(event.id)}
                                                    disabled={deletingId === event.id}
                                                    className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 disabled:opacity-50"
                                                >
                                                    {deletingId === event.id
                                                        ? "Deleting..."
                                                        : "Delete"}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
}
