import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A page that says what went wrong: the words and the way out on the left, a picture of a broken road on the right. */
export function ProblemPage({ title, children, actions, picture, inside }: { title: string; children: ReactNode; actions: ReactNode; picture: ReactNode; /** Beside the menu of a desk. */ inside?: boolean }) {
  return (
    <main className={cn("grid items-center gap-x-14 gap-y-8 lg:grid-cols-2", inside ? "min-h-[calc(100svh-8rem)] content-center py-6" : "site-page site-in content-center pb-12")}>
      <div className="max-w-lg">
        <h1 className="text-h1">{title}</h1>
        <div className="mt-3 grid gap-2 text-lg leading-7 text-muted">{children}</div>
        <div className="mt-7 flex flex-wrap gap-2.5">{actions}</div>
      </div>
      <div className="overflow-hidden rounded-lg bg-brand p-4 max-lg:order-first md:p-8 [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:w-full [&>svg]:max-lg:max-w-md">{picture}</div>
    </main>
  );
}
