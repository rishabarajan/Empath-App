"use client";

import { createContext, useCallback, useContext, useState } from "react";

type ToastKind = "success" | "info" | "error";

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

const ToastCtx = createContext<{
  pushToast: (message: string, kind?: ToastKind) => void;
}>({ pushToast: () => {} });

export function useToast() {
  return useContext(ToastCtx);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const pushToast = useCallback((message: string, kind: ToastKind = "success") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setItems((prev) => [...prev.slice(-3), { id, message, kind }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((x) => x.id !== id));
    }, 3000);
  }, []);

  return (
    <ToastCtx.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2"
      >
        {items.map((t) => {
          const accent =
            t.kind === "error"
              ? "border-crit/45 bg-panel/95 text-crit"
              : t.kind === "info"
                ? "border-info/45 bg-panel/95 text-info"
                : "border-low/45 bg-panel/95 text-low";
          return (
            <div
              key={t.id}
              className={`toast-in pointer-events-auto flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-2xl backdrop-blur-md ${accent}`}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              <span className="text-ink">{t.message}</span>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}
