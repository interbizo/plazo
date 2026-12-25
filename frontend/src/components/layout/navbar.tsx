"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef, useMemo } from "react";
import toast from "react-hot-toast";
import { useAuthStore } from "@/stores/auth.store";
import { useNotificationStore } from "@/stores/notification.store";
import { Avatar } from "@/components/ui/avatar";
import {
  getNotificationRoute,
} from "@/lib/notification-ui";
import { getSubdomainLink } from "@/lib/domain";
import type { Notification } from "@/types";
import {
  Menu,
  X,
  Search,
  ChevronDown,
  LogOut,
  User,
  LayoutDashboard,
  Store,
  ShoppingBag,
  Briefcase,
  MessageSquare,
  Palette,
  Newspaper,
  Clock,
  TrendingUp,
} from "lucide-react";

import { useFeatureFlagsStore } from "@/stores/feature-flags.store";
import { marketplaceApi } from "@/services/marketplace.service";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
} from "@/lib/search-history";

interface NavbarProps {
  settings?: Record<string, string>;
}

export function Navbar({ settings = {} }: NavbarProps) {
  const { user, isAuthenticated, logout, isLoading: authLoading } = useAuthStore();
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const fetchUnreadCount = useNotificationStore((s) => s.fetchUnreadCount);
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [correction, setCorrection] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [popularKeywords, setPopularKeywords] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);
  const flags = useFeatureFlagsStore((s) => s.flags);
  const fetchFlags = useFeatureFlagsStore((s) => s.fetchFlags);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const siteName = settings.site_name || "Plazo";
  const siteLogo = settings.site_logo;

  // Track client mount to avoid hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Muat riwayat pencarian lokal + keyword populer untuk dropdown saat input fokus
  useEffect(() => {
    setRecentSearches(getRecentSearches());
    marketplaceApi
      .getPopularKeywords(6)
      .then((res) => {
        const list = res.data?.data;
        if (Array.isArray(list)) setPopularKeywords(list);
      })
      .catch(() => {});
  }, []);

  // Fetch counts on auth
  useEffect(() => {
    if (isAuthenticated) {
      fetchUnreadCount();
    }
  }, [isAuthenticated, fetchUnreadCount]);

  useEffect(() => {
    fetchFlags();
  }, [fetchFlags]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Debounce fetch saran saat mengetik
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setCorrection(null);
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    setSuggestionsLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await marketplaceApi.getSearchSuggestions(q, 5);
        setCorrection(res.data?.correction || null);
        setSuggestions(res.data?.suggestions || []);
        setShowSuggestions(true);
      } catch {
        setCorrection(null);
        setSuggestions([]);
        setShowSuggestions(false);
      } finally {
        setSuggestionsLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Keyboard navigation: ArrowUp/ArrowDown untuk pilih saran, Enter untuk pilih, Escape tutup
  const [activeIndex, setActiveIndex] = useState(-1);
  const suggestionItems = useMemo(() => {
    const items: string[] = [];
    if (correction && correction !== searchQuery.trim()) items.push(correction);
    items.push(...suggestions);
    return items;
  }, [correction, suggestions, searchQuery]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestionItems.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % suggestionItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? suggestionItems.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      if (activeIndex >= 0 && activeIndex < suggestionItems.length) {
        e.preventDefault();
        const chosen = suggestionItems[activeIndex];
        setSearchQuery(chosen);
        setShowSuggestions(false);
        setActiveIndex(-1);
        router.push(`/search?q=${encodeURIComponent(chosen)}`);
      }
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
      setActiveIndex(-1);
    }
  };

  const isDashboard =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/seller") ||
    pathname.startsWith("/admin");
  if (isDashboard) return null;

  // Eksekusi pencarian + catat ke riwayat lokal
  const commitSearch = (term: string) => {
    const q = term.trim();
    if (!q) {
      toast.error("Masukkan kata kunci pencarian terlebih dahulu");
      return;
    }
    addRecentSearch(q);
    setRecentSearches(getRecentSearches());
    setSearchQuery(q);
    setShowSuggestions(false);
    setActiveIndex(-1);
    router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    commitSearch(searchQuery);
  };

  const allNavLinks = [
    { href: "/products", label: "Produk", icon: ShoppingBag },
    { href: "/services", label: "Jasa", icon: Palette },
    { href: "/jobs", label: "Cari Vendor", icon: Briefcase, flagKey: "module.jobs" },
    { href: "/forum", label: "Forum", icon: MessageSquare, flagKey: "module.forum" },
    { href: "/articles", label: "Artikel", icon: Newspaper, flagKey: "module.article" },
  ];

  const navLinks = allNavLinks.filter((link) => {
    if (!link.flagKey) return true;
    // Hide flagged links until client has mounted to avoid hydration mismatch
    if (!mounted) return false;
    return flags[link.flagKey] !== "false";
  });
  const landingNavLinks = [
    { href: "/#benefit", label: "Benefit" },
    { href: "/#keunggulan", label: "Keunggulan" },
    { href: "/#cara-kerja", label: "Cara Kerja" },
    { href: "/#harga", label: "Harga" },
    { href: "/#testimoni", label: "Testimoni" },
    { href: "/#faq", label: "FAQ" },
  ];
  const isLandingPage = pathname === "/";

  // Halaman katalog sudah memiliki search bar sendiri, jadi sembunyikan search di header.
  const catalogPrefixes = [
    "/products",
    "/services",
    "/jobs",
    "/forum",
    "/articles",
    "/kategori",
  ];
  const isCatalogPage = catalogPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  return (
    <nav className="sticky top-0 z-40">
      {/* Main navbar */}
      <div className="bg-brand shadow-ds-medium">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center justify-between gap-4 sm:gap-6">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2 shrink-0">
              {siteLogo ? (
                <Image
                  src={siteLogo}
                  alt={siteName}
                  width={32}
                  height={32}
                  className="h-8 w-8 object-contain"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white">
                  <span className="text-sm font-bold text-brand">
                    {siteName.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
              <span className="text-xl font-bold text-white hidden sm:block">
                {siteName}
              </span>
            </Link>

            <div
              ref={searchWrapRef}
              className={`mx-auto min-w-0 max-w-xl ${
                isCatalogPage ? "hidden" : "relative flex-1"
              }`}
            >
              <form onSubmit={handleSearch} className="w-full">
                <div className="flex">
                  <div className="relative flex-1">
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onFocus={() => {
                        setRecentSearches(getRecentSearches());
                        if (searchQuery.trim().length < 2) {
                          setShowSuggestions(true);
                        } else if (suggestions.length > 0 || correction) {
                          setShowSuggestions(true);
                        }
                      }}
                      onKeyDown={handleSearchKeyDown}
                      placeholder="Cari produk, jasa, artikel, forum, project..."
                      className="w-full rounded-l-sm bg-white py-2 pl-4 pr-9 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setCorrection(null);
                          setSuggestions([]);
                          setShowSuggestions(false);
                          searchInputRef.current?.focus();
                        }}
                        aria-label="Hapus pencarian"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="rounded-r-sm bg-[rgb(var(--color-primary-rgb)/0.78)] px-4 hover:bg-[rgb(var(--color-primary-rgb)/0.66)] transition-colors"
                  >
                    <Search className="h-5 w-5 text-white" />
                  </button>
                </div>
              </form>

              {/* Suggestions dropdown — riwayat/populer saat kosong, saran teks ala Google + koreksi typo saat mengetik */}
              {showSuggestions && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-xl">
                  {searchQuery.trim().length < 2 ? (
                    <>
                      {recentSearches.length === 0 && popularKeywords.length === 0 && (
                        <div className="px-4 py-3 text-sm text-gray-500">
                          Mulai mengetik untuk mencari produk, jasa, atau toko
                        </div>
                      )}
                      {recentSearches.length > 0 && (
                        <div className="py-1">
                          <div className="flex items-center justify-between px-4 pb-1 pt-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400">
                              <Clock className="h-3.5 w-3.5" />
                              Terakhir dicari
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                clearRecentSearches();
                                setRecentSearches([]);
                              }}
                              className="text-xs font-medium text-gray-400 transition-colors hover:text-red-500"
                            >
                              Hapus
                            </button>
                          </div>
                          {recentSearches.map((term) => (
                            <button
                              key={term}
                              type="button"
                              onClick={() => commitSearch(term)}
                              className="flex w-full items-center gap-2 px-4 py-2 text-left transition-colors hover:bg-brand/5"
                            >
                              <Clock className="h-4 w-4 shrink-0 text-gray-400" />
                              <span className="truncate text-sm text-gray-900">{term}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {popularKeywords.length > 0 && (
                        <div className="border-t border-gray-100 py-1">
                          <div className="px-4 pb-1 pt-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400">
                              <TrendingUp className="h-3.5 w-3.5" />
                              Banyak dicari
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2 px-4 pt-1 pb-2">
                            {popularKeywords.map((kw) => (
                              <button
                                key={kw}
                                type="button"
                                onClick={() => commitSearch(kw)}
                                className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-600 transition-colors hover:border-brand hover:text-brand"
                              >
                                {kw}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      {suggestionsLoading && suggestions.length === 0 && (
                        <div className="px-4 py-3 text-sm text-gray-500">
                          Mencari...
                        </div>
                      )}
                      {!suggestionsLoading &&
                        suggestions.length === 0 &&
                        !correction && (
                          <div className="px-4 py-3 text-sm text-gray-500">
                            Tidak ada hasil
                          </div>
                        )}
                      {/* Koreksi typo */}
                      {correction && correction !== searchQuery.trim() && (
                        <button
                          type="button"
                          onClick={() => commitSearch(correction)}
                          onMouseEnter={() => setActiveIndex(0)}
                          className={`flex w-full items-center gap-2 border-b border-brand/15 px-4 py-3 text-left transition-colors ${
                            activeIndex === 0 ? "bg-brand/10" : "bg-brand/5 hover:bg-brand/10"
                          }`}
                        >
                          <Search className="h-4 w-4 shrink-0 text-brand" />
                          <span className="text-sm text-gray-600">
                            Apakah maksud Anda:{" "}
                            <span className="font-semibold text-brand">
                              {correction}
                            </span>
                          </span>
                        </button>
                      )}
                      {/* Saran teks (nama produk/jasa) */}
                      {suggestions.map((name, idx) => {
                        const itemIndex = correction && correction !== searchQuery.trim() ? idx + 1 : idx;
                        return (
                          <button
                            key={name}
                            type="button"
                            onClick={() => commitSearch(name)}
                            onMouseEnter={() => setActiveIndex(itemIndex)}
                            className={`flex w-full items-center gap-2 px-4 py-2.5 text-left transition-colors ${
                              activeIndex === itemIndex ? "bg-brand/5" : "hover:bg-brand/5"
                            }`}
                          >
                            <Search className="h-4 w-4 shrink-0 text-gray-400" />
                            <span className="truncate text-sm text-gray-900">{name}</span>
                          </button>
                        );
                      })}
                      {(suggestions.length > 0 || correction) && (
                        <Link
                          href={`/search?q=${encodeURIComponent(searchQuery.trim())}`}
                          onClick={() => setShowSuggestions(false)}
                          className="block border-t border-gray-100 px-4 py-2.5 text-center text-xs font-semibold text-brand hover:bg-brand/5 transition-colors"
                        >
                          Lihat semua hasil →
                        </Link>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Right actions */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {authLoading ? (
                // Show skeleton while loading
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 bg-white/20 rounded-full animate-pulse" />
                  <div className="hidden lg:block h-4 w-20 bg-white/20 rounded animate-pulse" />
                </div>
              ) : isAuthenticated && user ? (
                <>
                  {/* Notification dropdown (navbar variant - white icons) */}
                  <NavbarNotificationBell role={user.role} unreadCount={unreadCount} />

                  {/* Profile dropdown */}
                  <div className="relative" ref={profileRef}>
                    <button
                      onClick={() => setProfileOpen(!profileOpen)}
                      className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-white/10 transition-colors"
                    >
                      <Avatar
                        src={user.avatar}
                        firstName={user.firstName}
                        lastName={user.lastName}
                        size="sm"
                      />
                      <span className="hidden lg:block text-sm font-medium text-white">
                        {user.firstName}
                      </span>
                      <ChevronDown className="hidden lg:block h-4 w-4 text-white/60" />
                    </button>

                    {profileOpen && (
                      <div className="absolute right-0 z-50 mt-2 w-56 rounded-lg border border-gray-200 bg-white py-1 shadow-xl">
                        <div className="px-4 py-2.5 border-b border-gray-100">
                          <p className="text-sm font-semibold text-gray-900">
                            {user.firstName} {user.lastName}
                          </p>
                          <p className="text-xs text-gray-500">{user.email}</p>
                        </div>

                        <Link
                          href={
                            user.role === "SELLER"
                              ? "/seller/dashboard"
                              : user.role === "ADMIN" ||
                                  user.role === "SUPER_ADMIN"
                                ? "/admin"
                                : "/dashboard"
                          }
                          className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-brand/5 hover:text-brand"
                          onClick={() => setProfileOpen(false)}
                        >
                          <LayoutDashboard className="h-4 w-4" />
                          Dashboard
                        </Link>

                        {user.role === "SELLER" && user.tenantSubdomain && (
                          <a
                            href={getSubdomainLink(user.tenantSubdomain)}
                            target="_blank"
                            rel="nofollow noopener noreferrer"
                            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-brand/5 hover:text-brand"
                            onClick={() => setProfileOpen(false)}
                          >
                            <Store className="h-4 w-4" />
                            My Store
                          </a>
                        )}

                        <Link
                          href={
                            user.role === "SELLER"
                              ? "/seller/dashboard/profile"
                              : user.role === "ADMIN" || user.role === "SUPER_ADMIN"
                                ? "/dashboard/profile"
                                : "/dashboard/profile"
                          }
                          className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-brand/5 hover:text-brand"
                          onClick={() => setProfileOpen(false)}
                        >
                          <User className="h-4 w-4" />
                          Profile
                        </Link>

                        <div className="border-t border-gray-100">
                          <button
                            onClick={() => {
                              setProfileOpen(false);
                              logout();
                            }}
                            className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                          >
                            <LogOut className="h-4 w-4" />
                            Logout
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="hidden sm:flex items-center gap-2">
                  <Link
                    href="/login"
                    className="rounded-full border border-white/30 px-4 py-1.5 text-sm font-medium text-white hover:bg-white/10 transition-colors"
                  >
                    Masuk
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-full bg-white px-4 py-1.5 text-sm font-medium text-brand hover:bg-white/90 transition-colors"
                  >
                    Daftar
                  </Link>
                </div>
              )}

              {/* Mobile toggle */}
              <button
                className="md:hidden rounded-lg p-2 text-white/80 hover:text-white hover:bg-white/10"
                onClick={() => setMobileOpen(!mobileOpen)}
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom nav links — desktop */}
      <div className="hidden md:block bg-white border-b border-ds-border">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className={"flex h-10 items-center text-sm " + (isLandingPage ? "justify-center gap-3 lg:gap-5" : "gap-8")}>
            {isLandingPage && (
              <details className="group relative shrink-0">
                <summary className="flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold text-gray-700 transition hover:bg-brand/5 hover:text-brand [&::-webkit-details-marker]:hidden">Jelajahi <ChevronDown className="h-4 w-4 transition group-open:rotate-180" /></summary>
                <div className="absolute left-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                  {navLinks.map((link) => { const Icon = link.icon; return <Link key={link.href} href={link.href} onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-brand/5 hover:text-brand"><Icon className="h-4 w-4 text-brand" />{link.label}</Link>; })}
                </div>
              </details>
            )}
            {isLandingPage ? landingNavLinks.map((link) => <a key={link.href} href={link.href} className="font-medium text-gray-600 transition-colors hover:text-brand">{link.label}</a>) : navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;
              return <Link key={link.href} href={link.href} className={`flex items-center gap-1.5 font-medium transition-colors ${isActive ? "text-brand" : "text-gray-600 hover:text-brand"}`}><Icon className="h-4 w-4" />{link.label}</Link>;
            })}
          </div>
        </div>
      </div>

      {/* Mobile nav */}
      {mobileOpen && (
        <div className="bg-white border-b border-ds-border md:hidden">
          <div className="space-y-1 px-4 py-3">
            {isLandingPage ? (
              <>
                <p className="px-3 pt-1 text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Jelajahi</p>
                {navLinks.map((link) => {
                  const Icon = link.icon;
                  return <Link key={link.href} href={link.href} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-brand/5 hover:text-brand" onClick={() => setMobileOpen(false)}><Icon className="h-4 w-4" />{link.label}</Link>;
                })}
                <div className="my-2 border-t border-gray-100" />
                <p className="px-3 text-xs font-semibold uppercase tracking-[0.14em] text-gray-400">Landing page</p>
                {landingNavLinks.map((link) => <a key={link.href} href={link.href} className="block rounded-lg px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-brand/5 hover:text-brand" onClick={() => setMobileOpen(false)}>{link.label}</a>)}
              </>
            ) : navLinks.map((link) => {
              const Icon = link.icon;
              return <Link key={link.href} href={link.href} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-gray-700 hover:bg-brand/5 hover:text-brand" onClick={() => setMobileOpen(false)}><Icon className="h-4 w-4" />{link.label}</Link>;
            })}
            {!isAuthenticated && (
              <div className="flex items-center gap-2 pt-2 border-t border-gray-100 mt-2">
                <Link
                  href="/login"
                  className="flex-1 rounded-full border border-brand px-3 py-2 text-center text-sm font-medium text-brand"
                  onClick={() => setMobileOpen(false)}
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="flex-1 rounded-full bg-brand px-3 py-2 text-center text-sm font-medium text-white"
                  onClick={() => setMobileOpen(false)}
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

/**
 * Navbar-specific notification bell with white styling for the blue navbar.
 * Uses the shared NotificationDropdown internally.
 */
function NavbarNotificationBell({ role, unreadCount }: { role: string; unreadCount: number }) {
  const { isOpen, toggle, setOpen } = useNotificationStore();
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClick);
    }
    return () => document.removeEventListener("mousedown", handleClick);
  }, [isOpen, setOpen]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={toggle}
        className="relative rounded-lg p-2 text-white/80 hover:text-white hover:bg-white/10 transition-colors"
        aria-label="Notifikasi"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {isOpen && (
        <NavbarNotificationPanel role={role} />
      )}
    </div>
  );
}

/**
 * The notification panel that appears under the navbar bell.
 * Reuses the same store and logic as NotificationDropdown but styled for navbar context.
 */
function NavbarNotificationPanel({ role }: { role: string }) {
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    isLoading,
    setOpen,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotificationStore();

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const ICON_MAP: Record<string, string> = {
    ORDER: "text-blue-500",
    order: "text-blue-500",
    JOB: "text-purple-500",
    job: "text-purple-500",
    CHAT: "text-green-500",
    chat: "text-green-500",
    REVIEW: "text-yellow-500",
    review: "text-yellow-500",
    PAYMENT: "text-emerald-500",
    payment: "text-emerald-500",
  };
  void ICON_MAP;

  const handleClick = (notif: Notification) => {
    const route = getNotificationRoute(notif, role) || "/dashboard";
    if (!notif.isRead) {
      void markAsRead(notif.id);
    }
    router.push(route);
    setOpen(false);
  };

  return (
    <div className="absolute right-0 z-[9998] mt-2 w-80 max-w-[calc(100vw-2rem)] sm:w-96 rounded-xl border border-gray-200 bg-white shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-gray-900">Notifikasi</h3>
          {unreadCount > 0 && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-600">
              {unreadCount} baru
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            className="text-xs text-brand hover:opacity-80 font-medium"
          >
            Tandai dibaca
          </button>
        )}
      </div>

      {/* List */}
      <div className="max-h-[380px] overflow-y-auto divide-y divide-gray-50">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-gray-200 border-t-brand" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-12 text-center">
            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto text-gray-200 mb-2"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
            <p className="text-sm text-gray-400">Belum ada notifikasi</p>
          </div>
        ) : (
          notifications.map((notif) => (
            <div
              key={notif.id}
              className={`group flex gap-3 px-4 py-3 cursor-pointer transition-colors ${
                notif.isRead ? "hover:bg-gray-50" : "bg-brand/5 hover:bg-brand/10"
              }`}
              onClick={() => handleClick(notif)}
            >
              {/* Dot */}
              {!notif.isRead && (
                <div className="shrink-0 mt-2">
                  <div className="h-2 w-2 rounded-full bg-brand" />
                </div>
              )}
              {notif.isRead && <div className="shrink-0 w-2" />}

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className={`text-sm leading-snug ${notif.isRead ? "text-gray-600" : "text-gray-900 font-medium"}`}>
                  {notif.title}
                </p>
                <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">{notif.message}</p>
                <p className="text-[10px] text-gray-300 mt-1">
                  {(() => {
                    const now = new Date();
                    const d = new Date(notif.createdAt);
                    const diff = now.getTime() - d.getTime();
                    const mins = Math.floor(diff / 60000);
                    const hrs = Math.floor(mins / 60);
                    const days = Math.floor(hrs / 24);
                    if (days > 0) return `${days}h lalu`;
                    if (hrs > 0) return `${hrs}j lalu`;
                    if (mins > 0) return `${mins}m lalu`;
                    return "Baru saja";
                  })()}
                </p>
              </div>

              {/* Delete */}
              <button
                onClick={(e) => { e.stopPropagation(); deleteNotification(notif.id); }}
                className="opacity-0 group-hover:opacity-100 shrink-0 self-center rounded p-1 text-gray-300 hover:text-red-500 transition-all"
                title="Hapus"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </button>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      {notifications.length > 0 && (
        <div className="border-t border-gray-100 px-4 py-2.5">
          <button
            onClick={() => {
              const path = role === "SELLER"
                ? "/seller/dashboard/notifications"
                : role === "ADMIN" || role === "SUPER_ADMIN"
                  ? "/admin/notifications"
                  : "/dashboard/notifications";
              router.push(path);
              setOpen(false);
            }}
            className="w-full text-center text-xs font-medium text-brand hover:opacity-80"
          >
            Lihat semua notifikasi
          </button>
        </div>
      )}
    </div>
  );
}
