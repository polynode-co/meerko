import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Ticks } from "./marks";

const variants = {
  /** Black. One per screen. */
  primary: "bg-kit-black text-[#fafafa] not-disabled:hover:bg-black",
  /** Yellow: only for connecting an AI and for the onboarding's next step. */
  accent: "bg-kit-accent text-kit-ink not-disabled:hover:bg-[#e5a900]",
  secondary: "bg-kit-soft text-kit-text not-disabled:hover:bg-[#ebeae8]",
  /** Grey: the normal button of Settings' sections. */
  filled: "bg-kit-fill text-kit-text not-disabled:hover:bg-kit-fill-hover",
  outline: "border border-kit-line-strong bg-white text-kit-text not-disabled:hover:border-kit-text",
  ghost: "text-kit-muted not-disabled:hover:bg-kit-ink/5 not-disabled:hover:text-kit-text",
  /** Red: the confirming click of something destructive. */
  danger: "bg-kit-danger text-white not-disabled:hover:bg-[#991b1b]",
  /** Red text: opens the question that `danger` confirms. */
  dangerGhost: "text-kit-danger not-disabled:hover:bg-kit-danger-soft",
} as const;
export type ButtonVariant = keyof typeof variants;
/** md is 40px high, sm is 32. lg is 44, as high as a field, to sit beside one. */
export type ButtonSize = "lg" | "md" | "sm";

const sizes = {
  lg: "h-11 gap-2 px-[18px] text-[14px] [&_svg]:size-4",
  md: "h-10 gap-2 px-4 text-[14px] [&_svg]:size-4",
  sm: "h-8 gap-1.5 px-2.5 text-[13px] [&_svg]:size-3.5",
};

export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kit-ink";

/** The look alone, for a control that can't be a Button or ButtonLink. */
export function buttonClass(variant: ButtonVariant = "outline", size: ButtonSize = "md") {
  return `inline-flex shrink-0 items-center justify-center rounded-kit font-medium whitespace-nowrap transition-colors select-none disabled:opacity-50 aria-disabled:opacity-50 [&_svg]:shrink-0 ${focusRing} ${sizes[size]} ${variants[variant]} ${size === "lg" && variant === "primary" ? "!font-semibold" : ""}`;
}

interface Look {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Before the label: a lucide icon or a `<BrandLogo>`. */
  icon?: ReactNode;
  /** After the label. */
  trailing?: ReactNode;
  /** Fills the width it's given. */
  full?: boolean;
  /** Corner marks around it: the screen's main action. */
  marked?: boolean;
}

function Framed({ marked, full, children }: { marked?: boolean; full?: boolean; children: ReactNode }) {
  if (!marked) return children;
  return (
    <span className={`relative inline-flex max-w-full px-1.5 py-[7px] ${full ? "w-full" : "shrink-0"}`}>
      <Ticks />
      {children}
    </span>
  );
}

/** A button. `loading` swaps the icon for a spinner and turns it off; say what's happening in the label ("Sending…"). */
export function Button({ variant, size, icon, trailing, full, marked, loading = false, disabled, className = "", children, type = "button", ...rest }: Look & { loading?: boolean } & ComponentProps<"button">) {
  return (
    <Framed marked={marked} full={full}>
      <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={`${buttonClass(variant, size)} ${full ? "w-full" : ""} ${className}`} {...rest}>
        {loading ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : icon}
        {children}
        {trailing}
      </button>
    </Framed>
  );
}

/** A link that looks like a button. Outside links, `/auth` and anything with a `target` get a plain `<a>`. */
export function ButtonLink({ variant, size, icon, trailing, full, marked, href, className = "", children, ...rest }: Look & { href: string } & Omit<ComponentProps<"a">, "href">) {
  const look = `${buttonClass(variant, size)} ${full ? "w-full" : ""} ${className}`;
  const label = (
    <>
      {icon}
      {children}
      {trailing}
    </>
  );
  const plain = !href.startsWith("/") || href.startsWith("/auth") || !!rest.target;
  return (
    <Framed marked={marked} full={full}>
      {plain ? (
        <a href={href} className={look} {...rest}>
          {label}
        </a>
      ) : (
        <Link href={href} className={look} {...rest}>
          {label}
        </Link>
      )}
    </Framed>
  );
}

/** A square button with only an icon. `label` is what a screen reader says, and the tooltip. */
export function IconButton({ label, icon, variant = "ghost", size = "sm", className = "", type = "button", ...rest }: { label: string; icon: ReactNode; variant?: ButtonVariant; size?: ButtonSize } & ComponentProps<"button">) {
  return (
    <button type={type} aria-label={label} title={label} className={`${buttonClass(variant, size)} !px-0 [&_svg]:!size-4 ${size === "sm" ? "w-8" : size === "lg" ? "w-11" : "w-10"} ${className}`} {...rest}>
      {icon}
    </button>
  );
}

/** A quiet text link with an arrow ("See full pricing →"). */
export const linkClass = `inline-flex items-center gap-1.5 text-[14px] text-kit-text underline-offset-4 hover:underline [&_svg]:size-3.5 ${focusRing}`;
