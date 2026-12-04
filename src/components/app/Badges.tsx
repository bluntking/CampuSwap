import {
  BadgeCheck,
  Flame,
  Clock,
  Infinity as InfinityIcon,
  Repeat,
  Gift,
  Tag,
  CheckCircle2,
  Ban,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DealType, Urgency } from "@/lib/campus";
import { URGENCIES } from "@/lib/campus";

export function VerifiedBadge({ compact }: { compact?: boolean }) {
  return (
    <Badge variant="verified" title="Verified Great Lakes account">
      <BadgeCheck />
      {compact ? "Verified" : "Verified Great Lakes"}
    </Badge>
  );
}

export function DealBadge({ deal }: { deal: DealType }) {
  if (deal === "freebie")
    return (
      <Badge variant="freebie">
        <Gift /> Freebie
      </Badge>
    );
  if (deal === "rent")
    return (
      <Badge variant="rent">
        <Repeat /> Rent
      </Badge>
    );
  return (
    <Badge variant="sell">
      <Tag /> Sell
    </Badge>
  );
}

export function StatusBadge({ status }: { status: string }) {
  if (status === "sold")
    return (
      <Badge variant="sold">
        <CheckCircle2 /> Sold
      </Badge>
    );
  if (status === "fulfilled")
    return (
      <Badge variant="freebie">
        <CheckCircle2 /> Fulfilled
      </Badge>
    );
  if (status === "cancelled") return <Badge variant="muted">Cancelled</Badge>;
  if (status === "removed")
    return (
      <Badge variant="removed">
        <Ban /> Removed
      </Badge>
    );
  return <Badge variant="role">{status === "open" ? "Open" : "Active"}</Badge>;
}

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const label = URGENCIES.find((u) => u.value === urgency)?.short ?? urgency;
  if (urgency === "urgent_today")
    return (
      <Badge variant="urgent" className="animate-pulse">
        <Flame /> {label}
      </Badge>
    );
  if (urgency === "this_week")
    return (
      <Badge variant="week">
        <Clock /> {label}
      </Badge>
    );
  return (
    <Badge variant="flexible">
      <InfinityIcon /> {label}
    </Badge>
  );
}
