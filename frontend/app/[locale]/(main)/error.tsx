"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center gap-4 p-6 text-center">
      <h2 className="text-xl font-bold text-stone-900">Something went wrong</h2>
      <p className="text-sm text-stone-600">An unexpected error occurred. Please try again.</p>
      <button type="button" onClick={reset} className="rounded-xl bg-cyan-700 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-800">
        Try again
      </button>
    </main>
  );
}
