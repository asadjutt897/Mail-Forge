import { Badge } from "@/components/ui/badge";

type StatusType = 
  | "draft" | "scheduled" | "sending" | "paused" | "completed"
  | "pending" | "sent" | "opened" | "clicked" | "bounced" | "failed"
  | "valid" | "invalid" | "risky" | "unknown"
  | "running";

const statusConfig: Record<StatusType, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Draft", variant: "secondary" },
  scheduled: { label: "Scheduled", variant: "outline" },
  sending: { label: "Sending", variant: "default" },
  paused: { label: "Paused", variant: "secondary" },
  completed: { label: "Completed", variant: "default" },
  pending: { label: "Pending", variant: "secondary" },
  running: { label: "Running", variant: "default" },
  sent: { label: "Sent", variant: "default" },
  opened: { label: "Opened", variant: "default" },
  clicked: { label: "Clicked", variant: "default" },
  bounced: { label: "Bounced", variant: "destructive" },
  failed: { label: "Failed", variant: "destructive" },
  valid: { label: "Valid", variant: "default" },
  invalid: { label: "Invalid", variant: "destructive" },
  risky: { label: "Risky", variant: "secondary" },
  unknown: { label: "Unknown", variant: "outline" },
};

interface StatusBadgeProps {
  status: string;
  testId?: string;
}

export function StatusBadge({ status, testId }: StatusBadgeProps) {
  const config = statusConfig[status as StatusType] || { label: status, variant: "outline" as const };
  
  return (
    <Badge variant={config.variant} data-testid={testId} className="capitalize">
      {config.label}
    </Badge>
  );
}
