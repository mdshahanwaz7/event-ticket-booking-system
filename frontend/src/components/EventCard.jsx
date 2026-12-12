
import { useState } from "react";
import { formatDate } from "../utils/dateUtils";

const categoryImages = {
    concert: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1000&q=85",
    music: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1000&q=85",
    sports: "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1000&q=85",
    theatre: "https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1000&q=85",
    conference: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=85",
    other: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1000&q=85"
};

const categoryLabels = {
    concert: "Concert",
    music: "Music",
    sports: "Sports",
    theatre: "Theatre",
    conference: "Conference",
    other: "Other"
};

export default function EventCard({
    event,
    onBook,
    booking = false
}) {
    const [tickets, setTickets] = useState(1);
    const [quantityError, setQuantityError] = useState("");

    const availableSeats = Number(event.available_seats);
    const ticketPrice = Number(event.ticket_price);

    const isSoldOut = availableSeats <= 0;

    const category = String(event.category || "other").toLowerCase();
    const image = categoryImages[category] || categoryImages.other;
    const categoryLabel = categoryLabels[category] || "Event";

    const eventName = event.name || event.title || "Untitled Event";

    function handleBooking() {
        const quantity = Number(tickets);

        if (
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > availableSeats
        ) {
            setQuantityError(
                `Please enter a quantity between 1 and ${availableSeats}.`
            );
            return;
        }

        setQuantityError("");
        onBook(event.id, quantity);
    }

    function handleQuantityChange(e) {
        setTickets(e.target.value);
        setQuantityError("");
    }

    return (
        <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">

            {/* Event poster */}
            <div className="relative h-56 overflow-hidden bg-gradient-to-br from-violet-900 via-indigo-800 to-slate-950">

                <img
                    src={image}
                    alt={`${categoryLabel} event`}
                    loading="lazy"
                    onError={e => {
                        e.currentTarget.style.display = "none";
                    }}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/20" />

                <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-xs font-extrabold text-slate-800 shadow">
                    {categoryLabel}
                </span>

                <span className={`absolute right-4 top-4 rounded-full px-3 py-1.5 text-xs font-bold ${
                    isSoldOut
                        ? "bg-red-500 text-white"
                        : "bg-emerald-500 text-white"
                }`}>
                    {isSoldOut ? "Sold Out" : "Available"}
                </span>

                <div className="absolute bottom-4 left-5 right-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-white/75">
                        Upcoming event
                    </p>

                    <h2 className="mt-1 line-clamp-2 text-2xl font-black leading-tight text-white">
                        {eventName}
                    </h2>
                </div>
            </div>

            {/* Event information */}
            <div className="flex flex-1 flex-col p-5">

                <p className="mb-5 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-slate-600">
                    {event.description || "Discover this upcoming experience and reserve your tickets."}
                </p>

                <div className="space-y-4">

                    <div className="flex items-start gap-3">
                        <span className="text-lg">📅</span>

                        <div>
                            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                                Date and time
                            </p>

                            <p className="mt-1 text-sm font-semibold text-slate-800">
                                {formatDate(event.event_date)}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3">
                        <span className="text-lg">📍</span>

                        <div>
                            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                                Venue
                            </p>

                            <p className="mt-1 text-sm font-semibold text-slate-800">
                                {event.venue || event.location || "Location unavailable"}
                            </p>
                        </div>
                    </div>

                </div>

                <div className="my-5 grid grid-cols-2 gap-3 border-y border-slate-100 py-4">

                    <div>
                        <p className="text-xs font-semibold text-slate-400">
                            Ticket price
                        </p>

                        <p className="mt-1 text-xl font-black text-violet-700">
                            ₹{Number.isFinite(ticketPrice) ? ticketPrice.toFixed(2) : "0.00"}
                        </p>
                    </div>

                    <div>
                        <p className="text-xs font-semibold text-slate-400">
                            Seats available
                        </p>

                        <p className="mt-1 text-xl font-black text-slate-900">
                            {Number.isFinite(availableSeats) ? availableSeats : 0}
                        </p>
                    </div>

                </div>

                {/* Booking controls */}
                <div className="mt-auto">

                    <label
                        htmlFor={`tickets-${event.id}`}
                        className="mb-2 block text-sm font-bold text-slate-700"
                    >
                        Number of tickets
                    </label>

                    <input
                        id={`tickets-${event.id}`}
                        type="number"
                        min="1"
                        max={availableSeats}
                        value={tickets}
                        onChange={handleQuantityChange}
                        disabled={isSoldOut || booking}
                        className="mb-3 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100 disabled:bg-slate-100"
                    />

                    {quantityError && (
                        <p className="mb-3 text-sm font-medium text-red-600">
                            {quantityError}
                        </p>
                    )}

                    <button
                        type="button"
                        onClick={handleBooking}
                        disabled={isSoldOut || booking}
                        className="w-full rounded-xl bg-violet-600 px-5 py-3 font-bold text-white shadow-md shadow-violet-100 transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none"
                    >
                        {isSoldOut
                            ? "Sold Out"
                            : booking
                                ? "Booking..."
                                : "Book Tickets"}
                    </button>

                </div>
            </div>
        </article>
    );
}
