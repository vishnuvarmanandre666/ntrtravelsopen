import type { Metadata } from "next";
import { ShowcaseClient } from "@/components/ShowcaseClient";
import { LAUNCH_CONFIG } from "@/config/launch";

export const metadata: Metadata = {
  title: `${LAUNCH_CONFIG.brandName} — ${LAUNCH_CONFIG.tagline}`,
  description: LAUNCH_CONFIG.subtitle,
};

export default function ExplorePage() {
  return <ShowcaseClient />;
}
