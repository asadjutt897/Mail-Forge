import {
  type User,
  type InsertUser,
  type SmtpAccount,
  type InsertSmtpAccount,
  type Campaign,
  type InsertCampaign,
  type Lead,
  type InsertLead,
  type CampaignRecipient,
  type InsertCampaignRecipient,
  type VerificationJob,
  type InsertVerificationJob,
  type VerificationResult,
  type InsertVerificationResult,
  type LeadExtractionJob,
  type InsertLeadExtractionJob,
  type TrackingEvent,
  type InsertTrackingEvent,
  type ActivityLog,
  type InsertActivityLog,
  type DashboardStats,
  users,
  smtpAccounts,
  campaigns,
  leads,
  campaignRecipients,
  verificationJobs,
  verificationResults,
  leadExtractionJobs,
  trackingEvents,
  activityLogs,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, sql } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  getSmtpAccounts(): Promise<SmtpAccount[]>;
  getSmtpAccount(id: string): Promise<SmtpAccount | undefined>;
  createSmtpAccount(account: InsertSmtpAccount): Promise<SmtpAccount>;
  updateSmtpAccount(id: string, account: Partial<InsertSmtpAccount>): Promise<SmtpAccount | undefined>;
  deleteSmtpAccount(id: string): Promise<boolean>;

  getCampaigns(): Promise<Campaign[]>;
  getCampaign(id: string): Promise<Campaign | undefined>;
  createCampaign(campaign: InsertCampaign): Promise<Campaign>;
  updateCampaign(id: string, campaign: Partial<InsertCampaign>): Promise<Campaign | undefined>;
  deleteCampaign(id: string): Promise<boolean>;

  getLeads(): Promise<Lead[]>;
  getLead(id: string): Promise<Lead | undefined>;
  getLeadByEmail(email: string): Promise<Lead | undefined>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLead(id: string, lead: Partial<InsertLead>): Promise<Lead | undefined>;
  deleteLead(id: string): Promise<boolean>;
  bulkCreateLeads(leads: InsertLead[]): Promise<Lead[]>;

  getCampaignRecipients(campaignId: string): Promise<CampaignRecipient[]>;
  getCampaignRecipient(id: string): Promise<CampaignRecipient | undefined>;
  createCampaignRecipient(recipient: InsertCampaignRecipient): Promise<CampaignRecipient>;
  updateCampaignRecipient(id: string, recipient: Partial<InsertCampaignRecipient>): Promise<CampaignRecipient | undefined>;
  deleteCampaignRecipient(id: string): Promise<boolean>;

  getVerificationJobs(): Promise<VerificationJob[]>;
  getVerificationJob(id: string): Promise<VerificationJob | undefined>;
  createVerificationJob(job: InsertVerificationJob): Promise<VerificationJob>;
  updateVerificationJob(id: string, job: Partial<InsertVerificationJob>): Promise<VerificationJob | undefined>;

  getVerificationResults(jobId: string): Promise<VerificationResult[]>;
  createVerificationResult(result: InsertVerificationResult): Promise<VerificationResult>;

  getLeadExtractionJobs(): Promise<LeadExtractionJob[]>;
  getLeadExtractionJob(id: string): Promise<LeadExtractionJob | undefined>;
  createLeadExtractionJob(job: InsertLeadExtractionJob): Promise<LeadExtractionJob>;
  updateLeadExtractionJob(id: string, job: Partial<InsertLeadExtractionJob>): Promise<LeadExtractionJob | undefined>;

  getTrackingEvents(campaignId: string): Promise<TrackingEvent[]>;
  createTrackingEvent(event: InsertTrackingEvent): Promise<TrackingEvent>;

  getActivityLogs(limit?: number): Promise<ActivityLog[]>;
  createActivityLog(log: InsertActivityLog): Promise<ActivityLog>;

  getDashboardStats(): Promise<DashboardStats>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getSmtpAccounts(): Promise<SmtpAccount[]> {
    return db.select().from(smtpAccounts);
  }

  async getSmtpAccount(id: string): Promise<SmtpAccount | undefined> {
    const [account] = await db.select().from(smtpAccounts).where(eq(smtpAccounts.id, id));
    return account || undefined;
  }

  async createSmtpAccount(account: InsertSmtpAccount): Promise<SmtpAccount> {
    const [created] = await db.insert(smtpAccounts).values(account).returning();
    return created;
  }

  async updateSmtpAccount(id: string, account: Partial<InsertSmtpAccount>): Promise<SmtpAccount | undefined> {
    const [updated] = await db.update(smtpAccounts).set(account).where(eq(smtpAccounts.id, id)).returning();
    return updated || undefined;
  }

  async deleteSmtpAccount(id: string): Promise<boolean> {
    const deleted = await db.delete(smtpAccounts).where(eq(smtpAccounts.id, id)).returning();
    return deleted.length > 0;
  }

  async getCampaigns(): Promise<Campaign[]> {
    return db.select().from(campaigns).orderBy(desc(campaigns.createdAt));
  }

  async getCampaign(id: string): Promise<Campaign | undefined> {
    const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, id));
    return campaign || undefined;
  }

  async createCampaign(campaign: InsertCampaign): Promise<Campaign> {
    const [created] = await db.insert(campaigns).values(campaign).returning();
    return created;
  }

  async updateCampaign(id: string, campaign: Partial<InsertCampaign>): Promise<Campaign | undefined> {
    const [updated] = await db.update(campaigns).set(campaign).where(eq(campaigns.id, id)).returning();
    return updated || undefined;
  }

  async deleteCampaign(id: string): Promise<boolean> {
    const deleted = await db.delete(campaigns).where(eq(campaigns.id, id)).returning();
    return deleted.length > 0;
  }

  async getLeads(): Promise<Lead[]> {
    return db.select().from(leads).orderBy(desc(leads.createdAt));
  }

  async getLead(id: string): Promise<Lead | undefined> {
    const [lead] = await db.select().from(leads).where(eq(leads.id, id));
    return lead || undefined;
  }

  async getLeadByEmail(email: string): Promise<Lead | undefined> {
    const [lead] = await db.select().from(leads).where(eq(leads.email, email));
    return lead || undefined;
  }

  async createLead(lead: InsertLead): Promise<Lead> {
    const [created] = await db.insert(leads).values(lead).returning();
    return created;
  }

  async updateLead(id: string, lead: Partial<InsertLead>): Promise<Lead | undefined> {
    const [updated] = await db.update(leads).set(lead).where(eq(leads.id, id)).returning();
    return updated || undefined;
  }

  async deleteLead(id: string): Promise<boolean> {
    const deleted = await db.delete(leads).where(eq(leads.id, id)).returning();
    return deleted.length > 0;
  }

  async bulkCreateLeads(leadsData: InsertLead[]): Promise<Lead[]> {
    if (leadsData.length === 0) return [];
    const created = await db.insert(leads).values(leadsData).returning();
    return created;
  }

  async getCampaignRecipients(campaignId: string): Promise<CampaignRecipient[]> {
    return db.select().from(campaignRecipients).where(eq(campaignRecipients.campaignId, campaignId));
  }

  async getCampaignRecipient(id: string): Promise<CampaignRecipient | undefined> {
    const [recipient] = await db.select().from(campaignRecipients).where(eq(campaignRecipients.id, id));
    return recipient || undefined;
  }

  async createCampaignRecipient(recipient: InsertCampaignRecipient): Promise<CampaignRecipient> {
    const [created] = await db.insert(campaignRecipients).values(recipient).returning();
    return created;
  }

  async updateCampaignRecipient(id: string, recipient: Partial<InsertCampaignRecipient>): Promise<CampaignRecipient | undefined> {
    const [updated] = await db.update(campaignRecipients).set(recipient).where(eq(campaignRecipients.id, id)).returning();
    return updated || undefined;
  }

  async deleteCampaignRecipient(id: string): Promise<boolean> {
    const deleted = await db.delete(campaignRecipients).where(eq(campaignRecipients.id, id)).returning();
    return deleted.length > 0;
  }

  async getVerificationJobs(): Promise<VerificationJob[]> {
    return db.select().from(verificationJobs).orderBy(desc(verificationJobs.createdAt));
  }

  async getVerificationJob(id: string): Promise<VerificationJob | undefined> {
    const [job] = await db.select().from(verificationJobs).where(eq(verificationJobs.id, id));
    return job || undefined;
  }

  async createVerificationJob(job: InsertVerificationJob): Promise<VerificationJob> {
    const [created] = await db.insert(verificationJobs).values(job).returning();
    return created;
  }

  async updateVerificationJob(id: string, job: Partial<InsertVerificationJob>): Promise<VerificationJob | undefined> {
    const [updated] = await db.update(verificationJobs).set(job).where(eq(verificationJobs.id, id)).returning();
    return updated || undefined;
  }

  async getVerificationResults(jobId: string): Promise<VerificationResult[]> {
    return db.select().from(verificationResults).where(eq(verificationResults.jobId, jobId));
  }

  async createVerificationResult(result: InsertVerificationResult): Promise<VerificationResult> {
    const [created] = await db.insert(verificationResults).values(result).returning();
    return created;
  }

  async getLeadExtractionJobs(): Promise<LeadExtractionJob[]> {
    return db.select().from(leadExtractionJobs).orderBy(desc(leadExtractionJobs.createdAt));
  }

  async getLeadExtractionJob(id: string): Promise<LeadExtractionJob | undefined> {
    const [job] = await db.select().from(leadExtractionJobs).where(eq(leadExtractionJobs.id, id));
    return job || undefined;
  }

  async createLeadExtractionJob(job: InsertLeadExtractionJob): Promise<LeadExtractionJob> {
    const [created] = await db.insert(leadExtractionJobs).values(job).returning();
    return created;
  }

  async updateLeadExtractionJob(id: string, job: Partial<InsertLeadExtractionJob>): Promise<LeadExtractionJob | undefined> {
    const [updated] = await db.update(leadExtractionJobs).set(job).where(eq(leadExtractionJobs.id, id)).returning();
    return updated || undefined;
  }

  async getTrackingEvents(campaignId: string): Promise<TrackingEvent[]> {
    return db.select().from(trackingEvents).where(eq(trackingEvents.campaignId, campaignId));
  }

  async createTrackingEvent(event: InsertTrackingEvent): Promise<TrackingEvent> {
    const [created] = await db.insert(trackingEvents).values(event).returning();
    return created;
  }

  async getActivityLogs(limit: number = 50): Promise<ActivityLog[]> {
    return db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(limit);
  }

  async createActivityLog(log: InsertActivityLog): Promise<ActivityLog> {
    const [created] = await db.insert(activityLogs).values(log).returning();
    return created;
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const [leadCount] = await db.select({ count: sql<number>`count(*)::int` }).from(leads);
    const [campaignCount] = await db.select({ count: sql<number>`count(*)::int` }).from(campaigns);
    
    const [emailStats] = await db.select({
      sentCount: sql<number>`COALESCE(SUM(sent_count), 0)::int`,
      openCount: sql<number>`COALESCE(SUM(open_count), 0)::int`,
      clickCount: sql<number>`COALESCE(SUM(click_count), 0)::int`,
      bounceCount: sql<number>`COALESCE(SUM(bounce_count), 0)::int`,
    }).from(campaigns);

    const [verifiedCount] = await db.select({ count: sql<number>`count(*)::int` }).from(leads).where(eq(leads.verificationStatus, "valid"));
    const [invalidCount] = await db.select({ count: sql<number>`count(*)::int` }).from(leads).where(eq(leads.verificationStatus, "invalid"));

    const emailsSent = emailStats?.sentCount || 0;
    const openRate = emailsSent > 0 ? Math.round((emailStats?.openCount || 0) / emailsSent * 100) : 0;
    const clickRate = emailsSent > 0 ? Math.round((emailStats?.clickCount || 0) / emailsSent * 100) : 0;
    const bounceRate = emailsSent > 0 ? Math.round((emailStats?.bounceCount || 0) / emailsSent * 100) : 0;

    return {
      totalLeads: leadCount?.count || 0,
      totalCampaigns: campaignCount?.count || 0,
      emailsSent,
      openRate,
      clickRate,
      bounceRate,
      verifiedEmails: verifiedCount?.count || 0,
      invalidEmails: invalidCount?.count || 0,
    };
  }
}

export const storage = new DatabaseStorage();
