"use client"
import { useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Navbar from "@/components/ui/navbar";
import Footer from "@/components/ui/footer";
// import BecomeVendor from "@/app/become-a-vendor/page";

const subscribeToNothing = () => () => {};

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isAuthPage = pathname.startsWith("/auth");
    const isDashboard = pathname.startsWith("/dashboard")

    // The dashboard's "Preview as visitor" iframe appends `?preview=1` to a
    // real listing route to suppress site chrome. Read once via a lazy
    // useState initializer rather than useSearchParams() — this wrapper renders
    // on every route, and useSearchParams() would opt the whole site into
    // requiring a Suspense boundary here.
    const [previewRequested] = useState(
        () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "1"
    );
    // The server cannot see the query here and always renders the chrome, so the
    // first browser render must match it. Applying the flag straight away left
    // the server's footer stranded above the page.
    const isHydrated = useSyncExternalStore(subscribeToNothing, () => true, () => false);
    const isPreview = isHydrated && previewRequested;

    const showChrome = !isAuthPage && !isDashboard && !isPreview && pathname !== "/become-a-vendor";

    return (
        <>
            {showChrome && <Navbar />}
            {children}
            {showChrome && <Footer />}
        </>
    );
}

