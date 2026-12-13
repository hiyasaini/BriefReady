"use client";
import { motion, useReducedMotion } from "motion/react";
import { useRef } from "react";

/** Fades content up once when it scrolls into view. Instant when reduced motion is preferred (same markup on server and client). */
export function Reveal({ children, className, delay = 0, as = "div" }: { children: React.ReactNode; className?: string; delay?: number; as?: "div" | "li" }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement | null>(null);
  const Comp = as === "li" ? motion.li : motion.div;
  return (
    <Comp
      ref={ref as never}
      className={className}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={reduce ? { duration: 0 } : { duration: 0.55, delay, ease: [0.2, 0.8, 0.2, 1] }}
      // motion leaves "transform: none" inline when it finishes; clear it so card hover effects can tilt the element
      onAnimationComplete={() => ref.current?.style.removeProperty("transform")}
    >
      {children}
    </Comp>
  );
}
