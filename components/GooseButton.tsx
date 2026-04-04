"use client";

import { Slot } from "@radix-ui/react-slot";
import { motion } from "framer-motion";
import { ButtonHTMLAttributes, forwardRef } from "react";

interface GooseButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
}

const variantClasses = {
  primary:
    "bg-goose-yellow text-goose-dark border-2 border-goose-dark hover:bg-goose-orange hover:text-white shadow-[4px_4px_0px_#2c2c1e]",
  secondary:
    "bg-goose-white text-goose-dark border-2 border-goose-dark hover:bg-goose-yellow shadow-[4px_4px_0px_#2c2c1e]",
  ghost:
    "bg-transparent text-goose-dark border-2 border-goose-dark hover:bg-goose-yellow",
};

const sizeClasses = {
  sm: "px-4 py-2 text-sm rounded-xl",
  md: "px-6 py-3 text-base rounded-2xl",
  lg: "px-8 py-4 text-xl rounded-2xl",
};

const GooseButton = forwardRef<HTMLButtonElement, GooseButtonProps>(
  ({ asChild = false, variant = "primary", size = "md", className = "", children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";

    return (
      <motion.div
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95, rotate: -2 }}
        transition={{ type: "spring", stiffness: 400, damping: 17 }}
        className="inline-block"
      >
        <Comp
          ref={ref}
          className={`font-semibold cursor-pointer transition-colors duration-150 active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_#2c2c1e] ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
          {...props}
        >
          {children}
        </Comp>
      </motion.div>
    );
  }
);

GooseButton.displayName = "GooseButton";

export default GooseButton;
