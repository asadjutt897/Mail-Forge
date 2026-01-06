import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import nodemailer from "nodemailer";
import type { 
  InsertSmtpAccount, 
  InsertCampaign, 
  InsertLead,
  InsertCampaignRecipient,
  InsertVerificationJob,
  InsertVerificationResult,
  InsertLeadExtractionJob,
  InsertTrackingEvent,
  InsertActivityLog
} from "@shared/schema";
import { 
  performFullVerification, 
  sendTestEmail, 
  WARMUP_SCHEDULES, 
  getWarmupLimit 
} from "./smtp-verification";
import { processCampaignQueue, queueCampaignEmails } from "./email-sender";
import { verifyEmailAdvanced, bulkVerifyEmails } from "./email-verifier";

// Helper to log activity
async function logActivity(entityType: string, entityId: string | null, action: string, description?: string) {
  await storage.createActivityLog({
    entityType,
    entityId,
    action,
    description,
    createdAt: new Date().toISOString(),
  });
}

// Simple email verification (check format and MX records simulation)
function verifyEmail(email: string): { status: "valid" | "invalid" | "risky"; reason: string; score: number } {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { status: "invalid", reason: "Invalid email format", score: 0 };
  }

  const domain = email.split("@")[1].toLowerCase();
  
  // Check for disposable/temporary email domains
  const disposableDomains = ["tempmail.com", "throwaway.com", "mailinator.com", "guerrillamail.com"];
  if (disposableDomains.includes(domain)) {
    return { status: "invalid", reason: "Disposable email domain", score: 10 };
  }

  // Check for common typos
  const typoPatterns = ["gmial.com", "gmal.com", "hotmal.com", "yahooo.com"];
  if (typoPatterns.includes(domain)) {
    return { status: "risky", reason: "Possible domain typo", score: 40 };
  }

  // Check for role-based emails
  const roleBasedPrefixes = ["info@", "admin@", "support@", "sales@", "contact@", "noreply@"];
  if (roleBasedPrefixes.some((prefix) => email.toLowerCase().startsWith(prefix))) {
    return { status: "risky", reason: "Role-based email address", score: 60 };
  }

  // For demo purposes, mark most emails as valid
  return { status: "valid", reason: "Email appears valid", score: 95 };
}

// Simple URL email extraction
function extractEmailsFromText(text: string): string[] {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const matches = text.match(emailRegex) || [];
  return Array.from(new Set(matches)); // Remove duplicates
}

