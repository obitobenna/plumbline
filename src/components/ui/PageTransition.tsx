"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

/** Subtle enter transition for page content. Honors reduced motion via MotionConfig. */
export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
    >
      {children}
    </motion.div>
  );
}
