import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="mb-7 flex items-center gap-2.5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            S
          </span>
          <span className="font-heading text-lg font-bold tracking-tight text-foreground">
            Sellory
          </span>
        </Link>
      </div>

      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
