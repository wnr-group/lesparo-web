import Image from "next/image";

/** The LESPARO logo: the bird and the name as one artwork (the same file as the site header and footer). */
export function BrandLogo({ size = "sm", priority = false }: { size?: "sm" | "lg"; priority?: boolean }) {
  return <Image src="/lesparo-logo-v3.png" alt="LESPARO" width={875} height={460} priority={priority} className={`${size === "lg" ? "h-20" : "h-12"} w-auto`} />;
}
