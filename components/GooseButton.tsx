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
    background: "#ffe600",
    border: "3px solid #1a1a1a",
    color: "#1a1a1a",
    boxShadow: "5px 5px 0px #1a1a1a",
  },
  secondary: {
    background: "white",
    border: "3px solid #1a1a1a",
    color: "#1a1a1a",
    boxShadow: "5px 5px 0px #1a1a1a",
  },
  ghost: {
    background: "transparent",
    border: "3px solid #1a1a1a",
    color: "#1a1a1a",
    boxShadow: "none",
  },
};

const sizeClasses = {
  sm: "px-4 py-1.5 text-sm rounded-xl",
  md: "px-6 py-2.5 text-base rounded-2xl",
  lg: "px-8 py-3.5 text-xl rounded-2xl",
};

const GooseButton = forwardRef<HTMLButtonElement, GooseButtonProps>(
  ({ asChild = false, variant = "primary", size = "md", className = "", children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";

    const activeStyle = variantStyles[variant];
    const disabledStyle = {
      background: "#d1d1d1",
      border: "3px solid #999",
      color: "#666",
      boxShadow: "3px 3px 0px #999",
    };

    return (
      <motion.div
        whileHover={disabled ? {} : { scale: 1.06, rotate: -1.5 }}
        whileTap={disabled ? {} : {
          scale: 0.94,
          rotate: 2,
          boxShadow: "2px 2px 0px #1a1a1a",
          x: 3,
          y: 3,
        }}
        transition={{ type: "spring", stiffness: 500, damping: 18 }}
        className="inline-block"
        style={disabled ? disabledStyle : activeStyle}
      >
        <Comp
          ref={ref}
          disabled={disabled}
          className={`font-bold block ${sizeClasses[size]} ${disabled ? "cursor-not-allowed" : "cursor-pointer"} ${className}`}
          style={{ background: "transparent", border: "none", color: "inherit" }}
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
