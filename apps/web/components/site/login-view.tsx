"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { OneCut } from "@/components/login/one-cut";
import { Logo } from "@/components/logo";
import { ROLE_ICON } from "@/components/panel/handoff";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { DEMO, DEMO_PASSWORD } from "@/lib/demo";
import { ROLE_LABEL } from "@/lib/labels";
import type { Role } from "@/lib/sample/data";
import { signIn, type ApiError } from "@/lib/store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export const HOME: Record<Role, string> = { agency: "/agency", ngo: "/ngo", city: "/city" };
const schema = z.object({ email: z.email({ error: "Add an email like name@example.com" }), password: z.string().min(1, { error: "Type your password" }) });
type Form = z.infer<typeof schema>;

export function LoginView() {
  const router = useRouter();
  const asked = useSearchParams().get("to") ?? "";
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

  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <div className="relative flex min-h-[34svh] flex-col overflow-hidden bg-primary pt-[env(safe-area-inset-top)] text-on-primary">
        <p className="pointer-events-none relative z-10 max-w-xl p-5 text-[clamp(1.5rem,1rem+2.2vw,3rem)] leading-tight font-semibold tracking-tight text-balance lg:p-10">Plan the dig together, and cut the road once.</p>
        <OneCut state={state === "done" ? "done" : errors.email || errors.password ? "error" : "idle"} />
      </div>
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <Link href="/" className="flex h-11 w-fit items-center gap-2.5 font-semibold"><Logo /><span>Dig Planner</span></Link>
        <div className="m-auto w-full max-w-sm py-8">
          <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
          <form noValidate onSubmit={handleSubmit(enter)} className="mt-6 grid gap-1">
            <Field type="email" autoComplete="email" label="Email" placeholder="name@example.com" error={errors.email?.message} {...register("email")} />
            <Field type="password" autoComplete="current-password" label="Password" placeholder="Type your password" showLabel="Show password" error={errors.password?.message} {...register("password")} />
            <Button type="submit" kind="primary" wide disabled={state !== "idle"} className="h-11 disabled:opacity-80">{state === "idle" ? "Sign in" : state === "busy" ? "Signing in" : "You are in"}</Button>
          </form>
          <p className="mt-8 text-sm text-muted">Or try it as</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(Object.keys(HOME) as Role[]).map((role) => {
              const Mark = ROLE_ICON[role];
              return (
                <button key={role} type="button" onClick={() => void fill(role)} aria-pressed={picked === role}
                  className={cn("grid min-h-20 place-content-center justify-items-center gap-1.5 rounded-lg border bg-surface p-2 text-center text-sm font-medium text-balance transition-colors hover:border-line-strong hover:bg-soft", picked === role && "border-primary bg-soft")}>
                  <Mark size={22} />{ROLE_LABEL[role]}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
