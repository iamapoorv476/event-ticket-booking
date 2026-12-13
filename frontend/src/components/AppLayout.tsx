import { NavLink, Outlet } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { Button } from "./FormControls";

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
    isActive ? "bg-ink text-paper" : "text-ink hover:bg-ink/10"
  }`;
}

export function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-ink/15 bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
          <NavLink to="/" end className="font-display text-2xl font-black tracking-tight">
            Marquee<span className="text-vermilion">.</span>
          </NavLink>
          <nav aria-label="Main" className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
            <NavLink to="/" end className={navLinkClass}>Discover</NavLink>
            <NavLink to="/bookings" className={navLinkClass}>My bookings</NavLink>
            {user?.role === "ADMIN" && <NavLink to="/admin" className={navLinkClass}>Manage events</NavLink>}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-ink-soft md:inline">
              {user?.name}
              {user?.role === "ADMIN" && (
                <span className="ml-2 rounded-full bg-ochre px-2 py-0.5 text-xs font-semibold text-ink">Admin</span>
              )}
            </span>
            <Button variant="secondary" onClick={() => logout()}>Log out</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8 md:py-12">
        <Outlet />
      </main>
    </div>
  );
}