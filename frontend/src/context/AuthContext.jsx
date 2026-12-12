import { useState } from "react";
import { AuthContext } from "./AuthContextValue";

import {
    authApi,
    STORAGE_KEYS
} from "../services/api";



function getStoredAuth() {
    try {
        const token = localStorage.getItem(STORAGE_KEYS.token);
        const storedUser = localStorage.getItem(STORAGE_KEYS.user);

        if (!token || !storedUser) {
            localStorage.removeItem(STORAGE_KEYS.token);
            localStorage.removeItem(STORAGE_KEYS.user);

            return { token: null, user: null };
        }

        const user = JSON.parse(storedUser);

        if (!user) {
            localStorage.removeItem(STORAGE_KEYS.token);
            localStorage.removeItem(STORAGE_KEYS.user);

            return { token: null, user: null };
        }

        return { token, user };
    } catch {
        localStorage.removeItem(STORAGE_KEYS.token);
        localStorage.removeItem(STORAGE_KEYS.user);

        return { token: null, user: null };
    }
}

export function AuthProvider({ children }) {
    const [auth, setAuth] = useState(getStoredAuth);

    const { user, token } = auth;

    async function login(email, password) {
        const response = await authApi.login(email, password);

        if (!response.token || !response.user) {
            throw new Error("Invalid login response from server.");
        }

        localStorage.setItem(
            STORAGE_KEYS.token,
            response.token
        );

        localStorage.setItem(
            STORAGE_KEYS.user,
            JSON.stringify(response.user)
        );

        setAuth({
            token: response.token,
            user: response.user
        });

        return response;
    }

    async function register(name, email, password) {
        return authApi.register(name, email, password);
    }

    function logout() {
        localStorage.removeItem(STORAGE_KEYS.token);
        localStorage.removeItem(STORAGE_KEYS.user);

        setAuth({
            token: null,
            user: null
        });
    }

    const value = {
        user,
        token,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

