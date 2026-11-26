import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Info, X } from "lucide-react";
import { Link } from "react-router-dom";

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

type Variant = "primary" | "navy" | "secondary" | "ghost" | "white" | "danger" | "quiet";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-blue text-white hover:bg-blue-dark border border-blue hover:border-blue-dark",
  navy: "bg-navy text-white hover:bg-navy-deep border border-navy",
  secondary:
    "bg-white text-navy border border-[#C9D6E3] hover:border-navy hover:bg-blue-tint",
  ghost: "bg-transparent text-navy border border-transparent hover:bg-blue-pale",
  white: "bg-white text-navy border border-white hover:bg-blue-pale",
  danger: "bg-red text-white border border-red hover:bg-[#8F1F1F]",
  quiet: "bg-blue-pale text-navy border border-blue-pale hover:bg-[#D8E7F6]",
};

const SIZES: Record<Size, string> = {
  sm: "h-9 px-3 text-[10px] gap-1.5",
  md: "h-11 px-5 text-[11px] gap-2",
  lg: "h-[52px] px-6 text-[11px] gap-2",
};

export function buttonStyles(variant: Variant = "primary", size: Size = "md", full = false) {
  return cn(
    "inline-flex select-none items-center justify-center rounded-[3px] font-bold uppercase tracking-[0.08em] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55",
    VARIANTS[variant],
    SIZES[size],
    full && "w-full",
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  full?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  full = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(buttonStyles(variant, size, full), className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />
      )}
      {children}
    </button>
  );
}

