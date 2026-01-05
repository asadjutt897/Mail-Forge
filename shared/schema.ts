import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// SMTP Account - for sending emails
export const smtpAccounts = pgTable("smtp_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  label: text("label").notNull(),
  host: text("host").notNull(),
  port: integer("port").notNull(),
  username: text("username").notNull(),
  password: text("password").notNull(),
  encryption: text("encryption").notNull().default("tls"), // none, ssl, tls
  fromName: text("from_name").notNull(),
  fromEmail: text("from_email").notNull(),
  replyTo: text("reply_to"),
  dailyLimit: integer("daily_limit").default(500),
  isActive: boolean("is_active").default(true),
});

export const insertSmtpAccountSchema = createInsertSchema(smtpAccounts).omit({ id: true });
export type InsertSmtpAccount = z.infer<typeof insertSmtpAccountSchema>;
export type SmtpAccount = typeof smtpAccounts.$inferSelect;

// Campaign - email campaigns
export const campaigns = pgTable("campaigns", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  smtpAccountId: varchar("smtp_account_id"),
  name: text("name").notNull(),
  subject: text("subject").notNull(),
  htmlContent: text("html_content"),
  textContent: text("text_content"),
  status: text("status").notNull().default("draft"), // draft, scheduled, sending, paused, completed
  scheduledAt: text("scheduled_at"),
  createdAt: text("created_at").notNull(),
  sentCount: integer("sent_count").default(0),
  openCount: integer("open_count").default(0),
  clickCount: integer("click_count").default(0),
  bounceCount: integer("bounce_count").default(0),
});

export const insertCampaignSchema = createInsertSchema(campaigns).omit({ id: true });
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type Campaign = typeof campaigns.$inferSelect;

// Lead - contact information
export const leads = pgTable("leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  firstName: text("first_name"),
  lastName: text("last_name"),
  email: text("email").notNull(),
  company: text("company"),
  title: text("title"),
  phone: text("phone"),
  sourceUrl: text("source_url"),
  tags: text("tags"), // comma-separated tags
  verificationStatus: text("verification_status").default("pending"), // pending, valid, invalid, risky
  createdAt: text("created_at").notNull(),
});

export const insertLeadSchema = createInsertSchema(leads).omit({ id: true });
export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leads.$inferSelect;

// Campaign Recipients - links campaigns to leads
export const campaignRecipients = pgTable("campaign_recipients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").notNull(),
  leadId: varchar("lead_id").notNull(),
  status: text("status").notNull().default("pending"), // pending, queued, sent, opened, clicked, bounced, failed
  sendAttemptedAt: text("send_attempted_at"),
  openedAt: text("opened_at"),
  clickedAt: text("clicked_at"),
  bounceReason: text("bounce_reason"),
});

export const insertCampaignRecipientSchema = createInsertSchema(campaignRecipients).omit({ id: true });
export type InsertCampaignRecipient = z.infer<typeof insertCampaignRecipientSchema>;
export type CampaignRecipient = typeof campaignRecipients.$inferSelect;

// Verification Job - batch email verification
export const verificationJobs = pgTable("verification_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  status: text("status").notNull().default("pending"), // pending, running, completed, failed
  total: integer("total").default(0),
  valid: integer("valid").default(0),
  invalid: integer("invalid").default(0),
  risky: integer("risky").default(0),
  createdAt: text("created_at").notNull(),
  completedAt: text("completed_at"),
});

export const insertVerificationJobSchema = createInsertSchema(verificationJobs).omit({ id: true });
export type InsertVerificationJob = z.infer<typeof insertVerificationJobSchema>;
export type VerificationJob = typeof verificationJobs.$inferSelect;

// Verification Result - individual email verification results
export const verificationResults = pgTable("verification_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id").notNull(),
  leadId: varchar("lead_id").notNull(),
  email: text("email").notNull(),
  status: text("status").notNull().default("unknown"), // valid, invalid, risky, unknown
  reason: text("reason"),
  score: integer("score"),
});

export const insertVerificationResultSchema = createInsertSchema(verificationResults).omit({ id: true });
export type InsertVerificationResult = z.infer<typeof insertVerificationResultSchema>;
export type VerificationResult = typeof verificationResults.$inferSelect;

// Lead Extraction Job
export const leadExtractionJobs = pgTable("lead_extraction_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceType: text("source_type").notNull(), // url, csv, linkedin
  sourceValue: text("source_value").notNull(),
  status: text("status").notNull().default("pending"), // pending, running, completed, failed
  totalFound: integer("total_found").default(0),
  createdAt: text("created_at").notNull(),
  completedAt: text("completed_at"),
  errorMessage: text("error_message"),
});

export const insertLeadExtractionJobSchema = createInsertSchema(leadExtractionJobs).omit({ id: true });
export type InsertLeadExtractionJob = z.infer<typeof insertLeadExtractionJobSchema>;
export type LeadExtractionJob = typeof leadExtractionJobs.$inferSelect;

// Tracking Event - opens, clicks, bounces
export const trackingEvents = pgTable("tracking_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").notNull(),
  leadId: varchar("lead_id"),
  recipientId: varchar("recipient_id"),
  type: text("type").notNull(), // open, click, bounce, delivery, unsubscribe
  url: text("url"),
  occurredAt: text("occurred_at").notNull(),
  userAgent: text("user_agent"),
  ip: text("ip"),
});

export const insertTrackingEventSchema = createInsertSchema(trackingEvents).omit({ id: true });
export type InsertTrackingEvent = z.infer<typeof insertTrackingEventSchema>;
export type TrackingEvent = typeof trackingEvents.$inferSelect;

// Activity Log
export const activityLogs = pgTable("activity_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  entityType: text("entity_type").notNull(), // campaign, lead, smtp, verification
  entityId: varchar("entity_id"),
  action: text("action").notNull(),
  description: text("description"),
  createdAt: text("created_at").notNull(),
});

export const insertActivityLogSchema = createInsertSchema(activityLogs).omit({ id: true });
export type InsertActivityLog = z.infer<typeof insertActivityLogSchema>;
export type ActivityLog = typeof activityLogs.$inferSelect;

// Dashboard Stats type
export type DashboardStats = {
  totalLeads: number;
  totalCampaigns: number;
  emailsSent: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
  verifiedEmails: number;
  invalidEmails: number;
};

// Users table (kept for compatibility)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
