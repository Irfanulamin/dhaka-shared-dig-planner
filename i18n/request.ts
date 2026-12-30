import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import bn from "@/messages/bn.json";
import en from "@/messages/en.json";

export default getRequestConfig(async () => {
  const locale = (await cookies()).get("lang")?.value === "bn" ? "bn" : "en";
  // The panels are in English only, so Bangla is laid over the English texts.
  return { locale, timeZone: "Asia/Dhaka", messages: locale === "bn" ? { ...en, ...bn } : en };
});
