"use client";
import { api } from "./store";

/** What Cloudinary says about a picture that has arrived. The server checks the signature before it saves anything. */
export type Arrived = { public_id: string; version: number; signature: string };
const SIDE = 512, MOST = 20_000_000;

/** Cuts the middle square out and makes it small, so even a photo of 10 MB is sent in a moment. */
export async function square(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Choose a JPG, PNG or WebP picture");
  if (file.size > MOST) throw new Error("This file is over 20 MB. Choose a smaller one");
  const picture = await createImageBitmap(file).catch(() => { throw new Error("This picture could not be opened. Choose another one"); });
  const from = Math.min(picture.width, picture.height), to = Math.min(SIDE, from), canvas = document.createElement("canvas");
  canvas.width = canvas.height = to;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#ffffff"; c.fillRect(0, 0, to, to);
  c.imageSmoothingQuality = "high";
  c.drawImage(picture, (picture.width - from) / 2, (picture.height - from) / 2, from, from, 0, 0, to, to);
  picture.close();
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("This picture could not be opened. Choose another one"))), "image/webp", 0.86));
}

/** Sends it straight to Cloudinary. `onPart` hears how much has truly been sent, from 0 to 1. */
export async function send(picture: Blob, onPart: (part: number) => void, signal: AbortSignal): Promise<Arrived> {
  const { url, fields } = await api<{ url: string; fields: Record<string, string | number> }>("/me/picture/sign", "POST", {});
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, String(value));
  form.append("file", picture);
  return new Promise((done, fail) => {
    const ask = new XMLHttpRequest(), broke = () => fail(new Error("The picture did not arrive. Check your connection"));
    if (signal.aborted) return broke();
    signal.addEventListener("abort", () => ask.abort());
    ask.upload.onprogress = (e) => { if (e.lengthComputable) onPart(e.loaded / e.total); };
    ask.onload = () => { try { const { public_id, version, signature } = JSON.parse(ask.responseText) as Arrived; if (ask.status !== 200 || !signature) return broke(); done({ public_id, version, signature }); } catch { broke(); } };
    ask.onerror = ask.onabort = ask.ontimeout = broke;
    ask.timeout = 60_000;
    ask.open("POST", url);
    ask.send(form);
  });
}
