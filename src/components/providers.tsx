import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

/* -------------------------------------------------------------------- theme */

type Theme = "light" | "dark";

const ThemeContext = createContext<{ theme: Theme; toggle: () => void; setTheme: (theme: Theme) => void } | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    try {
      const stored = window.localStorage.getItem("git_sms_theme");
      if (stored === "light" || stored === "dark") return stored;
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    try {
      window.localStorage.setItem("git_sms_theme", theme);
    } catch {
      /* noop */
    }
  }, [theme]);

  const setTheme = useCallback((next: Theme) => setThemeState(next), []);
  const toggle = useCallback(() => setThemeState((prev) => (prev === "dark" ? "light" : "dark")), []);
  const value = useMemo(() => ({ theme, toggle, setTheme }), [setTheme, theme, toggle]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

/* ------------------------------------------------------------------- toasts */

type ToastTone = "success" | "error" | "info" | "warning";

interface Toast {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

const ToastContext = createContext<{ toast: (input: Omit<Toast, "id">) => void } | null>(null);

const toneStyles: Record<ToastTone, { icon: typeof CheckCircle2; accent: string; iconWrap: string }> = {
  success: { icon: CheckCircle2, accent: "bg-emerald-500", iconWrap: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" },
  error: { icon: XCircle, accent: "bg-red-500", iconWrap: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300" },
  info: { icon: Info, accent: "bg-blue-500", iconWrap: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300" },
  warning: { icon: AlertTriangle, accent: "bg-amber-500", iconWrap: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((input: Omit<Toast, "id">) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { ...input, id }]);
    setTimeout(() => setToasts((prev) => prev.filter((item) => item.id !== id)), 4600);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-[120] flex flex-col items-center gap-2 p-4 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:items-end">
        <AnimatePresence>
          {toasts.map((item) => {
            const style = toneStyles[item.tone];
            const Icon = style.icon;
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                className="pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-xl border border-line bg-card p-3.5 pr-9 shadow-[0_24px_60px_-24px_rgba(7,15,32,.5)]"
                role="status"
              >
                <span className={`absolute inset-y-0 left-0 w-1 ${style.accent}`} />
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${style.iconWrap}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-ink">{item.title}</p>
                  {item.description ? <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{item.description}</p> : null}
                </div>
                <button
                  onClick={() => setToasts((prev) => prev.filter((t) => t.id !== item.id))}
                  className="absolute top-2.5 right-2.5 rounded-md p-1 text-muted transition hover:bg-elevated hover:text-ink"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx.toast;
}
