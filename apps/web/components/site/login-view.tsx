"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Logo } from "@/components/logo";
import { ROLE_ICON } from "@/components/panel/handoff";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { LoginMap } from "./login-map";
import { Navbar } from "./navbar";
import { DEMO, DEMO_PASSWORD } from "@/lib/demo";
import type { Role } from "@/lib/sample/data";
import { signIn, type ApiError } from "@/lib/store";
import { toast } from "@/lib/toast";
import { cn, shortName } from "@/lib/utils";

export const HOME: Record<Role, string> = { agency: "/agency", city: "/city", admin: "/admin" };
/** The three sample accounts, one for each desk. */
const SAMPLE: { role: Role; name: string; mark: Icon }[] = [{ role: "agency", name: "Agency", mark: ROLE_ICON.agency }, { role: "city", name: "City office", mark: ROLE_ICON.city }, { role: "admin", name: "Super admin", mark: ROLE_ICON.admin }];
/** Only the account itself is underlined, because that is what a press picks. */
const LINES: { role?: Role; first: string; mark?: string; second: string }[] = [
  { first: "Close a road once,", second: "not once per agency." },
  { role: "agency", first: "Join as an ", mark: "agency", second: "and share your next cut." },
  { role: "city", first: "Join as a ", mark: "city office", second: "and approve every roadwork." },
  { role: "admin", first: "Join as a ", mark: "super admin", second: "and see the whole country." },
];

/** The motto, which gives way to the three sample accounts, one after another. Pressing one signs in with it, like the buttons beside the form. It waits while somebody points at it. */
function Turns({ onPick, still }: { onPick: (role: Role) => void; still: boolean }) {
  const [at, setAt] = useState(0);
  const [turned, setTurned] = useState(false);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held || still || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const next = setTimeout(() => { setTurned(true); setAt((n) => (n + 1) % LINES.length); }, 2200);
    return () => clearTimeout(next);
  }, [at, held, still]);
  return (
    <div className="absolute bottom-8 left-8 grid items-end text-[1.75rem] leading-[1.3] font-semibold tracking-[-0.015em] text-on-primary" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
      {LINES.map(({ role, first, mark, second }, i) => {
        // Each line has its own small window. The old line rolls up and out, and the new one follows right behind it. Lines that wait jump back below without being seen.
        const place = i === at ? "translate-y-0" : i === (at + LINES.length - 1) % LINES.length && turned ? "-translate-y-full" : "translate-y-full transition-none";
        const roll = (line: ReactNode, second = false) => <span className="block overflow-hidden"><span className={cn("block pb-1.5 transition-transform duration-500 ease-out", second && "delay-60", place)}>{line}</span></span>;
        const look = cn("col-start-1 row-start-1 justify-self-start text-left whitespace-nowrap [font:inherit] [letter-spacing:inherit]", i !== at && "pointer-events-none");
        const text = <>{roll(<>{first}{mark ? <><span className="underline decoration-brand decoration-2 underline-offset-4">{mark}</span>,</> : null}</>)}{roll(second, true)}</>;
        return role
          ? <button key={second} type="button" tabIndex={-1} aria-hidden inert={i !== at} onClick={() => onPick(role)} className={look}>{text}</button>
          : <p key={second} className={look}>{text}</p>;
      })}
    </div>
  );
}

const WIDE = "(min-width: 64rem)";
const onWide = (tell: () => void) => { const m = matchMedia(WIDE); m.addEventListener("change", tell); return () => m.removeEventListener("change", tell); };

const schema = z.object({ email: z.email({ error: "Add an email like name@example.com" }), password: z.string().min(1, { error: "Type your password" }) });
type Form = z.infer<typeof schema>;

