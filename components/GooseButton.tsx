"use client";

import { Slot } from "@radix-ui/react-slot";
import { motion } from "framer-motion";
import { ButtonHTMLAttributes, forwardRef } from "react";

interface GooseButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
}

const variantStyles = {
  primary: {
    background: "rgba(201, 146, 58, 0.12)",
    border: "1px solid rgba(201, 146, 58, 0.6)",
    color: "#dfa84d",
  },
  secondary: {
    background: "rgba(237, 226, 204, 0.05)",
    border: "1px solid rgba(237, 226, 204, 0.2)",
    color: "rgba(237, 226, 204, 0.7)",
  },
  ghost: {
    background: "transparent",
    border: "1px solid rgba(201, 146, 58, 0.3)",
    color: "rgba(201, 146, 58, 0.7)",
  },
};

const hoverVariantStyles = {
  primary: { background: "rgba(201, 146, 58, 0.22)", borderColor: "rgba(201,146,58,0.9)", color: "#f0c060" },
  secondary: { background: "rgba(237, 226, 204, 0.09)", borderColor: "rgba(237,226,204,0.4)" },
  ghost: { background: "rgba(201, 146, 58, 0.08)", borderColor: "rgba(201,146,58,0.55)" },
};

const sizeClasses = {
  sm: "px-3 py-1.5 text-xs tracking-[0.2em]",
  md: "px-5 py-2 text-xs tracking-[0.22em]",
  lg: "px-7 py-3 text-xs tracking-[0.25em]",
};

const GooseButton = forwardRef<HTMLButtonElement, GooseButtonProps>(
  ({ asChild = false, variant = "primary", size = "md", className = "", style, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";

    return (
      <motion.div
        whileHover={hoverVariantStyles[variant]}
        whileTap={{ scale: 0.96 }}
        transition={{ duration: 0.15 }}
        className="inline-block"
        style={variantStyles[variant]}
      >
        <Comp
          ref={ref}
          className={`uppercase font-medium cursor-pointer transition-colors duration-150 block ${sizeClasses[size]} ${className}`}
          style={{ background: "transparent", border: "none", color: "inherit", ...style }}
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
