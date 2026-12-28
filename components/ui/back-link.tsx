import clsx from "clsx";
import { ArrowLeft } from "lucide-react";
import type { ComponentProps } from "react";
import { ButtonLink } from "./button";

// Every "back to ..." link, sized as a button so it is easy to see and to tap.
export function BackLink({ children, className, ...props }: ComponentProps<typeof ButtonLink>) {
  return (
    <ButtonLink variant="secondary" className={clsx("!h-10 !border-black !px-5 !text-[0.82rem] !text-black before:!bg-black hover:!text-white focus-visible:!text-white", className)} {...props}>
      <ArrowLeft className="size-4" aria-hidden /> {children}
    </ButtonLink>
  );
}