export function LoginView() {
  const router = useRouter();
  const query = useSearchParams();
  const asked = query.get("to") ?? "";
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [picked, setPicked] = useState<Role | null>(null);
  const typing = useRef(false);
  const { register, handleSubmit, setError, setValue, clearErrors, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" }, mode: "onTouched" });

  const enter = async ({ email, password }: Form) => {
    setState("busy");
    try {
      const me = await signIn(email, password);
      setState("done");
      toast.success("You are signed in", `${shortName(me.name)}, ${shortName(me.org)}`);
      const home = HOME[me.role];
      router.push(asked === home || asked.startsWith(`${home}/`) ? asked : home);
    } catch (e) {
      const problem = e as ApiError;
      setState("idle");
      setPicked(null);
      setError(problem.field === "email" ? "email" : "password", { message: problem.message });
    }
  };
  /** Types the sample account into the form where everybody can see it, then signs in. */
  const fill = async (role: Role) => {
    if (typing.current || state !== "idle") return;
    typing.current = true;
    setPicked(role);
    clearErrors();
    setValue("password", "");
    const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const [name, value] of [["email", DEMO[role]], ["password", DEMO_PASSWORD]] as const) {
      if (!still) for (let i = 1; i < value.length; i++) { setValue(name, value.slice(0, i)); await pause(14); }
      setValue(name, value);
      await pause(120);
    }
    typing.current = false;
    await enter({ email: DEMO[role], password: DEMO_PASSWORD });
  };

  // A phone never loads the map, because only computers show it.
  const wide = useSyncExternalStore(onWide, () => matchMedia(WIDE).matches, () => false);
  const busy = state !== "idle";
  const wrong = Boolean(errors.email || errors.password);
  return (
    <>
    <div className="lg:hidden"><Navbar /></div>
    <main className="desk site-in mx-auto grid min-h-svh max-w-[105rem] bg-background p-3 max-lg:pt-[calc(5rem+env(safe-area-inset-top))] lg:grid-cols-2 lg:gap-4 lg:p-4">
      <div className="relative min-h-80 overflow-hidden rounded-[1.5rem] bg-primary max-lg:hidden lg:order-2">
        {wide ? <><LoginMap mood={state === "done" ? "done" : wrong ? "wrong" : "idle"} />
        <Turns onPick={(role) => void fill(role)} still={state !== "idle" || picked !== null} /></> : null}
      </div>
      <div className="flex flex-col px-2 pt-2 pb-6 lg:px-[clamp(1rem,3.4vw,3.5rem)] lg:pt-3">
        <Link href="/" aria-label="Oligoli, to the front page" className="flex h-11 w-fit items-center max-lg:hidden"><Logo /></Link>
        <div className="mx-auto my-auto w-full max-w-100 py-6">
          <h1 className="text-h2">Sign in</h1>
          <form noValidate onSubmit={handleSubmit(enter)} className="mt-7 grid gap-1">
            <Field type="email" autoComplete="email" label="Email" placeholder="name@example.com" error={errors.email?.message} {...register("email")} />
            <Field type="password" autoComplete="current-password" label="Password" placeholder="Type your password" showLabel="Show password" error={errors.password?.message} {...register("password")} />
            <Button type="submit" kind="primary" wide disabled={busy} className="desk:h-12 desk:text-base disabled:opacity-80">{state === "idle" ? "Sign in" : state === "busy" ? "Signing in" : "You are in"}</Button>
          </form>
          <p className="mt-9 text-sm font-medium">Or try a sample account</p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {SAMPLE.map(({ role, name, mark: Mark }) => (
              <button key={role} type="button" onClick={() => void fill(role)} aria-pressed={picked === role} className={cn("flex h-11 items-center justify-center gap-1.5 rounded-full border px-1 max-[374px]:gap-1 max-[374px]:tracking-tight text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-150 sm:gap-2 sm:text-sm", picked === role ? "border-primary bg-tint" : "border-line-strong hover:bg-soft")}><Mark size={18} aria-hidden className="shrink-0" />{name}</button>
            ))}
          </div>
          <p className="mt-9 text-muted">New here? <Link href="/join" className="font-medium text-primary-hover underline underline-offset-4">Ask to join</Link></p>
        </div>
      </div>
    </main>
    </>
  );
}
