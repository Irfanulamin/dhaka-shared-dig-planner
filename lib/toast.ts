import { create } from "zustand";

export type ToastKind = "success" | "error" | "info";
export type ToastItem = { id: number; kind: ToastKind; title: string; text?: string; count: number };
type Store = { items: ToastItem[]; add: (kind: ToastKind, title: string, text?: string) => void; close: (id: number) => void };

let next = 1;
export const useToasts = create<Store>()((set) => ({
  items: [],
  add: (kind, title, text) => set((s) => {
    const same = s.items.find((t) => t.kind === kind && t.title === title && t.text === text);
    return same
      ? { items: s.items.map((t) => (t === same ? { ...t, count: t.count + 1 } : t)) }
      : { items: [...s.items, { id: next++, kind, title, text, count: 1 }].slice(-4) };
  }),
  close: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}));

export const toast = {
  success: (title: string, text?: string) => useToasts.getState().add("success", title, text),
  error: (title: string, text?: string) => useToasts.getState().add("error", title, text),
  info: (title: string, text?: string) => useToasts.getState().add("info", title, text),
};
