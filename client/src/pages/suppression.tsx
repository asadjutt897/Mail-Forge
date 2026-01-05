import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, UserMinus, ShieldOff, Trash2, Mail, Globe } from "lucide-react";
import type { Unsubscribe, Blacklist } from "@shared/schema";

export default function SuppressionPage() {
  const { toast } = useToast();
  const [isBlacklistDialogOpen, setIsBlacklistDialogOpen] = useState(false);
  const [blacklistForm, setBlacklistForm] = useState({
    type: "email" as "email" | "domain",
    value: "",
    reason: "",
  });

  const { data: unsubscribes = [], isLoading: unsubscribesLoading } = useQuery<Unsubscribe[]>({
    queryKey: ["/api/unsubscribes"],
  });

  const { data: blacklist = [], isLoading: blacklistLoading } = useQuery<Blacklist[]>({
    queryKey: ["/api/blacklist"],
  });

  const addBlacklistMutation = useMutation({
    mutationFn: async (data: typeof blacklistForm) => {
      return apiRequest("/api/blacklist", { method: "POST", body: JSON.stringify(data) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/blacklist"] });
      setIsBlacklistDialogOpen(false);
      setBlacklistForm({ type: "email", value: "", reason: "" });
      toast({ title: "Added to blacklist successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add to blacklist", variant: "destructive" });
    },
  });

  const deleteBlacklistMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/blacklist/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/blacklist"] });
      toast({ title: "Removed from blacklist" });
    },
    onError: () => {
      toast({ title: "Failed to remove from blacklist", variant: "destructive" });
    },
  });

  const isLoading = unsubscribesLoading || blacklistLoading;

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="h-12 bg-muted rounded w-64" />
          <div className="h-64 bg-muted rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold" data-testid="text-page-title">Suppression Management</h1>
        <p className="text-muted-foreground">Manage unsubscribes and blocked emails/domains</p>
      </div>

      <Tabs defaultValue="unsubscribes" className="space-y-4">
        <TabsList>
          <TabsTrigger value="unsubscribes" className="flex items-center gap-2" data-testid="tab-unsubscribes">
            <UserMinus className="h-4 w-4" />
            Unsubscribes ({unsubscribes.length})
          </TabsTrigger>
          <TabsTrigger value="blacklist" className="flex items-center gap-2" data-testid="tab-blacklist">
            <ShieldOff className="h-4 w-4" />
            Blacklist ({blacklist.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="unsubscribes" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Unsubscribed Emails</CardTitle>
              <CardDescription>
                Contacts who have opted out of receiving emails. They will be automatically excluded from campaigns.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {unsubscribes.length === 0 ? (
                <div className="text-center py-8">
                  <UserMinus className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No unsubscribes yet</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {unsubscribes.map((unsub) => (
                    <div
                      key={unsub.id}
                      className="flex items-center justify-between gap-4 p-3 rounded-md border"
                      data-testid={`row-unsubscribe-${unsub.id}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="text-sm font-medium truncate">{unsub.email}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-muted-foreground">
                          {new Date(unsub.unsubscribedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="blacklist" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={isBlacklistDialogOpen} onOpenChange={setIsBlacklistDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-add-blacklist">
                  <Plus className="h-4 w-4 mr-2" />
                  Add to Blacklist
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add to Blacklist</DialogTitle>
                  <DialogDescription>
                    Block an email address or entire domain from receiving emails
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select
                      value={blacklistForm.type}
                      onValueChange={(value: "email" | "domain") => setBlacklistForm(prev => ({ ...prev, type: value }))}
                    >
                      <SelectTrigger data-testid="select-blacklist-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="email">Email Address</SelectItem>
                        <SelectItem value="domain">Domain</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>{blacklistForm.type === "email" ? "Email Address" : "Domain"}</Label>
                    <Input
                      placeholder={blacklistForm.type === "email" ? "blocked@example.com" : "example.com"}
                      value={blacklistForm.value}
                      onChange={(e) => setBlacklistForm(prev => ({ ...prev, value: e.target.value }))}
                      data-testid="input-blacklist-value"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Reason (optional)</Label>
                    <Input
                      placeholder="Why are you blocking this?"
                      value={blacklistForm.reason}
                      onChange={(e) => setBlacklistForm(prev => ({ ...prev, reason: e.target.value }))}
                      data-testid="input-blacklist-reason"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setIsBlacklistDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      onClick={() => addBlacklistMutation.mutate(blacklistForm)}
                      disabled={!blacklistForm.value || addBlacklistMutation.isPending}
                      data-testid="button-save-blacklist"
                    >
                      Add to Blacklist
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Blocked Emails & Domains</CardTitle>
              <CardDescription>
                These addresses and domains will be automatically excluded from all campaigns
              </CardDescription>
            </CardHeader>
            <CardContent>
              {blacklist.length === 0 ? (
                <div className="text-center py-8">
                  <ShieldOff className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No blocked items</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {blacklist.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-4 p-3 rounded-md border"
                      data-testid={`row-blacklist-${entry.id}`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {entry.type === "email" ? (
                          <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                        ) : (
                          <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
                        )}
                        <span className="text-sm font-medium truncate">{entry.value}</span>
                        <Badge variant="secondary" className="shrink-0">{entry.type}</Badge>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {entry.reason && (
                          <span className="text-xs text-muted-foreground hidden md:inline">{entry.reason}</span>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteBlacklistMutation.mutate(entry.id)}
                          disabled={deleteBlacklistMutation.isPending}
                          data-testid={`button-delete-blacklist-${entry.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
