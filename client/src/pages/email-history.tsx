import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Mail,
  Send,
  CheckCircle,
  XCircle,
  Search,
  RefreshCw,
} from "lucide-react";
import { useState, useMemo } from "react";
import type { EmailLog } from "@shared/schema";
import { format } from "date-fns";
import { queryClient } from "@/lib/queryClient";

export default function EmailHistoryPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const { data: logs, isLoading, isRefetching } = useQuery<EmailLog[]>({
    queryKey: ["/api/email-logs"],
    refetchInterval: 30000,
  });

  const filteredLogs = useMemo(() => {
    if (!logs) return [];
    
    return logs.filter((log) => {
      const matchesSearch =
        searchTerm === "" ||
        log.leadEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.leadName?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (log.campaignName?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (log.subject?.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesStatus =
        statusFilter === "all" || log.status === statusFilter;

      const matchesType =
        typeFilter === "all" || log.emailType === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [logs, searchTerm, statusFilter, typeFilter]);

  const stats = useMemo(() => {
    if (!logs) return { total: 0, sent: 0, failed: 0 };
    return {
      total: logs.length,
      sent: logs.filter((l) => l.status === "sent").length,
      failed: logs.filter((l) => l.status === "failed").length,
    };
  }, [logs]);

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/email-logs"] });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">
            Email History
          </h1>
          <p className="text-muted-foreground mt-1">
            Complete log of all sent emails
          </p>
        </div>
        <Button
          variant="outline"
          onClick={handleRefresh}
          disabled={isRefetching}
          data-testid="button-refresh"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${isRefetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-muted rounded-md">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Emails</p>
              <p className="text-2xl font-semibold" data-testid="stat-total">{stats.total}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-md">
              <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Sent</p>
              <p className="text-2xl font-semibold text-green-600 dark:text-green-400" data-testid="stat-sent">{stats.sent}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-md">
              <XCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Failed</p>
              <p className="text-2xl font-semibold text-red-600 dark:text-red-400" data-testid="stat-failed">{stats.failed}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Email Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by email, name, campaign, or subject..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
                data-testid="input-search"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]" data-testid="select-status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[150px]" data-testid="select-type">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="campaign">Campaign</SelectItem>
                <SelectItem value="sequence">Sequence</SelectItem>
                <SelectItem value="warmup">Warmup</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Send className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No email logs found</p>
              <p className="text-sm mt-1">
                Emails will appear here once campaigns are sent
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Campaign/Sequence</TableHead>
                    <TableHead>SMTP Account</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Sent At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.map((log) => (
                    <TableRow key={log.id} data-testid={`row-email-${log.id}`}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{log.leadEmail}</p>
                          {log.leadName && (
                            <p className="text-sm text-muted-foreground">{log.leadName}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {log.subject || "-"}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{log.campaignName || "-"}</p>
                          {log.sequenceStep && (
                            <p className="text-sm text-muted-foreground">Step {log.sequenceStep}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{log.smtpAccountLabel || "-"}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            log.emailType === "sequence"
                              ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                              : log.emailType === "warmup"
                              ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300 border-orange-200 dark:border-orange-800"
                              : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                          }
                        >
                          {log.emailType || "campaign"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={log.status === "sent" ? "default" : "destructive"}
                          className={log.status === "sent" ? "bg-green-600" : ""}
                        >
                          {log.status}
                        </Badge>
                        {log.errorMessage && (
                          <p className="text-xs text-red-500 mt-1 max-w-[150px] truncate" title={log.errorMessage}>
                            {log.errorMessage}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                        {log.sentAt ? format(new Date(log.sentAt), "MMM d, yyyy h:mm a") : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
