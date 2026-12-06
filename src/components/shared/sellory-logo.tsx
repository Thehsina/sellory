import Image from "next/image";
import { cn } from "@/lib/utils/cn";

interface SelloryLogoProps {
  className?: string;
  priority?: boolean;
}

/** Brand wordmark image for Sellory navigation and authentication headers. */
export function SelloryLogo({
  className,
  priority = true,
}: SelloryLogoProps) {
  return (
    <Image
      src="/sellory-logo.png"
      alt="Sellory"
      width={918}
      height={324}
      priority={priority}
      className={cn("h-8 w-auto select-none", className)}
    />
  );
}
