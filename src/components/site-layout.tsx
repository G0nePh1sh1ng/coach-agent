import Link from "next/link";

export function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-plate text-white">
        <div className="shell flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
          <Link className="font-bold" href="/">
            Coach Agent
          </Link>
          <nav aria-label="Main" className="flex gap-5">
            <Link className="hover:underline" href="/">
              Example
            </Link>
            <Link className="hover:underline" href="/coach">
              My log
            </Link>
            <Link className="hover:underline" href="/privacy">
              Privacy
            </Link>
          </nav>
        </div>
      </header>
      <main className="shell flex-1 pt-8 pb-20">{children}</main>
      <footer className="shell py-6 text-sm text-soft">
        An independent app that uses Hevy data. Not made or endorsed by Hevy. Training
        information, not medical advice.
      </footer>
    </div>
  );
}
