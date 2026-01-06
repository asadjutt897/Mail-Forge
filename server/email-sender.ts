import nodemailer from "nodemailer";
import { storage } from "./storage";
import type { SmtpAccount, Campaign, Lead, CampaignRecipient } from "@shared/schema";
import { getWarmupLimit, WARMUP_SCHEDULES } from "./smtp-verification";

interface SendResult {
  success: boolean;
  recipientId: string;
  smtpAccountId: string;
  error?: string;
}

class SmtpRotator {
  private currentIndex = 0;
  private initialized = false;

  // Initialize rotation state from database on first use
  private async initialize(campaignId: string | null = null): Promise<void> {
    if (this.initialized) return;
    const state = await storage.getRotationState(campaignId);
    if (state) {
      this.currentIndex = state.currentSmtpIndex || 0;
    }
    this.initialized = true;
  }

  async getNextAccount(allowedAccountIds?: string[] | null, campaignId?: string | null): Promise<SmtpAccount | null> {
    await this.initialize(campaignId || null);
    
    let accounts = await storage.getActiveSmtpAccountsForRotation();
    
    if (allowedAccountIds && allowedAccountIds.length > 0) {
      accounts = accounts.filter(a => allowedAccountIds.includes(a.id));
    }

    if (accounts.length === 0) return null;

    const account = accounts[this.currentIndex % accounts.length];
    this.currentIndex++;

    // Persist rotation state to database
    await storage.updateRotationState(campaignId || null, this.currentIndex);

    if (!(await this.canSendWithAccount(account))) {
      for (let i = 0; i < accounts.length; i++) {
        const nextAccount = accounts[(this.currentIndex + i) % accounts.length];
        if (await this.canSendWithAccount(nextAccount)) {
          this.currentIndex = (this.currentIndex + i) % accounts.length;
          await storage.updateRotationState(campaignId || null, this.currentIndex);
          return nextAccount;
        }
      }
      return null;
    }

    return account;
  }

  // Now uses persisted quota tracking instead of in-memory counts
  private async canSendWithAccount(account: SmtpAccount): Promise<boolean> {
    // Get persisted daily count from database
    const currentCount = await storage.getDailyEmailCount(account.id);
    const hourlyCount = await storage.getHourlyEmailCount(account.id);

    const dailyLimit = account.warmupEnabled
      ? getWarmupLimit(account.warmupStage || 0)
      : (account.dailyLimit || 500);
    
    const hourlyLimit = account.hourlyLimit || 50;

    return currentCount < dailyLimit && hourlyCount < hourlyLimit;
  }

  async updateAccountSendCount(accountId: string): Promise<void> {
    const account = await storage.getSmtpAccount(accountId);
    if (!account) return;

    // Increment persisted quota (handles daily/hourly resets automatically)
    await storage.incrementSmtpQuota(accountId);

    // Also update legacy fields for backward compatibility
    const today = new Date().toISOString().split("T")[0];
    const dailyCount = await storage.getDailyEmailCount(accountId);
    await storage.updateSmtpAccount(accountId, {
      currentDayCount: dailyCount,
      lastSendDate: today,
    });

    if (account.warmupEnabled) {
      await this.checkWarmupProgress(account);
    }
  }

  // Updated to use actual sending days instead of calendar days
  private async checkWarmupProgress(account: SmtpAccount): Promise<void> {
    const currentStage = account.warmupStage || 0;
    const schedule = WARMUP_SCHEDULES.find((s) => s.stage === currentStage);
    if (!schedule || schedule.daysInStage < 0) return;

    // Track this sending day
    await storage.recordWarmupDay(account.id, currentStage, 1);

    // Check actual sending days completed (not calendar days)
    const actualDaysCompleted = await storage.getActualWarmupDaysCompleted(account.id, currentStage);

    if (actualDaysCompleted >= schedule.daysInStage && currentStage < 6) {
      await storage.updateSmtpAccount(account.id, {
        warmupStage: currentStage + 1,
      });
    }
  }
}

const rotator = new SmtpRotator();

async function createTransporter(account: SmtpAccount) {
  return nodemailer.createTransport({
    host: account.host,
    port: account.port,
    secure: account.encryption === "ssl",
    auth: {
      user: account.username,
      pass: account.password,
    },
    tls: account.encryption === "tls" ? { rejectUnauthorized: false } : undefined,
    pool: true,
    maxConnections: 5,
    rateDelta: 1000,
    rateLimit: 10,
  });
}

