import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { CardSkeleton, TableSkeleton } from "@/components/loading-skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  ArrowLeft,
  Play,
  Pause,
  Users,
  Send,
  MailOpen,
  MousePointerClick,
  AlertTriangle,
  Plus,
  Search,
  UserPlus,
  FlaskConical,
  Calendar,
  Clock,
  Trash2,
} from "lucide-react";
import type { Campaign, CampaignRecipient, Lead, ABVariant, ScheduledCampaign } from "@shared/schema";

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddRecipientsOpen, setIsAddRecipientsOpen] = useState(false);
  const [selectedLeads, setSelectedLeads] = useState<string[]>([]);
  const [isVariantDialogOpen, setIsVariantDialogOpen] = useState(false);
  const [variantForm, setVariantForm] = useState({ name: "", subject: "", body: "", weight: 50 });
  const [scheduleForm, setScheduleForm] = useState({
    scheduledAt: "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  const [isResumeDialogOpen, setIsResumeDialogOpen] = useState(false);
  const [resumeOptions, setResumeOptions] = useState({
    newSmtpAccountIds: [] as string[],
    disableWarmup: false,
  });

  const { data: campaign, isLoading: campaignLoading } = useQuery<Campaign>({
    queryKey: ["/api/campaigns", id],
  });

  const { data: recipients, isLoading: recipientsLoading } = useQuery<(CampaignRecipient & { lead?: Lead })[]>({
    queryKey: ["/api/campaigns", id, "recipients"],
  });

  const { data: leads } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const { data: smtpAccounts = [] } = useQuery<any[]>({
    queryKey: ["/api/smtp-accounts"],
  });

  const { data: variants = [] } = useQuery<ABVariant[]>({
    queryKey: ["/api/campaigns", id, "variants"],
  });

  const { data: allSchedules = [] } = useQuery<ScheduledCampaign[]>({
    queryKey: ["/api/scheduled-campaigns"],
  });
  
  const schedules = allSchedules.filter(s => s.campaignId === id);

  const startMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/campaigns/${id}/start`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Campaign started" });
    },
    onError: (error: Error) => {
      const message = error.message.includes(":") 
        ? error.message.split(": ").slice(1).join(": ").replace(/[{}"]/g, "").trim()
        : error.message;
      toast({ title: "Failed to start campaign", description: message, variant: "destructive" });
    },
  });

  const pauseMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/campaigns/${id}/pause`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Campaign paused" });
    },
    onError: () => {
      toast({ title: "Failed to pause campaign", variant: "destructive" });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: async (options: { newSmtpAccountIds?: string[]; disableWarmup?: boolean }) => {
      return apiRequest("POST", `/api/campaigns/${id}/resume`, options);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/smtp-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setIsResumeDialogOpen(false);
      toast({ title: "Campaign resumed" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to resume campaign", description: error.message, variant: "destructive" });
    },
  });

  const addRecipientsMutation = useMutation({
    mutationFn: async (leadIds: string[]) => {
      return apiRequest("POST", `/api/campaigns/${id}/recipients`, { leadIds });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", id, "recipients"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setIsAddRecipientsOpen(false);
      setSelectedLeads([]);
      toast({ title: "Recipients added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add recipients", variant: "destructive" });
    },
  });

  const createVariantMutation = useMutation({
    mutationFn: async (data: typeof variantForm) => {
      return apiRequest(`/api/campaigns/${id}/variants`, { method: "POST", body: JSON.stringify(data) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", id, "variants"] });
      setIsVariantDialogOpen(false);
      setVariantForm({ name: "", subject: "", body: "", weight: 50 });
      toast({ title: "A/B variant created" });
    },
    onError: () => {
      toast({ title: "Failed to create variant", variant: "destructive" });
    },
  });

  const deleteVariantMutation = useMutation({
    mutationFn: async (variantId: string) => {
      return apiRequest(`/api/campaigns/${id}/variants/${variantId}`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", id, "variants"] });
      toast({ title: "Variant deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete variant", variant: "destructive" });
    },
  });

  const scheduleCampaignMutation = useMutation({
    mutationFn: async (data: typeof scheduleForm) => {
      return apiRequest(`/api/campaigns/${id}/schedule`, { method: "POST", body: JSON.stringify(data) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduled-campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", id] });
      setScheduleForm({ scheduledAt: "", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      toast({ title: "Campaign scheduled" });
    },
    onError: () => {
      toast({ title: "Failed to schedule campaign", variant: "destructive" });
    },
  });

  const cancelScheduleMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/campaigns/${id}/schedule`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduled-campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", id] });
      toast({ title: "Schedule cancelled" });
    },
    onError: () => {
      toast({ title: "Failed to cancel schedule", variant: "destructive" });
    },
  });

  const existingRecipientLeadIds = new Set(recipients?.map((r) => r.leadId) || []);
  const availableLeads = leads?.filter((lead) => !existingRecipientLeadIds.has(lead.id)) || [];

  const filteredRecipients = recipients?.filter((recipient) =>
    recipient.lead?.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    recipient.lead?.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    recipient.lead?.lastName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleLeadSelection = (leadId: string) => {
    setSelectedLeads((prev) =>
      prev.includes(leadId)
        ? prev.filter((id) => id !== leadId)
        : [...prev, leadId]
    );
  };

  const handleAddRecipients = () => {
    if (selectedLeads.length === 0) {
      toast({ title: "Please select at least one lead", variant: "destructive" });
      return;
    }
    addRecipientsMutation.mutate(selectedLeads);
  };

  if (campaignLoading) {
    return (
      <div className="p-6 space-y-6">
        <CardSkeleton />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="p-6">
        <EmptyState
          icon={Send}
          title="Campaign not found"
          description="The campaign you're looking for doesn't exist or has been deleted."
          actionLabel="Back to Campaigns"
          onAction={() => navigate("/campaigns")}
          testId="empty-campaign-detail"
        />
      </div>
    );
  }

  const openRate = campaign.sentCount ? Math.round((campaign.openCount / campaign.sentCount) * 100) : 0;
  const clickRate = campaign.sentCount ? Math.round((campaign.clickCount / campaign.sentCount) * 100) : 0;
  const bounceRate = campaign.sentCount ? Math.round((campaign.bounceCount / campaign.sentCount) * 100) : 0;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
        <Button variant="ghost" size="icon" onClick={() => navigate("/campaigns")} data-testid="button-back">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-semibold" data-testid="text-campaign-name">{campaign.name}</h1>
            <StatusBadge status={campaign.status} testId="badge-campaign-status" />
          </div>
          <p className="text-muted-foreground mt-1">{campaign.subject}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {campaign.status === "draft" || campaign.status === "paused" ? (
            <Button onClick={() => startMutation.mutate()} disabled={startMutation.isPending} data-testid="button-start">
              <Play className="h-4 w-4 mr-2" />
              Start Campaign
            </Button>
          ) : campaign.status === "sending" ? (
            <Button variant="secondary" onClick={() => pauseMutation.mutate()} disabled={pauseMutation.isPending} data-testid="button-pause">
              <Pause className="h-4 w-4 mr-2" />
              Pause
            </Button>
          ) : campaign.status === "paused_warmup" ? (
            <Button onClick={() => setIsResumeDialogOpen(true)} data-testid="button-resume-warmup">
              <Play className="h-4 w-4 mr-2" />
              Resume Campaign
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Recipients"
          value={recipients?.length || 0}
          icon={Users}
          testId="stat-recipients"
        />
        <StatCard
          title="Sent"
          value={campaign.sentCount}
          icon={Send}
          testId="stat-sent"
        />
        <StatCard
          title="Open Rate"
          value={`${openRate}%`}
          icon={MailOpen}
          testId="stat-open-rate"
        />
        <StatCard
          title="Click Rate"
          value={`${clickRate}%`}
          icon={MousePointerClick}
          testId="stat-click-rate"
        />
        <StatCard
          title="Bounce Rate"
          value={`${bounceRate}%`}
          icon={AlertTriangle}
          testId="stat-bounce-rate"
        />
      </div>

      <Tabs defaultValue="recipients" className="space-y-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="recipients" data-testid="tab-recipients">Recipients</TabsTrigger>
          <TabsTrigger value="content" data-testid="tab-content">Content</TabsTrigger>
          <TabsTrigger value="ab-testing" data-testid="tab-ab-testing">A/B Testing</TabsTrigger>
          <TabsTrigger value="schedule" data-testid="tab-schedule">Schedule</TabsTrigger>
          <TabsTrigger value="analytics" data-testid="tab-analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="recipients">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap space-y-0 pb-4">
              <CardTitle className="text-base">Campaign Recipients</CardTitle>
              <div className="flex items-center gap-4 flex-wrap">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search recipients..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 w-64"
                    data-testid="input-search-recipients"
                  />
                </div>
                <Button onClick={() => setIsAddRecipientsOpen(true)} data-testid="button-add-recipients">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Recipients
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {recipientsLoading ? (
                <TableSkeleton rows={5} />
              ) : !filteredRecipients?.length ? (
                <EmptyState
                  icon={UserPlus}
                  title="No recipients yet"
                  description="Add leads to this campaign to start sending emails."
                  actionLabel="Add Recipients"
                  onAction={() => setIsAddRecipientsOpen(true)}
                  testId="empty-recipients"
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Sent At</TableHead>
                      <TableHead>Opened At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRecipients.map((recipient) => (
                      <TableRow key={recipient.id} data-testid={`row-recipient-${recipient.id}`}>
                        <TableCell className="font-medium">{recipient.lead?.email || "-"}</TableCell>
                        <TableCell>
                          {recipient.lead?.firstName || recipient.lead?.lastName
                            ? `${recipient.lead.firstName || ""} ${recipient.lead.lastName || ""}`.trim()
                            : "-"}
                        </TableCell>
                        <TableCell>{recipient.lead?.company || "-"}</TableCell>
                        <TableCell>
                          <StatusBadge status={recipient.status} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {recipient.sendAttemptedAt || "-"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {recipient.openedAt || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="content">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Email Content</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="text-sm font-medium mb-2">Subject</h4>
                <p className="text-muted-foreground">{campaign.subject}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium mb-2">HTML Content</h4>
                <div className="border rounded-md p-4 bg-muted/50 max-h-80 overflow-auto">
                  <pre className="text-sm whitespace-pre-wrap">{campaign.htmlContent || "No HTML content"}</pre>
                </div>
              </div>
              <div>
                <h4 className="text-sm font-medium mb-2">Plain Text Content</h4>
                <div className="border rounded-md p-4 bg-muted/50 max-h-80 overflow-auto">
                  <pre className="text-sm whitespace-pre-wrap">{campaign.textContent || "No plain text content"}</pre>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ab-testing">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap space-y-0">
              <div>
                <CardTitle className="text-base">A/B Testing Variants</CardTitle>
                <CardDescription>Test different subject lines and content to optimize performance</CardDescription>
              </div>
              <Button onClick={() => setIsVariantDialogOpen(true)} data-testid="button-add-variant">
                <Plus className="h-4 w-4 mr-2" />
                Add Variant
              </Button>
            </CardHeader>
            <CardContent>
              {variants.length === 0 ? (
                <div className="text-center py-8">
                  <FlaskConical className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground mb-4">No A/B variants configured</p>
                  <p className="text-sm text-muted-foreground">Create variants to test different email content</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {variants.map((variant) => {
                    const totalSent = variants.reduce((sum, v) => sum + (v.sentCount || 0), 0);
                    const sentPercent = totalSent > 0 ? Math.round((variant.sentCount || 0) / totalSent * 100) : 0;
                    return (
                      <div key={variant.id} className="border rounded-md p-4" data-testid={`card-variant-${variant.id}`}>
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-medium">{variant.name}</h4>
                              <Badge variant="outline">{variant.weight}% weight</Badge>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">{variant.subject}</p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteVariantMutation.mutate(variant.id)}
                            data-testid={`button-delete-variant-${variant.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="grid grid-cols-4 gap-4 mt-4 text-sm">
                          <div>
                            <span className="text-muted-foreground">Sent</span>
                            <p className="font-medium">{variant.sentCount || 0} ({sentPercent}%)</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Opens</span>
                            <p className="font-medium">{variant.openCount || 0}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Clicks</span>
                            <p className="font-medium">{variant.clickCount || 0}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Open Rate</span>
                            <p className="font-medium">{variant.sentCount ? Math.round((variant.openCount || 0) / variant.sentCount * 100) : 0}%</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Schedule Campaign</CardTitle>
                <CardDescription>Set a future date and time to automatically start this campaign</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Date & Time</Label>
                  <Input
                    type="datetime-local"
                    value={scheduleForm.scheduledAt}
                    onChange={(e) => setScheduleForm(prev => ({ ...prev, scheduledAt: e.target.value }))}
                    data-testid="input-schedule-datetime"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Timezone</Label>
                  <Select
                    value={scheduleForm.timezone}
                    onValueChange={(value) => setScheduleForm(prev => ({ ...prev, timezone: value }))}
                  >
                    <SelectTrigger data-testid="select-timezone">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="America/New_York">Eastern Time (ET)</SelectItem>
                      <SelectItem value="America/Chicago">Central Time (CT)</SelectItem>
                      <SelectItem value="America/Denver">Mountain Time (MT)</SelectItem>
                      <SelectItem value="America/Los_Angeles">Pacific Time (PT)</SelectItem>
                      <SelectItem value="UTC">UTC</SelectItem>
                      <SelectItem value="Europe/London">London (GMT)</SelectItem>
                      <SelectItem value="Europe/Paris">Paris (CET)</SelectItem>
                      <SelectItem value="Asia/Tokyo">Tokyo (JST)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={() => scheduleCampaignMutation.mutate(scheduleForm)}
                  disabled={!scheduleForm.scheduledAt || scheduleCampaignMutation.isPending}
                  className="w-full"
                  data-testid="button-schedule-campaign"
                >
                  <Calendar className="h-4 w-4 mr-2" />
                  Schedule Campaign
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Scheduled Runs</CardTitle>
                <CardDescription>Upcoming and past scheduled campaign runs</CardDescription>
              </CardHeader>
              <CardContent>
                {schedules.length === 0 ? (
                  <div className="text-center py-8">
                    <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No scheduled runs</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {schedules.map((schedule) => (
                      <div
                        key={schedule.id}
                        className="flex items-center justify-between gap-4 p-3 border rounded-md"
                        data-testid={`row-schedule-${schedule.id}`}
                      >
                        <div>
                          <p className="text-sm font-medium">
                            {new Date(schedule.scheduledAt).toLocaleString()}
                          </p>
                          <p className="text-xs text-muted-foreground">{schedule.timezone}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={schedule.status === "pending" ? "secondary" : schedule.status === "executed" ? "default" : "destructive"}>
                            {schedule.status}
                          </Badge>
                          {schedule.status === "pending" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => cancelScheduleMutation.mutate()}
                              data-testid={`button-cancel-schedule-${schedule.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="analytics">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Campaign Analytics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Delivery Stats</h4>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Total Sent</span>
                      <span>{campaign.sentCount}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Bounced</span>
                      <span>{campaign.bounceCount}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Delivery Rate</span>
                      <span>{campaign.sentCount ? Math.round(((campaign.sentCount - campaign.bounceCount) / campaign.sentCount) * 100) : 0}%</span>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Engagement Stats</h4>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Opens</span>
                      <span>{campaign.openCount}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Clicks</span>
                      <span>{campaign.clickCount}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Click-to-Open Rate</span>
                      <span>{campaign.openCount ? Math.round((campaign.clickCount / campaign.openCount) * 100) : 0}%</span>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Performance</h4>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Open Rate</span>
                      <span>{openRate}%</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Click Rate</span>
                      <span>{clickRate}%</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Bounce Rate</span>
                      <span>{bounceRate}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isAddRecipientsOpen} onOpenChange={setIsAddRecipientsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Recipients</DialogTitle>
            <DialogDescription>
              Select leads to add as recipients for this campaign.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-96 overflow-auto">
            {availableLeads.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No available leads. All leads are already added to this campaign.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12"></TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Company</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {availableLeads.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell>
                        <Checkbox
                          checked={selectedLeads.includes(lead.id)}
                          onCheckedChange={() => toggleLeadSelection(lead.id)}
                          data-testid={`checkbox-lead-${lead.id}`}
                        />
                      </TableCell>
                      <TableCell className="font-medium">{lead.email}</TableCell>
                      <TableCell>
                        {lead.firstName || lead.lastName
                          ? `${lead.firstName || ""} ${lead.lastName || ""}`.trim()
                          : "-"}
                      </TableCell>
                      <TableCell>{lead.company || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddRecipientsOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAddRecipients}
              disabled={selectedLeads.length === 0 || addRecipientsMutation.isPending}
              data-testid="button-confirm-add-recipients"
            >
              {addRecipientsMutation.isPending
                ? "Adding..."
                : `Add ${selectedLeads.length} Recipient${selectedLeads.length !== 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isVariantDialogOpen} onOpenChange={setIsVariantDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create A/B Variant</DialogTitle>
            <DialogDescription>
              Add a new variant to test different email content
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>Variant Name</Label>
              <Input
                placeholder="e.g., Variant B"
                value={variantForm.name}
                onChange={(e) => setVariantForm(prev => ({ ...prev, name: e.target.value }))}
                data-testid="input-variant-name"
              />
            </div>
            <div className="space-y-2">
              <Label>Subject Line</Label>
              <Input
                placeholder="Alternative subject line..."
                value={variantForm.subject}
                onChange={(e) => setVariantForm(prev => ({ ...prev, subject: e.target.value }))}
                data-testid="input-variant-subject"
              />
            </div>
            <div className="space-y-2">
              <Label>Email Body</Label>
              <Textarea
                placeholder="Alternative email content..."
                value={variantForm.body}
                onChange={(e) => setVariantForm(prev => ({ ...prev, body: e.target.value }))}
                className="min-h-[120px]"
                data-testid="input-variant-body"
              />
            </div>
            <div className="space-y-2">
              <Label>Weight (% of recipients)</Label>
              <Input
                type="number"
                min="1"
                max="100"
                value={variantForm.weight}
                onChange={(e) => setVariantForm(prev => ({ ...prev, weight: parseInt(e.target.value) || 50 }))}
                data-testid="input-variant-weight"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsVariantDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createVariantMutation.mutate(variantForm)}
                disabled={!variantForm.name || !variantForm.subject || !variantForm.body || createVariantMutation.isPending}
                data-testid="button-create-variant"
              >
                Create Variant
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Resume Campaign Dialog for Warmup Paused */}
      <Dialog open={isResumeDialogOpen} onOpenChange={setIsResumeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resume Campaign</DialogTitle>
            <DialogDescription>
              This campaign was paused because SMTP accounts reached their warmup limits.
              Choose how to continue:
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 bg-amber-50 dark:bg-amber-950 rounded-md border border-amber-200 dark:border-amber-800">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-amber-800 dark:text-amber-200">Warmup Limit Reached</p>
                  <p className="text-amber-700 dark:text-amber-300">
                    The selected SMTP accounts have reached their daily warmup limit.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="disable-warmup"
                  checked={resumeOptions.disableWarmup}
                  onCheckedChange={(checked) => 
                    setResumeOptions(prev => ({ ...prev, disableWarmup: !!checked }))
                  }
                  data-testid="checkbox-disable-warmup"
                />
                <Label htmlFor="disable-warmup" className="text-sm font-normal cursor-pointer">
                  Disable warmup on current SMTP accounts and continue sending
                </Label>
              </div>

              <div className="space-y-2">
                <Label className="text-sm">Or select different SMTP accounts:</Label>
                <div className="max-h-40 overflow-auto border rounded-md p-2 space-y-1">
                  {smtpAccounts
                    .filter(smtp => smtp.isActive && !(campaign?.smtpAccountIds || []).includes(smtp.id))
                    .map(smtp => (
                      <div key={smtp.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`smtp-${smtp.id}`}
                          checked={resumeOptions.newSmtpAccountIds.includes(smtp.id)}
                          onCheckedChange={(checked) => {
                            setResumeOptions(prev => ({
                              ...prev,
                              newSmtpAccountIds: checked
                                ? [...prev.newSmtpAccountIds, smtp.id]
                                : prev.newSmtpAccountIds.filter(id => id !== smtp.id)
                            }));
                          }}
                          data-testid={`checkbox-smtp-${smtp.id}`}
                        />
                        <Label htmlFor={`smtp-${smtp.id}`} className="text-sm font-normal cursor-pointer">
                          {smtp.label || smtp.fromEmail}
                          {smtp.warmupEnabled && (
                            <Badge variant="secondary" className="ml-2">
                              Warmup: Stage {smtp.warmupStage}
                            </Badge>
                          )}
                        </Label>
                      </div>
                    ))}
                  {smtpAccounts.filter(smtp => smtp.isActive && !(campaign?.smtpAccountIds || []).includes(smtp.id)).length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-2">
                      No other active SMTP accounts available
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsResumeDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => resumeMutation.mutate(resumeOptions)}
              disabled={resumeMutation.isPending || (!resumeOptions.disableWarmup && resumeOptions.newSmtpAccountIds.length === 0)}
              data-testid="button-confirm-resume"
            >
              {resumeMutation.isPending ? "Resuming..." : "Resume Campaign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
