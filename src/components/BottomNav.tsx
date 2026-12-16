"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2" />
      <circle cx="9.5" cy="20" r="1.3" />
      <circle cx="17" cy="20" r="1.3" />
    </svg>
  );
}

export default function BottomNav({ count }: { count: number }) {
  const path = usePathname();
  const tab = (href: string, label: string, icon: React.ReactNode, badge?: number) => {
    const active = href === "/" ? path === "/" : path.startsWith(href);
    return (
      <Link
        href={href}
        className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium ${
          active ? "text-brand-600" : "text-zinc-500"
        }`}
      >
        <span className="relative">
          {icon}
          {badge ? (
            <span className="absolute -top-1.5 -right-2.5 min-w-5 rounded-full bg-brand-600 px-1 text-center text-[11px] leading-5 font-bold text-white">
              {badge}
            </span>
          ) : null}
        </span>
        {label}
      </Link>
    );
  };
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-2xl">
        {tab("/", "Buscar", <SearchIcon />)}
        {tab("/lista", "Mi lista", <ListIcon />, count)}
      </div>
    </nav>
  );
}
