import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarChart3, Eye, MousePointer, AlertTriangle, UserMinus, Download, TrendingUp, TrendingDown } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

interface AnalyticsData {
  summary: {
    opens: number;
    clicks: number;
    bounces: number;
    unsubscribes: number;
  };
  chartData: Array<{
    date: string;
    opens: number;
    clicks: number;
    bounces: number;
  }>;
  recentEvents: Array<{
    id: string;
    campaignId: string;
    type: string;
    occurredAt: string;
    url: string | null;
  }>;
}

export default function AnalyticsPage() {
  const { data: analytics, isLoading } = useQuery<AnalyticsData>({
    queryKey: ["/api/analytics"],
  });

  const handleExport = async (type: string) => {
    try {
      const response = await fetch(`/api/export/${type}`);
      if (!response.ok) throw new Error("Export failed");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${type}-export.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch {
      console.error("Export failed");
    }
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-24 bg-muted rounded" />
            ))}
          </div>
          <div className="h-80 bg-muted rounded" />
        </div>
      </div>
    );
  }

  const summary = analytics?.summary || { opens: 0, clicks: 0, bounces: 0, unsubscribes: 0 };
  const chartData = analytics?.chartData || [];

  const statCards = [
    {
      title: "Total Opens",
      value: summary.opens,
      icon: Eye,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      title: "Total Clicks",
      value: summary.clicks,
      icon: MousePointer,
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      title: "Total Bounces",
      value: summary.bounces,
      icon: AlertTriangle,
      color: "text-orange-500",
      bgColor: "bg-orange-500/10",
    },
    {
      title: "Unsubscribes",
      value: summary.unsubscribes,
      icon: UserMinus,
      color: "text-red-500",
      bgColor: "bg-red-500/10",
    },
  ];

  const totalEvents = summary.opens + summary.clicks;
  const clickRate = totalEvents > 0 ? ((summary.clicks / summary.opens) * 100).toFixed(1) : "0";

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Analytics Dashboard</h1>
          <p className="text-muted-foreground">Track email performance and engagement metrics</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" onClick={() => handleExport("leads")} data-testid="button-export-leads">
            <Download className="h-4 w-4 mr-2" />
            Export Leads
          </Button>
          <Button variant="outline" onClick={() => handleExport("campaigns")} data-testid="button-export-campaigns">
            <Download className="h-4 w-4 mr-2" />
            Export Campaigns
          </Button>
          <Button variant="outline" onClick={() => handleExport("analytics")} data-testid="button-export-analytics">
            <Download className="h-4 w-4 mr-2" />
            Export Analytics
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => (
          <Card key={index} data-testid={`card-stat-${stat.title.toLowerCase().replace(/\s/g, "-")}`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.title}</p>
                  <p className="text-2xl font-semibold">{stat.value.toLocaleString()}</p>
                </div>
                <div className={`p-2 rounded-md ${stat.bgColor}`}>
                  <stat.icon className={`h-5 w-5 ${stat.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2" data-testid="card-performance-chart">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Performance Over Time
            </CardTitle>
            <CardDescription>Daily opens, clicks, and bounces</CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(value) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      className="text-xs"
                    />
                    <YAxis className="text-xs" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: "hsl(var(--card))", 
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "0.5rem"
                      }}
                      labelFormatter={(value) => new Date(value).toLocaleDateString()}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="opens" stroke="hsl(var(--primary))" strokeWidth={2} name="Opens" />
                    <Line type="monotone" dataKey="clicks" stroke="#22c55e" strokeWidth={2} name="Clicks" />
                    <Line type="monotone" dataKey="bounces" stroke="#f97316" strokeWidth={2} name="Bounces" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-72 flex items-center justify-center text-muted-foreground">
                No tracking data yet. Send some emails to see analytics.
              </div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-key-metrics">
          <CardHeader>
            <CardTitle className="text-lg">Key Metrics</CardTitle>
            <CardDescription>Performance indicators</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-500" />
                <span className="text-sm">Click-through Rate</span>
              </div>
              <span className="text-lg font-semibold">{clickRate}%</span>
            </div>
            <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-blue-500" />
                <span className="text-sm">Total Opens</span>
              </div>
              <span className="text-lg font-semibold">{summary.opens}</span>
            </div>
            <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
              <div className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-red-500" />
                <span className="text-sm">Bounce Rate</span>
              </div>
              <span className="text-lg font-semibold">
                {summary.opens > 0 ? ((summary.bounces / summary.opens) * 100).toFixed(1) : 0}%
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-recent-events">
        <CardHeader>
          <CardTitle className="text-lg">Recent Activity</CardTitle>
          <CardDescription>Latest tracking events</CardDescription>
        </CardHeader>
        <CardContent>
          {analytics?.recentEvents && analytics.recentEvents.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {analytics.recentEvents.slice(0, 20).map((event) => (
                <div
                  key={event.id}
                  className="flex items-center justify-between gap-4 p-2 rounded-md hover-elevate"
                  data-testid={`row-event-${event.id}`}
                >
                  <div className="flex items-center gap-3">
                    {event.type === "open" && <Eye className="h-4 w-4 text-blue-500" />}
                    {event.type === "click" && <MousePointer className="h-4 w-4 text-green-500" />}
                    {event.type === "bounce" && <AlertTriangle className="h-4 w-4 text-orange-500" />}
                    {event.type === "unsubscribe" && <UserMinus className="h-4 w-4 text-red-500" />}
                    <span className="text-sm capitalize">{event.type}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(event.occurredAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8">No recent activity</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
