"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { releaseExpiredHolds } from "@/app/(site)/products/actions";

/** Renders nothing. When a product looks sold out, checks for holds that have run out and reloads it if any were freed. */
export function ReleaseHolds({ productId }: { productId: string }) {
  const router = useRouter();
  const asked = useRef("");
  useEffect(() => {
    if (asked.current === productId) return;
    asked.current = productId;
    releaseExpiredHolds(productId).then((freed) => freed && router.refresh(), () => {});
  }, [productId, router]);
  return null;
}