// Get the base URL for tracking - use REPLIT_DEV_DOMAIN or fallback
function getBaseUrl(): string {
  if (process.env.REPLIT_DEV_DOMAIN) {
    return `https://${process.env.REPLIT_DEV_DOMAIN}`;
  }
  if (process.env.REPL_SLUG && process.env.REPL_OWNER) {
    return `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`;
  }
  return process.env.BASE_URL || "http://localhost:5000";
}

// Wrap links in HTML content with click tracking
function wrapLinksWithTracking(html: string, campaignId: string, recipientId: string, baseUrl: string): string {
  // Match href="..." patterns
  return html.replace(/href="(https?:\/\/[^"]+)"/gi, (match, url) => {
    const trackingUrl = `${baseUrl}/api/tracking/click/${campaignId}/${recipientId}?url=${encodeURIComponent(url)}`;
    return `href="${trackingUrl}"`;
  });
}

export async function sendSingleEmail(
  campaign: Campaign,
  recipient: CampaignRecipient,
  lead: Lead,
  smtpAccount: SmtpAccount,
  emailType: string = "campaign",
  sequenceStep?: number
): Promise<SendResult> {
  try {
    const transporter = await createTransporter(smtpAccount);
    const baseUrl = getBaseUrl();

    // Use absolute URL for tracking pixel
    const trackingPixel = `<img src="${baseUrl}/api/tracking/pixel/${campaign.id}/${recipient.id}" width="1" height="1" alt="" style="display:none" />`;
    let htmlContent = campaign.htmlContent || "";
    
    // Wrap links with click tracking
    htmlContent = wrapLinksWithTracking(htmlContent, campaign.id, recipient.id, baseUrl);
    
    // Add tracking pixel
    if (htmlContent && !htmlContent.includes("/api/tracking/pixel/")) {
      htmlContent = htmlContent.replace("</body>", `${trackingPixel}</body>`);
      if (!htmlContent.includes("</body>")) {
        htmlContent += trackingPixel;
      }
    }

    await transporter.sendMail({
      from: `"${smtpAccount.fromName}" <${smtpAccount.fromEmail}>`,
      to: lead.email,
      subject: campaign.subject || "",
      html: htmlContent || undefined,
      text: campaign.textContent || undefined,
      replyTo: smtpAccount.replyTo || undefined,
    });

    await rotator.updateAccountSendCount(smtpAccount.id);

    // Log the email send
    await storage.createEmailLog({
      campaignId: campaign.id,
      campaignName: campaign.name,
      recipientId: recipient.id,
      leadId: lead.id,
      leadEmail: lead.email,
      leadName: lead.firstName ? `${lead.firstName} ${lead.lastName || ""}`.trim() : null,
      smtpAccountId: smtpAccount.id,
      smtpAccountLabel: smtpAccount.label,
      subject: campaign.subject || "",
      status: "sent",
      emailType,
      sequenceStep,
      sentAt: new Date().toISOString(),
    });

    return {
      success: true,
      recipientId: recipient.id,
      smtpAccountId: smtpAccount.id,
    };
  } catch (error: any) {
    // Log failed email attempt
    await storage.createEmailLog({
      campaignId: campaign.id,
      campaignName: campaign.name,
      recipientId: recipient.id,
      leadId: lead.id,
      leadEmail: lead.email,
      leadName: lead.firstName ? `${lead.firstName} ${lead.lastName || ""}`.trim() : null,
      smtpAccountId: smtpAccount.id,
      smtpAccountLabel: smtpAccount.label,
      subject: campaign.subject || "",
      status: "failed",
      errorMessage: error.message || "Send failed",
      emailType,
      sequenceStep,
      sentAt: new Date().toISOString(),
    });

    return {
      success: false,
      recipientId: recipient.id,
      smtpAccountId: smtpAccount.id,
      error: error.message || "Send failed",
    };
  }
}

