import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, GitBranch, Play, Pause, Trash2, Clock, Mail, Users } from "lucide-react";
import type { EmailSequence } from "@shared/schema";

interface SequenceStep {
  subject: string;
  body: string;
  delayDays: number;
  delayHours: number;
  delayMinutes: number;
  sendAtTime: string; // Optional: specific time of day to send (e.g., "09:00")
  useSpecificTime: boolean; // Whether to use specific time vs delay
}

export default function SequencesPage() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    stopOnReply: true,
    stopOnClick: false,
  });
  const [steps, setSteps] = useState<SequenceStep[]>([
    { subject: "", body: "", delayDays: 0, delayHours: 0, delayMinutes: 0, sendAtTime: "09:00", useSpecificTime: false },
  ]);

  const { data: sequences = [], isLoading } = useQuery<EmailSequence[]>({
    queryKey: ["/api/sequences"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; stopOnReply: boolean; stopOnClick: boolean; steps: SequenceStep[] }) => {
      // Map frontend field names to backend schema field names
      const mappedSteps = data.steps.map(step => ({
        subject: step.subject,
        htmlContent: step.body, // Map 'body' to 'htmlContent'
        delayDays: step.delayDays,
        delayHours: step.delayHours,
        delayMinutes: step.delayMinutes,
        sendAtTime: step.sendAtTime,
        useSpecificTime: step.useSpecificTime,
      }));
      return apiRequest("/api/sequences", { method: "POST", body: JSON.stringify({ ...data, steps: mappedSteps }) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sequences"] });
      setIsDialogOpen(false);
      resetForm();
      toast({ title: "Sequence created successfully" });
    },
    onError: (error: Error) => {
      console.error("Sequence creation error:", error);
      toast({ title: "Failed to create sequence", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/sequences/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sequences"] });
      toast({ title: "Sequence deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete sequence", variant: "destructive" });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return apiRequest(`/api/sequences/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sequences"] });
      toast({ title: "Sequence status updated" });
    },
    onError: () => {
      toast({ title: "Failed to update sequence", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({ name: "", description: "", stopOnReply: true, stopOnClick: false });
    setSteps([{ subject: "", body: "", delayDays: 0, delayHours: 0, delayMinutes: 0, sendAtTime: "09:00", useSpecificTime: false }]);
  };

  const addStep = () => {
    setSteps(prev => [...prev, { subject: "", body: "", delayDays: 1, delayHours: 0, delayMinutes: 0, sendAtTime: "09:00", useSpecificTime: false }]);
  };

  const removeStep = (index: number) => {
    if (steps.length > 1) {
      setSteps(prev => prev.filter((_, i) => i !== index));
    }
  };

  const updateStep = (index: number, field: keyof SequenceStep, value: string | number | boolean) => {
    setSteps(prev => prev.map((step, i) => 
      i === index ? { ...step, [field]: value } : step
    ));
  };

  const handleSubmit = () => {
    createMutation.mutate({ ...formData, steps });
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map(i => (
              <div key={i} className="h-48 bg-muted rounded" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Email Sequences</h1>
          <p className="text-muted-foreground">Create automated drip campaigns with timed follow-ups</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-sequence">
              <Plus className="h-4 w-4 mr-2" />
              New Sequence
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Sequence</DialogTitle>
              <DialogDescription>
                Build an automated email sequence with multiple steps
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-6 pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Sequence Name</Label>
                  <Input
                    placeholder="e.g., Sales Follow-up Sequence"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    data-testid="input-sequence-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Description (optional)</Label>
                  <Input
                    placeholder="Brief description..."
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    data-testid="input-sequence-description"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 flex-wrap">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={formData.stopOnReply}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, stopOnReply: checked }))}
                    data-testid="switch-stop-on-reply"
                  />
                  <Label className="cursor-pointer">Stop on reply</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={formData.stopOnClick}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, stopOnClick: checked }))}
                    data-testid="switch-stop-on-click"
                  />
                  <Label className="cursor-pointer">Stop on click</Label>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <Label className="text-base font-medium">Sequence Steps</Label>
                  <Button variant="outline" size="sm" onClick={addStep} data-testid="button-add-step">
                    <Plus className="h-3 w-3 mr-1" />
                    Add Step
                  </Button>
                </div>

                {steps.map((step, index) => (
                  <Card key={index} data-testid={`card-step-${index}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm">Step {index + 1}</CardTitle>
                        {steps.length > 1 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeStep(index)}
                            data-testid={`button-remove-step-${index}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {index > 0 && (
                        <div className="space-y-3 border-t pt-3">
                          <div className="flex items-center gap-4 flex-wrap">
                            <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                            <span className="text-sm font-medium">Wait</span>
                            <Input
                              type="number"
                              min="0"
                              value={step.delayDays}
                              onChange={(e) => updateStep(index, "delayDays", parseInt(e.target.value) || 0)}
                              className="w-16"
                              data-testid={`input-step-${index}-delay-days`}
                            />
                            <span className="text-sm text-muted-foreground">days</span>
                            <Input
                              type="number"
                              min="0"
                              max="23"
                              value={step.delayHours}
                              onChange={(e) => updateStep(index, "delayHours", parseInt(e.target.value) || 0)}
                              className="w-16"
                              data-testid={`input-step-${index}-delay-hours`}
                            />
                            <span className="text-sm text-muted-foreground">hours</span>
                            <Input
                              type="number"
                              min="0"
                              max="59"
                              value={step.delayMinutes}
                              onChange={(e) => updateStep(index, "delayMinutes", parseInt(e.target.value) || 0)}
                              className="w-16"
                              data-testid={`input-step-${index}-delay-minutes`}
                            />
                            <span className="text-sm text-muted-foreground">minutes after previous step</span>
                          </div>
                          <div className="flex items-center gap-4 flex-wrap">
                            <div className="flex items-center gap-2">
                              <Switch
                                checked={step.useSpecificTime}
                                onCheckedChange={(checked) => updateStep(index, "useSpecificTime", checked)}
                                data-testid={`switch-step-${index}-specific-time`}
                              />
                              <Label className="text-sm cursor-pointer">Send at specific time</Label>
                            </div>
                            {step.useSpecificTime && (
                              <div className="flex items-center gap-2">
                                <Input
                                  type="time"
                                  value={step.sendAtTime}
                                  onChange={(e) => updateStep(index, "sendAtTime", e.target.value)}
                                  className="w-32"
                                  data-testid={`input-step-${index}-send-time`}
                                />
                                <span className="text-sm text-muted-foreground">(local time)</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      <div className="space-y-2">
                        <Label>Subject</Label>
                        <Input
                          placeholder="Email subject..."
                          value={step.subject}
                          onChange={(e) => updateStep(index, "subject", e.target.value)}
                          data-testid={`input-step-${index}-subject`}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Body</Label>
                        <Textarea
                          placeholder="Email content with {{firstName}}, {{company}}, etc..."
                          value={step.body}
                          onChange={(e) => updateStep(index, "body", e.target.value)}
                          className="min-h-[100px]"
                          data-testid={`input-step-${index}-body`}
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  onClick={handleSubmit}
                  disabled={!formData.name || steps.some(s => !s.subject || !s.body) || createMutation.isPending}
                  data-testid="button-create-sequence"
                >
                  Create Sequence
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {sequences.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <GitBranch className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No sequences yet</h3>
            <p className="text-muted-foreground text-center mb-4">
              Create your first email sequence for automated follow-ups
            </p>
            <Button onClick={() => setIsDialogOpen(true)} data-testid="button-create-first-sequence">
              <Plus className="h-4 w-4 mr-2" />
              Create Sequence
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sequences.map((sequence) => (
            <Card key={sequence.id} data-testid={`card-sequence-${sequence.id}`}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-lg">{sequence.name}</CardTitle>
                    {sequence.description && (
                      <CardDescription>{sequence.description}</CardDescription>
                    )}
                  </div>
                  <Badge variant={sequence.status === "active" ? "default" : "secondary"}>
                    {sequence.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4 flex-wrap">
                  <div className="flex items-center gap-1">
                    <Mail className="h-4 w-4" />
                    <span>{sequence.totalSteps || 0} steps</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Users className="h-4 w-4" />
                    <span>{sequence.enrolledCount || 0} enrolled</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleStatusMutation.mutate({
                      id: sequence.id,
                      status: sequence.status === "active" ? "paused" : "active"
                    })}
                    data-testid={`button-toggle-sequence-${sequence.id}`}
                  >
                    {sequence.status === "active" ? (
                      <>
                        <Pause className="h-3 w-3 mr-1" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 mr-1" />
                        Activate
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteMutation.mutate(sequence.id)}
                    disabled={deleteMutation.isPending}
                    data-testid={`button-delete-sequence-${sequence.id}`}
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
