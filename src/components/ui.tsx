import {
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, Search, X, type LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";

/* ------------------------------------------------------------------ buttons */

type ButtonVariant = "primary" | "navy" | "secondary" | "outline" | "ghost" | "danger" | "success";
type ButtonSize = "sm" | "md" | "lg" | "icon";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-royal text-white hover:bg-blue-700 shadow-[0_6px_16px_-8px_rgba(37,99,235,.8)] disabled:bg-blue-300",
  navy: "bg-navy text-white hover:bg-[#14294f] shadow-[0_6px_16px_-8px_rgba(11,23,48,.8)] dark:bg-white dark:text-navy dark:hover:bg-slate-200",
  secondary:
    "bg-elevated text-ink border border-line hover:border-line-strong hover:bg-app",
  outline: "bg-transparent text-ink border border-line-strong hover:bg-elevated",
  ghost: "bg-transparent text-muted hover:bg-elevated hover:text-ink",
  danger: "bg-red-600 text-white hover:bg-red-700",
  success: "bg-emerald-600 text-white hover:bg-emerald-700",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[12px] gap-1.5 rounded-lg",
  md: "h-10 px-4 text-[13px] gap-2 rounded-xl",
  lg: "h-11 px-5 text-sm gap-2 rounded-xl",
  icon: "h-9 w-9 rounded-xl justify-center",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, icon: Icon, iconRight: IconRight, children, disabled, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center font-semibold transition-all duration-200 outline-none focus-visible:ring-4 focus-visible:ring-royal/20 disabled:cursor-not-allowed disabled:opacity-60 active:translate-y-px",
        buttonVariants[variant],
        buttonSizes[size],
        className
      )}
      {...props}
    >
      {loading ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : Icon ? (
        <Icon className={cn(size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4", "shrink-0")} strokeWidth={2.2} />
      ) : null}
      {children}
      {IconRight ? <IconRight className="h-4 w-4 shrink-0 opacity-70" /> : null}
    </button>
  );
});

/* -------------------------------------------------------------------- card */

export function Card({ className, children, ...props }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-card shadow-[0_1px_2px_rgba(16,24,40,.03),0_16px_32px_-28px_rgba(16,24,40,.35)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
  noPadding,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  noPadding?: boolean;
}) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            {title ? <h3 className="text-[14.5px] font-bold tracking-tight text-ink">{title}</h3> : null}
            {description ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p> : null}
          </div>
          {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
        </div>
      )}
      <div className={cn(noPadding ? "" : "p-5", bodyClassName)}>{children}</div>
    </Card>
  );
}

/* ------------------------------------------------------------------- badge */

export type Tone = "blue" | "green" | "amber" | "red" | "slate" | "teal" | "violet" | "navy";

const tones: Record<Tone, string> = {
  blue: "bg-blue-50 text-blue-700 ring-blue-600/15 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/20",
  green:
    "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
  red: "bg-red-50 text-red-700 ring-red-600/15 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/20",
  slate: "bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-500/10 dark:text-slate-300 dark:ring-slate-400/20",
  teal: "bg-teal-50 text-teal-700 ring-teal-600/15 dark:bg-teal-500/10 dark:text-teal-300 dark:ring-teal-400/20",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/15 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-400/20",
  navy: "bg-navy/5 text-navy ring-navy/10 dark:bg-white/10 dark:text-white dark:ring-white/15",
};

const dotTones: Record<Tone, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  slate: "bg-slate-400",
  teal: "bg-teal-500",
  violet: "bg-violet-500",
  navy: "bg-navy dark:bg-white",
};

export function Badge({
  children,
  tone = "slate",
  dot,
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap",
        tones[tone],
        className
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", dotTones[tone])} /> : null}
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ avatar */

const avatarTones: Record<string, string> = {
  royal: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  teal: "bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300",
  sky: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
};

const avatarSizes = { xs: "h-7 w-7 text-[10px]", sm: "h-9 w-9 text-[11px]", md: "h-10 w-10 text-xs", lg: "h-14 w-14 text-base", xl: "h-20 w-20 text-xl" };

export function Avatar({
  name,
  tone = "royal",
  size = "md",
  className,
}: {
  name: string;
  tone?: string;
  size?: keyof typeof avatarSizes;
  className?: string;
}) {
  const letters = name
    .replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s*/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("");
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold ring-2 ring-white/60 dark:ring-white/10",
        avatarTones[tone] ?? avatarTones.royal,
        avatarSizes[size],
        className
      )}
      aria-hidden
    >
      {letters || "GIT"}
    </span>
  );
}

