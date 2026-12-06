"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ChevronDown, Loader2, LogOut, Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { signOutAction } from "@/features/auth/actions";
import type { AuthenticatedUser } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";
import type { BusinessRole } from "@/types/database";

interface UserMenuProps {
  user: AuthenticatedUser;
  role: BusinessRole;
  isDemo?: boolean;
}

function getInitials(name: string, email: string) {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function UserMenu({ user, role, isDemo = false }: UserMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open user menu"
        className={cn(
          "flex h-9 items-center gap-2 rounded-md border border-border-strong bg-surface px-2.5 text-sm transition-colors",
          "hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 cursor-pointer"
        )}
      >
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-primary-soft text-xs font-semibold text-primary">
          {getInitials(user.fullName, user.email)}
        </span>
        <span className="hidden max-w-32 truncate font-medium text-foreground sm:inline">
          {user.fullName}
        </span>
        <ChevronDown
          className="h-3.5 w-3.5 text-muted-foreground"
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-1.5 w-64 rounded-lg border border-border bg-surface p-1.5 shadow-md"
        >
          <div className="border-b border-border px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-medium text-foreground">
                {user.fullName}
              </p>
              <Badge variant="primary" className="capitalize">
                {role}
              </Badge>
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          </div>

          <div className="mt-1 space-y-0.5">
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground transition-colors hover:bg-surface-muted"
            >
              <Settings
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              Business settings
            </Link>

            <button
              type="button"
              role="menuitem"
              disabled={isPending}
              onClick={() => startTransition(() => signOutAction())}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-danger transition-colors hover:bg-danger-soft cursor-pointer"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              {isPending
                ? isDemo
                  ? "Exiting demo..."
                  : "Signing out..."
                : isDemo
                  ? "Exit demo"
                  : "Sign out"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
