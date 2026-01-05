import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { TableSkeleton } from "@/components/loading-skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { formatDistanceToNow } from "date-fns";
import {
  Search,
  Globe,
  FileText,
  Linkedin,
  Play,
  RefreshCw,
} from "lucide-react";
import type { LeadExtractionJob } from "@shared/schema";

export default function ExtractorPage() {
  const { toast } = useToast();
  const [extractionSource, setExtractionSource] = useState<"url" | "csv" | "linkedin">("url");
  const [urlInput, setUrlInput] = useState("");
  const [csvInput, setCsvInput] = useState("");
  const [linkedinInput, setLinkedinInput] = useState("");

  const { data: jobs, isLoading } = useQuery<LeadExtractionJob[]>({
    queryKey: ["/api/lead-extractor"],
  });

  const extractMutation = useMutation({
    mutationFn: async (data: { sourceType: string; sourceValue: string }) => {
      return apiRequest("POST", "/api/lead-extractor", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-extractor"] });
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setUrlInput("");
      setCsvInput("");
      setLinkedinInput("");
      toast({ title: "Extraction job started" });
    },
    onError: () => {
      toast({ title: "Failed to start extraction", variant: "destructive" });
    },
  });

  const handleStartExtraction = () => {
    let sourceValue = "";
    switch (extractionSource) {
      case "url":
        sourceValue = urlInput;
        break;
      case "csv":
        sourceValue = csvInput;
        break;
      case "linkedin":
        sourceValue = linkedinInput;
        break;
    }

    if (!sourceValue.trim()) {
      toast({ title: "Please provide a source", variant: "destructive" });
      return;
    }

    extractMutation.mutate({
      sourceType: extractionSource,
      sourceValue: sourceValue.trim(),
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold" data-testid="text-page-title">Lead Extractor</h1>
        <p className="text-muted-foreground mt-1">Extract leads from websites, files, or LinkedIn</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Extract Leads</CardTitle>
              <CardDescription>
                Choose a source and start extracting leads
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs value={extractionSource} onValueChange={(v) => setExtractionSource(v as typeof extractionSource)}>
                <TabsList className="mb-4">
                  <TabsTrigger value="url" data-testid="tab-url">
                    <Globe className="h-4 w-4 mr-2" />
                    Website URL
                  </TabsTrigger>
                  <TabsTrigger value="csv" data-testid="tab-csv">
                    <FileText className="h-4 w-4 mr-2" />
                    CSV Data
                  </TabsTrigger>
                  <TabsTrigger value="linkedin" data-testid="tab-linkedin">
                    <Linkedin className="h-4 w-4 mr-2" />
                    LinkedIn
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="url" className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="url-input">Website URL</Label>
                    <Input
                      id="url-input"
                      placeholder="https://example.com/team or https://example.com/contact"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      data-testid="input-url"
                    />
                    <p className="text-xs text-muted-foreground">
                      Enter a website URL to extract email addresses from. Works best with team pages, contact pages, or about pages.
                    </p>
                  </div>
                </TabsContent>

                <TabsContent value="csv" className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="csv-input">CSV Data</Label>
                    <Textarea
                      id="csv-input"
                      placeholder="email,firstName,lastName,company&#10;john@example.com,John,Doe,Acme Corp"
                      rows={8}
                      value={csvInput}
                      onChange={(e) => setCsvInput(e.target.value)}
                      data-testid="input-csv"
                    />
                    <p className="text-xs text-muted-foreground">
                      Paste CSV data with headers. Required column: email. Optional: firstName, lastName, company, title, phone
                    </p>
                  </div>
                </TabsContent>

                <TabsContent value="linkedin" className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="linkedin-input">LinkedIn Search URL or Company Page</Label>
                    <Input
                      id="linkedin-input"
                      placeholder="https://linkedin.com/company/example or search query"
                      value={linkedinInput}
                      onChange={(e) => setLinkedinInput(e.target.value)}
                      data-testid="input-linkedin"
                    />
                    <p className="text-xs text-muted-foreground">
                      Enter a LinkedIn company page URL or search query. Note: LinkedIn extraction requires authentication and may have rate limits.
                    </p>
                  </div>
                </TabsContent>

                <div className="pt-4">
                  <Button
                    onClick={handleStartExtraction}
                    disabled={extractMutation.isPending}
                    className="w-full"
                    data-testid="button-start-extraction"
                  >
                    {extractMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Starting Extraction...
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 mr-2" />
                        Start Extraction
                      </>
                    )}
                  </Button>
                </div>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quick Tips</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <Globe className="h-4 w-4 text-primary" />
                  Website Extraction
                </h4>
                <p className="text-xs text-muted-foreground mt-1">
                  Use team or contact pages for best results. The extractor looks for email patterns in the page content.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  CSV Import
                </h4>
                <p className="text-xs text-muted-foreground mt-1">
                  Ensure your CSV has headers. The email column is required; other columns are optional but recommended.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <Linkedin className="h-4 w-4 text-primary" />
                  LinkedIn
                </h4>
                <p className="text-xs text-muted-foreground mt-1">
                  LinkedIn extraction may require additional authentication. Results depend on profile visibility settings.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Extraction History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <TableSkeleton rows={5} />
          ) : !jobs?.length ? (
            <EmptyState
              icon={Search}
              title="No extraction jobs"
              description="Start your first extraction job to find new leads."
              testId="empty-extractions"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Source Type</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Leads Found</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Completed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job) => (
                  <TableRow key={job.id} data-testid={`row-extraction-${job.id}`}>
                    <TableCell className="capitalize">{job.sourceType}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{job.sourceValue}</TableCell>
                    <TableCell>
                      <StatusBadge status={job.status} />
                    </TableCell>
                    <TableCell>{job.totalFound || 0}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {job.completedAt
                        ? formatDistanceToNow(new Date(job.completedAt), { addSuffix: true })
                        : "-"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
