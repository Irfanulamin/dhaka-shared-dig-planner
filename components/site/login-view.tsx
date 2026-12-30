"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { BuildingOffice, HandHeart, SealCheck } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import type { Role } from "@/lib/sample/data";
import { useStore } from "@/lib/store";
import { Logo } from "@/components/logo";
import { PICTURES, type PictureKey } from "@/components/login/pictures";
import { Segmented } from "@/components/ui/segmented";
import { useUrlState } from "@/lib/use-url-state";
import { ROLE_LABEL } from "@/lib/labels";

export const HOME: Record<Role, string> = { agency: "/agency", ngo: "/ngo", city: "/city" };
const DOORS = [["agency", BuildingOffice], ["ngo", HandHeart], ["city", SealCheck]] as const;

export function LoginView() {
  const router = useRouter();
  const people = useStore((s) => s.people);
  const setAgency = useStore((s) => s.setAgency);
  const [done, setDone] = useState(false);
  const [url, setUrl] = useUrlState();
  const asked = url.get("picture") ?? "a";
  const key: PictureKey = asked === "b" || asked === "c" ? asked : "a";
  const { Picture } = PICTURES[key];
  const schema = useMemo(() => z.object({
    email: z.email({ error: "Add an email like name@example.com" }),
    password: z.string().min(1, { error: "Type your password" }),
  }), []);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" }, mode: "onTouched" });

  const send = handleSubmit(({ email }) => {
    const person = people.find((p) => p.email === email.toLowerCase() && p.active);
    if (!person) return setError("email", { message: "Use one of the sample emails below" }, { shouldFocus: true });
    if (person.role === "agency") setAgency(person.org_id);
    setDone(true);
    router.push(HOME[person.role]);
  });

  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <div className="relative flex min-h-[34svh] flex-col overflow-hidden pt-[env(safe-area-inset-top)] bg-primary text-on-primary">
        <Picture state={done ? "done" : errors.email || errors.password ? "error" : "idle"} />
        <p className="pointer-events-none relative z-10 max-w-xl p-5 text-[clamp(1.5rem,1rem+2.2vw,3rem)] leading-tight font-semibold tracking-tight text-balance lg:p-10">Plan the dig together, and cut the road once.</p>
      </div>
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex h-11 items-center gap-2.5 font-semibold"><Logo /><span>Dig Planner</span></Link>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm"><span className="text-muted">Choose the picture</span><Segmented label="Choose the picture" value={key} onChange={(v) => setUrl({ picture: v })} choices={Object.entries(PICTURES).map(([value, p]) => ({ value, label: p.name }))} /></div>
        <div className="m-auto w-full max-w-md py-8">
          <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1 text-balance text-muted">For agencies, community groups and the city corporation.</p>
          <form noValidate onSubmit={send} className="mt-6 grid gap-2">
            <Field type="email" autoComplete="email" label="Email" placeholder="name@example.com" error={errors.email?.message} {...register("email")} />
            <Field type="password" autoComplete="current-password" label="Password" placeholder="Type your password" showLabel="Show password" error={errors.password?.message} {...register("password")} />
            <Button type="submit" kind="primary" wide className="h-11">Sign in</Button>
          </form>
          <p className="mt-7 text-sm text-balance text-muted">In this preview, passwords are not checked. Open a panel directly:</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {DOORS.map(([role, Mark]) => (
              <Link key={role} href={HOME[role]} className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-md border bg-surface px-3 py-2 text-sm transition-colors hover:border-line-strong hover:bg-soft">
                <Mark size={20} className="shrink-0" /><span className="min-w-0"><span className="block font-medium">{ROLE_LABEL[role]}</span><span className="block truncate text-xs text-muted">{people.find((p) => p.role === role)?.email}</span></span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
