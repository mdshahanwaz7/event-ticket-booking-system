import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar";

export default function MainLayout() {
    return (
        <div className="flex min-h-screen w-full flex-col">
            <Navbar />

            <main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-10 2xl:px-14">
                <Outlet />
            </main>

            <footer className="w-full border-t border-slate-200 bg-white">
                <div className="w-full px-4 py-6 text-center text-sm text-slate-500 sm:px-6 lg:px-10 2xl:px-14">
                    © {new Date().getFullYear()} EventHub.
                    Made for unforgettable experiences.
                </div>
            </footer>
        </div>
    );
}