export function LinkButton({
  to,
  variant = "primary",
  size = "md",
  full = false,
  className,
  children,
  onClick,
}: {
  to: string;
  variant?: Variant;
  size?: Size;
  full?: boolean;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link to={to} onClick={onClick} className={cn(buttonStyles(variant, size, full), className)}>
      {children}
    </Link>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("w-full", className)}>
      <label className="label" htmlFor={htmlFor}>
        {label}
        {required && <span className="ml-1 text-red">*</span>}
      </label>
      {children}
      {hint && !error && (
        <p className="mt-1.5 text-[12px] leading-snug text-grey-light" id={`${htmlFor}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="mt-1.5 flex items-start gap-1.5 text-[12px] font-semibold text-red" id={`${htmlFor}-error`}>
          <AlertCircle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { error?: boolean }
>(function Input({ className, error, ...props }, ref) {
  return <input ref={ref} className={cn("input", error && "input-error", className)} {...props} />;
});

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }
>(function Select({ className, error, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn("input pr-8", error && "input-error", className)} {...props}>
      {children}
    </select>
  );
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }
>(function Textarea({ className, error, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn("input min-h-[104px] resize-y py-2.5 leading-relaxed", error && "input-error", className)}
      {...props}
    />
  );
});

const STATUS_TONES: Record<string, string> = {
  active: "border-green/25 bg-green/10 text-green",
  confirmed: "border-green/25 bg-green/10 text-green",
  ready: "border-green/25 bg-green/10 text-green",
  reviewed: "border-green/25 bg-green/10 text-green",
  completed: "border-grey-line bg-grey-paper text-grey",
  closed: "border-grey-line bg-grey-paper text-grey",
  requested: "border-amber/25 bg-amber/10 text-amber",
  pending: "border-amber/25 bg-amber/10 text-amber",
  in_progress: "border-amber/25 bg-amber/10 text-amber",
  checked_in: "border-blue/25 bg-blue/10 text-blue",
  in_consultation: "border-blue/25 bg-blue/10 text-blue",
  cancelled: "border-red/25 bg-red/10 text-red",
  revoked: "border-red/25 bg-red/10 text-red",
  expired: "border-red/25 bg-red/10 text-red",
  no_show: "border-red/25 bg-red/10 text-red",
  denied: "border-red/25 bg-red/10 text-red",
};

export function StatusChip({ status, label }: { status: string; label?: string }) {
  const tone = STATUS_TONES[status] || "border-grey-line bg-grey-paper text-grey";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-[3px] border px-2 py-1 text-[10px] font-bold uppercase tracking-[0.08em]",
        tone,
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {label || status.replace(/_/g, " ")}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-[2px] bg-[#E9EFF5]", className)} />;
}

export function SkeletonRows({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, col) => (
            <Skeleton key={col} className={cn("h-4", col === 0 ? "w-4/5" : "w-3/5")} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  tone = "pale",
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  tone?: "pale" | "plain";
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-4 rounded-[3px] border px-6 py-8 sm:flex-row sm:items-center sm:justify-between",
        tone === "pale" ? "border-blue-pale bg-blue-tint" : "border-grey-line bg-white",
      )}
    >
      <div className="flex items-start gap-4">
        {icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue/20 text-blue">
            {icon}
          </span>
        )}
        <div>
          <p className="text-[16px] font-bold tracking-[-0.01em] text-navy">{title}</p>
          <p className="mt-1 max-w-[52ch] text-[13px] leading-relaxed text-grey">{description}</p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "This could not be loaded",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="rounded-[3px] border border-red/25 bg-red/5 px-5 py-5">
      <div className="flex items-start gap-3">
        <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-red" />
        <div className="min-w-0">
          <p className="text-[15px] font-bold text-navy">{title}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-grey">{message}</p>
          {onRetry && (
            <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
  onDismiss,
}: {
  tone?: "info" | "success" | "error";
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
}) {
  const styles =
    tone === "success"
      ? "border-green/25 bg-green/5 text-green"
      : tone === "error"
        ? "border-red/25 bg-red/5 text-red"
        : "border-blue/20 bg-blue-tint text-navy";
  const Icon = tone === "success" ? CheckCircle2 : tone === "error" ? AlertCircle : Info;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex items-start gap-3 rounded-[3px] border px-4 py-3.5", styles)}>
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1 text-[13px] leading-relaxed">
        {title && <p className="font-bold">{title}</p>}
        <div className={tone === "info" ? "text-grey" : ""}>{children}</div>
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss message" className="rounded p-0.5 hover:bg-black/5">
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-5 border-b border-grey-line pb-7 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-3 text-blue">{eyebrow}</p>}
        <h1 className="text-[clamp(1.75rem,3.2vw,2.6rem)] font-extrabold leading-[1.05] tracking-[-0.04em] text-navy">
          {title}
        </h1>
        {description && <p className="mt-3 max-w-[68ch] text-[14px] leading-relaxed text-grey">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function Stat({
  value,
  label,
  hint,
  inverse = false,
}: {
  value: ReactNode;
  label: string;
  hint?: string;
  inverse?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className={cn("text-[clamp(1.9rem,3vw,2.6rem)] font-extrabold leading-none tracking-[-0.05em]", inverse ? "text-white" : "text-navy")}>
        {value}
      </p>
      <p className={cn("eyebrow mt-2", inverse ? "text-white/85" : "text-grey-light")}>{label}</p>
      {hint && <p className={cn("mt-1 text-[12px]", inverse ? "text-white/90" : "text-grey")}>{hint}</p>}
    </div>
  );
}

export function StatBand({ children, inverse = false }: { children: ReactNode; inverse?: boolean }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-y-6 divide-x sm:grid-cols-4",
        inverse ? "divide-white/20" : "divide-grey-line",
      )}
    >
      {children}
    </div>
  );
}

export function Avatar({
  src,
  name,
  size = "md",
  className,
}: {
  src?: string | null;
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = { sm: "h-8 w-8 text-[10px]", md: "h-10 w-10 text-[11px]", lg: "h-14 w-14 text-[14px]", xl: "h-24 w-24 text-[22px]" };
  const letters = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-blue/15 bg-blue-pale font-bold tracking-[0.04em] text-navy",
        sizes[size],
        className,
      )}
    >
      {src ? <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" /> : letters || "MC"}
    </span>
  );
}

export function Tabs({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: string; label: string; count?: number }[];
  value: string;
  onChange: (id: string) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="no-scrollbar flex gap-1 overflow-x-auto border-b border-grey-line">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative whitespace-nowrap px-4 py-3 text-[12px] font-bold transition-colors duration-150",
              active ? "text-navy" : "text-grey hover:text-navy",
            )}
          >
            {tab.label}
            {typeof tab.count === "number" && <span className="ml-1.5 text-[10px] text-grey-light">{tab.count}</span>}
            {active && <span className="absolute inset-x-0 -bottom-px h-[2px] bg-blue" />}
          </button>
        );
      })}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  count,
  onChange,
}: {
  page: number;
  totalPages: number;
  count: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) {
    return <p className="mt-4 text-[12px] text-grey-light">{count} result{count === 1 ? "" : "s"}</p>;
  }
  return (
    <div className="mt-5 flex items-center justify-between gap-4">
      <p className="text-[12px] text-grey-light">
        Page {page} of {totalPages} · {count} results
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" /> Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Next <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

const DialogContext = createContext<{ close: () => void } | null>(null);
export function useDialog() {
  return useContext(DialogContext);
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: "sm" | "md" | "lg";
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusable = panel?.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusable?.[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      ).filter((item) => !item.hasAttribute("disabled"));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  const widths = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" };
  return (
    <DialogContext.Provider value={{ close: onClose }}>
      <div className="fixed inset-0 z-[70] flex items-end justify-center bg-navy-ink/55 p-0 sm:items-center sm:p-6" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descriptionId : undefined}
          className={cn("max-h-[92vh] w-full overflow-y-auto rounded-t-[3px] bg-white shadow-lift sm:rounded-[3px]", widths[width])}
        >
          <div className="flex items-start justify-between gap-4 border-b border-grey-line px-6 py-5">
            <div>
              <h2 id={titleId} className="text-[20px] font-extrabold tracking-[-0.03em] text-navy">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="mt-1 text-[13px] leading-relaxed text-grey">
                  {description}
                </p>
              )}
            </div>
            <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-[3px] p-1.5 text-grey hover:bg-blue-tint hover:text-navy">
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
          <div className="px-6 py-5">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-grey-line px-6 py-4">{footer}</div>}
        </div>
      </div>
    </DialogContext.Provider>
  );
}