export async function processCampaignQueue(campaignId: string): Promise<{
  sent: number;
  failed: number;
  remaining: number;
  pausedReason?: string;
}> {
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) throw new Error("Campaign not found");

  const allowedSmtpIds = campaign.smtpAccountIds || null;

  // For sequence campaigns, get the sequence steps
  let sequenceSteps: any[] = [];
  if (campaign.campaignType === "sequence" && campaign.sequenceId) {
    sequenceSteps = await storage.getSequenceSteps(campaign.sequenceId);
    sequenceSteps.sort((a, b) => a.stepOrder - b.stepOrder);
  }

  const recipients = await storage.getCampaignRecipients(campaignId);
  const pendingRecipients = recipients.filter((r) => r.status === "pending" || r.status === "queued");

  let sent = 0;
  let failed = 0;
  let pausedDueToWarmup = false;

  for (const recipient of pendingRecipients) {
    const smtpAccount = await rotator.getNextAccount(allowedSmtpIds);
    if (!smtpAccount) {
      // Check if it's due to warmup limits
      pausedDueToWarmup = await checkIfWarmupLimitReached(allowedSmtpIds);
      break;
    }

    const lead = await storage.getLead(recipient.leadId);
    if (!lead) {
      await storage.updateCampaignRecipient(recipient.id, {
        status: "failed",
        bounceReason: "Lead not found",
      });
      failed++;
      continue;
    }

    // For sequence campaigns, use the first step's content
    let emailCampaign = campaign;
    if (campaign.campaignType === "sequence" && sequenceSteps.length > 0) {
      const firstStep = sequenceSteps[0];
      emailCampaign = {
        ...campaign,
        subject: firstStep.subject,
        htmlContent: firstStep.htmlContent,
        textContent: firstStep.textContent,
      };
    }

    const emailType = campaign.campaignType === "sequence" ? "sequence" : "campaign";
    const sequenceStep = campaign.campaignType === "sequence" ? 1 : undefined;
    const result = await sendSingleEmail(emailCampaign, recipient, lead, smtpAccount, emailType, sequenceStep);

    if (result.success) {
      await storage.updateCampaignRecipient(recipient.id, {
        status: "sent",
        sendAttemptedAt: new Date().toISOString(),
      });
      sent++;

      // For sequences, create enrollment and schedule next steps
      if (campaign.campaignType === "sequence" && campaign.sequenceId && sequenceSteps.length > 1) {
        await createSequenceEnrollment(campaign.sequenceId, lead.id, sequenceSteps);
      }
    } else {
      await storage.updateCampaignRecipient(recipient.id, {
        status: "failed",
        sendAttemptedAt: new Date().toISOString(),
        bounceReason: result.error,
      });
      failed++;
    }

    const delay = smtpAccount.throttleDelay || 10;
    await new Promise((resolve) => setTimeout(resolve, delay * 1000));
  }

  const updatedRecipients = await storage.getCampaignRecipients(campaignId);
  const remaining = updatedRecipients.filter((r) => r.status === "pending" || r.status === "queued").length;

  // Determine campaign status
  let newStatus: string;
  let pausedReason: string | undefined;
  
  if (remaining === 0) {
    // All emails sent
    newStatus = campaign.campaignType === "sequence" && sequenceSteps.length > 1 ? "in_sequence" : "completed";
  } else if (pausedDueToWarmup) {
    // Paused due to warmup limit
    newStatus = "paused_warmup";
    pausedReason = "warmup_limit";
  } else {
    newStatus = "sending";
  }

  await storage.updateCampaign(campaignId, {
    sentCount: (campaign.sentCount || 0) + sent,
    bounceCount: (campaign.bounceCount || 0) + failed,
    status: newStatus,
  });

  return { sent, failed, remaining, pausedReason };
}

// Check if warmup limit is the reason no SMTP accounts are available
async function checkIfWarmupLimitReached(allowedSmtpIds: string[] | null): Promise<boolean> {
  const accounts = await storage.getSmtpAccounts();
  const relevantAccounts = allowedSmtpIds 
    ? accounts.filter(a => allowedSmtpIds.includes(a.id))
    : accounts;
  
  const activeAccounts = relevantAccounts.filter(a => a.isActive);
  if (activeAccounts.length === 0) return false;
  
  // Check if any active accounts have warmup enabled and are at their limit
  const today = new Date().toISOString().split("T")[0];
  
  for (const account of activeAccounts) {
    if (account.warmupEnabled) {
      const isNewDay = account.lastSendDate !== today;
      const currentCount = isNewDay ? 0 : (account.currentDayCount || 0);
      const warmupLimit = getWarmupLimit(account.warmupStage || 0);
      
      if (currentCount >= warmupLimit) {
        return true; // At least one account is at warmup limit
      }
    }
  }
  
  return false;
}

