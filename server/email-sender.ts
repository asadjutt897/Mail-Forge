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

  async getNextAccount(allowedAccountIds?: string[] | null): Promise<SmtpAccount | null> {
    let accounts = await storage.getActiveSmtpAccountsForRotation();
    
    if (allowedAccountIds && allowedAccountIds.length > 0) {
      accounts = accounts.filter(a => allowedAccountIds.includes(a.id));
    }

    if (accounts.length === 0) return null;

    const account = accounts[this.currentIndex % accounts.length];
    this.currentIndex++;

    if (!this.canSendWithAccount(account)) {
      for (let i = 0; i < accounts.length; i++) {
        const nextAccount = accounts[(this.currentIndex + i) % accounts.length];
        if (this.canSendWithAccount(nextAccount)) {
          this.currentIndex = (this.currentIndex + i) % accounts.length;
          return nextAccount;
        }
      }
      return null;
    }

    return account;
  }

  private canSendWithAccount(account: SmtpAccount): boolean {
    const today = new Date().toISOString().split("T")[0];
    const isNewDay = account.lastSendDate !== today;
    const currentCount = isNewDay ? 0 : (account.currentDayCount || 0);

    const dailyLimit = account.warmupEnabled
      ? getWarmupLimit(account.warmupStage || 0)
      : (account.dailyLimit || 500);

    return currentCount < dailyLimit;
  }

  async updateAccountSendCount(accountId: string): Promise<void> {
    const account = await storage.getSmtpAccount(accountId);
    if (!account) return;

    const today = new Date().toISOString().split("T")[0];
    const isNewDay = account.lastSendDate !== today;
    const newCount = isNewDay ? 1 : (account.currentDayCount || 0) + 1;

    await storage.updateSmtpAccount(accountId, {
      currentDayCount: newCount,
      lastSendDate: today,
    });

    if (account.warmupEnabled) {
      await this.checkWarmupProgress(account, newCount);
    }
  }

  private async checkWarmupProgress(account: SmtpAccount, todayCount: number): Promise<void> {
    const currentStage = account.warmupStage || 0;
    const schedule = WARMUP_SCHEDULES.find((s) => s.stage === currentStage);
    if (!schedule || schedule.daysInStage < 0) return;

    const warmupStarted = account.warmupStartedAt ? new Date(account.warmupStartedAt) : new Date();
    const daysSinceStart = Math.floor((Date.now() - warmupStarted.getTime()) / (1000 * 60 * 60 * 24));

    let daysInCurrentStage = 0;
    for (let i = 1; i < currentStage; i++) {
      const prevSchedule = WARMUP_SCHEDULES.find((s) => s.stage === i);
      if (prevSchedule) daysInCurrentStage += prevSchedule.daysInStage;
    }
    const daysInThisStage = daysSinceStart - daysInCurrentStage;

    if (daysInThisStage >= schedule.daysInStage && currentStage < 6) {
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
  smtpAccount: SmtpAccount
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

    return {
      success: true,
      recipientId: recipient.id,
      smtpAccountId: smtpAccount.id,
    };
  } catch (error: any) {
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
}> {
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) throw new Error("Campaign not found");

  const allowedSmtpIds = campaign.smtpAccountIds || null;

  const recipients = await storage.getCampaignRecipients(campaignId);
  const pendingRecipients = recipients.filter((r) => r.status === "pending" || r.status === "queued");

  let sent = 0;
  let failed = 0;

  for (const recipient of pendingRecipients) {
    const smtpAccount = await rotator.getNextAccount(allowedSmtpIds);
    if (!smtpAccount) {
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

    const result = await sendSingleEmail(campaign, recipient, lead, smtpAccount);

    if (result.success) {
      await storage.updateCampaignRecipient(recipient.id, {
        status: "sent",
        sendAttemptedAt: new Date().toISOString(),
      });
      sent++;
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

  await storage.updateCampaign(campaignId, {
    sentCount: (campaign.sentCount || 0) + sent,
    bounceCount: (campaign.bounceCount || 0) + failed,
    status: remaining === 0 ? "completed" : "sending",
  });

  return { sent, failed, remaining };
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

export { rotator as smtpRotator };
