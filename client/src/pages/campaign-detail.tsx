import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
} from "lucide-react";
import type { Campaign, CampaignRecipient, Lead } from "@shared/schema";

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddRecipientsOpen, setIsAddRecipientsOpen] = useState(false);
  const [selectedLeads, setSelectedLeads] = useState<string[]>([]);

  const { data: campaign, isLoading: campaignLoading } = useQuery<Campaign>({
    queryKey: ["/api/campaigns", id],
  });

  const { data: recipients, isLoading: recipientsLoading } = useQuery<(CampaignRecipient & { lead?: Lead })[]>({
    queryKey: ["/api/campaigns", id, "recipients"],
  });

  const { data: leads } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const startMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/campaigns/${id}/start`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Campaign started" });
    },
    onError: () => {
      toast({ title: "Failed to start campaign", variant: "destructive" });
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
        <TabsList>
          <TabsTrigger value="recipients" data-testid="tab-recipients">Recipients</TabsTrigger>
          <TabsTrigger value="content" data-testid="tab-content">Content</TabsTrigger>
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
    </div>
  );
}