// Create enrollment for a lead in a sequence and schedule next step
async function createSequenceEnrollment(sequenceId: string, leadId: string, steps: any[]): Promise<void> {
  const now = new Date();
  const secondStep = steps[1];
  
  // Calculate when the next email should be sent
  const delayMs = 
    ((secondStep.delayDays || 0) * 24 * 60 * 60 * 1000) +
    ((secondStep.delayHours || 0) * 60 * 60 * 1000) +
    ((secondStep.delayMinutes || 0) * 60 * 1000);
  
  const nextSendAt = new Date(now.getTime() + delayMs);

  await storage.createSequenceEnrollment({
    sequenceId,
    leadId,
    currentStep: 2, // They've received step 1, now waiting for step 2
    status: "active",
    enrolledAt: now.toISOString(),
    nextSendAt: nextSendAt.toISOString(),
  });
}

// Process pending sequence enrollments - sends scheduled emails
export async function processSequenceEnrollments(): Promise<{
  sent: number;
  failed: number;
}> {
  const now = new Date();
  const enrollments = await storage.getActiveEnrollmentsForSending();
  
  let sent = 0;
  let failed = 0;

  for (const enrollment of enrollments) {
    // Check if it's time to send
    if (!enrollment.nextSendAt || new Date(enrollment.nextSendAt) > now) {
      continue;
    }

    // Try to acquire lock to prevent double-sends
    const locked = await storage.lockEnrollmentForProcessing(enrollment.id);
    if (!locked) {
      // Another process is handling this enrollment
      console.log(`Enrollment ${enrollment.id} is being processed by another instance, skipping`);
      continue;
    }

    try {
      // Get the sequence and steps
      const sequence = await storage.getEmailSequence(enrollment.sequenceId);
      if (!sequence || !sequence.isActive) {
        await storage.updateSequenceEnrollment(enrollment.id, { status: "cancelled" });
        await storage.unlockEnrollment(enrollment.id);
        continue;
      }

      const steps = await storage.getSequenceSteps(enrollment.sequenceId);
      steps.sort((a, b) => a.stepOrder - b.stepOrder);

      const currentStepIndex = (enrollment.currentStep || 1) - 1; // currentStep is 1-indexed
      if (currentStepIndex >= steps.length) {
        // All steps completed
        await storage.updateSequenceEnrollment(enrollment.id, { 
          status: "completed",
          completedAt: now.toISOString()
        });
        await storage.unlockEnrollment(enrollment.id);
        continue;
      }

      const currentStep = steps[currentStepIndex];
      const lead = await storage.getLead(enrollment.leadId);
      if (!lead) {
        await storage.updateSequenceEnrollment(enrollment.id, { status: "cancelled" });
        await storage.unlockEnrollment(enrollment.id);
        continue;
      }

      // Get an SMTP account
      const smtpAccount = await rotator.getNextAccount();
      if (!smtpAccount) {
        console.log("No SMTP account available for sequence email");
        await storage.unlockEnrollment(enrollment.id);
        continue;
      }

      // Create a mock campaign object for sending
      const mockCampaign = {
        id: enrollment.sequenceId,
        name: sequence.name,
        subject: currentStep.subject,
        htmlContent: currentStep.htmlContent,
        textContent: currentStep.textContent,
      } as any;

      const mockRecipient = {
        id: enrollment.id,
      } as any;

      const result = await sendSingleEmail(mockCampaign, mockRecipient, lead, smtpAccount, "sequence", enrollment.currentStep || 1);

      if (result.success) {
        sent++;
        
        // Update lastStepSentAt for idempotency tracking
        await storage.updateSequenceEnrollment(enrollment.id, {
          lastStepSentAt: now.toISOString(),
        });
        
        // Update campaign sentCount for sequence emails
        const campaigns = await storage.getCampaigns();
        const sequenceCampaigns = campaigns.filter(c => c.sequenceId === enrollment.sequenceId && c.status === "in_sequence");
        for (const campaign of sequenceCampaigns) {
          await storage.updateCampaign(campaign.id, {
            sentCount: (campaign.sentCount || 0) + 1,
          });
        }
        
        // Check if there are more steps
        const nextStepIndex = currentStepIndex + 1;
        if (nextStepIndex < steps.length) {
          const nextStep = steps[nextStepIndex];
          const delayMs = 
            ((nextStep.delayDays || 0) * 24 * 60 * 60 * 1000) +
            ((nextStep.delayHours || 0) * 60 * 60 * 1000) +
            ((nextStep.delayMinutes || 0) * 60 * 1000);
          
          const nextSendAt = new Date(now.getTime() + delayMs);
          
          await storage.updateSequenceEnrollment(enrollment.id, {
            currentStep: (enrollment.currentStep || 1) + 1,
            nextSendAt: nextSendAt.toISOString(),
          });
        } else {
          // Sequence completed for this lead
          await storage.updateSequenceEnrollment(enrollment.id, {
            status: "completed",
            completedAt: now.toISOString(),
          });
          
          // Check if all enrollments for this sequence are now completed
          const allEnrollments = await storage.getSequenceEnrollments(enrollment.sequenceId);
          const activeEnrollments = allEnrollments.filter(e => e.status === "active");
          
          if (activeEnrollments.length === 0) {
            // All enrollments completed - mark associated campaigns as completed
            for (const campaign of sequenceCampaigns) {
              await storage.updateCampaign(campaign.id, {
                status: "completed",
              });
            }
          }
        }
      } else {
        failed++;
        console.log(`Failed to send sequence email: ${result.error}`);
      }
    } finally {
      // Always unlock the enrollment after processing
      await storage.unlockEnrollment(enrollment.id);
    }

    // Throttle between sends
    await new Promise(resolve => setTimeout(resolve, 5000));
  }

  return { sent, failed };
}

