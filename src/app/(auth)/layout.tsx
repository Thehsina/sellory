import Link from "next/link";
import type { ReactNode } from "react";
import { SelloryLogo } from "@/components/shared/sellory-logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="mb-7 flex items-center">
        <Link href="/" className="inline-flex items-center">
          <SelloryLogo className="h-10 w-auto" />
        </Link>
      </div>

      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
