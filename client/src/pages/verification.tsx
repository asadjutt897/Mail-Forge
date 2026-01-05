import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { TableSkeleton } from "@/components/loading-skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";
import {
  Plus,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import type { VerificationJob, Lead, VerificationResult } from "@shared/schema";

export default function VerificationPage() {
  const { toast } = useToast();
  const [isNewJobDialogOpen, setIsNewJobDialogOpen] = useState(false);
  const [selectedLeads, setSelectedLeads] = useState<string[]>([]);
  const [selectedJob, setSelectedJob] = useState<string | null>(null);

  const { data: jobs, isLoading: jobsLoading } = useQuery<VerificationJob[]>({
    queryKey: ["/api/verifications"],
  });

  const { data: leads } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const { data: results, isLoading: resultsLoading } = useQuery<VerificationResult[]>({
    queryKey: ["/api/verifications", selectedJob, "results"],
    enabled: !!selectedJob,
  });

  const createJobMutation = useMutation({
    mutationFn: async (leadIds: string[]) => {
      return apiRequest("POST", "/api/verifications", { leadIds });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/verifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setIsNewJobDialogOpen(false);
      setSelectedLeads([]);
      toast({ title: "Verification job started" });
    },
    onError: () => {
      toast({ title: "Failed to start verification", variant: "destructive" });
    },
  });

  const pendingLeads = leads?.filter((l) => l.verificationStatus === "pending") || [];

  const toggleLeadSelection = (leadId: string) => {
    setSelectedLeads((prev) =>
      prev.includes(leadId)
        ? prev.filter((id) => id !== leadId)
        : [...prev, leadId]
    );
  };

  const handleStartVerification = () => {
    if (selectedLeads.length === 0) {
      toast({ title: "Please select at least one lead", variant: "destructive" });
      return;
    }
    createJobMutation.mutate(selectedLeads);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Email Verification</h1>
          <p className="text-muted-foreground mt-1">Verify email addresses to improve deliverability</p>
        </div>
        <Button onClick={() => setIsNewJobDialogOpen(true)} data-testid="button-new-verification">
          <Plus className="h-4 w-4 mr-2" />
          New Verification Job
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Verification Jobs</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {jobsLoading ? (
                <TableSkeleton rows={5} />
              ) : !jobs?.length ? (
                <EmptyState
                  icon={CheckCircle}
                  title="No verification jobs"
                  description="Start a new verification job to check if email addresses are valid."
                  actionLabel="Start Verification"
                  onAction={() => setIsNewJobDialogOpen(true)}
                  testId="empty-verifications"
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Status</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Valid</TableHead>
                      <TableHead>Invalid</TableHead>
                      <TableHead>Risky</TableHead>
                      <TableHead>Progress</TableHead>
                      <TableHead>Created</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {jobs.map((job) => {
                      const progress = job.total
                        ? Math.round(((job.valid + job.invalid + job.risky) / job.total) * 100)
                        : 0;
                      return (
                        <TableRow
                          key={job.id}
                          className="cursor-pointer hover-elevate"
                          onClick={() => setSelectedJob(job.id)}
                          data-testid={`row-job-${job.id}`}
                        >
                          <TableCell>
                            <StatusBadge status={job.status} />
                          </TableCell>
                          <TableCell>{job.total}</TableCell>
                          <TableCell className="text-green-600 dark:text-green-400">{job.valid}</TableCell>
                          <TableCell className="text-red-600 dark:text-red-400">{job.invalid}</TableCell>
                          <TableCell className="text-yellow-600 dark:text-yellow-400">{job.risky}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Progress value={progress} className="w-20" />
                              <span className="text-xs text-muted-foreground">{progress}%</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Job Results</CardTitle>
            </CardHeader>
            <CardContent>
              {!selectedJob ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Select a job to view results
                </p>
              ) : resultsLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-10 bg-muted rounded animate-pulse" />
                  ))}
                </div>
              ) : !results?.length ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No results yet
                </p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-auto">
                  {results.map((result) => (
                    <div
                      key={result.id}
                      className="flex items-center justify-between p-2 border rounded-md"
                      data-testid={`result-${result.id}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {result.status === "valid" ? (
                          <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                        ) : result.status === "invalid" ? (
                          <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-yellow-500 shrink-0" />
                        )}
                        <span className="text-sm truncate">{result.email}</span>
                      </div>
                      <StatusBadge status={result.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={isNewJobDialogOpen} onOpenChange={setIsNewJobDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Start Email Verification</DialogTitle>
            <DialogDescription>
              Select leads to verify. Only leads with pending verification status are shown.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-96 overflow-auto">
            {pendingLeads.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No leads pending verification. All leads have been verified.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox
                        checked={selectedLeads.length === pendingLeads.length && pendingLeads.length > 0}
                        onCheckedChange={() => {
                          if (selectedLeads.length === pendingLeads.length) {
                            setSelectedLeads([]);
                          } else {
                            setSelectedLeads(pendingLeads.map((l) => l.id));
                          }
                        }}
                      />
                    </TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Company</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingLeads.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell>
                        <Checkbox
                          checked={selectedLeads.includes(lead.id)}
                          onCheckedChange={() => toggleLeadSelection(lead.id)}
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
            <Button variant="outline" onClick={() => setIsNewJobDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleStartVerification}
              disabled={selectedLeads.length === 0 || createJobMutation.isPending}
              data-testid="button-start-verification"
            >
              {createJobMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Starting...
                </>
              ) : (
                `Verify ${selectedLeads.length} Email${selectedLeads.length !== 1 ? "s" : ""}`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
