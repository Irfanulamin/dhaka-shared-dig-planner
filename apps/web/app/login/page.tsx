import type { Metadata } from "next";
import { LoginView } from "@/components/site/login-view";

export const metadata: Metadata = { title: "Sign in" };
export default function Login() { return <LoginView />; }
