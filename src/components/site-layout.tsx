import Link from "next/link";

export function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="shell flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5">
        <Link className="text-lg font-bold tracking-tight" href="/">
          Coach Agent
        </Link>
        <nav aria-label="Main" className="flex gap-5 text-[0.95rem]">
          <Link className="hover:underline" href="/sample">
            Sample
          </Link>
          <Link className="hover:underline" href="/coach">
            My coach
          </Link>
          <Link className="hover:underline" href="/privacy">
            Privacy
          </Link>
        </nav>
      </header>
      <main className="shell flex-1 pt-6 pb-20">{children}</main>
      <footer className="shell border-t border-rule py-6 text-sm text-soft">
        An independent app that uses Hevy data. Not made or endorsed by Hevy. Training
        information, not medical advice.
      </footer>
    </div>
  );
}
