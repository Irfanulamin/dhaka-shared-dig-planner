"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import "./orb.css";

/* How the ball breathes while it listens, thinks and talks is adapted from the Orb of ElevenLabs UI (github.com/elevenlabs/ui), MIT License,
   Copyright (c) 2025 Eleven Labs Inc. Permission is hereby granted, free of charge, to any person obtaining a copy of this software to deal in it
   without restriction, provided that this notice is kept. It is provided "as is", without warranty of any kind. The drawing itself is our own. */

export type Mood = "idle" | "listening" | "thinking" | "talking";

const CORNERS = `#version 300 es
in vec2 at;
void main() { gl_Position = vec4(at, 0.0, 1.0); }`;

/* Colors that flow through a glass ball like ink in water. Nothing in it repeats around the middle, so no petals and no flower can appear. */
const PAINT = `#version 300 es
precision highp float;
uniform float uSize, uFlow, uIn, uOut, uSeed;
uniform vec3 uDeep, uMain, uFresh, uSky;
out vec4 frag;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float soft(vec2 p) { return cloud(p) * 0.68 + cloud(p * 1.9 + 11.3) * 0.32; }

void main() {
  vec2 uv = gl_FragCoord.xy / uSize * 2.0 - 1.0;
  float r = length(uv);
  float depth = sqrt(max(0.0, 1.0 - r * r));
  // The surface bends the drawing, so it looks like it lies inside a ball.
  vec2 p = uv * (1.25 - 0.4 * depth) + uSeed;
  float t = uFlow * 0.55, push = 0.9 + uOut * 0.7;
  vec2 a = vec2(soft(p * 1.1 + vec2(t, -t * 0.6)), soft(p * 1.1 + vec2(5.2 - t * 0.7, 1.3 + t))) - 0.5;
  vec2 b = vec2(soft(p + push * a * 2.2 + vec2(1.7, 9.2 + t * 0.5)), soft(p + push * a * 2.2 + vec2(8.3 - t * 0.4, 2.8))) - 0.5;
  float n = smoothstep(0.22, 0.78, soft(p * 0.9 + push * b * 2.4));

  vec3 color = mix(uMain, uFresh, smoothstep(0.3, 0.85, n));
  color = mix(color, uSky, smoothstep(0.02, 0.32, a.x + b.y * 0.6) * 0.85);
  color = mix(color, uDeep, smoothstep(0.45, 0.0, n) * 0.55);
  // Light from the top left, a darker foot, and a thin bright rim.
  color = mix(color, vec3(1.0), (0.42 + uIn * 0.2) * pow(max(0.0, 1.0 - length(uv - vec2(-0.32, 0.42)) / 1.05), 1.7));
  color = mix(color, uDeep, 0.3 * smoothstep(0.2, 1.3, length(uv - vec2(-0.25, 0.4))) * (1.0 - depth * 0.5));
  color = mix(color, vec3(1.0), 0.28 * smoothstep(0.86, 1.0, r));
  float alpha = 1.0 - smoothstep(1.0 - 3.0 / uSize, 1.0, r);
  frag = vec4(color * alpha, alpha);
}`;

/** How strongly the ball breathes in and out. The numbers of the original. */
function aim(mood: Mood, t: number): [number, number] {
  if (mood === "listening") return [0.55 + Math.sin(t * 3.2) * 0.35, 0.45];
  if (mood === "talking") return [0.65 + Math.sin(t * 4.8) * 0.22, 0.75 + Math.sin(t * 3.6) * 0.22];
  if (mood === "thinking") return [0.38 + 0.07 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 2.1) * Math.sin(t * 0.37 + 1.2), 0.48 + 0.12 * Math.sin(t * 1.05 + 0.6)];
  return [0, 0.3];
}

function token(name: string): [number, number, number] {
  const n = parseInt(getComputedStyle(document.documentElement).getPropertyValue(name).trim().slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function paint(host: HTMLElement, mood: { current: Mood }, rests: boolean) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
  // Without WebGL the plain ball below stays, so there is always something to see.
  if (!gl) return;
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, PAINT]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return void console.warn("The ball of OG could not be drawn.", gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "at");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(program, name);
  const size = u("uSize"), flow = u("uFlow"), inward = u("uIn"), outward = u("uOut");
  gl.uniform1f(u("uSeed"), Math.random() * 20);
  for (const [name, color] of [["uDeep", "--og-deep"], ["uMain", "--og"], ["uFresh", "--og-fresh"], ["uSky", "--og-sky"]] as const) gl.uniform3fv(u(name), token(color));

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let clock = 0, moved = 0.1, speed = 0.1, a = 0, b = 0.3, before = 0, frame = 0, seen = true, calm = 0;
  const draw = (now: number) => {
    frame = 0;
    const dt = before ? Math.min((now - before) / 1000, 0.05) : 0;
    before = now;
    clock += dt * 0.5;
    const [toA, toB] = aim(mood.current, clock * 2), ease = 1 - Math.exp(-dt * 12);
    a += (toA - a) * ease;
    b += (toB - b) * ease;
    speed += (0.1 + (1 - (b - 1) ** 2) * 0.9 - speed) * (1 - Math.exp(-dt * 7));
    moved += dt * speed;
    gl.uniform1f(flow, moved); gl.uniform1f(inward, a); gl.uniform1f(outward, b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    calm = mood.current === "idle" ? calm + dt : 0;
    next();
  };
  // A small ball that has said everything stands still, so a page at rest does no work.
  const next = () => { if (!frame && seen && !still.matches && !(rests && calm > 2)) frame = requestAnimationFrame(draw); };
  const wake = () => { calm = 0; if (!frame) { before = 0; next(); } };
  const resize = new ResizeObserver(() => {
    const px = Math.max(1, Math.round(host.clientWidth * Math.min(devicePixelRatio, 2)));
    if (canvas.width !== px) { canvas.width = canvas.height = px; gl.viewport(0, 0, px, px); gl.uniform1f(size, px); }
    if (!frame) { before = 0; draw(performance.now()); }
  });
  const view = new IntersectionObserver((all) => { const e = all.at(-1); seen = Boolean(e?.isIntersecting); if (seen) wake(); });
  host.append(canvas);
  resize.observe(host);
  view.observe(host);
  still.addEventListener("change", wake);
  return { wake, stop: () => { cancelAnimationFrame(frame); resize.disconnect(); view.disconnect(); still.removeEventListener("change", wake); gl.getExtension("WEBGL_lose_context")?.loseContext(); canvas.remove(); } };
}

/** OG, the AI of Oligoli, as a calm moving ball. `live` draws it moving, without it a plain ball stands there. Give it a size with `className`. */
export function Orb({ mood = "idle", live, rests, className }: { mood?: Mood; live?: boolean; /** Stops moving two seconds after it has nothing to do. */ rests?: boolean; className?: string }) {
  const host = useRef<HTMLSpanElement>(null);
  const now = useRef(mood);
  const wake = useRef<() => void>(undefined);
  useEffect(() => { now.current = mood; wake.current?.(); }, [mood]);
  useEffect(() => {
    if (!live || !host.current) return;
    const ball = paint(host.current, now, Boolean(rests));
    wake.current = ball?.wake;
    return () => { wake.current = undefined; ball?.stop(); };
  }, [live, rests]);
  return <span aria-hidden data-mood={live ? mood : "off"} className={cn("orb", className)}><span ref={host} className="orb-ball" /></span>;
}
