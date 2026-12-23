import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grain flex min-h-screen items-center justify-center p-6">
      <div className="panel max-w-md text-center">
        <p className="eyebrow">Page not found</p>
        <h1 className="display mt-2 text-3xl text-[#e9f2ec]">This page is not here</h1>
        <p className="mt-2 text-sm text-[#8b93a3]">
          The link may be old, or the page may have been removed.
        </p>
        <Link href="/" className="btn-primary mt-5">
          Go to the dashboard
        </Link>
      </div>
    </main>
  );
}
