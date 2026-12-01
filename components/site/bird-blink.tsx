import clsx from "clsx";
import Image from "next/image";

/**
 * The bird from the logo, fading in and out while a product or its photo is on the way. It is centred over whatever holds it.
 * Same picture and size as the header logo, so it is already downloaded and shows at once.
 */
export function BirdBlink({ className }: { className?: string }) {
  return (
    <span role="status" className={clsx("pointer-events-none grid place-items-center", className)}>
      <Image src="/lesparo-logo-bird.png" alt="" width={270} height={350} className="h-20 w-auto animate-[bird-blink_0.9s_ease-in-out_infinite]" />
      <span className="sr-only">Loading</span>
    </span>
  );
}
