"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Drop, Key, Stamp, type Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { DigMap } from "@/components/map/dig-map";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { DigTip } from "./dig-facts";
import { DEMO, DEMO_PASSWORD } from "@/lib/demo";
import { ROLE_LABEL } from "@/lib/labels";
import { viewOf } from "@/lib/places";
import type { Role } from "@/lib/sample/data";
import { isPublic, signIn, toneOf, useStore, type ApiError } from "@/lib/store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export const HOME: Record<Role, string> = { agency: "/agency", city: "/city", admin: "/admin" };
/** Who a visitor becomes. Nothing here names a plan that is not public yet. */
const SAMPLE: Record<Role, { org: string; job: string; mark: Icon }> = {
  agency: { org: "Dhaka WASA", job: "Plan a water pipe dig and share it with gas or cable", mark: Drop },
  city: { org: "Dhaka city office", job: "Approve a dig, or send it back with the reason", mark: Stamp },
  admin: { org: "National Dig Office", job: "Let organisations join, set the rules, see every change", mark: Key },
};
const DHAKA = [viewOf("dhaka")];
const schema = z.object({ email: z.email({ error: "Add an email like name@example.com" }), password: z.string().min(1, { error: "Type your password" }) });
type Form = z.infer<typeof schema>;

export function LoginView() {
  const router = useRouter();
  const query = useSearchParams();
  const asked = query.get("to") ?? "";
  const digs = useStore((s) => s.digs);
  const lines = useMemo(() => digs.filter(isPublic).map((d) => ({ id: d.id, line: d.line, tone: toneOf(d) })), [digs]);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [picked, setPicked] = useState<Role | null>(null);
  const typing = useRef(false);
  const { register, handleSubmit, setError, setValue, clearErrors, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" }, mode: "onTouched" });

  const enter = async ({ email, password }: Form) => {
    setState("busy");
    try {
      const me = await signIn(email, password);
      setState("done");
      toast.success("You are signed in", `${me.name}, ${me.org}`);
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

  const busy = state !== "idle";
  const brand = <Link href="/" className="flex h-11 w-fit items-center gap-2.5 font-semibold"><Logo /><span>Dig Planner</span></Link>;
  const form = (
    <form noValidate onSubmit={handleSubmit(enter)} className="grid gap-1">
      <Field type="email" autoComplete="email" label="Email" placeholder="name@example.com" error={errors.email?.message} {...register("email")} />
      <Field type="password" autoComplete="current-password" label="Password" placeholder="Type your password" showLabel="Show password" error={errors.password?.message} {...register("password")} />
      <Button type="submit" kind="primary" wide disabled={busy} className="h-12 text-base disabled:opacity-80">{state === "idle" ? "Sign in" : state === "busy" ? "Signing in" : "You are in"}</Button>
    </form>
  );
  const roles = (
    <div className="divide-y overflow-hidden rounded-lg border bg-surface">
      {(Object.keys(HOME) as Role[]).map((role) => {
        const { org, job, mark: Mark } = SAMPLE[role];
        return (
          <button key={role} type="button" onClick={() => void fill(role)} aria-pressed={picked === role}
            className={cn("grid w-full grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-3.5 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-soft", picked === role && "bg-soft")}>
            <Mark size={24} className="text-primary" />
            <span className="min-w-0">
              <span className="flex items-baseline justify-between gap-3"><span className="font-semibold">{org}</span><span className="shrink-0 text-sm text-muted">{ROLE_LABEL[role]}</span></span>
              <span className="mt-0.5 block text-sm text-pretty text-muted">{job}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
  const join = <p className="pt-4 text-sm text-muted">Not here yet? <Link href="/join" className="font-medium text-foreground underline underline-offset-4">Ask to join with your organisation</Link></p>;
  const title = "text-h3";
  const or = <p className="py-5 text-sm text-muted">Or step in as one of these samples</p>;
  return (
    <main className="relative flex min-h-svh flex-col lg:block">
      <div className="h-[34svh] shrink-0 lg:absolute lg:inset-0 lg:h-auto">
        <DigMap digs={lines} fit={DHAKA} onPick={(id) => router.push(`/map?dig=${id}`)} tip={(ids) => <DigTip digs={ids.flatMap((id) => digs.find((d) => d.id === id) ?? [])} />} className="h-full" />
      </div>
      <div className="relative z-10 -mt-5 flex flex-1 flex-col rounded-t-xl bg-surface px-5 pt-4 pb-8 lg:m-5 lg:min-h-[calc(100svh-2.5rem)] lg:w-[27rem] lg:rounded-xl lg:px-8 lg:pb-8 lg:shadow-float">
        {brand}
        <div className="my-auto py-6"><h1 className={title}>Sign in to plan your next dig</h1><div className="mt-6">{form}</div>{or}{roles}{join}</div>
      </div>
    </main>
  );
}
