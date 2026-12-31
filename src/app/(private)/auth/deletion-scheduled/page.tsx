import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatDeletionDate } from "@/lib/account-deletion";

/** Shown once someone has asked to close their account and been signed out (V2 Phase 7). */
export default async function DeletionScheduledPage({ searchParams }: { searchParams: Promise<{ on?: string }> }) {
  const { on } = await searchParams;

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-24">
      <div className="w-full max-w-md rounded-2xl border bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-semibold text-gray-900">Your account will be deleted on {formatDeletionDate(on)}</h1>
        <p className="mt-2 text-sm text-gray-600">
          You have been signed out and your listings are hidden. We have emailed you the date. If you change your mind before then, sign in and choose
          &ldquo;Keep my account&rdquo;.
        </p>
        <Button asChild className="mt-6 w-full bg-[#93C01F] text-white hover:bg-[#82ab1b]">
          <Link href="/discover">Go to the homepage</Link>
        </Button>
      </div>
    </div>
  );
}
