export const LAUNCH_CONFIG = {
  brandName: "Ntravel",
  tagline: "Explore • Book • Travel",
  headline: "A New Journey Begins",
  subtitle: "Your One-Stop Travel Partner Across India",
  destinationUrl: "https://ntrtravelsnew.vercel.app/",
  launchSoundUrl: "/audio/launch-sound.mp3",
  /** Total duration (ms) from clicking Launch Website until redirect (includes finale hold). */
  totalLaunchDurationMs: 8000,
  /** Pause on the fireworks finale frame (ms) before opening the destination URL. */
  finaleHoldMs: 800,
  /** Playback speed multiplier (computed automatically from totalLaunchDurationMs - finaleHoldMs). */
  defaultSpeed: 1,
} as const;
