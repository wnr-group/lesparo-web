import { ArrowLeft } from "lucide-react";
import type { ComponentProps } from "react";
import { ButtonLink } from "./button";

// Every "back to ..." link, sized as a button so it is easy to see and to tap.
export function BackLink({ children, ...props }: ComponentProps<typeof ButtonLink>) {
  return (
    <ButtonLink variant="secondary" {...props}>
      <ArrowLeft className="size-4" aria-hidden /> {children}
    </ButtonLink>
  );
}
