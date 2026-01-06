import { useState, useEffect } from "react";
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
import { Plus, GitBranch, Trash2, Clock, Mail, Users, Pencil, Eye } from "lucide-react";
import type { EmailSequence, SequenceStep as DBSequenceStep } from "@shared/schema";

interface SequenceStep {
  subject: string;
  body: string;
  delayDays: number;
  delayHours: number;
  delayMinutes: number;
  sendAtTime: string; // Optional: specific time of day to send (e.g., "09:00")
  useSpecificTime: boolean; // Whether to use specific time vs delay
}

interface SequenceWithSteps extends EmailSequence {
  steps?: DBSequenceStep[];
  totalSteps?: number;
  enrolledCount?: number;
  stopOnReply?: boolean;
  stopOnClick?: boolean;
}

export default function SequencesPage() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isViewMode, setIsViewMode] = useState(false);
  const [editingSequence, setEditingSequence] = useState<SequenceWithSteps | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    stopOnReply: true,
    stopOnClick: false,
  });
  const [steps, setSteps] = useState<SequenceStep[]>([
    { subject: "", body: "", delayDays: 0, delayHours: 0, delayMinutes: 0, sendAtTime: "09:00", useSpecificTime: false },
  ]);

  const { data: sequences = [], isLoading } = useQuery<SequenceWithSteps[]>({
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
      return apiRequest("POST", "/api/sequences", { ...data, steps: mappedSteps });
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
      return apiRequest("DELETE", `/api/sequences/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sequences"] });
      toast({ title: "Sequence deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete sequence", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name: string; description: string; stopOnReply: boolean; stopOnClick: boolean; steps: SequenceStep[] } }) => {
      // First update the sequence metadata
      await apiRequest("PATCH", `/api/sequences/${id}`, {
        name: data.name,
        description: data.description,
        stopOnReply: data.stopOnReply,
        stopOnClick: data.stopOnClick,
      });
      
      // Delete all existing steps and recreate them
      if (editingSequence?.steps) {
        for (const step of editingSequence.steps) {
          await apiRequest("DELETE", `/api/sequences/${id}/steps/${step.id}`);
        }
      }
      
      // Create new steps
      for (let i = 0; i < data.steps.length; i++) {
        const step = data.steps[i];
        await apiRequest("POST", `/api/sequences/${id}/steps`, {
          subject: step.subject,
          htmlContent: step.body,
          delayDays: step.delayDays,
          delayHours: step.delayHours,
          delayMinutes: step.delayMinutes,
          sendAtTime: step.sendAtTime,
          useSpecificTime: step.useSpecificTime,
          stepOrder: i + 1,
        });
      }
      
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sequences"] });
      setIsDialogOpen(false);
      setEditingSequence(null);
      setIsViewMode(false);
      resetForm();
      toast({ title: "Sequence updated successfully" });
    },
    onError: (error: Error) => {
      console.error("Sequence update error:", error);
      toast({ title: "Failed to update sequence", description: error.message, variant: "destructive" });
    },
  });

  // Load sequence details for editing
  const loadSequenceForEdit = async (sequence: SequenceWithSteps, viewOnly: boolean = false) => {
    try {
      const response = await fetch(`/api/sequences/${sequence.id}`);
      const data: SequenceWithSteps = await response.json();
      
      setEditingSequence(data);
      setIsViewMode(viewOnly);
      setFormData({
        name: data.name,
        description: data.description || "",
        stopOnReply: data.stopOnReply ?? true,
        stopOnClick: data.stopOnClick ?? false,
      });
      
      if (data.steps && data.steps.length > 0) {
        setSteps(data.steps.map((step: DBSequenceStep) => ({
          subject: step.subject || "",
          body: step.htmlContent || "",
          delayDays: step.delayDays || 0,
          delayHours: step.delayHours || 0,
          delayMinutes: step.delayMinutes || 0,
          sendAtTime: step.sendAtTime || "09:00",
          useSpecificTime: step.useSpecificTime ?? false,
        })));
      } else {
        setSteps([{ subject: "", body: "", delayDays: 0, delayHours: 0, delayMinutes: 0, sendAtTime: "09:00", useSpecificTime: false }]);
      }
      
      setIsDialogOpen(true);
    } catch (error) {
      toast({ title: "Failed to load sequence details", variant: "destructive" });
    }
  };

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
    if (editingSequence) {
      updateMutation.mutate({ id: editingSequence.id, data: { ...formData, steps } });
    } else {
      createMutation.mutate({ ...formData, steps });
    }
  };

  const handleDialogClose = (open: boolean) => {
    setIsDialogOpen(open);
    if (!open) {
      resetForm();
      setEditingSequence(null);
      setIsViewMode(false);
    }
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
        <Dialog open={isDialogOpen} onOpenChange={handleDialogClose}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-sequence">
              <Plus className="h-4 w-4 mr-2" />
              New Sequence
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {isViewMode ? "View Sequence" : editingSequence ? "Edit Sequence" : "Create Sequence"}
              </DialogTitle>
              <DialogDescription>
                {isViewMode 
                  ? "View the details of this email sequence" 
                  : editingSequence 
                    ? "Modify your email sequence configuration"
                    : "Build an automated email sequence with multiple steps"}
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
                    disabled={isViewMode}
                    data-testid="input-sequence-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Description (optional)</Label>
                  <Input
                    placeholder="Brief description..."
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    disabled={isViewMode}
                    data-testid="input-sequence-description"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 flex-wrap">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={formData.stopOnReply}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, stopOnReply: checked }))}
                    disabled={isViewMode}
                    data-testid="switch-stop-on-reply"
                  />
                  <Label className="cursor-pointer">Stop on reply</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={formData.stopOnClick}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, stopOnClick: checked }))}
                    disabled={isViewMode}
                    data-testid="switch-stop-on-click"
                  />
                  <Label className="cursor-pointer">Stop on click</Label>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <Label className="text-base font-medium">Sequence Steps</Label>
                  {!isViewMode && (
                    <Button variant="outline" size="sm" onClick={addStep} data-testid="button-add-step">
                      <Plus className="h-3 w-3 mr-1" />
                      Add Step
                    </Button>
                  )}
                </div>

                {steps.map((step, index) => (
                  <Card key={index} data-testid={`card-step-${index}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm">Step {index + 1}</CardTitle>
                        {steps.length > 1 && !isViewMode && (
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
                              disabled={isViewMode}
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
                              disabled={isViewMode}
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
                              disabled={isViewMode}
                              data-testid={`input-step-${index}-delay-minutes`}
                            />
                            <span className="text-sm text-muted-foreground">minutes after previous step</span>
                          </div>
                          <div className="flex items-center gap-4 flex-wrap">
                            <div className="flex items-center gap-2">
                              <Switch
                                checked={step.useSpecificTime}
                                onCheckedChange={(checked) => updateStep(index, "useSpecificTime", checked)}
                                disabled={isViewMode}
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
                                  disabled={isViewMode}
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
                          disabled={isViewMode}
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
                          disabled={isViewMode}
                          data-testid={`input-step-${index}-body`}
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => handleDialogClose(false)}>
                  {isViewMode ? "Close" : "Cancel"}
                </Button>
                {!isViewMode && (
                  <Button 
                    onClick={handleSubmit}
                    disabled={!formData.name || steps.some(s => !s.subject || !s.body) || createMutation.isPending || updateMutation.isPending}
                    data-testid="button-save-sequence"
                  >
                    {editingSequence ? "Save Changes" : "Create Sequence"}
                  </Button>
                )}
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
                  <Badge variant="default">Active</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4 flex-wrap">
                  <div className="flex items-center gap-1">
                    <Mail className="h-4 w-4" />
                    <span>{(sequence as any).totalSteps || 0} steps</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Users className="h-4 w-4" />
                    <span>{(sequence as any).enrolledCount || 0} enrolled</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => loadSequenceForEdit(sequence, true)}
                    data-testid={`button-view-sequence-${sequence.id}`}
                  >
                    <Eye className="h-3 w-3 mr-1" />
                    View
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => loadSequenceForEdit(sequence, false)}
                    data-testid={`button-edit-sequence-${sequence.id}`}
                  >
                    <Pencil className="h-3 w-3 mr-1" />
                    Edit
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
