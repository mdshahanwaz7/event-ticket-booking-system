import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar";

export default function MainLayout() {
    return (
        <div className="flex min-h-screen flex-col">
            <Navbar />

            <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 lg:px-8">
                <Outlet />
            </main>

            <footer className="border-t border-slate-200 bg-white">
                <div className="mx-auto max-w-7xl px-5 py-6 text-center text-sm text-slate-500 lg:px-8">
                    © {new Date().getFullYear()} EventHub.
                    Made for unforgettable experiences.
                </div>
            </footer>
        </div>
    );
}