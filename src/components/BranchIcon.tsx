import { Package, Sprout, Stethoscope, Utensils } from "lucide-react";
import type { BranchSlug } from "@/lib/branches";

export function BranchIcon({
  slug,
  className = "w-5 h-5",
}: {
  slug: BranchSlug;
  className?: string;
}) {
  switch (slug) {
    case "general":
      return <Package className={className} />;
    case "food":
      return <Utensils className={className} />;
    case "agricultural":
      return <Sprout className={className} />;
    case "medical":
      return <Stethoscope className={className} />;
  }
}
