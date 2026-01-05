import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";
import { Send, Users, CheckCircle, Search, Settings, Mail, AlertCircle } from "lucide-react";
import type { ActivityLog } from "@shared/schema";

const iconMap: Record<string, typeof Send> = {
  campaign: Send,
  lead: Users,
  verification: CheckCircle,
  extraction: Search,
  smtp: Settings,
  email: Mail,
  error: AlertCircle,
};

interface ActivityFeedProps {
  activities: ActivityLog[];
  isLoading?: boolean;
  testId?: string;
}

export function ActivityFeed({ activities, isLoading, testId }: ActivityFeedProps) {
  if (isLoading) {
    return (
      <Card data-testid={testId}>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-start gap-3 animate-pulse">
                <div className="h-8 w-8 rounded-full bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 bg-muted rounded" />
                  <div className="h-3 w-1/4 bg-muted rounded" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid={testId}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[320px] px-6 pb-6">
          {activities.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No recent activity
            </p>
          ) : (
            <div className="space-y-4">
              {activities.map((activity) => {
                const Icon = iconMap[activity.entityType] || Mail;
                return (
                  <div
                    key={activity.id}
                    className="flex items-start gap-3"
                    data-testid={`activity-item-${activity.id}`}
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">
                        <span className="font-medium">{activity.action}</span>
                        {activity.description && (
                          <span className="text-muted-foreground"> - {activity.description}</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
