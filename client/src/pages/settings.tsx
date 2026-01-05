import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/empty-state";
import { TableSkeleton } from "@/components/loading-skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Plus,
  MoreHorizontal,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  Settings,
  Play,
  RefreshCw,
} from "lucide-react";
import type { SmtpAccount } from "@shared/schema";

export default function SettingsPage() {
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<SmtpAccount | null>(null);
  const [testingAccountId, setTestingAccountId] = useState<string | null>(null);
  const [newAccount, setNewAccount] = useState({
    label: "",
    host: "",
    port: 587,
    username: "",
    password: "",
    encryption: "tls",
    fromName: "",
    fromEmail: "",
    replyTo: "",
    dailyLimit: 500,
    isActive: true,
  });

  const { data: accounts, isLoading } = useQuery<SmtpAccount[]>({
    queryKey: ["/api/smtp-accounts"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof newAccount) => {
      return apiRequest("POST", "/api/smtp-accounts", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smtp-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setIsCreateDialogOpen(false);
      resetForm();
      toast({ title: "SMTP account created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create SMTP account", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof newAccount> }) => {
      return apiRequest("PATCH", `/api/smtp-accounts/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smtp-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setEditingAccount(null);
      resetForm();
      toast({ title: "SMTP account updated" });
    },
    onError: () => {
      toast({ title: "Failed to update SMTP account", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/smtp-accounts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smtp-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "SMTP account deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete SMTP account", variant: "destructive" });
    },
  });

  const testMutation = useMutation({
    mutationFn: async (id: string) => {
      setTestingAccountId(id);
      return apiRequest("POST", `/api/smtp-accounts/${id}/test`);
    },
    onSuccess: (data: any) => {
      setTestingAccountId(null);
      if (data.success) {
        toast({ title: "SMTP connection successful" });
      } else {
        toast({ title: data.error || "SMTP connection failed", variant: "destructive" });
      }
    },
    onError: () => {
      setTestingAccountId(null);
      toast({ title: "Failed to test SMTP connection", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setNewAccount({
      label: "",
      host: "",
      port: 587,
      username: "",
      password: "",
      encryption: "tls",
      fromName: "",
      fromEmail: "",
      replyTo: "",
      dailyLimit: 500,
      isActive: true,
    });
  };

  const handleSave = () => {
    if (!newAccount.label || !newAccount.host || !newAccount.username || !newAccount.fromEmail) {
      toast({ title: "Please fill in required fields", variant: "destructive" });
      return;
    }

    if (editingAccount) {
      updateMutation.mutate({ id: editingAccount.id, data: newAccount });
    } else {
      createMutation.mutate(newAccount);
    }
  };

  const openEditDialog = (account: SmtpAccount) => {
    setEditingAccount(account);
    setNewAccount({
      label: account.label,
      host: account.host,
      port: account.port,
      username: account.username,
      password: account.password,
      encryption: account.encryption,
      fromName: account.fromName,
      fromEmail: account.fromEmail,
      replyTo: account.replyTo || "",
      dailyLimit: account.dailyLimit || 500,
      isActive: account.isActive ?? true,
    });
    setIsCreateDialogOpen(true);
  };

  const closeDialog = () => {
    setIsCreateDialogOpen(false);
    setEditingAccount(null);
    resetForm();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">SMTP Settings</h1>
          <p className="text-muted-foreground mt-1">Configure your email sending accounts</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-add-smtp">
          <Plus className="h-4 w-4 mr-2" />
          Add SMTP Account
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">SMTP Accounts</CardTitle>
          <CardDescription>
            Manage your email sending infrastructure
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <TableSkeleton rows={3} />
          ) : !accounts?.length ? (
            <EmptyState
              icon={Settings}
              title="No SMTP accounts"
              description="Add your first SMTP account to start sending emails."
              actionLabel="Add SMTP Account"
              onAction={() => setIsCreateDialogOpen(true)}
              testId="empty-smtp"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Label</TableHead>
                  <TableHead>Host</TableHead>
                  <TableHead>From Email</TableHead>
                  <TableHead>Daily Limit</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((account) => (
                  <TableRow key={account.id} data-testid={`row-smtp-${account.id}`}>
                    <TableCell className="font-medium">{account.label}</TableCell>
                    <TableCell>
                      {account.host}:{account.port}
                    </TableCell>
                    <TableCell>{account.fromEmail}</TableCell>
                    <TableCell>{account.dailyLimit}</TableCell>
                    <TableCell>
                      {account.isActive ? (
                        <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
                          <CheckCircle className="h-4 w-4" />
                          <span className="text-sm">Active</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <XCircle className="h-4 w-4" />
                          <span className="text-sm">Inactive</span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" data-testid={`button-menu-${account.id}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => testMutation.mutate(account.id)}
                            disabled={testingAccountId === account.id}
                            data-testid={`menu-test-${account.id}`}
                          >
                            {testingAccountId === account.id ? (
                              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Play className="h-4 w-4 mr-2" />
                            )}
                            Test Connection
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => openEditDialog(account)}
                            data-testid={`menu-edit-${account.id}`}
                          >
                            <Edit className="h-4 w-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => deleteMutation.mutate(account.id)}
                            data-testid={`menu-delete-${account.id}`}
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

      <Dialog open={isCreateDialogOpen} onOpenChange={closeDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingAccount ? "Edit SMTP Account" : "Add SMTP Account"}</DialogTitle>
            <DialogDescription>
              Configure your SMTP server settings for sending emails.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4 max-h-[60vh] overflow-auto">
            <div className="space-y-2">
              <Label htmlFor="label">Label *</Label>
              <Input
                id="label"
                placeholder="e.g., Primary Sender, Marketing Account"
                value={newAccount.label}
                onChange={(e) => setNewAccount({ ...newAccount, label: e.target.value })}
                data-testid="input-smtp-label"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="host">SMTP Host *</Label>
                <Input
                  id="host"
                  placeholder="smtp.example.com"
                  value={newAccount.host}
                  onChange={(e) => setNewAccount({ ...newAccount, host: e.target.value })}
                  data-testid="input-smtp-host"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="port">Port</Label>
                <Input
                  id="port"
                  type="number"
                  value={newAccount.port}
                  onChange={(e) => setNewAccount({ ...newAccount, port: parseInt(e.target.value) || 587 })}
                  data-testid="input-smtp-port"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="username">Username *</Label>
                <Input
                  id="username"
                  value={newAccount.username}
                  onChange={(e) => setNewAccount({ ...newAccount, username: e.target.value })}
                  data-testid="input-smtp-username"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={newAccount.password}
                  onChange={(e) => setNewAccount({ ...newAccount, password: e.target.value })}
                  data-testid="input-smtp-password"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="encryption">Encryption</Label>
              <Select
                value={newAccount.encryption}
                onValueChange={(value) => setNewAccount({ ...newAccount, encryption: value })}
              >
                <SelectTrigger id="encryption" data-testid="select-smtp-encryption">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="ssl">SSL</SelectItem>
                  <SelectItem value="tls">TLS</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fromName">From Name</Label>
                <Input
                  id="fromName"
                  placeholder="John Doe"
                  value={newAccount.fromName}
                  onChange={(e) => setNewAccount({ ...newAccount, fromName: e.target.value })}
                  data-testid="input-smtp-from-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fromEmail">From Email *</Label>
                <Input
                  id="fromEmail"
                  type="email"
                  placeholder="john@example.com"
                  value={newAccount.fromEmail}
                  onChange={(e) => setNewAccount({ ...newAccount, fromEmail: e.target.value })}
                  data-testid="input-smtp-from-email"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="replyTo">Reply-To Email</Label>
              <Input
                id="replyTo"
                type="email"
                placeholder="replies@example.com"
                value={newAccount.replyTo}
                onChange={(e) => setNewAccount({ ...newAccount, replyTo: e.target.value })}
                data-testid="input-smtp-reply-to"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dailyLimit">Daily Sending Limit</Label>
              <Input
                id="dailyLimit"
                type="number"
                value={newAccount.dailyLimit}
                onChange={(e) => setNewAccount({ ...newAccount, dailyLimit: parseInt(e.target.value) || 500 })}
                data-testid="input-smtp-daily-limit"
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="isActive"
                checked={newAccount.isActive}
                onCheckedChange={(checked) => setNewAccount({ ...newAccount, isActive: checked })}
                data-testid="switch-smtp-active"
              />
              <Label htmlFor="isActive">Account is active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-submit-smtp"
            >
              {createMutation.isPending || updateMutation.isPending
                ? "Saving..."
                : editingAccount
                ? "Update Account"
                : "Add Account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