/* ------------------------------------------------------------------- forms */

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref
) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-10 w-full rounded-xl border border-line bg-card px-3 text-[13px] font-medium text-ink placeholder:font-normal placeholder:text-muted/70 transition-all outline-none focus:border-royal focus:ring-4 focus:ring-royal/10 disabled:cursor-not-allowed disabled:bg-elevated disabled:text-muted",
        className
      )}
      {...props}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "min-h-[88px] w-full rounded-xl border border-line bg-card px-3 py-2.5 text-[13px] leading-relaxed text-ink placeholder:text-muted/70 transition-all outline-none focus:border-royal focus:ring-4 focus:ring-royal/10",
        className
      )}
      {...props}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...props },
  ref
) {
  return (
    <div className="relative">
      <select
        ref={ref}
        className={cn(
          "h-10 w-full appearance-none rounded-xl border border-line bg-card pr-9 pl-3 text-[13px] font-medium text-ink transition-all outline-none focus:border-royal focus:ring-4 focus:ring-royal/10 disabled:bg-elevated disabled:text-muted",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted" />
    </div>
  );
});

export function Field({
  label,
  children,
  error,
  hint,
  required,
  className,
}: {
  label: string;
  children: ReactNode;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-[11.5px] font-semibold tracking-wide text-ink/80 uppercase">
        {label}
        {required ? <span className="text-red-500">*</span> : null}
      </span>
      {children}
      {error ? (
        <span className="mt-1 block text-[11px] font-medium text-red-600 dark:text-red-400">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-[11px] leading-relaxed text-muted">{hint}</span>
      ) : null}
    </label>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-xl border border-line bg-card pr-9 pl-9 text-[13px] text-ink placeholder:text-muted/80 outline-none transition-all focus:border-royal focus:ring-4 focus:ring-royal/10"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted hover:bg-elevated hover:text-ink"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ toggle */

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  description?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        {label ? <p className="text-[13px] font-semibold text-ink">{label}</p> : null}
        {description ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors outline-none focus-visible:ring-4 focus-visible:ring-royal/20",
          checked ? "bg-royal" : "bg-slate-300 dark:bg-slate-600"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
            checked && "translate-x-5"
          )}
        />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ modal */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  const widths = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-4xl", xl: "max-w-6xl" };

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute inset-0 cursor-default bg-navy-deep/55 backdrop-blur-[3px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.99 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={cn(
              "relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-card shadow-[0_40px_120px_-30px_rgba(7,15,32,.6)] sm:rounded-2xl",
              widths[size]
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-base font-bold tracking-tight text-ink">{title}</h2>
                {description ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p> : null}
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-muted transition hover:bg-elevated hover:text-ink"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="scroll-thin flex-1 overflow-y-auto px-5 py-5">{children}</div>
            {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-elevated/60 px-5 py-3.5">{footer}</div> : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  destructive,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-[13px] leading-relaxed text-muted">{message}</p>
    </Modal>
  );
}

/* ------------------------------------------------------------------- popup */

export function Menu({
  trigger,
  children,
  align = "right",
  className,
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((prev) => !prev)}>{trigger}</div>
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.99 }}
            transition={{ duration: 0.14 }}
            className={cn(
              "absolute z-50 mt-2 min-w-[220px] overflow-hidden rounded-xl border border-line bg-card p-1.5 shadow-[0_24px_60px_-24px_rgba(7,15,32,.4)]",
              align === "right" ? "right-0" : "left-0",
              className
            )}
            onClick={() => setOpen(false)}
          >
            {children}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function MenuItem({
  children,
  onClick,
  icon: Icon,
  destructive,
  active,
}: {
  children: ReactNode;
  onClick?: () => void;
  icon?: LucideIcon;
  destructive?: boolean;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium transition hover:bg-elevated",
        destructive ? "text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10" : "text-ink/80 hover:text-ink",
        active && "bg-elevated text-ink"
      )}
    >
      {Icon ? <Icon className="h-3.5 w-3.5 shrink-0 opacity-70" /> : null}
      <span className="flex-1">{children}</span>
      {active ? <Check className="h-3.5 w-3.5 text-royal" /> : null}
    </button>
  );
}

/* -------------------------------------------------------------------- tabs */

export function Tabs({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { value: string; label: string; count?: number }[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-line bg-elevated p-1", className)}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onChange(tab.value)}
          className={cn(
            "relative flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition",
            value === tab.value ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"
          )}
        >
          {tab.label}
          {typeof tab.count === "number" ? (
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                value === tab.value ? "bg-royal/10 text-royal dark:bg-royal/20" : "bg-line/70 text-muted"
              )}
            >
              {tab.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ states */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-elevated text-muted">
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-sm font-bold text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-lg", className)} />;
}

export function Alert({
  tone = "blue",
  title,
  children,
  icon: Icon,
  className,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-3 rounded-xl border p-3.5", tones[tone], "border-transparent ring-1 ring-inset", className)}>
      {Icon ? <Icon className="mt-0.5 h-4 w-4 shrink-0" /> : null}
      <div className="min-w-0">
        {title ? <p className="text-[12.5px] font-bold">{title}</p> : null}
        {children ? <div className="mt-0.5 text-[12px] leading-relaxed opacity-90">{children}</div> : null}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- stat card */

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone = "blue",
  trend,
  onClick,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  icon: LucideIcon;
  tone?: "blue" | "teal" | "amber" | "violet" | "green";
  trend?: string;
  onClick?: () => void;
}) {
  const iconTones = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
    teal: "bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300",
    amber: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
    violet: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
    green: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  };
  return (
    <Card
      onClick={onClick}
      className={cn("group p-4 transition-all", onClick && "cursor-pointer hover:-translate-y-0.5 hover:border-royal/30 hover:shadow-lg")}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11.5px] font-semibold tracking-wide text-muted uppercase">{label}</p>
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105", iconTones[tone])}>
          <Icon className="h-[17px] w-[17px]" strokeWidth={2.1} />
        </span>
      </div>
      <div className="mt-2 flex items-end gap-2">
        <p className="text-[26px] leading-none font-extrabold tracking-tight text-ink">{value}</p>
        {trend ? (
          <span className="mb-0.5 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
            {trend}
          </span>
        ) : null}
      </div>
      {sub ? <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{sub}</p> : null}
    </Card>
  );
}

/* ----------------------------------------------------------------- progress */

export function Progress({
  value,
  tone = "blue",
  className,
}: {
  value: number;
  tone?: "blue" | "green" | "amber" | "red" | "teal";
  className?: string;
}) {
  const bars = {
    blue: "bg-royal",
    green: "bg-emerald-500",
    amber: "bg-amber-500",
    red: "bg-red-500",
    teal: "bg-teal-500",
  };
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-line/80", className)}>
      <div
        className={cn("h-full rounded-full transition-all duration-700", bars[tone])}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function ProgressRing({
  value,
  size = 120,
  stroke = 10,
  label,
  sublabel,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;
  const color = value >= 85 ? "#16a34a" : value >= 75 ? "#2563eb" : value >= 60 ? "#d97706" : "#dc2626";
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--app-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.4,0,.2,1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-extrabold tracking-tight text-ink">{label ?? `${value}%`}</span>
        {sublabel ? <span className="text-[10px] font-medium tracking-wide text-muted uppercase">{sublabel}</span> : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- page header */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1 text-[10.5px] font-bold tracking-[0.14em] text-royal uppercase dark:text-blue-300">{eyebrow}</p>
        ) : null}
        <h1 className="text-[22px] leading-tight font-extrabold tracking-tight text-ink sm:text-[26px]">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-muted">{description}</p> : null}
        {meta ? <div className="mt-2.5 flex flex-wrap items-center gap-2">{meta}</div> : null}
      </div>
      {actions ? <div className="no-print flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/* --------------------------------------------------------------- data table */

export interface DataColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  className?: string;
  headerClassName?: string;
  align?: "left" | "right" | "center";
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  searchPlaceholder = "Search…",
  searchText,
  filters,
  toolbar,
  pageSize = 8,
  onRowClick,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your search or filters.",
  initialSort,
  dense,
}: {
  data: T[];
  columns: DataColumn<T>[];
  rowKey: (row: T) => string;
  searchPlaceholder?: string;
  searchText?: (row: T) => string;
  filters?: ReactNode;
  toolbar?: ReactNode;
  pageSize?: number;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  initialSort?: { key: string; direction: "asc" | "desc" };
  dense?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ key: string; direction: "asc" | "desc" } | null>(initialSort ?? null);

  const filtered = useMemo(() => {
    let rows = data;
    if (search.trim() && searchText) {
      const query = search.trim().toLowerCase();
      rows = rows.filter((row) => searchText(row).toLowerCase().includes(query));
    }
    if (sort) {
      const column = columns.find((c) => c.key === sort.key);
      if (column?.sortValue) {
        rows = [...rows].sort((a, b) => {
          const av = column.sortValue!(a);
          const bv = column.sortValue!(b);
          const result = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
          return sort.direction === "asc" ? result : -result;
        });
      }
    }
    return rows;
  }, [columns, data, search, searchText, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * pageSize, current * pageSize);

  const alignClass = (align?: "left" | "right" | "center") =>
    align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";

  return (
    <Card className="overflow-hidden">
      {(searchText || filters || toolbar) && (
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:flex-wrap sm:items-center">
          {searchText ? (
            <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder={searchPlaceholder} className="w-full sm:w-64" />
          ) : null}
          <div className="flex flex-wrap items-center gap-2">{filters}</div>
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">{toolbar}</div>
        </div>
      )}
      <div className="scroll-thin overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="bg-elevated/60">
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={cn(
                    "border-b border-line px-4 py-2.5 text-[10.5px] font-bold tracking-[0.08em] whitespace-nowrap text-muted uppercase",
                    alignClass(column.align),
                    column.headerClassName
                  )}
                >
                  {column.sortValue ? (
                    <button
                      onClick={() =>
                        setSort((prev) =>
                          prev?.key === column.key
                            ? { key: column.key, direction: prev.direction === "asc" ? "desc" : "asc" }
                            : { key: column.key, direction: "asc" }
                        )
                      }
                      className={cn(
                        "inline-flex items-center gap-1 transition hover:text-ink",
                        sort?.key === column.key && "text-ink"
                      )}
                    >
                      {column.header}
                      <ChevronsUpDown className="h-3 w-3 opacity-50" />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, rowIndex) => (
              <tr
                key={rowKey(row)}
                onClick={() => onRowClick?.(row)}
                className={cn(
                  "border-b border-line/70 transition-colors last:border-0",
                  onRowClick && "cursor-pointer",
                  rowIndex % 2 === 1 && "bg-elevated/25",
                  "hover:bg-royal/[0.035] dark:hover:bg-white/[0.035]"
                )}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-4 text-[12.5px] text-ink/90",
                      dense ? "py-2.5" : "py-3",
                      alignClass(column.align),
                      column.className
                    )}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length ? (
          <EmptyState
            icon={Search}
            title={emptyTitle}
            description={emptyDescription}
          />
        ) : null}
      </div>
      {filtered.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <p className="text-[11.5px] text-muted">
            Showing <span className="font-semibold text-ink">{(current - 1) * pageSize + 1}</span>–
            <span className="font-semibold text-ink">{Math.min(current * pageSize, filtered.length)}</span> of{" "}
            <span className="font-semibold text-ink">{filtered.length}</span>
          </p>
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="icon" onClick={() => setPage((prev) => Math.max(1, prev - 1))} disabled={current <= 1} aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {Array.from({ length: pages })
              .slice(Math.max(0, current - 2), Math.max(0, current - 2) + 3)
              .map((_, index) => {
                const pageNumber = Math.max(1, current - 2) + index;
                return (
                  <button
                    key={pageNumber}
                    onClick={() => setPage(pageNumber)}
                    className={cn(
                      "h-9 min-w-9 rounded-lg px-2 text-[12px] font-semibold transition",
                      pageNumber === current ? "bg-royal text-white" : "border border-line bg-card text-muted hover:text-ink"
                    )}
                  >
                    {pageNumber}
                  </button>
                );
              })}
            <Button variant="secondary" size="icon" onClick={() => setPage((prev) => Math.min(pages, prev + 1))} disabled={current >= pages} aria-label="Next page">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
