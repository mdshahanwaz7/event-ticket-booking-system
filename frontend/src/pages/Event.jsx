
import { useCallback, useEffect, useState } from "react";

import EventCard from "../components/EventCard";
import Loading from "../components/Loading";
import Alert from "../components/Alert";

import { eventApi } from "../services/api";

const categories = [
    { label: "All Events", value: "", icon: "🎟️" },
    { label: "Concert", value: "concert", icon: "🎵" },
    { label: "Sports", value: "sports", icon: "🏆" },
    { label: "Theatre", value: "theatre", icon: "🎭" },
    { label: "Conference", value: "conference", icon: "🎤" },
    { label: "Others", value: "other", icon: "✨" }
];

export default function Events() {
    const [events, setEvents] = useState([]);

    const [filters, setFilters] = useState({
    name: "",
    category: "",
    venue: "",
    startDate: "",
    endDate: "",
    minPrice: "",
    maxPrice: ""
});

    const [recentSearches, setRecentSearches] = useState([]);

    const [loading, setLoading] = useState(true);
    const [bookingId, setBookingId] = useState(null);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const fetchEvents = useCallback(async (searchFilters = null) => {
        const hasFilters = searchFilters &&
    Object.values(searchFilters).some(
        value => String(value).trim() !== ""
    );

        return hasFilters
            ? eventApi.searchEvents(searchFilters)
            : eventApi.getEvents();
    }, []);

    const loadEvents = useCallback(async (searchFilters = null) => {
        setLoading(true);
        setError("");

        try {
            const response = await fetchEvents(searchFilters);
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

    function updateFilter(e) {
        setFilters(previous => ({
            ...previous,
            [e.target.name]: e.target.value
        }));
    }

    async function handleSearch(e) {
        e.preventDefault();

        setMessage("");

        const searchTerm = filters.name.trim();

        if (searchTerm) {
            setRecentSearches(previous => [
                searchTerm,
                ...previous.filter(
                    item => item.toLowerCase() !== searchTerm.toLowerCase()
                )
            ].slice(0, 5));
        }

        await loadEvents(filters);
    }

    async function handleCategorySelect(category) {
        const updatedFilters = {
            ...filters,
            category
        };

        setFilters(updatedFilters);
        setMessage("");

        await loadEvents(updatedFilters);
    }

    async function handleRecentSearch(term) {
        const updatedFilters = {
            ...filters,
            name: term
        };

        setFilters(updatedFilters);
        setMessage("");

        await loadEvents(updatedFilters);
    }

    async function clearSearch() {
        const emptyFilters = {
    name: "",
    category: "",
    venue: "",
    startDate: "",
    endDate: "",
    minPrice: "",
    maxPrice: ""
};

        setFilters(emptyFilters);
        setMessage("");

        await loadEvents();
    }

    async function handleBook(eventId, tickets) {
        setBookingId(eventId);
        setError("");
        setMessage("");

        try {
            const response = await eventApi.bookEvent(eventId, tickets);

            setMessage(
                `Booking confirmed! Your booking ID is ${response.booking.id}.`
            );

            await loadEvents(filters);
        } catch (err) {
            setError(err.message);
            await loadEvents(filters);
        } finally {
            setBookingId(null);
        }
    }

    return (
        <div className="space-y-10">

            {/* Search panel */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">

                <form onSubmit={handleSearch}>

                    <div className="flex items-center gap-3 rounded-full border-2 border-violet-200 bg-slate-50 px-5 py-4 transition focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-100">

                        <span className="text-2xl text-slate-400" aria-hidden="true">
                            ⌕
                        </span>

                        <input
                            type="search"
                            name="name"
                            value={filters.name}
                            onChange={updateFilter}
                            placeholder="Search events, artists, teams..."
                            className="min-w-0 flex-1 bg-transparent text-base font-medium text-slate-900 outline-none placeholder:text-slate-400 sm:text-lg"
                        />

                        <button
                            type="submit"
                            disabled={loading}
                            className="hidden rounded-full bg-violet-600 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-violet-700 disabled:opacity-60 sm:block"
                        >
                            Search
                        </button>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
                        <input
                            name="venue"
                            value={filters.venue}
                            onChange={updateFilter}
                            placeholder="Optional: Search by venue"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                        />

                        <button
                            type="submit"
                            disabled={loading}
                            className="rounded-xl bg-violet-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-violet-700 disabled:opacity-60 sm:hidden"
                        >
                            Search Events
                        </button>
                    </div>

                </form>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

    <label className="block">
        <span className="mb-2 block text-sm font-semibold text-slate-600">
            From Date
        </span>
        <input
            type="date"
            name="startDate"
            value={filters.startDate}
            onChange={updateFilter}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
        />
    </label>

    <label className="block">
        <span className="mb-2 block text-sm font-semibold text-slate-600">
            To Date
        </span>
        <input
            type="date"
            name="endDate"
            value={filters.endDate}
            min={filters.startDate || undefined}
            onChange={updateFilter}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
        />
    </label>

    <label className="block">
        <span className="mb-2 block text-sm font-semibold text-slate-600">
            Minimum Price (₹)
        </span>
        <input
            type="number"
            name="minPrice"
            min="0"
            step="0.01"
            value={filters.minPrice}
            onChange={updateFilter}
            placeholder="Minimum price"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
        />
    </label>

    <label className="block">
        <span className="mb-2 block text-sm font-semibold text-slate-600">
            Maximum Price (₹)
        </span>
        <input
            type="number"
            name="maxPrice"
            min="0"
            step="0.01"
            value={filters.maxPrice}
            onChange={updateFilter}
            placeholder="Maximum price"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
        />
    </label>

</div>

                {/* Recent searches */}
                {recentSearches.length > 0 && (
                    <div className="mt-6">
                        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                            Recent searches
                        </p>

                        <div className="flex flex-wrap gap-2">
                            {recentSearches.map(term => (
                                <button
                                    key={term}
                                    type="button"
                                    onClick={() => handleRecentSearch(term)}
                                    className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
                                >
                                    ↻ {term}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Category shortcuts */}
                <div className="mt-6 border-t border-slate-100 pt-5">
                    <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                        Explore categories
                    </p>

                    <div className="flex flex-wrap gap-2">
                        {categories.map(category => (
                            <button
                                key={category.value || "all"}
                                type="button"
                                onClick={() => handleCategorySelect(category.value)}
                                className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${
                                    filters.category === category.value
                                        ? "bg-violet-600 text-white shadow-md shadow-violet-100"
                                        : "bg-slate-100 text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                                }`}
                            >
                                <span className="mr-1.5">
                                    {category.icon}
                                </span>
                                {category.label}
                            </button>
                        ))}
                    </div>
                </div>

                <button
                    type="button"
                    onClick={clearSearch}
                    className="mt-5 text-sm font-semibold text-violet-600 transition hover:text-violet-800"
                >
                    Clear all filters
                </button>

            </section>

            {message && <Alert type="success">{message}</Alert>}

            {error && <Alert>{error}</Alert>}

            {/* Trending events */}
            <section>

                <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <p className="text-sm font-bold text-violet-600">
                            ↗ WHAT'S HAPPENING
                        </p>

                        <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
                            Trending Now
                        </h1>

                        <p className="mt-2 text-sm text-slate-500">
                            Discover experiences worth remembering.
                        </p>
                    </div>

                    <span className="rounded-full bg-violet-50 px-4 py-2 text-sm font-bold text-violet-700">
                        {events.length} events found
                    </span>
                </div>

                {loading ? (
                    <Loading text="Finding upcoming events..." />
                ) : events.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                        <div className="text-4xl">🎟️</div>

                        <h3 className="mt-4 text-xl font-bold text-slate-900">
                            No events found
                        </h3>

                        <p className="mt-2 text-sm text-slate-500">
                            Try different search filters or check back later.
                        </p>

                        <button
                            onClick={clearSearch}
                            className="mt-6 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white hover:bg-violet-700"
                        >
                            View all events
                        </button>
                    </div>
                ) : (
                    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                        {events.map(event => (
                            <EventCard
                                key={event.id}
                                event={event}
                                onBook={handleBook}
                                booking={bookingId === event.id}
                            />
                        ))}
                    </div>
                )}

            </section>
        </div>
    );
}