export async function queueCampaignEmails(campaignId: string): Promise<number> {
  const recipients = await storage.getCampaignRecipients(campaignId);
  const pendingRecipients = recipients.filter((r) => r.status === "pending");

  const queueItems = pendingRecipients.map((r) => ({
    campaignId,
    recipientId: r.id,
    status: "queued" as const,
    priority: 5,
    createdAt: new Date().toISOString(),
  }));

  if (queueItems.length > 0) {
    await storage.bulkCreateEmailQueueItems(queueItems);
  }

  return queueItems.length;
}

// Process emails that are pending retry with exponential backoff
export async function processRetryQueue(): Promise<{
  retried: number;
  failed: number;
}> {
  const retryableItems = await storage.getRetryableQueueItems();
  
  let retried = 0;
  let failed = 0;
  
  for (const item of retryableItems) {
    const campaign = await storage.getCampaign(item.campaignId);
    if (!campaign) {
      await storage.markQueueItemForRetry(item.id, "Campaign not found");
      failed++;
      continue;
    }
    
    const recipient = await storage.getCampaignRecipient(item.recipientId);
    if (!recipient) {
      await storage.markQueueItemForRetry(item.id, "Recipient not found");
      failed++;
      continue;
    }
    
    const lead = await storage.getLead(recipient.leadId);
    if (!lead) {
      await storage.markQueueItemForRetry(item.id, "Lead not found");
      failed++;
      continue;
    }
    
    const smtpAccount = await rotator.getNextAccount(campaign.smtpAccountIds, campaign.id);
    if (!smtpAccount) {
      // No SMTP account available - don't count as failed attempt
      continue;
    }
    
    const result = await sendSingleEmail(campaign, recipient, lead, smtpAccount, "campaign");
    
    if (result.success) {
      // Mark queue item as sent
      await storage.updateEmailQueueItem(item.id, {
        status: "sent",
        processedAt: new Date().toISOString(),
      });
      
      await storage.updateCampaignRecipient(recipient.id, {
        status: "sent",
        sendAttemptedAt: new Date().toISOString(),
      });
      
      retried++;
    } else {
      // Mark for retry with exponential backoff
      await storage.markQueueItemForRetry(item.id, result.error || "Send failed");
      failed++;
    }
    
    // Throttle between retries
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  return { retried, failed };
}

export { rotator as smtpRotator };
