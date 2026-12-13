import * as React from "react";
import { cn } from "@/lib/cn";

/** A card with the shared hover effect (see CardFX). `max` sets the tilt angle; `dark` uses the light-on-dark glow. */
export function Tilt({ className, max = 4, dark = false, ...rest }: React.HTMLAttributes<HTMLDivElement> & { max?: number; dark?: boolean }) {
  return <div className={cn("fx-card", dark && "fx-dark", className)} data-tilt-max={max} {...rest} />;
}
