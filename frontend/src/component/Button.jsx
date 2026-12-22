import React from "react";
import { cva } from "class-variance-authority";
import { cn } from "../controller/helpers";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emeraldBrand-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-emeraldBrand-600 text-white hover:bg-emeraldBrand-700 shadow-sm active:scale-[0.98]",
        royal: "bg-royal-700 text-white hover:bg-royal-800 shadow-sm active:scale-[0.98]",
        orange: "border-2 border-orange-500 text-orange-600 bg-white hover:bg-orange-50 active:scale-[0.98]",
        outline: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hover:border-emeraldBrand-600",
        outlineEmerald: "border border-emeraldBrand-600/50 bg-emeraldBrand-50/70 text-emeraldBrand-700 hover:bg-emeraldBrand-100",
        ghost: "text-slate-700 hover:bg-slate-100",
        danger: "bg-red-600 text-white hover:bg-red-700 shadow-sm",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs rounded-lg",
        lg: "h-12 px-6 text-base rounded-2xl",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export const Button = React.forwardRef(function Button(
  { className, variant, size, type = "button", ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
});
