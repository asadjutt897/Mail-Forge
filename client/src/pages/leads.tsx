import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
import { formatDistanceToNow, format } from "date-fns";
import {
  Plus,
  Search,
  MoreHorizontal,
  Trash2,
  Edit,
  CheckCircle,
  Users,
  Upload,
  FolderPlus,
  List,
} from "lucide-react";
import type { Lead, LeadList, LeadListMembership } from "@shared/schema";
import { Badge } from "@/components/ui/badge";

export default function LeadsPage() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [listFilter, setListFilter] = useState<string>("all");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isCreateListDialogOpen, setIsCreateListDialogOpen] = useState(false);
  const [selectedLeads, setSelectedLeads] = useState<string[]>([]);
  const [newLead, setNewLead] = useState({
    firstName: "",
    lastName: "",
    email: "",
    company: "",
    title: "",
    phone: "",
    tags: "",
    listId: "",
  });
  const [csvText, setCsvText] = useState("");
  const [csvListId, setCsvListId] = useState("");
  const [newListName, setNewListName] = useState("");
  const [newListDescription, setNewListDescription] = useState("");
  const [companyFilter, setCompanyFilter] = useState<string>("all");
  const [isAddToListDialogOpen, setIsAddToListDialogOpen] = useState(false);
  const [addToListId, setAddToListId] = useState("");
  const [isDuplicateDialogOpen, setIsDuplicateDialogOpen] = useState(false);
  const [duplicateCheckResult, setDuplicateCheckResult] = useState<{
    duplicates: Array<{ csvRow: any; existingLead: Lead }>;
    newLeads: any[];
    invalidEmails: any[];
    summary: { total: number; duplicateCount: number; newCount: number; invalidCount: number };
  } | null>(null);
  const [pendingCsvData, setPendingCsvData] = useState("");
  const [pendingListId, setPendingListId] = useState("");

  const { data: leads, isLoading } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const { data: leadLists } = useQuery<LeadList[]>({
    queryKey: ["/api/lead-lists"],
  });

  const { data: leadMemberships } = useQuery<LeadListMembership[]>({
    queryKey: ["/api/lead-memberships"],
    queryFn: async () => {
      const response = await fetch("/api/lead-memberships");
      if (!response.ok) return [];
      return response.json();
    },
  });

  // Create a map of leadId -> list of listIds
  const leadToListsMap = new Map<string, string[]>();
  leadMemberships?.forEach((m) => {
    if (!leadToListsMap.has(m.leadId)) {
      leadToListsMap.set(m.leadId, []);
    }
    leadToListsMap.get(m.leadId)!.push(m.listId);
  });

  const getLeadLists = (leadId: string): LeadList[] => {
    const listIds = leadToListsMap.get(leadId) || [];
    return listIds.map(id => leadLists?.find(l => l.id === id)).filter(Boolean) as LeadList[];
  };

  const isLeadInList = (leadId: string, listId: string): boolean => {
    const listIds = leadToListsMap.get(leadId) || [];
    return listIds.includes(listId);
  };

  const createMutation = useMutation({
    mutationFn: async (data: typeof newLead) => {
      return apiRequest("POST", "/api/leads", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-lists"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-memberships"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setIsCreateDialogOpen(false);
      setNewLead({ firstName: "", lastName: "", email: "", company: "", title: "", phone: "", tags: "", listId: "" });
      toast({ title: "Lead created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create lead", variant: "destructive" });
    },
  });

  const checkDuplicatesMutation = useMutation({
    mutationFn: async ({ csvData }: { csvData: string }) => {
      return apiRequest("POST", "/api/leads/check-duplicates", { csvData });
    },
    onSuccess: (data: any) => {
      if (data.summary.duplicateCount > 0) {
        // Duplicates found - show dialog to let user choose action
        setDuplicateCheckResult(data);
        setPendingCsvData(csvText);
        setPendingListId(csvListId);
        setIsUploadDialogOpen(false);
        setIsDuplicateDialogOpen(true);
      } else {
        // No duplicates - proceed with import directly
        uploadMutation.mutate({ csvData: csvText, listId: csvListId, duplicateAction: "skip" });
      }
    },
    onError: () => {
      toast({ title: "Failed to check for duplicates", variant: "destructive" });
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ csvData, listId, duplicateAction }: { csvData: string; listId?: string; duplicateAction?: string }) => {
      return apiRequest("POST", "/api/leads/bulk", { csvData, listId: listId || undefined, duplicateAction });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-lists"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-memberships"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setIsUploadDialogOpen(false);
      setIsDuplicateDialogOpen(false);
      setCsvText("");
      setCsvListId("");
      setDuplicateCheckResult(null);
      setPendingCsvData("");
      setPendingListId("");
      toast({ title: `${data.count || 0} leads imported successfully` });
    },
    onError: () => {
      toast({ title: "Failed to import leads", variant: "destructive" });
    },
  });

  const createListMutation = useMutation({
    mutationFn: async (data: { name: string; description?: string }) => {
      return apiRequest("POST", "/api/lead-lists", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-lists"] });
      setIsCreateListDialogOpen(false);
      setNewListName("");
      setNewListDescription("");
      toast({ title: "List created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create list", variant: "destructive" });
    },
  });

  const deleteListMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/lead-lists/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-lists"] });
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-memberships"] });
      setListFilter("all");
      toast({ title: "List deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete list", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/leads/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-memberships"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-lists"] });
      toast({ title: "Lead deleted permanently" });
    },
    onError: () => {
      toast({ title: "Failed to delete lead", variant: "destructive" });
    },
  });

  const removeFromListMutation = useMutation({
    mutationFn: async ({ leadId, listId }: { leadId: string; listId: string }) => {
      return apiRequest("DELETE", `/api/lead-lists/${listId}/leads/${leadId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-memberships"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-lists"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Lead removed from list" });
    },
    onError: () => {
      toast({ title: "Failed to remove lead from list", variant: "destructive" });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async (leadIds: string[]) => {
      return apiRequest("POST", "/api/verifications", { leadIds });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/verifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setSelectedLeads([]);
      toast({ title: "Verification started" });
    },
    onError: () => {
      toast({ title: "Failed to start verification", variant: "destructive" });
    },
  });

  const addToListMutation = useMutation({
    mutationFn: async ({ leadIds, listId }: { leadIds: string[]; listId: string }) => {
      return apiRequest("POST", "/api/leads/add-to-list", { leadIds, listId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-lists"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-memberships"] });
      setSelectedLeads([]);
      setIsAddToListDialogOpen(false);
      setAddToListId("");
      toast({ title: "Leads added to list successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add leads to list", variant: "destructive" });
    },
  });

  const getListName = (listId: string | null | undefined) => {
    if (!listId) return null;
    return leadLists?.find(l => l.id === listId)?.name || null;
  };

  // Get unique companies for filter dropdown
  const uniqueCompanies = Array.from(new Set(leads?.map(l => l.company).filter(Boolean) || [])).sort() as string[];

  const filteredLeads = leads?.filter((lead) => {
    const matchesSearch =
      lead.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.lastName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.company?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || lead.verificationStatus === statusFilter;
    const leadListIds = leadToListsMap.get(lead.id) || [];
    const matchesList = listFilter === "all" || 
      leadListIds.includes(listFilter) || 
      (listFilter === "unassigned" && leadListIds.length === 0);
    const matchesCompany = companyFilter === "all" || lead.company === companyFilter;
    return matchesSearch && matchesStatus && matchesList && matchesCompany;
  });

  const toggleLeadSelection = (leadId: string) => {
    setSelectedLeads((prev) =>
      prev.includes(leadId)
        ? prev.filter((id) => id !== leadId)
        : [...prev, leadId]
    );
  };

  const toggleAllLeads = () => {
    if (selectedLeads.length === filteredLeads?.length) {
      setSelectedLeads([]);
    } else {
      setSelectedLeads(filteredLeads?.map((l) => l.id) || []);
    }
  };

  const handleCreateLead = () => {
    if (!newLead.email) {
      toast({ title: "Email is required", variant: "destructive" });
      return;
    }
    createMutation.mutate(newLead);
  };

  const handleUploadLeads = () => {
    if (!csvText.trim()) {
      toast({ title: "Please enter CSV data", variant: "destructive" });
      return;
    }
    // First check for duplicates
    checkDuplicatesMutation.mutate({ csvData: csvText });
  };

  const handleDuplicateAction = (action: "skip" | "add_new" | "update_existing") => {
    uploadMutation.mutate({
      csvData: pendingCsvData,
      listId: pendingListId || undefined,
      duplicateAction: action,
    });
  };

  const handleCreateList = () => {
    if (!newListName.trim()) {
      toast({ title: "Please enter a list name", variant: "destructive" });
      return;
    }
    createListMutation.mutate({ name: newListName, description: newListDescription || undefined });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Leads</h1>
          <p className="text-muted-foreground mt-1">Manage your contact database</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" onClick={() => setIsCreateListDialogOpen(true)} data-testid="button-create-list">
            <FolderPlus className="h-4 w-4 mr-2" />
            New List
          </Button>
          <Button variant="outline" onClick={() => setIsUploadDialogOpen(true)} data-testid="button-upload-leads">
            <Upload className="h-4 w-4 mr-2" />
            Import CSV
          </Button>
          <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-create-lead">
            <Plus className="h-4 w-4 mr-2" />
            Add Lead
          </Button>
        </div>
      </div>

      {leadLists && leadLists.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-semibold flex items-center gap-2">
                <List className="h-4 w-4" />
                Lead Lists
              </h2>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex flex-wrap gap-2">
              {leadLists.map((list) => (
                <div
                  key={list.id}
                  className={`flex items-center gap-2 px-3 py-2 rounded-md border cursor-pointer transition-colors ${
                    listFilter === list.id ? "bg-primary/10 border-primary" : "hover-elevate"
                  }`}
                  onClick={() => setListFilter(listFilter === list.id ? "all" : list.id)}
                  data-testid={`list-filter-${list.id}`}
                >
                  <div className="flex-1">
                    <span className="font-medium text-sm">{list.name}</span>
                    <span className="text-muted-foreground text-xs ml-2">
                      ({list.leadCount || 0} contacts)
                    </span>
                  </div>
                  <span className="text-muted-foreground text-xs">
                    {format(new Date(list.createdAt), "MMM d, yyyy")}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Delete list "${list.name}"? Leads in this list will become unassigned.`)) {
                        deleteListMutation.mutate(list.id);
                      }
                    }}
                    data-testid={`button-delete-list-${list.id}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {selectedLeads.length > 0 && (
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="flex items-center justify-between gap-4 flex-wrap p-4">
            <span className="text-sm font-medium">
              {selectedLeads.length} lead{selectedLeads.length !== 1 ? "s" : ""} selected
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsAddToListDialogOpen(true)}
                data-testid="button-add-to-list"
              >
                <FolderPlus className="h-4 w-4 mr-2" />
                Add to List
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => verifyMutation.mutate(selectedLeads)}
                disabled={verifyMutation.isPending}
                data-testid="button-verify-selected"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Verify Selected
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedLeads([])}
              >
                Clear Selection
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search leads..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-leads"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40" data-testid="select-status-filter">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="valid">Valid</SelectItem>
                <SelectItem value="invalid">Invalid</SelectItem>
                <SelectItem value="risky">Risky</SelectItem>
              </SelectContent>
            </Select>
            <Select value={listFilter} onValueChange={setListFilter}>
              <SelectTrigger className="w-40" data-testid="select-list-filter">
                <SelectValue placeholder="Filter by list" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Lists</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {(leadLists || []).map((list) => (
                  <SelectItem key={list.id} value={list.id}>
                    {list.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {uniqueCompanies.length > 0 && (
              <Select value={companyFilter} onValueChange={setCompanyFilter}>
                <SelectTrigger className="w-40" data-testid="select-company-filter">
                  <SelectValue placeholder="Filter by company" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Companies</SelectItem>
                  {uniqueCompanies.map((company) => (
                    <SelectItem key={company} value={company}>
                      {company}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <TableSkeleton rows={10} />
          ) : !filteredLeads?.length ? (
            <EmptyState
              icon={Users}
              title="No leads yet"
              description="Add your first lead or import a CSV file to get started."
              actionLabel="Add Lead"
              onAction={() => setIsCreateDialogOpen(true)}
              testId="empty-leads"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={selectedLeads.length === filteredLeads.length && filteredLeads.length > 0}
                      onCheckedChange={toggleAllLeads}
                      data-testid="checkbox-select-all"
                    />
                  </TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>List</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLeads.map((lead) => (
                  <TableRow key={lead.id} data-testid={`row-lead-${lead.id}`}>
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
                    <TableCell>
                      {(() => {
                        const lists = getLeadLists(lead.id);
                        if (lists.length === 0) {
                          return <span className="text-muted-foreground text-xs">-</span>;
                        }
                        return (
                          <div className="flex flex-wrap gap-1">
                            {lists.map((list) => (
                              <Badge key={list.id} variant="secondary" className="text-xs">
                                {list.name}
                              </Badge>
                            ))}
                          </div>
                        );
                      })()}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={lead.verificationStatus || "pending"} testId={`badge-status-${lead.id}`} />
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {formatDistanceToNow(new Date(lead.createdAt), { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" data-testid={`button-menu-${lead.id}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem data-testid={`menu-edit-${lead.id}`}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => verifyMutation.mutate([lead.id])}
                            data-testid={`menu-verify-${lead.id}`}
                          >
                            <CheckCircle className="h-4 w-4 mr-2" />
                            Verify Email
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {listFilter !== "all" && listFilter !== "unassigned" && leadLists?.some(l => l.id === listFilter) && (
                            <DropdownMenuItem
                              onClick={() => removeFromListMutation.mutate({ leadId: lead.id, listId: listFilter })}
                              data-testid={`menu-remove-from-list-${lead.id}`}
                            >
                              <List className="h-4 w-4 mr-2" />
                              Remove from this list
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => deleteMutation.mutate(lead.id)}
                            data-testid={`menu-delete-${lead.id}`}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete permanently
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Lead</DialogTitle>
            <DialogDescription>
              Add a new contact to your lead database.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="first-name">First Name</Label>
                <Input
                  id="first-name"
                  value={newLead.firstName}
                  onChange={(e) => setNewLead({ ...newLead, firstName: e.target.value })}
                  data-testid="input-lead-firstname"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="last-name">Last Name</Label>
                <Input
                  id="last-name"
                  value={newLead.lastName}
                  onChange={(e) => setNewLead({ ...newLead, lastName: e.target.value })}
                  data-testid="input-lead-lastname"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={newLead.email}
                onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                data-testid="input-lead-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company">Company</Label>
              <Input
                id="company"
                value={newLead.company}
                onChange={(e) => setNewLead({ ...newLead, company: e.target.value })}
                data-testid="input-lead-company"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="title">Job Title</Label>
              <Input
                id="title"
                value={newLead.title}
                onChange={(e) => setNewLead({ ...newLead, title: e.target.value })}
                data-testid="input-lead-title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={newLead.phone}
                onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                data-testid="input-lead-phone"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tags">Tags (comma-separated)</Label>
              <Input
                id="tags"
                placeholder="e.g., prospect, vip, tech"
                value={newLead.tags}
                onChange={(e) => setNewLead({ ...newLead, tags: e.target.value })}
                data-testid="input-lead-tags"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="list">Add to List</Label>
              <Select
                value={newLead.listId}
                onValueChange={(value) => setNewLead({ ...newLead, listId: value === "none" ? "" : value })}
              >
                <SelectTrigger data-testid="select-lead-list">
                  <SelectValue placeholder="Select a list (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No list</SelectItem>
                  {leadLists?.map((list) => (
                    <SelectItem key={list.id} value={list.id}>
                      {list.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateLead}
              disabled={createMutation.isPending}
              data-testid="button-submit-lead"
            >
              {createMutation.isPending ? "Adding..." : "Add Lead"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import Leads from CSV</DialogTitle>
            <DialogDescription>
              Paste your CSV data below. Select which list to add these contacts to.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="csv-list">Add to List *</Label>
              <Select
                value={csvListId}
                onValueChange={setCsvListId}
              >
                <SelectTrigger data-testid="select-csv-list">
                  <SelectValue placeholder="Select a list for imported leads" />
                </SelectTrigger>
                <SelectContent>
                  {leadLists?.length === 0 ? (
                    <SelectItem value="no-lists" disabled>Create a list first</SelectItem>
                  ) : (
                    leadLists?.map((list) => (
                      <SelectItem key={list.id} value={list.id}>
                        {list.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {leadLists?.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Create a list first using the "New List" button.
                </p>
              )}
            </div>
            <textarea
              className="w-full h-48 p-3 border rounded-md font-mono text-sm bg-background"
              placeholder="email,firstName,lastName,company,title,phone&#10;john@example.com,John,Doe,Acme Corp,CEO,+1234567890&#10;jane@example.com,Jane,Smith,Tech Inc,CTO,+0987654321"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              data-testid="textarea-csv-data"
            />
            <p className="text-xs text-muted-foreground">
              Supported columns: email (required), firstName, lastName, company, title, phone, tags
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUploadDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleUploadLeads}
              disabled={checkDuplicatesMutation.isPending || uploadMutation.isPending || !csvListId}
              data-testid="button-submit-csv"
            >
              {checkDuplicatesMutation.isPending ? "Checking..." : uploadMutation.isPending ? "Importing..." : "Import Leads"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCreateListDialogOpen} onOpenChange={setIsCreateListDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New List</DialogTitle>
            <DialogDescription>
              Create a list to organize your leads. You can import contacts into this list.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="list-name">List Name *</Label>
              <Input
                id="list-name"
                placeholder="e.g., January 2026 Leads"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                data-testid="input-list-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="list-description">Description</Label>
              <Input
                id="list-description"
                placeholder="Optional description"
                value={newListDescription}
                onChange={(e) => setNewListDescription(e.target.value)}
                data-testid="input-list-description"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateListDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateList}
              disabled={createListMutation.isPending}
              data-testid="button-submit-list"
            >
              {createListMutation.isPending ? "Creating..." : "Create List"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isAddToListDialogOpen} onOpenChange={setIsAddToListDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Leads to List</DialogTitle>
            <DialogDescription>
              Select a list to add the {selectedLeads.length} selected lead{selectedLeads.length !== 1 ? "s" : ""} to.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="add-to-list">Select List *</Label>
              <Select
                value={addToListId}
                onValueChange={setAddToListId}
              >
                <SelectTrigger data-testid="select-add-to-list">
                  <SelectValue placeholder="Select a list" />
                </SelectTrigger>
                <SelectContent>
                  {leadLists?.length === 0 ? (
                    <SelectItem value="no-lists" disabled>No lists available</SelectItem>
                  ) : (
                    leadLists?.map((list) => (
                      <SelectItem key={list.id} value={list.id}>
                        {list.name} ({list.leadCount || 0} leads)
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsAddToListDialogOpen(false);
              setAddToListId("");
            }}>
              Cancel
            </Button>
            <Button
              onClick={() => addToListMutation.mutate({ leadIds: selectedLeads, listId: addToListId })}
              disabled={addToListMutation.isPending || !addToListId}
              data-testid="button-submit-add-to-list"
            >
              {addToListMutation.isPending ? "Adding..." : "Add to List"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDuplicateDialogOpen} onOpenChange={setIsDuplicateDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Duplicate Emails Found</DialogTitle>
            <DialogDescription>
              {duplicateCheckResult?.summary.duplicateCount} email(s) already exist in the system. Choose how to handle them.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-4 bg-muted rounded-md">
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="font-medium">New leads:</span> {duplicateCheckResult?.summary.newCount || 0}
                </div>
                <div>
                  <span className="font-medium">Duplicates:</span> {duplicateCheckResult?.summary.duplicateCount || 0}
                </div>
                <div>
                  <span className="font-medium">Invalid emails:</span> {duplicateCheckResult?.summary.invalidCount || 0}
                </div>
              </div>
            </div>
            
            {duplicateCheckResult?.duplicates && duplicateCheckResult.duplicates.length > 0 && (
              <div className="max-h-48 overflow-y-auto border rounded-md">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Existing Name</TableHead>
                      <TableHead>CSV Name</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {duplicateCheckResult.duplicates.slice(0, 10).map((dup, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-mono text-xs">{dup.existingLead.email}</TableCell>
                        <TableCell>
                          {dup.existingLead.firstName} {dup.existingLead.lastName}
                        </TableCell>
                        <TableCell>
                          {dup.csvRow.firstname || dup.csvRow.first_name || ""} {dup.csvRow.lastname || dup.csvRow.last_name || ""}
                        </TableCell>
                      </TableRow>
                    ))}
                    {duplicateCheckResult.duplicates.length > 10 && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground">
                          ...and {duplicateCheckResult.duplicates.length - 10} more
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}

            <p className="text-sm text-muted-foreground">
              Choose an action for duplicate emails:
            </p>
          </div>
          <DialogFooter className="flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsDuplicateDialogOpen(false);
                setDuplicateCheckResult(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleDuplicateAction("skip")}
              disabled={uploadMutation.isPending}
              data-testid="button-skip-duplicates"
            >
              Skip Duplicates
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleDuplicateAction("update_existing")}
              disabled={uploadMutation.isPending}
              data-testid="button-update-existing"
            >
              Update Existing
            </Button>
            <Button
              onClick={() => handleDuplicateAction("add_new")}
              disabled={uploadMutation.isPending}
              data-testid="button-add-as-new"
            >
              {uploadMutation.isPending ? "Importing..." : "Add as New"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
