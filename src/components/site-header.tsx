"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  ScanLine,
  Settings2,
  ShieldCheck,
  X,
} from "lucide-react";
import { RetracedLogo } from "@/components/RetracedLogo";
import { ControlsDrawer } from "@/components/controls-drawer";
import { Button } from "@/components/ui/button";
import {
  avatarUrlFor,
  displayNameFor,
  providerLabelFor,
  useAuth,
} from "@/components/auth/auth-provider";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

type NavItem = {
  href: string;
  label: string;
  /** Exact pathname this item owns. Anchor items own a section, not a route. */
  route: string;
  anchor?: string;
};

const NAV: NavItem[] = [
  { href: "/", label: "Overview", route: "/" },
  { href: "/studio", label: "Scanner", route: "/studio" },
  { href: "/#benchmarks", label: "Benchmarks", route: "/", anchor: "benchmarks" },
  { href: "/dashboard", label: "Dashboard", route: "/dashboard" },
];

/**
 * Resolves exactly one active item.
 *
 * The previous logic matched with startsWith against a href that still carried
 * "#benchmarks", so the anchor item and every route item that shared a prefix
 * could light up together. Here each route item claims only its own pathname
 * and the anchor item is claimed separately, by scroll position on "/".
 */
function activeHref(pathname: string, anchorInView: string | null) {
  if (pathname.startsWith("/studio")) return "/studio";
  if (pathname.startsWith("/dashboard")) return "/dashboard";
  if (pathname === "/") {
    if (anchorInView === "benchmarks") return "/#benchmarks";
    return "/";
  }
  return "";
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, signOut, ready } = useAuth();
  const { toast } = useToast();
  const [scrolled, setScrolled] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [anchorInView, setAnchorInView] = React.useState<string | null>(null);
  const profileRef = React.useRef<HTMLDivElement>(null);

  // The bar only has two states, so the listener flips one boolean at the
  // threshold and never writes during scroll past it.
  React.useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setScrolled((current) => {
          const next = window.scrollY > 12;
          return current === next ? current : next;
        });
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  React.useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  // Scroll spy is scoped to the landing page. On every other route there is no
  // benchmark section to claim, so the observer never mounts.
  React.useEffect(() => {
    if (pathname !== "/") {
      setAnchorInView(null);
      return;
    }
    const target = document.getElementById("benchmarks");
    if (!target || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setAnchorInView(entry?.isIntersecting ? "benchmarks" : null);
      },
      // A narrow band near the top of the viewport, so the item claims the
      // navigation only while the section actually occupies the reading area.
      { rootMargin: "-25% 0px -45% 0px", threshold: 0 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [pathname]);

  React.useEffect(() => {
    if (!profileOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!profileRef.current?.contains(event.target as Node)) setProfileOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [profileOpen]);

  const avatar = avatarUrlFor(user, profile);
  const name = displayNameFor(user, profile);
  const provider = providerLabelFor(user);
  const current = activeHref(pathname, anchorInView);

  async function handleSignOut() {
    await signOut();
    setProfileOpen(false);
    toast({ title: "Signed out", description: "Local scans stay only in this tab.", tone: "info" });
    router.push("/");
    router.refresh();
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-50 transition-[background-color,border-color,box-shadow] duration-300 print:hidden",
        // A backdrop blur on a bar that is pinned over moving content means the
        // browser re-filters the whole strip on every scroll frame. A near opaque
        // tint reads the same and costs nothing.
        scrolled
          ? "border-b border-line/80 bg-canvas/95 shadow-[0_10px_30px_-24px_rgba(0,0,0,0.9)]"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-5 sm:px-8">
        <Link
          href="/"
          className="logo-link shrink-0 rounded-lg focus-visible:outline-none"
          aria-label="Retraced, back to overview"
        >
          <RetracedLogo size={30} />
        </Link>

        <nav className="ml-5 hidden items-center gap-0.5 lg:flex" aria-label="Primary">
          {NAV.map((item) => {
            const active = current === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                data-plain-link
                aria-current={active ? "page" : undefined}
                data-active={active ? "true" : "false"}
                className={cn(
                  "nav-link relative rounded-full px-3 py-1.5 text-[13px]",
                  active
                    ? "bg-surface-hover text-ink"
                    : "text-ink-muted hover:bg-surface/60 hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ControlsDrawer />

          {ready && user ? (
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((value) => !value)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-full border border-line bg-surface/70 py-1 pl-1 pr-2 transition-colors hover:border-line-strong"
              >
                <span className="relative grid h-7 w-7 place-items-center overflow-hidden rounded-full bg-surface-hover text-[11px] font-medium text-ink">
                  {avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatar} alt="" className="h-full w-full object-cover" />
                  ) : (
                    name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <span className="hidden max-w-28 truncate text-[12.5px] text-ink sm:inline">
                  {name}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 text-ink-faint transition-transform",
                    profileOpen && "rotate-180",
                  )}
                />
              </button>

              <AnimatePresence>
                {profileOpen ? (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="glass-panel absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden rounded-xl p-1.5"
                    role="menu"
                  >
                    <div className="flex items-center gap-2.5 rounded-lg px-2.5 py-2">
                      <span className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-surface-hover text-sm text-ink">
                        {avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={avatar} alt="" className="h-full w-full object-cover" />
                        ) : (
                          name.slice(0, 1).toUpperCase()
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-ink">{name}</p>
                        <p className="truncate font-mono text-[10px] text-ink-faint">
                          {user.email}
                        </p>
                      </div>
                    </div>
                    <div className="my-1 h-px bg-line" />
                    <p className="px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink-faint">
                      {provider} session
                    </p>
                    <Link
                      href="/dashboard"
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                      role="menuitem"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      Audit dashboard
                    </Link>
                    <Link
                      href="/studio"
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                      role="menuitem"
                    >
                      <ScanLine className="h-3.5 w-3.5" />
                      Run a scan
                    </Link>
                    <Link
                      href="/vault"
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                      role="menuitem"
                    >
                      <LockKeyhole className="h-3.5 w-3.5" />
                      Private vault
                    </Link>
                    <Link
                      href="/dashboard#directory"
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                      role="menuitem"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Subject directory
                    </Link>
                    <div className="my-1 h-px bg-line" />
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                      role="menuitem"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign out
                    </button>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild variant="scan" size="sm" className="sweep hidden sm:inline-flex">
                <Link href="/signup">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Create account
                </Link>
              </Button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ink-muted transition-colors hover:text-ink lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen ? (
          <motion.nav
            id="mobile-nav"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-line bg-canvas lg:hidden"
            aria-label="Mobile"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-3">
              {NAV.map((item) => {
                const active = current === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "row-tactile flex items-center justify-between rounded-lg border border-transparent px-3 py-2.5 text-sm",
                      active
                        ? "bg-surface-hover text-ink"
                        : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {item.label}
                    {active ? <span className="h-1.5 w-1.5 rounded-full bg-scan" /> : null}
                  </Link>
                );
              })}
              {!user ? (
                <div className="mt-1 flex gap-2 border-t border-line pt-3">
                  <Button asChild variant="outline" size="sm" className="flex-1">
                    <Link href="/login">Sign in</Link>
                  </Button>
                  <Button asChild variant="scan" size="sm" className="sweep flex-1">
                    <Link href="/signup">Create account</Link>
                  </Button>
                </div>
              ) : null}
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
