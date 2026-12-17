"use client";

import clsx from "clsx";
import { FolderTree, Home, Info, Star, Inbox, Phone, LayoutDashboard, Package, Boxes, ShoppingBag, Store, Tag, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { Audience } from "@/lib/services/buyers";
import { AUDIENCE } from "./audience";
import { useNotifications } from "./notifications";

type NavLink = { href: string; label: string; icon: LucideIcon; exact?: boolean; customers?: Audience };

/** Retail and B2B each have their own section and colour; everything else is shared by both. */
const GROUPS: { title?: string; audience?: Audience; links: NavLink[] }[] = [
  { links: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true }] },
  {
    title: "Retail",
    audience: "retail",
    links: [
      { href: "/admin/orders", label: "Retail orders", icon: ShoppingBag },
      { href: "/admin/customers?type=retail", label: "Retail customers", icon: Users, customers: "retail" },
    ],
  },
  {
    title: "B2B",
    audience: "b2b",
    links: [
      { href: "/admin/enquiries", label: "B2B enquiries", icon: Inbox },
      { href: "/admin/customers?type=b2b", label: "B2B customers", icon: Store, customers: "b2b" },
    ],
  },
  {
    title: "Store",
    links: [
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes },
      { href: "/admin/pricing", label: "Pricing", icon: Tag },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/content", label: "Homepage", icon: Home },
      { href: "/admin/pages/about", label: "About page", icon: Info },
      { href: "/admin/pages/why", label: "Why LESPARO page", icon: Star },
      { href: "/admin/pages/contact", label: "Contact page", icon: Phone },
    ],
  },
];

export function AdminNav() {
  const pathname = usePathname();
  const type = useSearchParams().get("type");
  const unread = useNotifications()?.count ?? 0;
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col lg:gap-5 lg:overflow-visible">
      {GROUPS.map(({ title, audience, links }) => (
        <div key={title ?? "top"}>
          {title && (
            <p className={clsx("mb-1 hidden items-center gap-2 px-3 text-[0.68rem] font-bold uppercase tracking-[0.16em] lg:flex", audience ? AUDIENCE[audience].text : "text-muted")}>
              {audience && <span aria-hidden className={clsx("size-2 rounded-full", AUDIENCE[audience].dot)} />}
              {title}
            </p>
          )}
          <ul className="flex gap-1 lg:flex-col lg:gap-0.5">
            {links.map(({ href, label, icon: Icon, exact, customers }) => {
              const path = href.split("?")[0];
              const active = customers ? pathname.startsWith(path) && type === customers : exact ? pathname === path : pathname.startsWith(path);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={clsx(
                      "flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm transition-colors",
                      active ? clsx("font-medium shadow-sm", audience ? AUDIENCE[audience].solid : "bg-ink text-paper") : "text-ink-soft hover:bg-linen hover:text-ink",
                    )}
                  >
                    <Icon className={clsx("size-[1.05rem]", !active && audience && AUDIENCE[audience].text)} aria-hidden />
                    {label}
                    {path === "/admin/enquiries" && unread > 0 && (
                      <span className={clsx("ml-auto grid min-w-5 place-items-center rounded-full px-1.5 text-[0.68rem] font-bold leading-5", active ? "bg-white text-teal-800" : "bg-danger text-white")}>{unread > 99 ? "99+" : unread}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
