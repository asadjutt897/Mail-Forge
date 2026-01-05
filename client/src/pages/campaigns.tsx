import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { TableSkeleton } from "@/components/loading-skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { formatDistanceToNow } from "date-fns";
import {
  Plus,
  Search,
  MoreHorizontal,
  Play,
  Pause,
  Copy,
  Trash2,
  Eye,
  Send,
  Edit,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { Campaign, SmtpAccount, EmailTemplate, EmailSequence, LeadList } from "@shared/schema";

export default function CampaignsPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newCampaign, setNewCampaign] = useState({
    name: "",
    campaignType: "template" as "template" | "sequence",
    templateId: "",
    sequenceId: "",
    smtpAccountIds: [] as string[],
    listIds: [] as string[],
  });

  const { data: campaigns, isLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns"],
  });

  const { data: smtpAccounts } = useQuery<SmtpAccount[]>({
    queryKey: ["/api/smtp-accounts"],
  });

  const { data: templates } = useQuery<EmailTemplate[]>({
    queryKey: ["/api/templates"],
  });

  const { data: sequences } = useQuery<EmailSequence[]>({
    queryKey: ["/api/sequences"],
  });

  const { data: leadLists } = useQuery<LeadList[]>({
    queryKey: ["/api/lead-lists"],
  });

  const toggleSmtpAccount = (accountId: string) => {
    setNewCampaign(prev => ({
      ...prev,
      smtpAccountIds: prev.smtpAccountIds.includes(accountId)
        ? prev.smtpAccountIds.filter(id => id !== accountId)
        : [...prev.smtpAccountIds, accountId]
    }));
  };

  const toggleList = (listId: string) => {
    setNewCampaign(prev => ({
      ...prev,
      listIds: prev.listIds.includes(listId)
        ? prev.listIds.filter(id => id !== listId)
        : [...prev.listIds, listId]
    }));
  };

  const createMutation = useMutation({
    mutationFn: async (data: typeof newCampaign) => {
      if (data.campaignType === "template") {
        const selectedTemplate = templates?.find(t => t.id === data.templateId);
        return apiRequest("POST", "/api/campaigns", {
          name: data.name,
          campaignType: "template",
          templateId: data.templateId,
          smtpAccountIds: data.smtpAccountIds,
          listIds: data.listIds,
          subject: selectedTemplate?.subject || "",
          htmlContent: selectedTemplate?.htmlContent || "",
          textContent: selectedTemplate?.textContent || "",
        });
      } else {
        return apiRequest("POST", "/api/campaigns", {
          name: data.name,
          campaignType: "sequence",
          sequenceId: data.sequenceId,
          smtpAccountIds: data.smtpAccountIds,
          listIds: data.listIds,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setIsCreateDialogOpen(false);
      setNewCampaign({ name: "", campaignType: "template", templateId: "", sequenceId: "", smtpAccountIds: [], listIds: [] });
      toast({ title: "Campaign created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create campaign", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/campaigns/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Campaign deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete campaign", variant: "destructive" });
    },
  });

  const startMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("POST", `/api/campaigns/${id}/start`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Campaign started" });
    },
    onError: () => {
      toast({ title: "Failed to start campaign", variant: "destructive" });
    },
  });

  const pauseMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("POST", `/api/campaigns/${id}/pause`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Campaign paused" });
    },
    onError: () => {
      toast({ title: "Failed to pause campaign", variant: "destructive" });
    },
  });

  const filteredCampaigns = campaigns?.filter((campaign) =>
    campaign.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (campaign.subject && campaign.subject.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleCreateCampaign = () => {
    if (!newCampaign.name) {
      toast({ title: "Please enter a campaign name", variant: "destructive" });
      return;
    }
    if (newCampaign.campaignType === "template" && !newCampaign.templateId) {
      toast({ title: "Please select a template", variant: "destructive" });
      return;
    }
    if (newCampaign.campaignType === "sequence" && !newCampaign.sequenceId) {
      toast({ title: "Please select a sequence", variant: "destructive" });
      return;
    }
    if (newCampaign.smtpAccountIds.length === 0) {
      toast({ title: "Please select at least one SMTP account", variant: "destructive" });
      return;
    }
    if (newCampaign.listIds.length === 0) {
      toast({ title: "Please select at least one lead list", variant: "destructive" });
      return;
    }
    createMutation.mutate(newCampaign);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Campaigns</h1>
          <p className="text-muted-foreground mt-1">Manage your email campaigns</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-create-campaign">
          <Plus className="h-4 w-4 mr-2" />
          New Campaign
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search campaigns..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-campaigns"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <TableSkeleton rows={5} />
          ) : !filteredCampaigns?.length ? (
            <EmptyState
              icon={Send}
              title="No campaigns yet"
              description="Create your first email campaign to start reaching out to your leads."
              actionLabel="Create Campaign"
              onAction={() => setIsCreateDialogOpen(true)}
              testId="empty-campaigns"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Template</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead>Opens</TableHead>
                  <TableHead>Clicks</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCampaigns.map((campaign) => (
                  <TableRow key={campaign.id} data-testid={`row-campaign-${campaign.id}`}>
                    <TableCell className="font-medium">{campaign.name}</TableCell>
                    <TableCell className="max-w-[200px] truncate">
                      {templates?.find(t => t.id === campaign.templateId)?.name || campaign.subject || "-"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={campaign.status} testId={`badge-status-${campaign.id}`} />
                    </TableCell>
                    <TableCell>{campaign.sentCount}</TableCell>
                    <TableCell>{campaign.openCount}</TableCell>
                    <TableCell>{campaign.clickCount}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {formatDistanceToNow(new Date(campaign.createdAt), { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" data-testid={`button-menu-${campaign.id}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => navigate(`/campaigns/${campaign.id}`)} data-testid={`menu-view-${campaign.id}`}>
                            <Eye className="h-4 w-4 mr-2" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem data-testid={`menu-edit-${campaign.id}`}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {campaign.status === "draft" || campaign.status === "paused" ? (
                            <DropdownMenuItem onClick={() => startMutation.mutate(campaign.id)} data-testid={`menu-start-${campaign.id}`}>
                              <Play className="h-4 w-4 mr-2" />
                              Start Campaign
                            </DropdownMenuItem>
                          ) : campaign.status === "sending" ? (
                            <DropdownMenuItem onClick={() => pauseMutation.mutate(campaign.id)} data-testid={`menu-pause-${campaign.id}`}>
                              <Pause className="h-4 w-4 mr-2" />
                              Pause Campaign
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuItem data-testid={`menu-duplicate-${campaign.id}`}>
                            <Copy className="h-4 w-4 mr-2" />
                            Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => deleteMutation.mutate(campaign.id)}
                            data-testid={`menu-delete-${campaign.id}`}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Campaign</DialogTitle>
            <DialogDescription>
              Set up a new email campaign. Choose between a single email or a multi-step sequence.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="campaign-name">Campaign Name *</Label>
              <Input
                id="campaign-name"
                placeholder="e.g., Product Launch Q1 2024"
                value={newCampaign.name}
                onChange={(e) => setNewCampaign({ ...newCampaign, name: e.target.value })}
                data-testid="input-campaign-name"
              />
            </div>
            <div className="space-y-2">
              <Label>Campaign Type *</Label>
              <Select
                value={newCampaign.campaignType}
                onValueChange={(value: "template" | "sequence") => setNewCampaign({ ...newCampaign, campaignType: value, templateId: "", sequenceId: "" })}
              >
                <SelectTrigger data-testid="select-campaign-type">
                  <SelectValue placeholder="Select campaign type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="template">Single Email (Template)</SelectItem>
                  <SelectItem value="sequence">Multi-Step (Sequence)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                {newCampaign.campaignType === "template" 
                  ? "Send a single email to all recipients"
                  : "Send a series of emails over time (drip campaign)"}
              </p>
            </div>
            {newCampaign.campaignType === "template" ? (
              <div className="space-y-2">
                <Label htmlFor="template">Email Template *</Label>
                <Select
                  value={newCampaign.templateId}
                  onValueChange={(value) => setNewCampaign({ ...newCampaign, templateId: value })}
                >
                  <SelectTrigger id="template" data-testid="select-template">
                    <SelectValue placeholder="Select a template" />
                  </SelectTrigger>
                  <SelectContent>
                    {templates?.length === 0 ? (
                      <SelectItem value="no-templates" disabled>No templates available</SelectItem>
                    ) : (
                      templates?.map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name} - {template.subject}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {templates?.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Create templates in the Templates page first.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="sequence">Email Sequence *</Label>
                <Select
                  value={newCampaign.sequenceId}
                  onValueChange={(value) => setNewCampaign({ ...newCampaign, sequenceId: value })}
                >
                  <SelectTrigger id="sequence" data-testid="select-sequence">
                    <SelectValue placeholder="Select a sequence" />
                  </SelectTrigger>
                  <SelectContent>
                    {sequences?.length === 0 ? (
                      <SelectItem value="no-sequences" disabled>No sequences available</SelectItem>
                    ) : (
                      sequences?.map((sequence) => (
                        <SelectItem key={sequence.id} value={sequence.id}>
                          {sequence.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {sequences?.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Create sequences in the Sequences page first.
                  </p>
                )}
              </div>
            )}
            <div className="space-y-2">
              <Label>SMTP Accounts *</Label>
              <p className="text-sm text-muted-foreground mb-2">
                Select which SMTP accounts to use for this campaign. Emails will rotate across selected accounts.
              </p>
              {smtpAccounts?.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Add SMTP accounts in Settings first.
                </p>
              ) : (
                <div className="space-y-2 border rounded-md p-3 max-h-48 overflow-y-auto">
                  {smtpAccounts?.map((account) => (
                    <div key={account.id} className="flex items-center gap-3">
                      <Checkbox
                        id={`smtp-${account.id}`}
                        checked={newCampaign.smtpAccountIds.includes(account.id)}
                        onCheckedChange={() => toggleSmtpAccount(account.id)}
                        data-testid={`checkbox-smtp-${account.id}`}
                      />
                      <label
                        htmlFor={`smtp-${account.id}`}
                        className="text-sm cursor-pointer flex-1"
                      >
                        <span className="font-medium">{account.label}</span>
                        <span className="text-muted-foreground ml-2">({account.fromEmail})</span>
                      </label>
                    </div>
                  ))}
                </div>
              )}
              {newCampaign.smtpAccountIds.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {newCampaign.smtpAccountIds.length} account(s) selected
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Target Lead Lists *</Label>
              <p className="text-sm text-muted-foreground mb-2">
                Select which lead lists to send this campaign to. Only leads in the selected lists will receive emails.
              </p>
              {leadLists?.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Create lead lists in the Leads page first.
                </p>
              ) : (
                <div className="space-y-2 border rounded-md p-3 max-h-48 overflow-y-auto">
                  {leadLists?.map((list) => (
                    <div key={list.id} className="flex items-center gap-3">
                      <Checkbox
                        id={`list-${list.id}`}
                        checked={newCampaign.listIds.includes(list.id)}
                        onCheckedChange={() => toggleList(list.id)}
                        data-testid={`checkbox-list-${list.id}`}
                      />
                      <label
                        htmlFor={`list-${list.id}`}
                        className="text-sm cursor-pointer flex-1"
                      >
                        <span className="font-medium">{list.name}</span>
                        <span className="text-muted-foreground ml-2">({list.leadCount || 0} contacts)</span>
                      </label>
                    </div>
                  ))}
                </div>
              )}
              {newCampaign.listIds.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {newCampaign.listIds.length} list(s) selected
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateCampaign}
              disabled={createMutation.isPending}
              data-testid="button-submit-campaign"
            >
              {createMutation.isPending ? "Creating..." : "Create Campaign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
