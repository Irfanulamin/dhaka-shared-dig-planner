"use client";
import { ApiReferenceReact } from "@scalar/api-reference-react";
import "@scalar/api-reference-react/style.css";

/** Scalar in our own colors and font. */
const LOOK = `
.light-mode, .scalar-app {
  --scalar-font: var(--font-sans); --scalar-radius: 0.5rem; --scalar-radius-lg: 0.75rem; --scalar-radius-xl: 1.25rem;
  --scalar-color-1: var(--foreground); --scalar-color-2: var(--muted); --scalar-color-3: var(--muted); --scalar-color-accent: var(--primary-hover);
  --scalar-background-1: var(--surface); --scalar-background-2: var(--soft); --scalar-background-3: var(--page); --scalar-background-accent: var(--mint); --scalar-border-color: var(--line);
  --scalar-button-1: var(--primary); --scalar-button-1-color: var(--on-primary); --scalar-button-1-hover: var(--primary-hover);
  --scalar-sidebar-background-1: var(--surface); --scalar-sidebar-item-active-background: var(--tint); --scalar-sidebar-color-active: var(--foreground);
}`;

export default function ApiReference() {
  return <ApiReferenceReact configuration={{
    url: "/api/v1/openapi.json", theme: "none", customCss: LOOK, withDefaultFonts: false, forceDarkModeState: "light", hideDarkModeToggle: true,
    // Nothing about our visitors goes to Scalar, and requests go straight to our own server.
    telemetry: false, agent: { disabled: true }, showDeveloperTools: "never", hideClientButton: true, persistAuth: false,
    defaultOpenAllTags: true, defaultHttpClient: { targetKey: "js", clientKey: "fetch" },
  }} />;
}