// Parse CSV data
function parseCSV(csvData: string): Array<Record<string, string>> {
  const lines = csvData.trim().split("\n");
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const results: Array<Record<string, string>> = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(",").map((v) => v.trim());
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      if (values[index]) {
        row[header] = values[index];
      }
    });
    if (row.email) {
      results.push(row);
    }
  }

  return results;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Dashboard stats
  app.get("/api/stats", async (req, res) => {
    try {
      // Check for cached stats first (5 minute TTL)
      const cached = await storage.getCachedDashboardStats();
      if (cached) {
        res.json({
          totalLeads: cached.totalLeads || 0,
          totalCampaigns: cached.totalCampaigns || 0,
          emailsSent: cached.emailsSent || 0,
          openRate: (cached.openRate || 0) / 100, // Convert back from percentage * 100
          clickRate: (cached.clickRate || 0) / 100,
          bounceRate: (cached.bounceRate || 0) / 100,
          verifiedEmails: cached.verifiedEmails || 0,
          invalidEmails: cached.invalidEmails || 0,
        });
        return;
      }
      
      // Compute fresh stats
      const stats = await storage.getDashboardStats();
      
      // Cache the stats for 5 minutes
      await storage.setCachedDashboardStats({
        totalLeads: stats.totalLeads,
        totalCampaigns: stats.totalCampaigns,
        emailsSent: stats.emailsSent,
        openRate: Math.round(stats.openRate * 100), // Store as percentage * 100
        clickRate: Math.round(stats.clickRate * 100),
        bounceRate: Math.round(stats.bounceRate * 100),
        verifiedEmails: stats.verifiedEmails,
        invalidEmails: stats.invalidEmails,
      }, 5);
      
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to get stats" });
    }
  });

  // Activity logs
  app.get("/api/activities", async (req, res) => {
    try {
      const activities = await storage.getActivityLogs(50);
      res.json(activities);
    } catch (error) {
      res.status(500).json({ error: "Failed to get activities" });
    }
  });

  // Email send history logs
  app.get("/api/email-logs", async (req, res) => {
    try {
      let limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      limit = Math.max(10, Math.min(500, limit || 100)); // Clamp between 10 and 500
      const logs = await storage.getEmailLogs(limit);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ error: "Failed to get email logs" });
    }
  });

  // Helper to mask sensitive data
  function maskSmtpAccount(account: any) {
    return {
      ...account,
      password: account.password ? "********" : "",
    };
  }

  // SMTP Accounts
  app.get("/api/smtp-accounts", async (req, res) => {
    try {
      const accounts = await storage.getSmtpAccounts();
      res.json(accounts.map(maskSmtpAccount));
    } catch (error) {
      res.status(500).json({ error: "Failed to get SMTP accounts" });
    }
  });

  app.get("/api/smtp-accounts/:id", async (req, res) => {
    try {
      const account = await storage.getSmtpAccount(req.params.id);
      if (!account) {
        return res.status(404).json({ error: "SMTP account not found" });
      }
      res.json(maskSmtpAccount(account));
    } catch (error) {
      res.status(500).json({ error: "Failed to get SMTP account" });
    }
  });

  app.post("/api/smtp-accounts", async (req, res) => {
    try {
      const { label, host, port, username, password, encryption, fromName, fromEmail, replyTo, dailyLimit, isActive } = req.body;
      
      if (!label || !host || !username || !fromEmail) {
        return res.status(400).json({ error: "Label, host, username, and from email are required" });
      }
      
      const data: InsertSmtpAccount = {
        label,
        host,
        port: port || 587,
        username,
        password: password || "",
        encryption: encryption || "tls",
        fromName: fromName || "",
        fromEmail,
        replyTo,
        dailyLimit: dailyLimit || 500,
        isActive: isActive ?? true,
      };
      const account = await storage.createSmtpAccount(data);
      await logActivity("smtp", account.id, "Created SMTP account", account.label);
      res.json(maskSmtpAccount(account));
    } catch (error) {
      res.status(500).json({ error: "Failed to create SMTP account" });
    }
  });

  app.patch("/api/smtp-accounts/:id", async (req, res) => {
    try {
      const existing = await storage.getSmtpAccount(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "SMTP account not found" });
      }
      
      // Only update password if a new one is provided and it's not the masked value
      const updateData = { ...req.body };
      if (updateData.password === "********" || !updateData.password) {
        delete updateData.password;
      }
      
      const account = await storage.updateSmtpAccount(req.params.id, updateData);
      await logActivity("smtp", account!.id, "Updated SMTP account", account!.label);
      res.json(maskSmtpAccount(account));
    } catch (error) {
      res.status(500).json({ error: "Failed to update SMTP account" });
    }
  });

  app.delete("/api/smtp-accounts/:id", async (req, res) => {
    try {
      const success = await storage.deleteSmtpAccount(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "SMTP account not found" });
      }
      await logActivity("smtp", req.params.id, "Deleted SMTP account");
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete SMTP account" });
    }
  });

  app.post("/api/smtp-accounts/:id/test", async (req, res) => {
    try {
      const account = await storage.getSmtpAccount(req.params.id);
      if (!account) {
        return res.status(404).json({ error: "SMTP account not found" });
      }

      const { testEmail } = req.body;
      const result = await performFullVerification(
        {
          host: account.host,
          port: account.port,
          username: account.username,
          password: account.password,
          encryption: account.encryption,
          fromEmail: account.fromEmail,
          fromName: account.fromName,
        },
        testEmail
      );

      if (result.overall) {
        await storage.updateSmtpAccount(account.id, {
          isVerified: true,
          verifiedAt: new Date().toISOString(),
        });
        await logActivity("smtp", account.id, "Verified SMTP account", account.label);
      }

      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to test SMTP account" });
    }
  });

  app.post("/api/smtp/verify", async (req, res) => {
    try {
      const { host, port, username, password, encryption, fromEmail, fromName, testEmail } = req.body;

      if (!host || !username || !password || !fromEmail) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const result = await performFullVerification(
        { host, port: port || 587, username, password, encryption: encryption || "tls", fromEmail, fromName },
        testEmail
      );

      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to verify SMTP configuration" });
    }
  });

  app.post("/api/smtp/send-test", async (req, res) => {
    try {
      const { host, port, username, password, encryption, fromEmail, fromName, testEmail } = req.body;

      if (!host || !username || !password || !fromEmail || !testEmail) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const result = await sendTestEmail(
        { host, port: port || 587, username, password, encryption: encryption || "tls", fromEmail, fromName },
        testEmail
      );

      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to send test email" });
    }
  });

  app.get("/api/warmup-schedules", async (req, res) => {
    res.json(WARMUP_SCHEDULES);
  });

  app.post("/api/smtp-accounts/:id/warmup/start", async (req, res) => {
    try {
      const account = await storage.getSmtpAccount(req.params.id);
      if (!account) {
        return res.status(404).json({ error: "SMTP account not found" });
      }

      if (!account.isVerified) {
        return res.status(400).json({ error: "SMTP account must be verified before starting warmup" });
      }

      const updated = await storage.updateSmtpAccount(account.id, {
        warmupEnabled: true,
        warmupStage: 1,
        warmupStartedAt: new Date().toISOString(),
        currentDayCount: 0,
        lastSendDate: new Date().toISOString().split("T")[0],
      });

      await logActivity("smtp", account.id, "Started warmup", account.label);
      res.json(maskSmtpAccount(updated));
    } catch (error) {
      res.status(500).json({ error: "Failed to start warmup" });
    }
  });

  app.post("/api/smtp-accounts/:id/warmup/stop", async (req, res) => {
    try {
      const account = await storage.getSmtpAccount(req.params.id);
      if (!account) {
        return res.status(404).json({ error: "SMTP account not found" });
      }

      const updated = await storage.updateSmtpAccount(account.id, {
        warmupEnabled: false,
      });

      await logActivity("smtp", account.id, "Stopped warmup", account.label);
      res.json(maskSmtpAccount(updated));
    } catch (error) {
      res.status(500).json({ error: "Failed to stop warmup" });
    }
  });

  // Campaigns
  app.get("/api/campaigns", async (req, res) => {
    try {
      const campaigns = await storage.getCampaigns();
      
      // Recalculate stats from recipients for each campaign
      const enrichedCampaigns = await Promise.all(
        campaigns.map(async (campaign) => {
          const recipients = await storage.getCampaignRecipients(campaign.id);
          const sentCount = recipients.filter(r => r.status === "sent" || r.status === "opened" || r.status === "clicked").length;
          const openCount = recipients.filter(r => r.status === "opened" || r.status === "clicked" || r.openedAt).length;
          const clickCount = recipients.filter(r => r.status === "clicked" || r.clickedAt).length;
          const bounceCount = recipients.filter(r => r.status === "bounced").length;
          const pendingCount = recipients.filter(r => r.status === "pending").length;
          
          // Determine status based on recipients
          let status = campaign.status;
          if (campaign.status === "sending" && pendingCount === 0 && recipients.length > 0) {
            status = "completed";
            // Update the campaign status in the database
            await storage.updateCampaign(campaign.id, { status: "completed", sentCount, openCount, clickCount, bounceCount });
          }
          
          return {
            ...campaign,
            status,
            sentCount,
            openCount,
            clickCount,
            bounceCount,
          };
        })
      );
      
      res.json(enrichedCampaigns);
    } catch (error) {
      res.status(500).json({ error: "Failed to get campaigns" });
    }
  });

  app.get("/api/campaigns/:id", async (req, res) => {
    try {
      const campaign = await storage.getCampaign(req.params.id);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ error: "Failed to get campaign" });
    }
  });

  app.post("/api/campaigns", async (req, res) => {
    try {
      // Validate required fields
      if (!req.body.name?.trim()) {
        return res.status(400).json({ error: "Campaign name is required" });
      }
      if (!req.body.smtpAccountIds || req.body.smtpAccountIds.length === 0) {
        return res.status(400).json({ error: "At least one SMTP account is required" });
      }
      if (!req.body.listIds || req.body.listIds.length === 0) {
        return res.status(400).json({ error: "At least one lead list is required" });
      }
      
      const data: InsertCampaign = {
        ...req.body,
        createdAt: new Date().toISOString(),
        status: "draft",
      };
      const campaign = await storage.createCampaign(data);
      await logActivity("campaign", campaign.id, "Created campaign", campaign.name);
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ error: "Failed to create campaign" });
    }
  });

  app.patch("/api/campaigns/:id", async (req, res) => {
    try {
      const campaign = await storage.updateCampaign(req.params.id, req.body);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      await logActivity("campaign", campaign.id, "Updated campaign", campaign.name);
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ error: "Failed to update campaign" });
    }
  });

  app.delete("/api/campaigns/:id", async (req, res) => {
    try {
      const success = await storage.deleteCampaign(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      await logActivity("campaign", req.params.id, "Deleted campaign");
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete campaign" });
    }
  });

  app.post("/api/campaigns/:id/start", async (req, res) => {
    try {
      const campaign = await storage.getCampaign(req.params.id);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }

      // If campaign has listIds, add leads from those lists as recipients
      if (campaign.listIds && campaign.listIds.length > 0) {
        const existingRecipients = await storage.getCampaignRecipients(req.params.id);
        const existingLeadIds = new Set(existingRecipients.map(r => r.leadId));
        
        // Get leads from all selected lists
        for (const listId of campaign.listIds) {
          const leadsInList = await storage.getLeadsByListId(listId);
          for (const lead of leadsInList) {
            // Skip if already a recipient
            if (existingLeadIds.has(lead.id)) continue;
            
            await storage.createCampaignRecipient({
              campaignId: req.params.id,
              leadId: lead.id,
              status: "pending",
            });
            existingLeadIds.add(lead.id);
          }
        }
      }

      const recipients = await storage.getCampaignRecipients(req.params.id);
      if (recipients.length === 0) {
        return res.status(400).json({ error: "No recipients in campaign. Make sure the selected lists have contacts." });
      }

      let activeSmtpAccounts = await storage.getActiveSmtpAccountsForRotation();
      
      if (campaign.smtpAccountIds && campaign.smtpAccountIds.length > 0) {
        activeSmtpAccounts = activeSmtpAccounts.filter(a => campaign.smtpAccountIds!.includes(a.id));
      }
      
      if (activeSmtpAccounts.length === 0) {
        return res.status(400).json({ error: "No verified SMTP accounts available for sending. Check if the selected accounts are active and verified." });
      }

      await storage.updateCampaign(req.params.id, { status: "sending" });

      const result = await processCampaignQueue(req.params.id);

      await logActivity(
        "campaign",
        req.params.id,
        "Campaign sending",
        `Sent: ${result.sent}, Failed: ${result.failed}, Remaining: ${result.remaining}`
      );

      res.json({
        success: true,
        sentCount: result.sent,
        failedCount: result.failed,
        remainingCount: result.remaining,
        status: result.remaining === 0 ? "completed" : "sending",
      });
    } catch (error: any) {
      console.error("Campaign start error:", error);
      res.status(500).json({ error: error.message || "Failed to start campaign" });
    }
  });

  app.post("/api/campaigns/:id/pause", async (req, res) => {
    try {
      const campaign = await storage.updateCampaign(req.params.id, { status: "paused" });
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      await logActivity("campaign", campaign.id, "Paused campaign", campaign.name);
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ error: "Failed to pause campaign" });
    }
  });

  // Resume campaign with options (for warmup paused campaigns)
  app.post("/api/campaigns/:id/resume", async (req, res) => {
    try {
      const campaign = await storage.getCampaign(req.params.id);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }

      const { newSmtpAccountIds, disableWarmup } = req.body;

      // If user wants to use different SMTP accounts
      if (newSmtpAccountIds && Array.isArray(newSmtpAccountIds) && newSmtpAccountIds.length > 0) {
        await storage.updateCampaign(req.params.id, {
          smtpAccountIds: newSmtpAccountIds,
        });
      }

      // If user wants to disable warmup on current SMTP accounts
      if (disableWarmup) {
        let smtpIds = newSmtpAccountIds;
        if (!smtpIds || smtpIds.length === 0) {
          smtpIds = campaign.smtpAccountIds;
        }
        // If still empty, it means campaign uses all active accounts
        if (!smtpIds || smtpIds.length === 0) {
          const allAccounts = await storage.getSmtpAccounts();
          smtpIds = allAccounts.filter(a => a.isActive).map(a => a.id);
        }
        for (const smtpId of smtpIds) {
          await storage.updateSmtpAccount(smtpId, { warmupEnabled: false });
        }
      }

      // Reset status to sending and continue
      await storage.updateCampaign(req.params.id, { status: "sending" });

      // Process the queue
      const result = await processCampaignQueue(req.params.id);

      await logActivity(
        "campaign",
        req.params.id,
        "Resumed campaign",
        `Sent: ${result.sent}, Failed: ${result.failed}, Remaining: ${result.remaining}`
      );

      res.json({
        success: true,
        sentCount: result.sent,
        failedCount: result.failed,
        remainingCount: result.remaining,
        status: result.remaining === 0 ? "completed" : (result.pausedReason ? "paused_warmup" : "sending"),
      });
    } catch (error) {
      console.error("Error resuming campaign:", error);
      res.status(500).json({ error: "Failed to resume campaign" });
    }
  });

  // Campaign Recipients
  app.get("/api/campaigns/:id/recipients", async (req, res) => {
    try {
      const recipients = await storage.getCampaignRecipients(req.params.id);
      // Enrich with lead data
      const enriched = await Promise.all(
        recipients.map(async (recipient) => {
          const lead = await storage.getLead(recipient.leadId);
          return { ...recipient, lead };
        })
      );
      res.json(enriched);
    } catch (error) {
      res.status(500).json({ error: "Failed to get recipients" });
    }
  });

  app.post("/api/campaigns/:id/recipients", async (req, res) => {
    try {
      const { leadIds } = req.body;
      if (!Array.isArray(leadIds) || leadIds.length === 0) {
        return res.status(400).json({ error: "No leads provided" });
      }

      const created = [];
      for (const leadId of leadIds) {
        const recipient = await storage.createCampaignRecipient({
          campaignId: req.params.id,
          leadId,
          status: "pending",
        });
        created.push(recipient);
      }

      await logActivity("campaign", req.params.id, "Added recipients", `${created.length} recipients added`);
      res.json({ count: created.length, recipients: created });
    } catch (error) {
      res.status(500).json({ error: "Failed to add recipients" });
    }
  });

  // Lead Lists
  app.get("/api/lead-lists", async (req, res) => {
    try {
      const lists = await storage.getLeadLists();
      res.json(lists);
    } catch (error) {
      res.status(500).json({ error: "Failed to get lead lists" });
    }
  });

  // Get all lead-list memberships
  app.get("/api/lead-memberships", async (req, res) => {
    try {
      const memberships = await storage.getAllLeadMemberships();
      res.json(memberships);
    } catch (error) {
      res.status(500).json({ error: "Failed to get lead memberships" });
    }
  });

  app.get("/api/lead-lists/:id", async (req, res) => {
    try {
      const list = await storage.getLeadList(req.params.id);
      if (!list) {
        return res.status(404).json({ error: "Lead list not found" });
      }
      res.json(list);
    } catch (error) {
      res.status(500).json({ error: "Failed to get lead list" });
    }
  });

  app.get("/api/lead-lists/:id/leads", async (req, res) => {
    try {
      const leads = await storage.getLeadsByListId(req.params.id);
      res.json(leads);
    } catch (error) {
      res.status(500).json({ error: "Failed to get leads for list" });
    }
  });

  app.post("/api/lead-lists", async (req, res) => {
    try {
      const { name, description } = req.body;
      if (!name) {
        return res.status(400).json({ error: "List name is required" });
      }
      const list = await storage.createLeadList({
        name,
        description: description || null,
        leadCount: 0,
        createdAt: new Date().toISOString(),
      });
      await logActivity("lead_list", list.id, "created", `Created lead list: ${name}`);
      res.status(201).json(list);
    } catch (error) {
      res.status(500).json({ error: "Failed to create lead list" });
    }
  });

  app.patch("/api/lead-lists/:id", async (req, res) => {
    try {
      const { name, description } = req.body;
      const list = await storage.updateLeadList(req.params.id, { name, description });
      if (!list) {
        return res.status(404).json({ error: "Lead list not found" });
      }
      res.json(list);
    } catch (error) {
      res.status(500).json({ error: "Failed to update lead list" });
    }
  });

  app.delete("/api/lead-lists/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteLeadList(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Lead list not found" });
      }
      await logActivity("lead_list", req.params.id, "deleted", "Deleted lead list");
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete lead list" });
    }
  });

  // Remove lead from a specific list (keeps lead in database, just removes membership)
  app.delete("/api/lead-lists/:listId/leads/:leadId", async (req, res) => {
    try {
      const { listId, leadId } = req.params;
      const removed = await storage.removeLeadFromList(leadId, listId);
      if (!removed) {
        return res.status(404).json({ error: "Lead not found in this list" });
      }
      await logActivity("lead", leadId, "removed", `Removed lead from list ${listId}`);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to remove lead from list" });
    }
  });

  // Leads
  app.get("/api/leads", async (req, res) => {
    try {
      const leads = await storage.getLeads();
      res.json(leads);
    } catch (error) {
      res.status(500).json({ error: "Failed to get leads" });
    }
  });

  app.get("/api/leads/:id", async (req, res) => {
    try {
      const lead = await storage.getLead(req.params.id);
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      res.json(lead);
    } catch (error) {
      res.status(500).json({ error: "Failed to get lead" });
    }
  });

  app.post("/api/leads", async (req, res) => {
    try {
      const { email, firstName, lastName, company, title, phone, tags, listId } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }
      
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ error: "Invalid email format" });
      }
      
      const existing = await storage.getLeadByEmail(email);
      if (existing) {
        return res.status(400).json({ error: "Lead with this email already exists" });
      }
      
      const data: InsertLead = {
        email,
        firstName: firstName || null,
        lastName: lastName || null,
        company: company || null,
        title: title || null,
        phone: phone || null,
        tags: tags || null,
        listId: null, // No longer use single listId
        createdAt: new Date().toISOString(),
        verificationStatus: "pending",
      };
      const lead = await storage.createLead(data);
      
      // If a list was specified, create a membership
      if (listId) {
        await storage.addLeadToList(lead.id, listId);
        const memberships = await storage.getLeadMembershipsByListId(listId);
        await storage.updateLeadList(listId, { leadCount: memberships.length });
      }
      
      await logActivity("lead", lead.id, "Created lead", lead.email);
      res.json(lead);
    } catch (error) {
      res.status(500).json({ error: "Failed to create lead" });
    }
  });

  // Check for duplicates before bulk import
  app.post("/api/leads/check-duplicates", async (req, res) => {
    try {
      const { csvData } = req.body;
      if (!csvData) {
        return res.status(400).json({ error: "No CSV data provided" });
      }

      const parsed = parseCSV(csvData);
      if (parsed.length === 0) {
        return res.status(400).json({ error: "No valid data found in CSV" });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const duplicates: Array<{
        csvRow: any;
        existingLead: any;
      }> = [];
      const newLeads: any[] = [];
      const invalidEmails: any[] = [];

      // Deduplicate within the batch by email
      const seenEmails = new Set<string>();
      
      for (const row of parsed) {
        const email = row.email?.toLowerCase()?.trim();
        
        if (!email || !emailRegex.test(email)) {
          invalidEmails.push(row);
          continue;
        }
        
        if (seenEmails.has(email)) {
          continue; // Skip duplicates within CSV
        }
        seenEmails.add(email);
        
        const existing = await storage.getLeadByEmail(email);
        if (existing) {
          duplicates.push({
            csvRow: row,
            existingLead: existing,
          });
        } else {
          newLeads.push(row);
        }
      }

      res.json({
        duplicates,
        newLeads,
        invalidEmails,
        summary: {
          total: parsed.length,
          duplicateCount: duplicates.length,
          newCount: newLeads.length,
          invalidCount: invalidEmails.length,
        }
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to check duplicates" });
    }
  });

  app.post("/api/leads/bulk", async (req, res) => {
    try {
      const { csvData, listId, duplicateAction } = req.body;
      // duplicateAction: "skip" | "add_new" | "update_existing"
      if (!csvData) {
        return res.status(400).json({ error: "No CSV data provided" });
      }

      const parsed = parseCSV(csvData);
      if (parsed.length === 0) {
        return res.status(400).json({ error: "No valid data found in CSV" });
      }

      // Deduplicate within the batch by email
      const seenEmails = new Set<string>();
      const uniqueParsed = parsed.filter(row => {
        const email = row.email?.toLowerCase();
        if (!email || seenEmails.has(email)) return false;
        seenEmails.add(email);
        return true;
      });

      const newLeads = [];
      const existingLeadsAddedToList = [];
      const updatedLeads = [];
      const skipped = { duplicateInDb: 0, invalidEmail: 0 };
      
      for (const row of uniqueParsed) {
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(row.email)) {
          skipped.invalidEmail++;
          continue;
        }
        
        // Check for duplicate in database
        const existing = await storage.getLeadByEmail(row.email);
        if (existing) {
          if (duplicateAction === "add_new") {
            // User chose to add as new entry (with suffix)
            const newEmail = `${row.email.split('@')[0]}+${Date.now()}@${row.email.split('@')[1]}`;
            const lead = await storage.createLead({
              email: newEmail,
              firstName: row.firstname || row.first_name || null,
              lastName: row.lastname || row.last_name || null,
              company: row.company || null,
              title: row.title || null,
              phone: row.phone || null,
              tags: row.tags || null,
              listId: null,
              createdAt: new Date().toISOString(),
              verificationStatus: "pending",
            });
            newLeads.push(lead);
            if (listId) {
              await storage.addLeadToList(lead.id, listId);
            }
          } else if (duplicateAction === "update_existing") {
            // Update the existing lead with new data
            const updated = await storage.updateLead(existing.id, {
              firstName: row.firstname || row.first_name || existing.firstName,
              lastName: row.lastname || row.last_name || existing.lastName,
              company: row.company || existing.company,
              title: row.title || existing.title,
              phone: row.phone || existing.phone,
              tags: row.tags || existing.tags,
            });
            updatedLeads.push(updated);
            // Add to list if specified
            if (listId) {
              try {
                await storage.addLeadToList(existing.id, listId);
                existingLeadsAddedToList.push(existing);
              } catch {
                // Already in list
              }
            }
          } else {
            // Default: skip duplicates but add to list if specified
            skipped.duplicateInDb++;
            if (listId) {
              try {
                await storage.addLeadToList(existing.id, listId);
                existingLeadsAddedToList.push(existing);
              } catch {
                // Silently skip if already in list
              }
            }
          }
          continue;
        }

        const lead = await storage.createLead({
          email: row.email,
          firstName: row.firstname || row.first_name || null,
          lastName: row.lastname || row.last_name || null,
          company: row.company || null,
          title: row.title || null,
          phone: row.phone || null,
          tags: row.tags || null,
          listId: null,
          createdAt: new Date().toISOString(),
          verificationStatus: "pending",
        });
        newLeads.push(lead);
        
        // Add to list via junction table if listId provided
        if (listId) {
          await storage.addLeadToList(lead.id, listId);
        }
      }

      // Update list count after all operations
      if (listId) {
        const memberships = await storage.getLeadMembershipsByListId(listId);
        await storage.updateLeadList(listId, { leadCount: memberships.length });
      }

      await logActivity("lead", null, "Bulk imported leads", `${newLeads.length} new, ${existingLeadsAddedToList.length} existing added to list, ${skipped.invalidEmail} invalid`);
      res.json({ 
        count: newLeads.length, 
        leads: newLeads,
        existingAddedToList: existingLeadsAddedToList.length,
        skippedInvalid: skipped.invalidEmail
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to import leads" });
    }
  });

  app.post("/api/leads/add-to-list", async (req, res) => {
    try {
      const { leadIds, listId } = req.body;
      if (!leadIds || !Array.isArray(leadIds) || leadIds.length === 0) {
        return res.status(400).json({ error: "Lead IDs are required" });
      }
      if (!listId) {
        return res.status(400).json({ error: "List ID is required" });
      }

      const list = await storage.getLeadList(listId);
      if (!list) {
        return res.status(404).json({ error: "List not found" });
      }

      let added = 0;
      for (const leadId of leadIds) {
        // Check if already in list to avoid duplicates
        const alreadyInList = await storage.isLeadInList(leadId, listId);
        if (!alreadyInList) {
          await storage.addLeadToList(leadId, listId);
          added++;
        }
      }

      // Update the lead count on the list
      const memberships = await storage.getLeadMembershipsByListId(listId);
      await storage.updateLeadList(listId, { leadCount: memberships.length });

      await logActivity("lead", null, "Added leads to list", `${added} leads added to ${list.name}`);
      res.json({ success: true, count: added });
    } catch (error) {
      res.status(500).json({ error: "Failed to add leads to list" });
    }
  });

  // Remove lead from list
  app.post("/api/leads/remove-from-list", async (req, res) => {
    try {
      const { leadIds, listId } = req.body;
      if (!leadIds || !Array.isArray(leadIds) || leadIds.length === 0) {
        return res.status(400).json({ error: "Lead IDs are required" });
      }
      if (!listId) {
        return res.status(400).json({ error: "List ID is required" });
      }

      for (const leadId of leadIds) {
        await storage.removeLeadFromList(leadId, listId);
      }

      // Update the lead count on the list
      const memberships = await storage.getLeadMembershipsByListId(listId);
      await storage.updateLeadList(listId, { leadCount: memberships.length });

      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to remove leads from list" });
    }
  });

  // Get lists for a specific lead
  app.get("/api/leads/:id/lists", async (req, res) => {
    try {
      const memberships = await storage.getListsForLead(req.params.id);
      const listIds = memberships.map(m => m.listId);
      const lists = await Promise.all(listIds.map(id => storage.getLeadList(id)));
      res.json(lists.filter(Boolean));
    } catch (error) {
      res.status(500).json({ error: "Failed to get lead lists" });
    }
  });

  app.patch("/api/leads/:id", async (req, res) => {
    try {
      const lead = await storage.updateLead(req.params.id, req.body);
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      await logActivity("lead", lead.id, "Updated lead", lead.email);
      res.json(lead);
    } catch (error) {
      res.status(500).json({ error: "Failed to update lead" });
    }
  });

  app.delete("/api/leads/:id", async (req, res) => {
    try {
      const success = await storage.deleteLead(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Lead not found" });
      }
      await logActivity("lead", req.params.id, "Deleted lead");
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete lead" });
    }
  });

  // Verification Jobs
  app.get("/api/verifications", async (req, res) => {
    try {
      const jobs = await storage.getVerificationJobs();
      res.json(jobs);
    } catch (error) {
      res.status(500).json({ error: "Failed to get verification jobs" });
    }
  });

  app.get("/api/verifications/:id", async (req, res) => {
    try {
      const job = await storage.getVerificationJob(req.params.id);
      if (!job) {
        return res.status(404).json({ error: "Verification job not found" });
      }
      res.json(job);
    } catch (error) {
      res.status(500).json({ error: "Failed to get verification job" });
    }
  });

  app.get("/api/verifications/:id/results", async (req, res) => {
    try {
      const results = await storage.getVerificationResults(req.params.id);
      res.json(results);
    } catch (error) {
      res.status(500).json({ error: "Failed to get verification results" });
    }
  });

  app.post("/api/verifications", async (req, res) => {
    try {
      const { leadIds, deepCheck = false } = req.body;
      if (!Array.isArray(leadIds) || leadIds.length === 0) {
        return res.status(400).json({ error: "No leads provided" });
      }

      const job = await storage.createVerificationJob({
        status: "running",
        total: leadIds.length,
        valid: 0,
        invalid: 0,
        risky: 0,
        createdAt: new Date().toISOString(),
      });

      let valid = 0;
      let invalid = 0;
      let risky = 0;

      for (const leadId of leadIds) {
        const lead = await storage.getLead(leadId);
        if (!lead) continue;

        const result = await verifyEmailAdvanced(lead.email, deepCheck);

        await storage.createVerificationResult({
          jobId: job.id,
          leadId,
          email: lead.email,
          status: result.status,
          reason: result.reason,
          score: result.score,
        });

        await storage.updateLead(leadId, { verificationStatus: result.status });

        if (result.status === "valid") valid++;
        else if (result.status === "invalid") invalid++;
        else risky++;
      }

      await storage.updateVerificationJob(job.id, {
        status: "completed",
        valid,
        invalid,
        risky,
        completedAt: new Date().toISOString(),
      });

      await logActivity("verification", job.id, "Completed verification", `Valid: ${valid}, Invalid: ${invalid}, Risky: ${risky}`);

      const updatedJob = await storage.getVerificationJob(job.id);
      res.json(updatedJob);
    } catch (error: any) {
      console.error("Verification error:", error);
      res.status(500).json({ error: error.message || "Failed to start verification" });
    }
  });

  app.post("/api/verify-single", async (req, res) => {
    try {
      const { email, deepCheck = true } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const result = await verifyEmailAdvanced(email, deepCheck);
      res.json(result);
    } catch (error: any) {
      console.error("Single verification error:", error);
      res.status(500).json({ error: error.message || "Verification failed" });
    }
  });

  // Lead Extraction
  app.get("/api/lead-extractor", async (req, res) => {
    try {
      const jobs = await storage.getLeadExtractionJobs();
      res.json(jobs);
    } catch (error) {
      res.status(500).json({ error: "Failed to get extraction jobs" });
    }
  });

  app.get("/api/lead-extractor/:id", async (req, res) => {
    try {
      const job = await storage.getLeadExtractionJob(req.params.id);
      if (!job) {
        return res.status(404).json({ error: "Extraction job not found" });
      }
      res.json(job);
    } catch (error) {
      res.status(500).json({ error: "Failed to get extraction job" });
    }
  });

  app.post("/api/lead-extractor", async (req, res) => {
    try {
      const { sourceType, sourceValue } = req.body;
      if (!sourceType || !sourceValue) {
        return res.status(400).json({ error: "Source type and value required" });
      }

      // Create job
      const job = await storage.createLeadExtractionJob({
        sourceType,
        sourceValue,
        status: "running",
        totalFound: 0,
        createdAt: new Date().toISOString(),
      });

      let extractedLeads: InsertLead[] = [];

      if (sourceType === "csv") {
        // Parse CSV
        const parsed = parseCSV(sourceValue);
        for (const row of parsed) {
          extractedLeads.push({
            email: row.email,
            firstName: row.firstname || row.first_name || null,
            lastName: row.lastname || row.last_name || null,
            company: row.company || null,
            title: row.title || null,
            phone: row.phone || null,
            sourceUrl: "CSV Import",
            createdAt: new Date().toISOString(),
            verificationStatus: "pending",
          });
        }
      } else if (sourceType === "url") {
        // For URL extraction, we'll simulate finding some emails
        // In production, this would actually fetch and parse the URL
        const simulatedEmails = extractEmailsFromText(sourceValue);
        if (simulatedEmails.length === 0) {
          // Simulate finding some emails for demo
          extractedLeads = [
            {
              email: `contact@${new URL(sourceValue).hostname.replace("www.", "")}`,
              firstName: null,
              lastName: null,
              company: new URL(sourceValue).hostname.replace("www.", "").split(".")[0],
              sourceUrl: sourceValue,
              createdAt: new Date().toISOString(),
              verificationStatus: "pending",
            },
          ];
        }
      } else if (sourceType === "linkedin") {
        // LinkedIn extraction would require authentication
        // For now, just complete the job with 0 results
        extractedLeads = [];
      }

      // Create leads
      let createdCount = 0;
      for (const leadData of extractedLeads) {
        const existing = await storage.getLeadByEmail(leadData.email);
        if (!existing) {
          await storage.createLead(leadData);
          createdCount++;
        }
      }

      // Update job
      await storage.updateLeadExtractionJob(job.id, {
        status: "completed",
        totalFound: createdCount,
        completedAt: new Date().toISOString(),
      });

      await logActivity("extraction", job.id, "Completed extraction", `Found ${createdCount} leads`);

      const updatedJob = await storage.getLeadExtractionJob(job.id);
      res.json(updatedJob);
    } catch (error) {
      res.status(500).json({ error: "Failed to start extraction" });
    }
  });

  // Tracking endpoints (for email opens/clicks)
  app.get("/api/tracking/pixel/:campaignId/:recipientId", async (req, res) => {
    try {
      const { campaignId, recipientId } = req.params;
      
      // Only record open if recipient has actually been sent the email
      const recipient = await storage.getCampaignRecipient(recipientId);
      if (!recipient || recipient.status === "pending" || recipient.status === "queued") {
        // Don't record opens for emails that haven't been sent yet
        res.set("Content-Type", "image/gif");
        res.set("Cache-Control", "no-cache, no-store, must-revalidate");
        return res.send(Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"));
      }

      // Record open event only for sent emails
      await storage.createTrackingEvent({
        campaignId,
        recipientId,
        type: "open",
        occurredAt: new Date().toISOString(),
        userAgent: req.headers["user-agent"] || null,
        ip: req.ip || null,
      });

      // Update recipient status and campaign count only on first open
      if (recipient.status === "sent") {
        await storage.updateCampaignRecipient(recipientId, {
          status: "opened",
          openedAt: new Date().toISOString(),
        });
        
        // Only increment open count on first open (when status changes from sent to opened)
        const campaign = await storage.getCampaign(campaignId);
        if (campaign) {
          await storage.updateCampaign(campaignId, {
            openCount: (campaign.openCount || 0) + 1,
          });
        }
      }

      // Return 1x1 transparent GIF
      const pixel = Buffer.from(
        "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
        "base64"
      );
      res.setHeader("Content-Type", "image/gif");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.send(pixel);
    } catch (error) {
      res.status(200).send();
    }
  });

  app.get("/api/tracking/click/:campaignId/:recipientId", async (req, res) => {
    try {
      const { campaignId, recipientId } = req.params;
      const { url } = req.query;
      
      // Record click event
      await storage.createTrackingEvent({
        campaignId,
        recipientId,
        type: "click",
        url: (url as string) || null,
        occurredAt: new Date().toISOString(),
        userAgent: req.headers["user-agent"] || null,
        ip: req.ip || null,
      });

      // Update recipient status
      const recipient = await storage.getCampaignRecipient(recipientId);
      if (recipient) {
        await storage.updateCampaignRecipient(recipientId, {
          status: "clicked",
          clickedAt: new Date().toISOString(),
        });
      }

      // Update campaign click count
      const campaign = await storage.getCampaign(campaignId);
      if (campaign) {
        await storage.updateCampaign(campaignId, {
          clickCount: (campaign.clickCount || 0) + 1,
        });
      }

      // Redirect to the actual URL
      if (url) {
        res.redirect(url as string);
      } else {
        res.status(200).send("Link tracked");
      }
    } catch (error) {
      res.status(200).send();
    }
  });

  // Email Templates
  app.get("/api/templates", async (req, res) => {
    try {
      const templates = await storage.getEmailTemplates();
      res.json(templates);
    } catch (error) {
      res.status(500).json({ error: "Failed to get templates" });
    }
  });

  app.get("/api/templates/:id", async (req, res) => {
    try {
      const template = await storage.getEmailTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      res.status(500).json({ error: "Failed to get template" });
    }
  });

  app.post("/api/templates", async (req, res) => {
    try {
      const template = await storage.createEmailTemplate({
        ...req.body,
        createdAt: new Date().toISOString(),
      });
      await logActivity("template", template.id, "Created template", template.name);
      res.json(template);
    } catch (error) {
      res.status(500).json({ error: "Failed to create template" });
    }
  });

  app.patch("/api/templates/:id", async (req, res) => {
    try {
      const template = await storage.updateEmailTemplate(req.params.id, req.body);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      res.status(500).json({ error: "Failed to update template" });
    }
  });

  app.delete("/api/templates/:id", async (req, res) => {
    try {
      const success = await storage.deleteEmailTemplate(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete template" });
    }
  });

  // Email Sequences
  app.get("/api/sequences", async (req, res) => {
    try {
      const sequences = await storage.getEmailSequences();
      // Add step count and enrollment count for each sequence
      const sequencesWithCounts = await Promise.all(
        sequences.map(async (sequence) => {
          const steps = await storage.getSequenceSteps(sequence.id);
          const enrollments = await storage.getSequenceEnrollments(sequence.id);
          return {
            ...sequence,
            totalSteps: steps.length,
            enrolledCount: enrollments.length,
          };
        })
      );
      res.json(sequencesWithCounts);
    } catch (error) {
      res.status(500).json({ error: "Failed to get sequences" });
    }
  });

  app.get("/api/sequences/:id", async (req, res) => {
    try {
      const sequence = await storage.getEmailSequence(req.params.id);
      if (!sequence) {
        return res.status(404).json({ error: "Sequence not found" });
      }
      const steps = await storage.getSequenceSteps(req.params.id);
      res.json({ ...sequence, steps });
    } catch (error) {
      res.status(500).json({ error: "Failed to get sequence" });
    }
  });

  app.post("/api/sequences", async (req, res) => {
    try {
      const { steps, ...sequenceData } = req.body;
      console.log("Creating sequence with data:", JSON.stringify(sequenceData, null, 2));
      console.log("Steps:", JSON.stringify(steps, null, 2));
      
      const sequence = await storage.createEmailSequence({
        ...sequenceData,
        createdAt: new Date().toISOString(),
      });
      
      if (steps && Array.isArray(steps)) {
        for (let i = 0; i < steps.length; i++) {
          await storage.createSequenceStep({
            ...steps[i],
            sequenceId: sequence.id,
            stepOrder: i + 1,
          });
        }
      }
      
      await logActivity("sequence", sequence.id, "Created sequence", sequence.name);
      res.json(sequence);
    } catch (error) {
      console.error("Failed to create sequence:", error);
      res.status(500).json({ error: "Failed to create sequence", details: String(error) });
    }
  });

  app.patch("/api/sequences/:id", async (req, res) => {
    try {
      const { steps, ...sequenceData } = req.body;
      
      const existingSequence = await storage.getEmailSequence(req.params.id);
      if (!existingSequence) {
        return res.status(404).json({ error: "Sequence not found" });
      }
      
      // Update sequence metadata
      const sequence = await storage.updateEmailSequence(req.params.id, sequenceData);
      
      // If steps are provided, update them atomically
      if (steps && Array.isArray(steps)) {
        // Get existing steps first
        const existingSteps = await storage.getSequenceSteps(req.params.id);
        
        try {
          // Delete all existing steps
          for (const step of existingSteps) {
            await storage.deleteSequenceStep(step.id);
          }
          
          // Create new steps
          for (let i = 0; i < steps.length; i++) {
            await storage.createSequenceStep({
              ...steps[i],
              sequenceId: req.params.id,
              stepOrder: i + 1,
            });
          }
        } catch (stepError) {
          // If step update fails, try to restore original steps
          console.error("Failed to update steps, attempting restore:", stepError);
          for (let i = 0; i < existingSteps.length; i++) {
            try {
              const { id: _id, ...stepData } = existingSteps[i];
              await storage.createSequenceStep({
                ...stepData,
                sequenceId: req.params.id,
              });
            } catch (restoreError) {
              console.error("Failed to restore step:", restoreError);
            }
          }
          throw stepError;
        }
      }
      
      // Return updated sequence with steps
      const updatedSteps = await storage.getSequenceSteps(req.params.id);
      res.json({ ...sequence, steps: updatedSteps });
    } catch (error) {
      console.error("Failed to update sequence:", error);
      res.status(500).json({ error: "Failed to update sequence" });
    }
  });

  app.delete("/api/sequences/:id", async (req, res) => {
    try {
      const success = await storage.deleteEmailSequence(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Sequence not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete sequence" });
    }
  });

  // Sequence Steps
  app.post("/api/sequences/:id/steps", async (req, res) => {
    try {
      const step = await storage.createSequenceStep({
        ...req.body,
        sequenceId: req.params.id,
      });
      res.json(step);
    } catch (error) {
      res.status(500).json({ error: "Failed to create step" });
    }
  });

  app.patch("/api/sequences/:id/steps/:stepId", async (req, res) => {
    try {
      const step = await storage.updateSequenceStep(req.params.stepId, req.body);
      if (!step) {
        return res.status(404).json({ error: "Step not found" });
      }
      res.json(step);
    } catch (error) {
      res.status(500).json({ error: "Failed to update step" });
    }
  });

  app.delete("/api/sequences/:id/steps/:stepId", async (req, res) => {
    try {
      const success = await storage.deleteSequenceStep(req.params.stepId);
      if (!success) {
        return res.status(404).json({ error: "Step not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete step" });
    }
  });

  // Sequence Enrollments
  app.post("/api/sequences/:id/enroll", async (req, res) => {
    try {
      const { leadIds } = req.body;
      if (!Array.isArray(leadIds) || leadIds.length === 0) {
        return res.status(400).json({ error: "No leads provided" });
      }

      const sequence = await storage.getEmailSequence(req.params.id);
      if (!sequence) {
        return res.status(404).json({ error: "Sequence not found" });
      }

      const steps = await storage.getSequenceSteps(req.params.id);
      if (steps.length === 0) {
        return res.status(400).json({ error: "Sequence has no steps" });
      }

      const firstStep = steps[0];
      const delayMs = ((firstStep.delayDays || 0) * 24 * 60 + (firstStep.delayHours || 0) * 60) * 60 * 1000;
      const nextSendAt = new Date(Date.now() + delayMs).toISOString();

      let enrolled = 0;
      for (const leadId of leadIds) {
        const isUnsubscribed = await storage.isEmailUnsubscribed((await storage.getLead(leadId))?.email || "");
        if (isUnsubscribed) continue;

        await storage.createSequenceEnrollment({
          sequenceId: req.params.id,
          leadId,
          currentStep: 1,
          status: "active",
          enrolledAt: new Date().toISOString(),
          nextSendAt,
        });
        enrolled++;
      }

      res.json({ success: true, enrolled });
    } catch (error) {
      res.status(500).json({ error: "Failed to enroll leads" });
    }
  });

  app.get("/api/sequences/:id/enrollments", async (req, res) => {
    try {
      const enrollments = await storage.getSequenceEnrollments(req.params.id);
      res.json(enrollments);
    } catch (error) {
      res.status(500).json({ error: "Failed to get enrollments" });
    }
  });

  // Unsubscribe Management
  app.get("/api/unsubscribes", async (req, res) => {
    try {
      const unsubs = await storage.getUnsubscribes();
      res.json(unsubs);
    } catch (error) {
      res.status(500).json({ error: "Failed to get unsubscribes" });
    }
  });

  app.get("/api/unsubscribe/:token", async (req, res) => {
    try {
      const unsub = await storage.getUnsubscribeByToken(req.params.token);
      if (unsub) {
        res.send(`
          <!DOCTYPE html>
          <html>
          <head><title>Already Unsubscribed</title></head>
          <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
            <h1>You have already been unsubscribed</h1>
            <p>Your email address has been removed from our mailing list.</p>
          </body>
          </html>
        `);
      } else {
        res.send(`
          <!DOCTYPE html>
          <html>
          <head><title>Unsubscribe</title></head>
          <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
            <h1>Unsubscribe from emails</h1>
            <form action="/api/unsubscribe/${req.params.token}" method="POST">
              <p>Are you sure you want to unsubscribe?</p>
              <button type="submit" style="padding: 10px 20px; font-size: 16px; cursor: pointer;">Unsubscribe</button>
            </form>
          </body>
          </html>
        `);
      }
    } catch (error) {
      res.status(500).send("Error processing request");
    }
  });

  app.post("/api/unsubscribe/:token", async (req, res) => {
    try {
      const { email, leadId, campaignId } = req.body;
      const token = req.params.token;

      const existing = await storage.getUnsubscribeByToken(token);
      if (existing) {
        return res.json({ success: true, message: "Already unsubscribed" });
      }

      await storage.createUnsubscribe({
        email: email || "unknown@unknown.com",
        leadId,
        campaignId,
        token,
        unsubscribedAt: new Date().toISOString(),
      });

      await logActivity("unsubscribe", null, "Email unsubscribed", email);

      res.send(`
        <!DOCTYPE html>
        <html>
        <head><title>Unsubscribed</title></head>
        <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
          <h1>Successfully Unsubscribed</h1>
          <p>You have been removed from our mailing list.</p>
        </body>
        </html>
      `);
    } catch (error) {
      res.status(500).send("Error processing unsubscribe");
    }
  });

  // Blacklist Management
  app.get("/api/blacklist", async (req, res) => {
    try {
      const entries = await storage.getBlacklist();
      res.json(entries);
    } catch (error) {
      res.status(500).json({ error: "Failed to get blacklist" });
    }
  });

  app.post("/api/blacklist", async (req, res) => {
    try {
      const { type, value, reason } = req.body;
      if (!type || !value) {
        return res.status(400).json({ error: "Type and value are required" });
      }
      if (!["email", "domain"].includes(type)) {
        return res.status(400).json({ error: "Type must be email or domain" });
      }

      const entry = await storage.createBlacklistEntry({
        type,
        value,
        reason,
        createdAt: new Date().toISOString(),
      });

      await logActivity("blacklist", entry.id, "Added to blacklist", `${type}: ${value}`);
      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to add to blacklist" });
    }
  });

  app.delete("/api/blacklist/:id", async (req, res) => {
    try {
      const success = await storage.deleteBlacklistEntry(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Entry not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete entry" });
    }
  });

  // A/B Testing
  app.get("/api/campaigns/:id/variants", async (req, res) => {
    try {
      const variants = await storage.getAbTestVariants(req.params.id);
      res.json(variants);
    } catch (error) {
      res.status(500).json({ error: "Failed to get variants" });
    }
  });

  app.post("/api/campaigns/:id/variants", async (req, res) => {
    try {
      const variant = await storage.createAbTestVariant({
        ...req.body,
        campaignId: req.params.id,
      });
      await logActivity("campaign", req.params.id, "Created A/B variant", variant.variantName);
      res.json(variant);
    } catch (error) {
      res.status(500).json({ error: "Failed to create variant" });
    }
  });

  app.patch("/api/campaigns/:id/variants/:variantId", async (req, res) => {
    try {
      const variant = await storage.updateAbTestVariant(req.params.variantId, req.body);
      if (!variant) {
        return res.status(404).json({ error: "Variant not found" });
      }
      res.json(variant);
    } catch (error) {
      res.status(500).json({ error: "Failed to update variant" });
    }
  });

  app.delete("/api/campaigns/:id/variants/:variantId", async (req, res) => {
    try {
      const success = await storage.deleteAbTestVariant(req.params.variantId);
      if (!success) {
        return res.status(404).json({ error: "Variant not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete variant" });
    }
  });

  // Campaign Scheduling
  app.get("/api/scheduled-campaigns", async (req, res) => {
    try {
      const scheduled = await storage.getScheduledCampaigns();
      res.json(scheduled);
    } catch (error) {
      res.status(500).json({ error: "Failed to get scheduled campaigns" });
    }
  });

  app.post("/api/campaigns/:id/schedule", async (req, res) => {
    try {
      const { scheduledAt, timezone } = req.body;
      if (!scheduledAt) {
        return res.status(400).json({ error: "Scheduled time is required" });
      }

      const scheduled = await storage.createScheduledCampaign({
        campaignId: req.params.id,
        scheduledAt,
        timezone: timezone || "UTC",
        status: "pending",
        createdAt: new Date().toISOString(),
      });

      await storage.updateCampaign(req.params.id, { status: "scheduled", scheduledAt });
      await logActivity("campaign", req.params.id, "Scheduled campaign", `For ${scheduledAt}`);

      res.json(scheduled);
    } catch (error) {
      res.status(500).json({ error: "Failed to schedule campaign" });
    }
  });

  app.delete("/api/campaigns/:id/schedule", async (req, res) => {
    try {
      const scheduled = await storage.getScheduledCampaigns();
      const campaignSchedule = scheduled.find(s => s.campaignId === req.params.id && s.status === "pending");
      
      if (campaignSchedule) {
        await storage.updateScheduledCampaign(campaignSchedule.id, { status: "cancelled" });
      }
      
      await storage.updateCampaign(req.params.id, { status: "draft", scheduledAt: null });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to cancel schedule" });
    }
  });

  // Analytics Dashboard
  app.get("/api/analytics", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      
      let events;
      if (startDate && endDate) {
        events = await storage.getTrackingEventsByDate(startDate as string, endDate as string);
      } else {
        events = await storage.getAllTrackingEvents();
      }

      const opens = events.filter(e => e.type === "open").length;
      const clicks = events.filter(e => e.type === "click").length;
      const bounces = events.filter(e => e.type === "bounce").length;
      const unsubscribes = events.filter(e => e.type === "unsubscribe").length;

      const eventsByDay = events.reduce((acc: Record<string, { opens: number; clicks: number; bounces: number }>, event) => {
        const day = event.occurredAt.split("T")[0];
        if (!acc[day]) {
          acc[day] = { opens: 0, clicks: 0, bounces: 0 };
        }
        if (event.type === "open") acc[day].opens++;
        if (event.type === "click") acc[day].clicks++;
        if (event.type === "bounce") acc[day].bounces++;
        return acc;
      }, {});

      const chartData = Object.entries(eventsByDay)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, data]) => ({ date, ...data }));

      res.json({
        summary: { opens, clicks, bounces, unsubscribes },
        chartData,
        recentEvents: events.slice(0, 50),
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to get analytics" });
    }
  });

  // Export to CSV
  app.get("/api/export/leads", async (req, res) => {
    try {
      const leads = await storage.getLeads();
      
      const csv = [
        "id,email,first_name,last_name,company,title,phone,verification_status,created_at",
        ...leads.map(l => 
          `${l.id},"${l.email}","${l.firstName || ""}","${l.lastName || ""}","${l.company || ""}","${l.title || ""}","${l.phone || ""}",${l.verificationStatus},${l.createdAt}`
        )
      ].join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=leads.csv");
      res.send(csv);
    } catch (error) {
      res.status(500).json({ error: "Failed to export leads" });
    }
  });

  app.get("/api/export/campaigns", async (req, res) => {
    try {
      const campaigns = await storage.getCampaigns();
      
      const csv = [
        "id,name,subject,status,sent_count,open_count,click_count,bounce_count,created_at",
        ...campaigns.map(c => 
          `${c.id},"${c.name}","${c.subject}",${c.status},${c.sentCount || 0},${c.openCount || 0},${c.clickCount || 0},${c.bounceCount || 0},${c.createdAt}`
        )
      ].join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=campaigns.csv");
      res.send(csv);
    } catch (error) {
      res.status(500).json({ error: "Failed to export campaigns" });
    }
  });

  app.get("/api/export/analytics", async (req, res) => {
    try {
      const events = await storage.getAllTrackingEvents();
      
      const csv = [
        "id,campaign_id,type,occurred_at,url,user_agent",
        ...events.map(e => 
          `${e.id},${e.campaignId},${e.type},${e.occurredAt},"${e.url || ""}","${(e.userAgent || "").replace(/"/g, '""')}"`
        )
      ].join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=analytics.csv");
      res.send(csv);
    } catch (error) {
      res.status(500).json({ error: "Failed to export analytics" });
    }
  });

  // Personalization helper
  app.post("/api/personalize", async (req, res) => {
    try {
      const { template, leadId } = req.body;
      const lead = await storage.getLead(leadId);
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }

      let personalized = template;
      personalized = personalized.replace(/\{\{firstName\}\}/g, lead.firstName || "");
      personalized = personalized.replace(/\{\{lastName\}\}/g, lead.lastName || "");
      personalized = personalized.replace(/\{\{email\}\}/g, lead.email);
      personalized = personalized.replace(/\{\{company\}\}/g, lead.company || "");
      personalized = personalized.replace(/\{\{title\}\}/g, lead.title || "");
      personalized = personalized.replace(/\{\{phone\}\}/g, lead.phone || "");

      res.json({ personalized });
    } catch (error) {
      res.status(500).json({ error: "Failed to personalize" });
    }
  });

  return httpServer;
}
