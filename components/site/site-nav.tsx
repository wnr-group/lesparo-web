"use client";

import clsx from "clsx";
import { Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CartLink } from "./cart";
import { WishlistLink } from "./wishlist";
import { MobileTabBar } from "./mobile-tab-bar";
import { MegaPanel } from "./nav/mega-panel";
import { MobileDrawer } from "./nav/mobile-drawer";
import type { NavItem } from "./nav/types";

export type { NavItem } from "./nav/types";

type Props = { items: NavItem[]; logo: ReactNode; account: ReactNode };

function isActive(pathname: string, href: string) {
  const path = href.split("?")[0];
  return path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(path + "/");
}

const itemClass = "relative inline-flex h-full items-center whitespace-nowrap px-1 text-[0.74rem] font-bold xl:text-[0.75rem] min-[1366px]:text-[0.8rem] 2xl:text-[0.88rem] uppercase tracking-[0.05em] text-ink transition-colors hover:text-indigo aria-[current=page]:text-indigo";

function SearchBar({ onClose }: { onClose?: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  return (
    <form
      role="search"
      action="/shop"
      onSubmit={(e) => {
        e.preventDefault();
        const q = inputRef.current?.value.trim() ?? "";
        router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
        onClose?.();
      }}
      className="flex min-w-0 flex-1 items-center gap-2"
    >
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <input ref={inputRef} id={id} name="q" type="search" placeholder="Search for Products" className="field h-11 min-w-0 rounded-full px-4 py-0" />
      <button type="submit" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-white max-[399px]:hidden" aria-label="Search">
        <Search className="size-4" aria-hidden />
      </button>
    </form>
  );
}

export function SiteNav({ items, logo, account }: Props) {
  const pathname = usePathname();
  // Everything that opens remembers the page it was opened on, so any navigation closes it.
  const [drawerOn, setDrawerOn] = useState<string | null>(null);
  const [searchOn, setSearchOn] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ key: string; on: string } | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const drawer = drawerOn === pathname;
  const search = searchOn === pathname;
  const openKey = menu?.on === pathname ? menu.key : null;
  const setDrawer = (v: boolean) => setDrawerOn(v ? pathname : null);
  const setSearch = (v: boolean | ((s: boolean) => boolean)) => setSearchOn((typeof v === "function" ? v(search) : v) ? pathname : null);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLDialogElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const withPanel = items.filter((i) => i.panel);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const show = (key: string, delay = 0) => {
    clear();
    const go = () => {
      setMenu({ key, on: pathname });
      setShown(key);
    };
    if (delay) timer.current = setTimeout(go, delay);
    else go();
  };
  // A short grace period when leaving, so the pointer can cross between a trigger and its panel without it flickering shut.
  const hide = (delay = 140) => {
    clear();
    timer.current = setTimeout(() => setMenu(null), delay);
  };

  useEffect(() => {
    const d = drawerRef.current;
    if (!d) return;
    if (drawer && !d.open) d.showModal();
    if (!drawer && d.open) d.close();
  }, [drawer]);

  // Opening as a modal puts the cursor in the box, the first thing in the popup.
  useEffect(() => {
    const d = searchRef.current;
    if (!d) return;
    if (search && !d.open) d.showModal();
    if (!search && d.open) d.close();
  }, [search]);

  // The row condenses once the page is scrolled (styles key off html[data-scrolled]); an open panel closes.
  useEffect(() => {
    const root = document.documentElement;
    const onScroll = () => {
      if (window.scrollY > 24) root.setAttribute("data-scrolled", "");
      else root.removeAttribute("data-scrolled");
      setMenu(null);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      root.removeAttribute("data-scrolled");
      clear();
    };
  }, []);

  useEffect(() => {
    if (!openKey) return;
    const onDown = (e: PointerEvent) => !wrapRef.current?.contains(e.target as Node) && setMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenu(null);
      wrapRef.current?.querySelector<HTMLElement>(`[data-nav="${openKey}"]`)?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openKey]);

  const shownItem = withPanel.find((i) => i.key === shown);

  return (
    <>
      <div ref={wrapRef} className="relative" onMouseLeave={() => hide()} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setMenu(null)}>
        {/* One slim row: brand | destinations | tools. */}
        <div className="mx-auto grid h-16 max-w-[95rem] grid-cols-[1fr_auto] items-center gap-2 px-4 sm:px-8 lg:h-[4.25rem] lg:grid-cols-[auto_1fr_auto] lg:gap-3 lg:px-10 xl:gap-5 xl:px-12 2xl:pl-16 2xl:pr-12">
          {logo}

          <nav aria-label="Main" className="hidden h-full min-w-0 justify-self-start lg:block xl:ml-4">
            <ul className="flex h-full items-center gap-x-1.5 xl:gap-x-2 min-[1366px]:gap-x-3.5 2xl:gap-x-5 min-[1700px]:gap-x-6">
              {items.map((item) => {
                const active = isActive(pathname, item.href) || !!item.panel?.columns.some((c) => c.links.some((l) => isActive(pathname, l.href) && l.href !== "/shop"));
                return (
                  <li key={item.key} className="flex h-full items-center" onMouseEnter={() => (item.panel ? show(item.key, openKey ? 0 : 70) : hide(0))}>
                    {item.panel ? (
                      <button
                        type="button"
                        data-nav={item.key}
                        aria-expanded={openKey === item.key}
                        aria-controls="nav-panel"
                        aria-current={active ? "page" : undefined}
                        onClick={() => (openKey === item.key ? setMenu(null) : show(item.key))}
                        className={clsx(itemClass, "nav-link")}
                      >
                        {item.label}
                      </button>
                    ) : (
                      <Link href={item.href} aria-current={isActive(pathname, item.href) ? "page" : undefined} className={clsx(itemClass, "nav-link", item.key === "wholesale" && "font-extrabold bg-gradient-to-r from-[#a21cf0] via-[#ff2d95] to-[#ff8a00] bg-clip-text !text-transparent hover:!text-transparent")}>
                        {item.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center justify-self-end gap-0.5 sm:gap-3 2xl:gap-2">
            {/* Looks like a search box, opens the popup: a box that grew in place would cover the menu. */}
            <button
              type="button"
              onClick={() => setSearch(true)}
              aria-haspopup="dialog"
              aria-label="Search products"
              className="hidden h-10 w-[10.5rem] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent bg-paper px-2.5 text-[0.78rem] text-muted transition-colors hover:border-sand 2xl:flex"
            >
              <Search className="size-4 shrink-0" aria-hidden />
              Search for Products
            </button>
            <button
              type="button"
              onClick={() => setSearch(true)}
              aria-haspopup="dialog"
              className="flex size-10 items-center justify-center rounded-full transition-colors hover:bg-linen max-sm:hidden 2xl:hidden"
              aria-label="Search products"
            >
              <Search className="size-5" strokeWidth={1.6} aria-hidden />
            </button>
            {account}
            <WishlistLink className="flex size-10 items-center justify-center rounded-full transition-colors hover:bg-linen max-[359px]:hidden" />
            <CartLink className="flex sm:mr-2 2xl:mr-0 size-10 items-center justify-center rounded-full transition-colors hover:bg-linen" />
            <button type="button" onClick={() => setDrawer(true)} className="flex size-10 items-center justify-center rounded-full hover:bg-linen lg:hidden" aria-label="Open menu" aria-haspopup="dialog">
              <Menu className="size-5" strokeWidth={1.6} aria-hidden />
            </button>
          </div>
        </div>

        {/* The shared panel and a light scrim behind it; hovering or clicking the scrim closes the menu. */}
        <div aria-hidden onMouseEnter={() => hide(0)} onClick={() => setMenu(null)} className={clsx("absolute inset-x-0 top-full z-30 hidden h-screen bg-ink/15 transition-opacity duration-300 lg:block", openKey ? "opacity-100" : "pointer-events-none opacity-0")} />
        <div
          id="nav-panel"
          role="region"
          aria-label={shownItem ? `${shownItem.label} menu` : "Menu"}
          onMouseEnter={clear}
          className={clsx(
            "absolute inset-x-0 top-full z-40 hidden border-t border-ink/10 bg-[#faf8f4] transition-[opacity,transform] duration-300 ease-[var(--ease-out-soft)] lg:block",
            openKey ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
          )}
        >
          {withPanel.map((item) => (
            <div key={item.key} hidden={shown !== item.key} className={shown === item.key ? "animate-[rise_0.35s_var(--ease-out-soft)]" : undefined}>
              <MegaPanel panel={item.panel!} active={openKey === item.key} pathname={pathname} onNavigate={() => setMenu(null)} />
            </div>
          ))}
        </div>
      </div>

      {/* The search popup. A click on the dimmed page around it closes it, as does Escape. */}
      <dialog
        ref={searchRef}
        aria-label="Search products"
        onClose={() => setSearch(false)}
        onClick={(e) => e.target === e.currentTarget && setSearch(false)}
        className="mx-auto mt-20 w-[min(36rem,calc(100%-1.5rem))] rounded-3xl bg-[#faf8f4] p-0 shadow-2xl backdrop:bg-ink/45 open:animate-[rise_0.25s_var(--ease-out-soft)] sm:mt-28"
      >
        <div className="flex items-center gap-2 p-3 sm:p-5">
          <SearchBar onClose={() => setSearch(false)} />
          <button type="button" onClick={() => setSearch(false)} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-linen" aria-label="Close search">
            <X className="size-5" strokeWidth={1.6} aria-hidden />
          </button>
        </div>
      </dialog>

      <MobileTabBar onSearch={() => setSearch(true)} onMenu={() => setDrawer(true)} />
      <MobileDrawer items={items} dialogRef={drawerRef} onClose={() => setDrawer(false)} logo={logo} search={<SearchBar onClose={() => setDrawer(false)} />} />
    </>
  );
}
