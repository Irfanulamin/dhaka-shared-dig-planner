import type { Icon } from "@phosphor-icons/react";
import type { Org } from "@/lib/sample/data";
import { cn } from "@/lib/utils";

const initials = (name: string) => name.replace(/^Sample /, "").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

/** The picture of a person, or their first letters. The letters stay below the picture, so nothing is empty while it loads. */
export const Avatar = ({ name, picture, className }: { name: string; picture?: string | null; className?: string }) => (
  <span aria-hidden className={cn("relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-tint text-[0.8125rem] font-semibold", className)}>
    {initials(name)}
    {picture ? <img key={picture} src={picture} alt="" className="absolute inset-0 size-full bg-surface object-cover" /> : null}
  </span>
);

/** The official logo of an organisation, whole and on white. Without one it is the icon of its kind. */
export const OrgLogo = ({ org, icon: Mark, className }: { org?: Pick<Org, "logo">; icon: Icon; className?: string }) =>
  org?.logo ? <img src={org.logo} alt="" width={200} height={200} loading="lazy" className={cn("size-10 shrink-0 rounded-lg border bg-white object-contain", className)} />
    : <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-lg bg-mint text-primary", className)}><Mark className="size-1/2" /></span>;
