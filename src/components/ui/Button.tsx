"use client";

import { motion, HTMLMotionProps } from "framer-motion";
import { cn } from "@/utils/cn";

interface ButtonProps extends HTMLMotionProps<"button"> {
  variant?: "gradient" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
}

export function Button({
  className,
  variant = "gradient",
  size = "md",
  children,
  ...props
}: ButtonProps) {
  const baseStyles = "relative inline-flex items-center justify-center font-bold transition-all duration-300 rounded-full disabled:opacity-50 disabled:cursor-not-allowed";
  
  const sizeStyles = {
    sm: "px-4 py-2 text-sm",
    md: "px-8 py-3 text-base font-semibold",
    lg: "px-10 py-4 text-lg",
  };

  const variantStyles = {
    gradient: "btn-gradient text-white",
    outline: "border-2 border-slate-200 hover:border-brand-purple hover:text-brand-purple text-slate-700 bg-white shadow-sm hover:shadow-md",
    ghost: "bg-transparent hover:bg-slate-50 text-slate-600",
  };

  return (
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className={cn(baseStyles, sizeStyles[size], variantStyles[variant], className)}
      {...props}
    >
      {children}
    </motion.button>
  );
}
