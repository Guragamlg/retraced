export const EASE_OPTICAL = [0.19, 1, 0.22, 1] as const;
export const EASE_APERTURE = [0.25, 1, 0.5, 1] as const;
export const SPRING_OPTICAL = { type: "spring", stiffness: 190, damping: 28, mass: 0.9 } as const;
export const TRANSITION_OPTICAL = { duration: 0.28, ease: EASE_OPTICAL } as const;
