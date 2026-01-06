import {
  type User,
  type InsertUser,
  type SmtpAccount,
  type InsertSmtpAccount,
  type Campaign,
  type InsertCampaign,
  type Lead,
  type InsertLead,
  type LeadList,
  type InsertLeadList,
  type LeadListMembership,
  type InsertLeadListMembership,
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
  type EmailQueue,
  type InsertEmailQueue,
  type EmailTemplate,
  type InsertEmailTemplate,
  type EmailSequence,
  type InsertEmailSequence,
  type SequenceStep,
  type InsertSequenceStep,
  type SequenceEnrollment,
  type InsertSequenceEnrollment,
  type Unsubscribe,
  type InsertUnsubscribe,
  type Blacklist,
  type InsertBlacklist,
  type AbTestVariant,
  type InsertAbTestVariant,
  type ScheduledCampaign,
  type InsertScheduledCampaign,
  type EmailLog,
  type InsertEmailLog,
  type SmtpQuotaTracking,
  type InsertSmtpQuotaTracking,
  type SmtpRotationState,
  type InsertSmtpRotationState,
  type DashboardStatsCache,
  type InsertDashboardStatsCache,
  type WarmupDayTracking,
  type InsertWarmupDayTracking,
  users,
  smtpAccounts,
  campaigns,
  leads,
  leadLists,
  leadListMemberships,
  campaignRecipients,
  verificationJobs,
  verificationResults,
  leadExtractionJobs,
  trackingEvents,
  activityLogs,
  emailQueue,
  emailTemplates,
  emailSequences,
  sequenceSteps,
  sequenceEnrollments,
  unsubscribes,
  blacklist,
  abTestVariants,
  scheduledCampaigns,
  emailLogs,
  smtpQuotaTracking,
  smtpRotationState,
  dashboardStatsCache,
  warmupDayTracking,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, sql, and, asc, or, like, gte, lte } from "drizzle-orm";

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

  getLeadLists(): Promise<LeadList[]>;
  getLeadList(id: string): Promise<LeadList | undefined>;
  createLeadList(list: InsertLeadList): Promise<LeadList>;
  updateLeadList(id: string, list: Partial<InsertLeadList>): Promise<LeadList | undefined>;
  deleteLeadList(id: string): Promise<boolean>;
  getLeadsByListId(listId: string): Promise<Lead[]>;
  
  // Lead List Membership methods (many-to-many)
  addLeadToList(leadId: string, listId: string): Promise<LeadListMembership>;
  removeLeadFromList(leadId: string, listId: string): Promise<boolean>;
  getListsForLead(leadId: string): Promise<LeadListMembership[]>;
  getLeadMembershipsByListId(listId: string): Promise<LeadListMembership[]>;
  isLeadInList(leadId: string, listId: string): Promise<boolean>;
  getAllLeadMemberships(): Promise<LeadListMembership[]>;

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

  getEmailQueue(status?: string): Promise<EmailQueue[]>;
  createEmailQueueItem(item: InsertEmailQueue): Promise<EmailQueue>;
  bulkCreateEmailQueueItems(items: InsertEmailQueue[]): Promise<EmailQueue[]>;
  updateEmailQueueItem(id: string, item: Partial<InsertEmailQueue>): Promise<EmailQueue | undefined>;
  getNextQueuedEmail(smtpAccountId?: string): Promise<EmailQueue | undefined>;
  getActiveSmtpAccountsForRotation(): Promise<SmtpAccount[]>;

  getEmailTemplates(): Promise<EmailTemplate[]>;
  getEmailTemplate(id: string): Promise<EmailTemplate | undefined>;
  createEmailTemplate(template: InsertEmailTemplate): Promise<EmailTemplate>;
  updateEmailTemplate(id: string, template: Partial<InsertEmailTemplate>): Promise<EmailTemplate | undefined>;
  deleteEmailTemplate(id: string): Promise<boolean>;

  getEmailSequences(): Promise<EmailSequence[]>;
  getEmailSequence(id: string): Promise<EmailSequence | undefined>;
  createEmailSequence(sequence: InsertEmailSequence): Promise<EmailSequence>;
  updateEmailSequence(id: string, sequence: Partial<InsertEmailSequence>): Promise<EmailSequence | undefined>;
  deleteEmailSequence(id: string): Promise<boolean>;

  getSequenceSteps(sequenceId: string): Promise<SequenceStep[]>;
  createSequenceStep(step: InsertSequenceStep): Promise<SequenceStep>;
  updateSequenceStep(id: string, step: Partial<InsertSequenceStep>): Promise<SequenceStep | undefined>;
  deleteSequenceStep(id: string): Promise<boolean>;

  getSequenceEnrollments(sequenceId?: string): Promise<SequenceEnrollment[]>;
  getSequenceEnrollment(id: string): Promise<SequenceEnrollment | undefined>;
  createSequenceEnrollment(enrollment: InsertSequenceEnrollment): Promise<SequenceEnrollment>;
  updateSequenceEnrollment(id: string, enrollment: Partial<InsertSequenceEnrollment>): Promise<SequenceEnrollment | undefined>;
  getActiveEnrollmentsForSending(): Promise<SequenceEnrollment[]>;
  lockEnrollmentForProcessing(id: string): Promise<boolean>;
  unlockEnrollment(id: string): Promise<void>;

  getUnsubscribes(): Promise<Unsubscribe[]>;
  getUnsubscribeByEmail(email: string): Promise<Unsubscribe | undefined>;
  getUnsubscribeByToken(token: string): Promise<Unsubscribe | undefined>;
  createUnsubscribe(unsub: InsertUnsubscribe): Promise<Unsubscribe>;
  isEmailUnsubscribed(email: string): Promise<boolean>;

  getBlacklist(): Promise<Blacklist[]>;
  createBlacklistEntry(entry: InsertBlacklist): Promise<Blacklist>;
  deleteBlacklistEntry(id: string): Promise<boolean>;
  isEmailBlacklisted(email: string): Promise<boolean>;

  getAbTestVariants(campaignId: string): Promise<AbTestVariant[]>;
  createAbTestVariant(variant: InsertAbTestVariant): Promise<AbTestVariant>;
  updateAbTestVariant(id: string, variant: Partial<InsertAbTestVariant>): Promise<AbTestVariant | undefined>;
  deleteAbTestVariant(id: string): Promise<boolean>;

  getScheduledCampaigns(): Promise<ScheduledCampaign[]>;
  createScheduledCampaign(scheduled: InsertScheduledCampaign): Promise<ScheduledCampaign>;
  updateScheduledCampaign(id: string, scheduled: Partial<InsertScheduledCampaign>): Promise<ScheduledCampaign | undefined>;
  getPendingScheduledCampaigns(): Promise<ScheduledCampaign[]>;

  getAllTrackingEvents(): Promise<TrackingEvent[]>;
  getTrackingEventsByDate(startDate: string, endDate: string): Promise<TrackingEvent[]>;

  getEmailLogs(limit?: number): Promise<EmailLog[]>;
  createEmailLog(log: InsertEmailLog): Promise<EmailLog>;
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

  async getLeadLists(): Promise<LeadList[]> {
    return db.select().from(leadLists).orderBy(desc(leadLists.createdAt));
  }

  async getLeadList(id: string): Promise<LeadList | undefined> {
    const [list] = await db.select().from(leadLists).where(eq(leadLists.id, id));
    return list || undefined;
  }

  async createLeadList(list: InsertLeadList): Promise<LeadList> {
    const [created] = await db.insert(leadLists).values(list).returning();
    return created;
  }

  async updateLeadList(id: string, list: Partial<InsertLeadList>): Promise<LeadList | undefined> {
    const [updated] = await db.update(leadLists).set(list).where(eq(leadLists.id, id)).returning();
    return updated || undefined;
  }

  async deleteLeadList(id: string): Promise<boolean> {
    // Cascade delete: remove all memberships for this list first
    await db.delete(leadListMemberships).where(eq(leadListMemberships.listId, id));
    // Also update legacy listId field
    await db.update(leads).set({ listId: null }).where(eq(leads.listId, id));
    const deleted = await db.delete(leadLists).where(eq(leadLists.id, id)).returning();
    return deleted.length > 0;
  }

  async getLeadsByListId(listId: string): Promise<Lead[]> {
    // Get leads using the junction table
    const memberships = await db.select().from(leadListMemberships).where(eq(leadListMemberships.listId, listId));
    if (memberships.length === 0) return [];
    
    const leadIds = memberships.map((m: { leadId: string }) => m.leadId);
    const result = await db.select().from(leads).where(
      or(...leadIds.map((id: string) => eq(leads.id, id)))
    ).orderBy(desc(leads.createdAt));
    return result;
  }

  async addLeadToList(leadId: string, listId: string): Promise<LeadListMembership> {
    // Check if membership already exists to prevent duplicates
    const existing = await this.isLeadInList(leadId, listId);
    if (existing) {
      // Return existing membership instead of creating duplicate
      const [existingMembership] = await db.select().from(leadListMemberships).where(
        and(eq(leadListMemberships.leadId, leadId), eq(leadListMemberships.listId, listId))
      );
      return existingMembership;
    }
    
    const [membership] = await db.insert(leadListMemberships).values({
      leadId,
      listId,
      addedAt: new Date().toISOString(),
    }).returning();
    
    // Update list count
    await db.update(leadLists)
      .set({ leadCount: sql`${leadLists.leadCount} + 1` })
      .where(eq(leadLists.id, listId));
    
    return membership;
  }

  async removeLeadFromList(leadId: string, listId: string): Promise<boolean> {
    const deleted = await db.delete(leadListMemberships).where(
      and(eq(leadListMemberships.leadId, leadId), eq(leadListMemberships.listId, listId))
    ).returning();
    
    if (deleted.length > 0) {
      // Update list count
      await db.update(leadLists)
        .set({ leadCount: sql`GREATEST(${leadLists.leadCount} - 1, 0)` })
        .where(eq(leadLists.id, listId));
      return true;
    }
    return false;
  }

  async getListsForLead(leadId: string): Promise<LeadListMembership[]> {
    return db.select().from(leadListMemberships).where(eq(leadListMemberships.leadId, leadId));
  }

  async getLeadMembershipsByListId(listId: string): Promise<LeadListMembership[]> {
    return db.select().from(leadListMemberships).where(eq(leadListMemberships.listId, listId));
  }

  async isLeadInList(leadId: string, listId: string): Promise<boolean> {
    const [membership] = await db.select().from(leadListMemberships).where(
      and(eq(leadListMemberships.leadId, leadId), eq(leadListMemberships.listId, listId))
    );
    return !!membership;
  }

  async getAllLeadMemberships(): Promise<LeadListMembership[]> {
    return db.select().from(leadListMemberships);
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
    if (lead.listId) {
      await db.update(leadLists)
        .set({ leadCount: sql`${leadLists.leadCount} + 1` })
        .where(eq(leadLists.id, lead.listId));
    }
    return created;
  }

  async updateLead(id: string, lead: Partial<InsertLead>): Promise<Lead | undefined> {
    const [updated] = await db.update(leads).set(lead).where(eq(leads.id, id)).returning();
    return updated || undefined;
  }

  async deleteLead(id: string): Promise<boolean> {
    const [existing] = await db.select().from(leads).where(eq(leads.id, id));
    if (existing?.listId) {
      await db.update(leadLists)
        .set({ leadCount: sql`GREATEST(${leadLists.leadCount} - 1, 0)` })
        .where(eq(leadLists.id, existing.listId));
    }
    const deleted = await db.delete(leads).where(eq(leads.id, id)).returning();
    return deleted.length > 0;
  }

  async bulkCreateLeads(leadsData: InsertLead[]): Promise<Lead[]> {
    if (leadsData.length === 0) return [];
    const created = await db.insert(leads).values(leadsData).returning();
    const listCounts: Record<string, number> = {};
    for (const lead of leadsData) {
      if (lead.listId) {
        listCounts[lead.listId] = (listCounts[lead.listId] || 0) + 1;
      }
    }
    for (const [listId, count] of Object.entries(listCounts)) {
      await db.update(leadLists)
        .set({ leadCount: sql`${leadLists.leadCount} + ${count}` })
        .where(eq(leadLists.id, listId));
    }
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

  async getEmailQueue(status?: string): Promise<EmailQueue[]> {
    if (status) {
      return db.select().from(emailQueue).where(eq(emailQueue.status, status)).orderBy(asc(emailQueue.priority), asc(emailQueue.createdAt));
    }
    return db.select().from(emailQueue).orderBy(asc(emailQueue.priority), asc(emailQueue.createdAt));
  }

  async createEmailQueueItem(item: InsertEmailQueue): Promise<EmailQueue> {
    const [created] = await db.insert(emailQueue).values(item).returning();
    return created;
  }

  async bulkCreateEmailQueueItems(items: InsertEmailQueue[]): Promise<EmailQueue[]> {
    if (items.length === 0) return [];
    const created = await db.insert(emailQueue).values(items).returning();
    return created;
  }

  async updateEmailQueueItem(id: string, item: Partial<InsertEmailQueue>): Promise<EmailQueue | undefined> {
    const [updated] = await db.update(emailQueue).set(item).where(eq(emailQueue.id, id)).returning();
    return updated || undefined;
  }

  async getNextQueuedEmail(smtpAccountId?: string): Promise<EmailQueue | undefined> {
    if (smtpAccountId) {
      const [item] = await db.select().from(emailQueue)
        .where(and(eq(emailQueue.status, "queued"), eq(emailQueue.smtpAccountId, smtpAccountId)))
        .orderBy(asc(emailQueue.priority), asc(emailQueue.createdAt))
        .limit(1);
      return item || undefined;
    }
    const [item] = await db.select().from(emailQueue)
      .where(eq(emailQueue.status, "queued"))
      .orderBy(asc(emailQueue.priority), asc(emailQueue.createdAt))
      .limit(1);
    return item || undefined;
  }

  async getActiveSmtpAccountsForRotation(): Promise<SmtpAccount[]> {
    return db.select().from(smtpAccounts)
      .where(and(eq(smtpAccounts.isActive, true), eq(smtpAccounts.isVerified, true)))
      .orderBy(asc(smtpAccounts.rotationPriority));
  }

  async getEmailTemplates(): Promise<EmailTemplate[]> {
    return db.select().from(emailTemplates).orderBy(desc(emailTemplates.createdAt));
  }

  async getEmailTemplate(id: string): Promise<EmailTemplate | undefined> {
    const [template] = await db.select().from(emailTemplates).where(eq(emailTemplates.id, id));
    return template || undefined;
  }

  async createEmailTemplate(template: InsertEmailTemplate): Promise<EmailTemplate> {
    const [created] = await db.insert(emailTemplates).values(template).returning();
    return created;
  }

  async updateEmailTemplate(id: string, template: Partial<InsertEmailTemplate>): Promise<EmailTemplate | undefined> {
    const [updated] = await db.update(emailTemplates).set({ ...template, updatedAt: new Date().toISOString() }).where(eq(emailTemplates.id, id)).returning();
    return updated || undefined;
  }

  async deleteEmailTemplate(id: string): Promise<boolean> {
    const deleted = await db.delete(emailTemplates).where(eq(emailTemplates.id, id)).returning();
    return deleted.length > 0;
  }

  async getEmailSequences(): Promise<EmailSequence[]> {
    return db.select().from(emailSequences).orderBy(desc(emailSequences.createdAt));
  }

  async getEmailSequence(id: string): Promise<EmailSequence | undefined> {
    const [sequence] = await db.select().from(emailSequences).where(eq(emailSequences.id, id));
    return sequence || undefined;
  }

  async createEmailSequence(sequence: InsertEmailSequence): Promise<EmailSequence> {
    const [created] = await db.insert(emailSequences).values(sequence).returning();
    return created;
  }

  async updateEmailSequence(id: string, sequence: Partial<InsertEmailSequence>): Promise<EmailSequence | undefined> {
    const [updated] = await db.update(emailSequences).set(sequence).where(eq(emailSequences.id, id)).returning();
    return updated || undefined;
  }

  async deleteEmailSequence(id: string): Promise<boolean> {
    await db.delete(sequenceSteps).where(eq(sequenceSteps.sequenceId, id));
    const deleted = await db.delete(emailSequences).where(eq(emailSequences.id, id)).returning();
    return deleted.length > 0;
  }

  async getSequenceSteps(sequenceId: string): Promise<SequenceStep[]> {
    return db.select().from(sequenceSteps).where(eq(sequenceSteps.sequenceId, sequenceId)).orderBy(asc(sequenceSteps.stepOrder));
  }

  async createSequenceStep(step: InsertSequenceStep): Promise<SequenceStep> {
    const [created] = await db.insert(sequenceSteps).values(step).returning();
    return created;
  }

  async updateSequenceStep(id: string, step: Partial<InsertSequenceStep>): Promise<SequenceStep | undefined> {
    const [updated] = await db.update(sequenceSteps).set(step).where(eq(sequenceSteps.id, id)).returning();
    return updated || undefined;
  }

  async deleteSequenceStep(id: string): Promise<boolean> {
    const deleted = await db.delete(sequenceSteps).where(eq(sequenceSteps.id, id)).returning();
    return deleted.length > 0;
  }

  async getSequenceEnrollments(sequenceId?: string): Promise<SequenceEnrollment[]> {
    if (sequenceId) {
      return db.select().from(sequenceEnrollments).where(eq(sequenceEnrollments.sequenceId, sequenceId));
    }
    return db.select().from(sequenceEnrollments);
  }

  async getSequenceEnrollment(id: string): Promise<SequenceEnrollment | undefined> {
    const [enrollment] = await db.select().from(sequenceEnrollments).where(eq(sequenceEnrollments.id, id));
    return enrollment || undefined;
  }

  async createSequenceEnrollment(enrollment: InsertSequenceEnrollment): Promise<SequenceEnrollment> {
    const [created] = await db.insert(sequenceEnrollments).values(enrollment).returning();
    return created;
  }

  async updateSequenceEnrollment(id: string, enrollment: Partial<InsertSequenceEnrollment>): Promise<SequenceEnrollment | undefined> {
    const [updated] = await db.update(sequenceEnrollments).set(enrollment).where(eq(sequenceEnrollments.id, id)).returning();
    return updated || undefined;
  }

  async getActiveEnrollmentsForSending(): Promise<SequenceEnrollment[]> {
    const now = new Date().toISOString();
    // Only get enrollments that are not currently being processed (prevents double-sends)
    return db.select().from(sequenceEnrollments)
      .where(and(
        eq(sequenceEnrollments.status, "active"),
        lte(sequenceEnrollments.nextSendAt, now),
        or(
          eq(sequenceEnrollments.isProcessing, false),
          sql`${sequenceEnrollments.isProcessing} IS NULL`
        )
      ));
  }
  
  async lockEnrollmentForProcessing(id: string): Promise<boolean> {
    const [updated] = await db.update(sequenceEnrollments)
      .set({ 
        isProcessing: true, 
        processingStartedAt: new Date().toISOString() 
      })
      .where(and(
        eq(sequenceEnrollments.id, id),
        or(
          eq(sequenceEnrollments.isProcessing, false),
          sql`${sequenceEnrollments.isProcessing} IS NULL`
        )
      ))
      .returning();
    return !!updated;
  }
  
  async unlockEnrollment(id: string): Promise<void> {
    await db.update(sequenceEnrollments)
      .set({ isProcessing: false, processingStartedAt: null })
      .where(eq(sequenceEnrollments.id, id));
  }

  async getUnsubscribes(): Promise<Unsubscribe[]> {
    return db.select().from(unsubscribes).orderBy(desc(unsubscribes.unsubscribedAt));
  }

  async getUnsubscribeByEmail(email: string): Promise<Unsubscribe | undefined> {
    const [unsub] = await db.select().from(unsubscribes).where(eq(unsubscribes.email, email.toLowerCase()));
    return unsub || undefined;
  }

  async getUnsubscribeByToken(token: string): Promise<Unsubscribe | undefined> {
    const [unsub] = await db.select().from(unsubscribes).where(eq(unsubscribes.token, token));
    return unsub || undefined;
  }

  async createUnsubscribe(unsub: InsertUnsubscribe): Promise<Unsubscribe> {
    const [created] = await db.insert(unsubscribes).values({ ...unsub, email: unsub.email.toLowerCase() }).returning();
    return created;
  }

  async isEmailUnsubscribed(email: string): Promise<boolean> {
    const unsub = await this.getUnsubscribeByEmail(email);
    return !!unsub;
  }

  async getBlacklist(): Promise<Blacklist[]> {
    return db.select().from(blacklist).orderBy(desc(blacklist.createdAt));
  }

  async createBlacklistEntry(entry: InsertBlacklist): Promise<Blacklist> {
    const [created] = await db.insert(blacklist).values({ ...entry, value: entry.value.toLowerCase() }).returning();
    return created;
  }

  async deleteBlacklistEntry(id: string): Promise<boolean> {
    const deleted = await db.delete(blacklist).where(eq(blacklist.id, id)).returning();
    return deleted.length > 0;
  }

  async isEmailBlacklisted(email: string): Promise<boolean> {
    const emailLower = email.toLowerCase();
    const domain = emailLower.split("@")[1];
    const entries = await db.select().from(blacklist).where(
      or(
        and(eq(blacklist.type, "email"), eq(blacklist.value, emailLower)),
        and(eq(blacklist.type, "domain"), eq(blacklist.value, domain))
      )
    );
    return entries.length > 0;
  }

  async getAbTestVariants(campaignId: string): Promise<AbTestVariant[]> {
    return db.select().from(abTestVariants).where(eq(abTestVariants.campaignId, campaignId));
  }

  async createAbTestVariant(variant: InsertAbTestVariant): Promise<AbTestVariant> {
    const [created] = await db.insert(abTestVariants).values(variant).returning();
    return created;
  }

  async updateAbTestVariant(id: string, variant: Partial<InsertAbTestVariant>): Promise<AbTestVariant | undefined> {
    const [updated] = await db.update(abTestVariants).set(variant).where(eq(abTestVariants.id, id)).returning();
    return updated || undefined;
  }

  async deleteAbTestVariant(id: string): Promise<boolean> {
    const deleted = await db.delete(abTestVariants).where(eq(abTestVariants.id, id)).returning();
    return deleted.length > 0;
  }

  async getScheduledCampaigns(): Promise<ScheduledCampaign[]> {
    return db.select().from(scheduledCampaigns).orderBy(asc(scheduledCampaigns.scheduledAt));
  }

  async createScheduledCampaign(scheduled: InsertScheduledCampaign): Promise<ScheduledCampaign> {
    const [created] = await db.insert(scheduledCampaigns).values(scheduled).returning();
    return created;
  }

  async updateScheduledCampaign(id: string, scheduled: Partial<InsertScheduledCampaign>): Promise<ScheduledCampaign | undefined> {
    const [updated] = await db.update(scheduledCampaigns).set(scheduled).where(eq(scheduledCampaigns.id, id)).returning();
    return updated || undefined;
  }

  async getPendingScheduledCampaigns(): Promise<ScheduledCampaign[]> {
    const now = new Date().toISOString();
    return db.select().from(scheduledCampaigns)
      .where(and(eq(scheduledCampaigns.status, "pending"), lte(scheduledCampaigns.scheduledAt, now)));
  }

  async getAllTrackingEvents(): Promise<TrackingEvent[]> {
    return db.select().from(trackingEvents).orderBy(desc(trackingEvents.occurredAt));
  }

  async getTrackingEventsByDate(startDate: string, endDate: string): Promise<TrackingEvent[]> {
    return db.select().from(trackingEvents)
      .where(and(gte(trackingEvents.occurredAt, startDate), lte(trackingEvents.occurredAt, endDate)))
      .orderBy(desc(trackingEvents.occurredAt));
  }

  async getEmailLogs(limit: number = 100): Promise<EmailLog[]> {
    return db.select().from(emailLogs).orderBy(desc(emailLogs.sentAt)).limit(limit);
  }

  async createEmailLog(log: InsertEmailLog): Promise<EmailLog> {
    const [created] = await db.insert(emailLogs).values(log).returning();
    return created;
  }
  
  // SMTP Quota Tracking
  async getSmtpQuotaForDate(smtpAccountId: string, dateKey: string): Promise<SmtpQuotaTracking | undefined> {
    const [quota] = await db.select().from(smtpQuotaTracking)
      .where(and(
        eq(smtpQuotaTracking.smtpAccountId, smtpAccountId),
        eq(smtpQuotaTracking.dateKey, dateKey)
      ));
    return quota || undefined;
  }
  
  async incrementSmtpQuota(smtpAccountId: string): Promise<void> {
    const now = new Date();
    const dateKey = now.toISOString().split('T')[0]; // YYYY-MM-DD (UTC-based for consistency)
    const hourKey = `${dateKey}-${now.getUTCHours().toString().padStart(2, '0')}`; // YYYY-MM-DD-HH
    
    // Use upsert pattern: try to find and update, or insert if not exists
    const [existing] = await db.select().from(smtpQuotaTracking)
      .where(and(
        eq(smtpQuotaTracking.smtpAccountId, smtpAccountId),
        eq(smtpQuotaTracking.dateKey, dateKey)
      ))
      .limit(1);
    
    if (existing) {
      // Check if we need to reset hourly count (new hour)
      if (existing.hourKey !== hourKey) {
        await db.update(smtpQuotaTracking)
          .set({ 
            dailyCount: sql`${smtpQuotaTracking.dailyCount} + 1`,
            hourlyCount: 1,
            hourKey,
            lastSentAt: now.toISOString()
          })
          .where(eq(smtpQuotaTracking.id, existing.id));
      } else {
        await db.update(smtpQuotaTracking)
          .set({ 
            dailyCount: sql`${smtpQuotaTracking.dailyCount} + 1`,
            hourlyCount: sql`${smtpQuotaTracking.hourlyCount} + 1`,
            lastSentAt: now.toISOString()
          })
          .where(eq(smtpQuotaTracking.id, existing.id));
      }
    } else {
      // Insert new record for today
      try {
        await db.insert(smtpQuotaTracking).values({
          smtpAccountId,
          dateKey,
          hourKey,
          dailyCount: 1,
          hourlyCount: 1,
          lastSentAt: now.toISOString(),
          createdAt: now.toISOString(),
        });
      } catch {
        // Race condition: another process inserted first, update instead
        await db.update(smtpQuotaTracking)
          .set({ 
            dailyCount: sql`${smtpQuotaTracking.dailyCount} + 1`,
            hourlyCount: sql`${smtpQuotaTracking.hourlyCount} + 1`,
            lastSentAt: now.toISOString()
          })
          .where(and(
            eq(smtpQuotaTracking.smtpAccountId, smtpAccountId),
            eq(smtpQuotaTracking.dateKey, dateKey)
          ));
      }
    }
  }
  
  async getDailyEmailCount(smtpAccountId: string): Promise<number> {
    const dateKey = new Date().toISOString().split('T')[0];
    const quota = await this.getSmtpQuotaForDate(smtpAccountId, dateKey);
    return quota?.dailyCount || 0;
  }
  
  async getHourlyEmailCount(smtpAccountId: string): Promise<number> {
    const now = new Date();
    const dateKey = now.toISOString().split('T')[0];
    const hourKey = `${dateKey}-${now.getUTCHours().toString().padStart(2, '0')}`;
    const quota = await this.getSmtpQuotaForDate(smtpAccountId, dateKey);
    if (quota?.hourKey === hourKey) {
      return quota.hourlyCount || 0;
    }
    return 0; // Different hour, count is 0
  }
  
  // SMTP Rotation State
  async getRotationState(campaignId: string | null): Promise<SmtpRotationState | undefined> {
    if (campaignId) {
      const [state] = await db.select().from(smtpRotationState)
        .where(eq(smtpRotationState.campaignId, campaignId));
      return state || undefined;
    } else {
      const [state] = await db.select().from(smtpRotationState)
        .where(sql`${smtpRotationState.campaignId} IS NULL`);
      return state || undefined;
    }
  }
  
  async updateRotationState(campaignId: string | null, currentIndex: number): Promise<void> {
    const now = new Date().toISOString();
    const existing = await this.getRotationState(campaignId);
    if (existing) {
      await db.update(smtpRotationState)
        .set({ currentSmtpIndex: currentIndex, lastRotatedAt: now, updatedAt: now })
        .where(eq(smtpRotationState.id, existing.id));
    } else {
      await db.insert(smtpRotationState).values({
        campaignId,
        currentSmtpIndex: currentIndex,
        lastRotatedAt: now,
        updatedAt: now,
      });
    }
  }
  
  // Dashboard Stats Cache
  async getCachedDashboardStats(): Promise<DashboardStatsCache | undefined> {
    const now = new Date().toISOString();
    const [cache] = await db.select().from(dashboardStatsCache)
      .where(gte(dashboardStatsCache.expiresAt, now))
      .limit(1);
    return cache || undefined;
  }
  
  async setCachedDashboardStats(stats: Omit<InsertDashboardStatsCache, 'cachedAt' | 'expiresAt'>, ttlMinutes: number = 5): Promise<void> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);
    
    // Clear old cache entries
    await db.delete(dashboardStatsCache);
    
    await db.insert(dashboardStatsCache).values({
      ...stats,
      cachedAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
    });
  }
  
  // Warmup Day Tracking
  async getWarmupDaysInStage(smtpAccountId: string, warmupStage: number): Promise<WarmupDayTracking[]> {
    return db.select().from(warmupDayTracking)
      .where(and(
        eq(warmupDayTracking.smtpAccountId, smtpAccountId),
        eq(warmupDayTracking.warmupStage, warmupStage)
      ))
      .orderBy(asc(warmupDayTracking.dayNumber));
  }
  
  async recordWarmupDay(smtpAccountId: string, warmupStage: number, emailsSent: number): Promise<void> {
    const dateKey = new Date().toISOString().split('T')[0];
    
    // Check if we already recorded today
    const [existing] = await db.select().from(warmupDayTracking)
      .where(and(
        eq(warmupDayTracking.smtpAccountId, smtpAccountId),
        eq(warmupDayTracking.warmupStage, warmupStage),
        eq(warmupDayTracking.dateKey, dateKey)
      ));
    
    if (existing) {
      // Update email count for today
      await db.update(warmupDayTracking)
        .set({ emailsSent: sql`${warmupDayTracking.emailsSent} + ${emailsSent}` })
        .where(eq(warmupDayTracking.id, existing.id));
    } else {
      // Get the next day number for this stage
      const daysInStage = await this.getWarmupDaysInStage(smtpAccountId, warmupStage);
      const nextDayNumber = daysInStage.length + 1;
      
      await db.insert(warmupDayTracking).values({
        smtpAccountId,
        warmupStage,
        dayNumber: nextDayNumber,
        dateKey,
        emailsSent,
        createdAt: new Date().toISOString(),
      });
    }
  }
  
  async getActualWarmupDaysCompleted(smtpAccountId: string, warmupStage: number): Promise<number> {
    const days = await this.getWarmupDaysInStage(smtpAccountId, warmupStage);
    // Only count days where emails were actually sent
    return days.filter(d => (d.emailsSent || 0) > 0).length;
  }
  
  // Email Queue retry methods
  async getRetryableQueueItems(): Promise<EmailQueue[]> {
    const now = new Date().toISOString();
    return db.select().from(emailQueue)
      .where(and(
        eq(emailQueue.status, "retry_pending"),
        or(
          sql`${emailQueue.nextRetryAt} IS NULL`,
          lte(emailQueue.nextRetryAt, now)
        )
      ))
      .orderBy(asc(emailQueue.priority));
  }
  
  async markQueueItemForRetry(id: string, errorMessage: string): Promise<void> {
    const [item] = await db.select().from(emailQueue).where(eq(emailQueue.id, id));
    if (!item) return;
    
    const attempts = (item.attempts || 0) + 1;
    const maxAttempts = item.maxAttempts || 3;
    
    if (attempts >= maxAttempts) {
      // Max retries reached, mark as failed
      await db.update(emailQueue)
        .set({ 
          status: "failed", 
          attempts, 
          errorMessage,
          processedAt: new Date().toISOString()
        })
        .where(eq(emailQueue.id, id));
    } else {
      // Calculate exponential backoff: 1min, 4min, 16min, 64min...
      const backoffMinutes = Math.pow(4, attempts - 1);
      const nextRetryAt = new Date(Date.now() + backoffMinutes * 60 * 1000).toISOString();
      
      await db.update(emailQueue)
        .set({ 
          status: "retry_pending", 
          attempts, 
          errorMessage,
          nextRetryAt
        })
        .where(eq(emailQueue.id, id));
    }
  }
}

export const storage = new DatabaseStorage();
