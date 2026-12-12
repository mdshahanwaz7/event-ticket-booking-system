export const STORAGE_KEYS = {
    token: "event_ticket_booking_token",
    user: "event_ticket_booking_user"
};

const API_BASE_URL = (
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000/api"
).replace(/\/+$/, "");

export async function apiRequest(path, options = {}) {
    const {
        method = "GET",
        body,
        auth = true,
        headers = {}
    } = options;

    const requestHeaders = new Headers(headers);

    requestHeaders.set("Accept", "application/json");

    if (body !== undefined) {
        requestHeaders.set("Content-Type", "application/json");
    }

    if (auth) {
        const token = localStorage.getItem(STORAGE_KEYS.token);

        if (token) {
            requestHeaders.set(
                "Authorization",
                `Bearer ${token}`
            );
        }
    }

    let response;

    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            method,
            headers: requestHeaders,
            body: body === undefined
                ? undefined
                : JSON.stringify(body)
        });
    } catch {
        throw new Error(
            "Cannot connect to backend. Please check the server."
        );
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        const error = new Error(
            data?.message || `Request failed: ${response.status}`
        );

        error.status = response.status;
        error.data = data;

        throw error;
    }

    return data;
}

// AUTHENTICATION APIs
export const authApi = {
    register(name, email, password) {
        return apiRequest("/auth/register", {
            method: "POST",
            body: { name, email, password },
            auth: false
        });
    },

    login(email, password) {
        return apiRequest("/auth/login", {
            method: "POST",
            body: { email, password },
            auth: false
        });
    }
};

// EVENT APIs
export const eventApi = {
    getEvents() {
        return apiRequest("/events");
    },

    searchEvents(filters = {}) {
        const params = new URLSearchParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value) {
                params.set(key, value);
            }
        });

        return apiRequest(`/events/search?${params.toString()}`);
    },

    bookEvent(eventId, tickets) {
        return apiRequest(`/events/${eventId}/book`, {
            method: "POST",
            body: { tickets }
        });
    }
};

// BOOKING APIs
export const bookingApi = {
    getMyBookings() {
        return apiRequest("/bookings/me");
    },

    cancelBooking(bookingId) {
        return apiRequest(`/bookings/${bookingId}/cancel`, {
            method: "POST"
        });
    }
};

// ADMIN APIs
export const adminApi = {
    createEvent(eventData) {
        return apiRequest("/events", {
            method: "POST",
            body: eventData
        });
    },

    updateEvent(eventId, eventData) {
        return apiRequest(`/events/${eventId}`, {
            method: "PUT",
            body: eventData
        });
    },
    addSeats(eventId, seats) {
    return apiRequest(`/events/${eventId}/add-seats`, {
        method: "POST",
        body: { seats }
    });
},

    deleteEvent(eventId) {
        return apiRequest(`/events/${eventId}`, {
            method: "DELETE"
        });
    }
};