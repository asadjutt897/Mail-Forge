import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Shield,
  Mail,
  Server,
  Globe,
  AlertCircle,
  Flame,
  Pause,
  Zap,
  Clock,
} from "lucide-react";
import type { SmtpAccount, SmtpVerificationResult, WarmupSchedule } from "@shared/schema";

type WizardStep = "config" | "verify" | "complete";

interface VerificationState {
  isVerifying: boolean;
  result: SmtpVerificationResult | null;
}

export default function SettingsPage() {
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<SmtpAccount | null>(null);
  const [wizardStep, setWizardStep] = useState<WizardStep>("config");
  const [verification, setVerification] = useState<VerificationState>({ isVerifying: false, result: null });
  const [testEmailAddress, setTestEmailAddress] = useState("");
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
    hourlyLimit: 50,
    throttleDelay: 10,
    isActive: true,
  });

  const { data: accounts, isLoading } = useQuery<SmtpAccount[]>({
    queryKey: ["/api/smtp-accounts"],
  });

  const { data: warmupSchedules } = useQuery<WarmupSchedule[]>({
    queryKey: ["/api/warmup-schedules"],
  });

  const verifyMutation = useMutation({
    mutationFn: async (data: typeof newAccount & { testEmail?: string }) => {
      const response = await apiRequest("POST", "/api/smtp/verify", {
        ...data,
        testEmail: testEmailAddress || undefined,
      });
      return response.json() as Promise<SmtpVerificationResult>;
    },
    onSuccess: (result: SmtpVerificationResult) => {
      setVerification({ isVerifying: false, result });
      if (result.overall) {
        toast({ title: "SMTP verification passed" });
      } else {
        toast({ title: "Verification failed - check results", variant: "destructive" });
      }
    },
    onError: () => {
      setVerification({ isVerifying: false, result: null });
      toast({ title: "Failed to verify SMTP configuration", variant: "destructive" });
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof newAccount) => {
      return apiRequest("POST", "/api/smtp-accounts", {
        ...data,
        isVerified: verification.result?.overall || false,
        verifiedAt: verification.result?.overall ? new Date().toISOString() : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smtp-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      closeDialog();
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
      closeDialog();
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

  const warmupStartMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("POST", `/api/smtp-accounts/${id}/warmup/start`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smtp-accounts"] });
      toast({ title: "Warmup started" });
    },
    onError: (error: any) => {
      toast({ title: error?.message || "Failed to start warmup", variant: "destructive" });
    },
  });

  const warmupStopMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("POST", `/api/smtp-accounts/${id}/warmup/stop`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/smtp-accounts"] });
      toast({ title: "Warmup stopped" });
    },
    onError: () => {
      toast({ title: "Failed to stop warmup", variant: "destructive" });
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
      hourlyLimit: 50,
      throttleDelay: 10,
      isActive: true,
    });
    setVerification({ isVerifying: false, result: null });
    setTestEmailAddress("");
    setWizardStep("config");
  };

  const handleVerify = () => {
    if (!newAccount.host || !newAccount.username || !newAccount.password || !newAccount.fromEmail) {
      toast({ title: "Please fill in required SMTP fields", variant: "destructive" });
      return;
    }
    setVerification({ isVerifying: true, result: null });
    verifyMutation.mutate(newAccount);
  };

  const handleSave = () => {
    if (!verification.result?.overall) {
      toast({ title: "Please verify SMTP configuration first", variant: "destructive" });
      return;
    }

    const accountData = {
      ...newAccount,
      isVerified: true,
      verifiedAt: new Date().toISOString(),
    };

    if (editingAccount) {
      updateMutation.mutate({ id: editingAccount.id, data: accountData });
    } else {
      createMutation.mutate(accountData);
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
      hourlyLimit: account.hourlyLimit || 50,
      throttleDelay: account.throttleDelay || 10,
      isActive: account.isActive ?? true,
    });
    if (account.isVerified) {
      setVerification({
        isVerifying: false,
        result: {
          connection: { success: true, message: "Previously verified" },
          authentication: { success: true, message: "Previously verified" },
          domainMx: { success: true, records: [], message: "Previously verified" },
          domainSpf: { success: true, record: null, message: "Previously verified" },
          testEmail: null,
          overall: true,
        },
      });
      setWizardStep("complete");
    } else {
      setVerification({ isVerifying: false, result: null });
      setWizardStep("verify");
    }
    setIsCreateDialogOpen(true);
  };

  const closeDialog = () => {
    setIsCreateDialogOpen(false);
    setEditingAccount(null);
    resetForm();
  };

  const getWarmupStageName = (stage: number) => {
    const schedule = warmupSchedules?.find((s) => s.stage === stage);
    return schedule?.name || "Unknown";
  };

  const getWarmupLimit = (stage: number) => {
    const schedule = warmupSchedules?.find((s) => s.stage === stage);
    return schedule?.dailyLimit || 0;
  };

  const VerificationStep = ({ 
    icon: Icon, 
    title, 
    success, 
    message, 
    isLoading 
  }: { 
    icon: any; 
    title: string; 
    success: boolean | null; 
    message: string; 
    isLoading: boolean;
  }) => (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
      <div className={`mt-0.5 ${isLoading ? "animate-spin" : ""}`}>
        {isLoading ? (
          <RefreshCw className="h-5 w-5 text-muted-foreground" />
        ) : success === null ? (
          <Icon className="h-5 w-5 text-muted-foreground" />
        ) : success ? (
          <CheckCircle className="h-5 w-5 text-green-500" />
        ) : (
          <XCircle className="h-5 w-5 text-destructive" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm">{title}</p>
        <p className="text-xs text-muted-foreground truncate">{message}</p>
      </div>
    </div>
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">SMTP Settings</h1>
          <p className="text-muted-foreground mt-1">Configure your email sending accounts with verification and warmup</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-add-smtp">
          <Plus className="h-4 w-4 mr-2" />
          Add SMTP Account
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Server className="h-5 w-5" />
            SMTP Accounts
          </CardTitle>
          <CardDescription>
            Manage your email sending infrastructure with multi-SMTP rotation and warmup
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
                  <TableHead>Limits</TableHead>
                  <TableHead>Warmup</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((account) => (
                  <TableRow key={account.id} data-testid={`row-smtp-${account.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{account.label}</span>
                        {account.isVerified && (
                          <Badge variant="outline" className="text-xs">
                            <Shield className="h-3 w-3 mr-1" />
                            Verified
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {account.host}:{account.port}
                    </TableCell>
                    <TableCell>{account.fromEmail}</TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <span className="text-muted-foreground">{account.dailyLimit}/day</span>
                        <span className="mx-1 text-muted-foreground/50">|</span>
                        <span className="text-muted-foreground">{account.throttleDelay}s delay</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {account.warmupEnabled ? (
                        <div className="flex items-center gap-2">
                          <Flame className="h-4 w-4 text-orange-500" />
                          <div>
                            <p className="text-sm font-medium">{getWarmupStageName(account.warmupStage || 0)}</p>
                            <p className="text-xs text-muted-foreground">
                              {getWarmupLimit(account.warmupStage || 0)}/day max
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">Not active</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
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
                        {!account.isVerified && (
                          <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                            <AlertCircle className="h-4 w-4" />
                            <span className="text-xs">Needs testing</span>
                          </div>
                        )}
                      </div>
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
                            onClick={() => openEditDialog(account)}
                            data-testid={`menu-edit-${account.id}`}
                          >
                            <Edit className="h-4 w-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          {account.isVerified && !account.warmupEnabled && (
                            <DropdownMenuItem
                              onClick={() => warmupStartMutation.mutate(account.id)}
                              data-testid={`menu-warmup-start-${account.id}`}
                            >
                              <Flame className="h-4 w-4 mr-2" />
                              Start Warmup
                            </DropdownMenuItem>
                          )}
                          {account.warmupEnabled && (
                            <DropdownMenuItem
                              onClick={() => warmupStopMutation.mutate(account.id)}
                              data-testid={`menu-warmup-stop-${account.id}`}
                            >
                              <Pause className="h-4 w-4 mr-2" />
                              Stop Warmup
                            </DropdownMenuItem>
                          )}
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

      {warmupSchedules && warmupSchedules.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Flame className="h-5 w-5 text-orange-500" />
              Warmup Schedule
            </CardTitle>
            <CardDescription>
              Automatic email volume progression to build sender reputation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
              {warmupSchedules.filter(s => s.stage > 0).map((schedule) => (
                <div
                  key={schedule.stage}
                  className="p-3 rounded-lg bg-muted/50 text-center"
                >
                  <p className="text-xs text-muted-foreground mb-1">Stage {schedule.stage}</p>
                  <p className="font-semibold text-lg">{schedule.dailyLimit}</p>
                  <p className="text-xs text-muted-foreground">emails/day</p>
                  {schedule.daysInStage > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">{schedule.daysInStage} days</p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={isCreateDialogOpen} onOpenChange={closeDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              {editingAccount ? "Edit SMTP Account" : "Add SMTP Account"}
            </DialogTitle>
            <DialogDescription>
              Configure and verify your SMTP server before saving
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-2 mb-4">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${wizardStep === "config" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
              <span className="w-5 h-5 rounded-full bg-background/20 flex items-center justify-center text-xs">1</span>
              Configure
            </div>
            <div className="h-px flex-1 bg-border" />
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${wizardStep === "verify" ? "bg-primary text-primary-foreground" : wizardStep === "complete" ? "bg-green-500 text-white" : "bg-muted"}`}>
              <span className="w-5 h-5 rounded-full bg-background/20 flex items-center justify-center text-xs">2</span>
              Verify
            </div>
            <div className="h-px flex-1 bg-border" />
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${wizardStep === "complete" ? "bg-green-500 text-white" : "bg-muted"}`}>
              <span className="w-5 h-5 rounded-full bg-background/20 flex items-center justify-center text-xs">3</span>
              Save
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {wizardStep === "config" && (
              <Tabs defaultValue="connection" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="connection">Connection</TabsTrigger>
                  <TabsTrigger value="sender">Sender Info</TabsTrigger>
                  <TabsTrigger value="limits">Rate Limits</TabsTrigger>
                </TabsList>
                <TabsContent value="connection" className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="label">Account Label *</Label>
                    <Input
                      id="label"
                      placeholder="e.g., Primary Sender, Marketing"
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
                      <Label htmlFor="password">Password *</Label>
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
                        <SelectItem value="tls">TLS (Recommended)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </TabsContent>
                <TabsContent value="sender" className="space-y-4 mt-4">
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
                </TabsContent>
                <TabsContent value="limits" className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="dailyLimit" className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        Daily Limit
                      </Label>
                      <Input
                        id="dailyLimit"
                        type="number"
                        value={newAccount.dailyLimit}
                        onChange={(e) => setNewAccount({ ...newAccount, dailyLimit: parseInt(e.target.value) || 500 })}
                        data-testid="input-smtp-daily-limit"
                      />
                      <p className="text-xs text-muted-foreground">Maximum emails per day</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="hourlyLimit" className="flex items-center gap-2">
                        <Zap className="h-4 w-4" />
                        Hourly Limit
                      </Label>
                      <Input
                        id="hourlyLimit"
                        type="number"
                        value={newAccount.hourlyLimit}
                        onChange={(e) => setNewAccount({ ...newAccount, hourlyLimit: parseInt(e.target.value) || 50 })}
                        data-testid="input-smtp-hourly-limit"
                      />
                      <p className="text-xs text-muted-foreground">Maximum emails per hour</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="throttleDelay" className="flex items-center gap-2">
                      <RefreshCw className="h-4 w-4" />
                      Throttle Delay (seconds)
                    </Label>
                    <Input
                      id="throttleDelay"
                      type="number"
                      value={newAccount.throttleDelay}
                      onChange={(e) => setNewAccount({ ...newAccount, throttleDelay: parseInt(e.target.value) || 10 })}
                      data-testid="input-smtp-throttle-delay"
                    />
                    <p className="text-xs text-muted-foreground">Wait time between sending emails</p>
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <Switch
                      id="isActive"
                      checked={newAccount.isActive}
                      onCheckedChange={(checked) => setNewAccount({ ...newAccount, isActive: checked })}
                      data-testid="switch-smtp-active"
                    />
                    <Label htmlFor="isActive">Account is active for sending</Label>
                  </div>
                </TabsContent>
              </Tabs>
            )}

            {wizardStep === "verify" && (
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-muted/30 border">
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    Verification Checks
                  </h4>
                  <div className="space-y-2">
                    <VerificationStep
                      icon={Server}
                      title="SMTP Connection"
                      success={verification.result?.connection.success ?? null}
                      message={verification.result?.connection.message || "Checking server connection..."}
                      isLoading={verification.isVerifying}
                    />
                    <VerificationStep
                      icon={Shield}
                      title="Authentication"
                      success={verification.result?.authentication.success ?? null}
                      message={verification.result?.authentication.message || "Verifying credentials..."}
                      isLoading={verification.isVerifying}
                    />
                    <VerificationStep
                      icon={Globe}
                      title="Domain MX Records"
                      success={verification.result?.domainMx.success ?? null}
                      message={verification.result?.domainMx.message || "Checking domain DNS..."}
                      isLoading={verification.isVerifying}
                    />
                    <VerificationStep
                      icon={Mail}
                      title="SPF Record"
                      success={verification.result?.domainSpf.success ?? null}
                      message={verification.result?.domainSpf.message || "Checking SPF configuration..."}
                      isLoading={verification.isVerifying}
                    />
                    {verification.result?.testEmail && (
                      <VerificationStep
                        icon={Mail}
                        title="Test Email"
                        success={verification.result.testEmail.success}
                        message={verification.result.testEmail.message}
                        isLoading={false}
                      />
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="testEmail">Test Email Address (Optional)</Label>
                  <Input
                    id="testEmail"
                    type="email"
                    placeholder="your@email.com"
                    value={testEmailAddress}
                    onChange={(e) => setTestEmailAddress(e.target.value)}
                    data-testid="input-test-email"
                  />
                  <p className="text-xs text-muted-foreground">
                    Send a test email to verify deliverability
                  </p>
                </div>

                {verification.result && !verification.result.overall && (
                  <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 flex items-start gap-2">
                    <AlertCircle className="h-5 w-5 text-destructive mt-0.5" />
                    <div>
                      <p className="font-medium text-sm text-destructive">Verification Failed</p>
                      <p className="text-xs text-muted-foreground">
                        Please check your SMTP configuration and try again. Connection and MX records are required.
                      </p>
                    </div>
                  </div>
                )}

                {verification.result?.overall && (
                  <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20 flex items-start gap-2">
                    <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                    <div>
                      <p className="font-medium text-sm text-green-600 dark:text-green-400">Verification Passed</p>
                      <p className="text-xs text-muted-foreground">
                        Your SMTP configuration is valid and ready to use.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {wizardStep === "complete" && (
              <div className="text-center py-8">
                <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
                <h3 className="text-xl font-semibold mb-2">Ready to Save</h3>
                <p className="text-muted-foreground mb-6">
                  Your SMTP configuration has been verified and is ready to use.
                </p>
                <div className="p-4 rounded-lg bg-muted/50 text-left max-w-sm mx-auto">
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Host:</span>
                      <span className="font-medium">{newAccount.host}:{newAccount.port}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">From:</span>
                      <span className="font-medium">{newAccount.fromEmail}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Daily Limit:</span>
                      <span className="font-medium">{newAccount.dailyLimit} emails</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="mt-4 pt-4 border-t">
            <Button variant="outline" onClick={closeDialog}>
              Cancel
            </Button>
            {wizardStep === "config" && (
              <Button
                onClick={() => setWizardStep("verify")}
                disabled={!newAccount.host || !newAccount.username || !newAccount.fromEmail}
                data-testid="button-next-step"
              >
                Next: Verify
              </Button>
            )}
            {wizardStep === "verify" && (
              <>
                <Button variant="outline" onClick={() => setWizardStep("config")}>
                  Back
                </Button>
                <Button
                  onClick={handleVerify}
                  disabled={verification.isVerifying}
                  data-testid="button-verify-smtp"
                >
                  {verification.isVerifying ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      {verification.result ? "Re-verify" : "Verify"}
                    </>
                  )}
                </Button>
                {verification.result?.overall && (
                  <Button onClick={() => setWizardStep("complete")} data-testid="button-continue-save">
                    Continue
                  </Button>
                )}
              </>
            )}
            {wizardStep === "complete" && (
              <>
                <Button variant="outline" onClick={() => setWizardStep("verify")}>
                  Back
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
                    : "Save Account"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
