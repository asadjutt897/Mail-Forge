import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { ActivityFeed } from "@/components/activity-feed";
import { StatCardSkeleton } from "@/components/loading-skeleton";
import {
  Users,
  Send,
  Mail,
  MailOpen,
  MousePointerClick,
  AlertTriangle,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import type { DashboardStats, ActivityLog } from "@shared/schema";

const mockChartData = [
  { name: "Mon", sent: 120, opened: 45, clicked: 12 },
  { name: "Tue", sent: 150, opened: 62, clicked: 18 },
  { name: "Wed", sent: 180, opened: 78, clicked: 25 },
  { name: "Thu", sent: 140, opened: 55, clicked: 15 },
  { name: "Fri", sent: 200, opened: 95, clicked: 35 },
  { name: "Sat", sent: 80, opened: 32, clicked: 8 },
  { name: "Sun", sent: 60, opened: 22, clicked: 5 },
];

export default function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/stats"],
  });

  const { data: activities, isLoading: activitiesLoading } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activities"],
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold" data-testid="text-page-title">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Overview of your email outreach performance</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statsLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              title="Total Leads"
              value={stats?.totalLeads || 0}
              icon={Users}
              testId="stat-total-leads"
            />
            <StatCard
              title="Campaigns"
              value={stats?.totalCampaigns || 0}
              icon={Send}
              testId="stat-campaigns"
            />
            <StatCard
              title="Emails Sent"
              value={stats?.emailsSent || 0}
              icon={Mail}
              testId="stat-emails-sent"
            />
            <StatCard
              title="Open Rate"
              value={`${stats?.openRate || 0}%`}
              icon={MailOpen}
              testId="stat-open-rate"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statsLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              title="Click Rate"
              value={`${stats?.clickRate || 0}%`}
              icon={MousePointerClick}
              testId="stat-click-rate"
            />
            <StatCard
              title="Bounce Rate"
              value={`${stats?.bounceRate || 0}%`}
              icon={AlertTriangle}
              testId="stat-bounce-rate"
            />
            <StatCard
              title="Verified Emails"
              value={stats?.verifiedEmails || 0}
              icon={CheckCircle}
              testId="stat-verified"
            />
            <StatCard
              title="Invalid Emails"
              value={stats?.invalidEmails || 0}
              icon={XCircle}
              testId="stat-invalid"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2" data-testid="card-email-performance">
          <CardHeader>
            <CardTitle className="text-base">Email Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mockChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '6px'
                    }}
                    labelStyle={{ color: 'hsl(var(--foreground))' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="sent"
                    stroke="hsl(var(--chart-1))"
                    strokeWidth={2}
                    dot={false}
                    name="Sent"
                  />
                  <Line
                    type="monotone"
                    dataKey="opened"
                    stroke="hsl(var(--chart-2))"
                    strokeWidth={2}
                    dot={false}
                    name="Opened"
                  />
                  <Line
                    type="monotone"
                    dataKey="clicked"
                    stroke="hsl(var(--chart-3))"
                    strokeWidth={2}
                    dot={false}
                    name="Clicked"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <ActivityFeed
          activities={activities || []}
          isLoading={activitiesLoading}
          testId="card-activity-feed"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card data-testid="card-campaign-comparison">
          <CardHeader>
            <CardTitle className="text-base">Campaign Comparison</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mockChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '6px'
                    }}
                    labelStyle={{ color: 'hsl(var(--foreground))' }}
                  />
                  <Bar dataKey="sent" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} name="Sent" />
                  <Bar dataKey="opened" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} name="Opened" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="card-verification-summary">
          <CardHeader>
            <CardTitle className="text-base">Email Verification Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-3 w-3 rounded-full bg-green-500" />
                  <span className="text-sm">Valid Emails</span>
                </div>
                <span className="text-sm font-medium">{stats?.verifiedEmails || 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-3 w-3 rounded-full bg-red-500" />
                  <span className="text-sm">Invalid Emails</span>
                </div>
                <span className="text-sm font-medium">{stats?.invalidEmails || 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-3 w-3 rounded-full bg-yellow-500" />
                  <span className="text-sm">Pending Verification</span>
                </div>
                <span className="text-sm font-medium">
                  {(stats?.totalLeads || 0) - (stats?.verifiedEmails || 0) - (stats?.invalidEmails || 0)}
                </span>
              </div>
              <div className="pt-4 border-t">
                <div className="text-sm text-muted-foreground">
                  Total Leads: <span className="font-medium text-foreground">{stats?.totalLeads || 0}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
