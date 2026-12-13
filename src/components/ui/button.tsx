import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background-color,color,box-shadow,transform] duration-150 disabled:pointer-events-none disabled:opacity-45 active:translate-y-px [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-charcoal text-white hover:bg-charcoal-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
        accent: "bg-terracotta text-white hover:bg-terracotta-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]",
        outline: "border border-line-2 bg-white text-ink hover:bg-paper hover:border-[#c6c0b3]",
        ghost: "text-ink-2 hover:bg-black/[0.05] hover:text-ink",
        subtle: "bg-black/[0.045] text-ink hover:bg-black/[0.08]",
        danger: "bg-missing-ink text-white hover:bg-[#8f2a1e]",
        inverse: "bg-white text-charcoal hover:bg-cream",
        "ghost-dark": "text-white/75 hover:bg-white/10 hover:text-white",
      },
      size: {
        sm: "h-8 rounded-md px-3 text-[13px]",
        md: "h-9 rounded-md px-3.5 text-sm",
        lg: "h-11 rounded-lg px-5 text-[15px]",
        icon: "size-9 rounded-md",
        "icon-sm": "size-7 rounded-md [&_svg]:size-3.5",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = "Button";
