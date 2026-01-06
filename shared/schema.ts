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
  isVerified: boolean("is_verified").default(false),
  verifiedAt: text("verified_at"),
  warmupEnabled: boolean("warmup_enabled").default(false),
  warmupStage: integer("warmup_stage").default(0), // 0=not started, 1-5=warmup stages
  warmupStartedAt: text("warmup_started_at"),
  currentDayCount: integer("current_day_count").default(0),
  lastSendDate: text("last_send_date"),
  throttleDelay: integer("throttle_delay").default(10), // seconds between emails
  hourlyLimit: integer("hourly_limit").default(50),
  rotationPriority: integer("rotation_priority").default(1), // 1=highest priority
});

export const insertSmtpAccountSchema = createInsertSchema(smtpAccounts).omit({ id: true });
export type InsertSmtpAccount = z.infer<typeof insertSmtpAccountSchema>;
export type SmtpAccount = typeof smtpAccounts.$inferSelect;

// Campaign - email campaigns
export const campaigns = pgTable("campaigns", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  smtpAccountId: varchar("smtp_account_id"),
  smtpAccountIds: text("smtp_account_ids").array(), // Array of selected SMTP account IDs for this campaign
  listIds: text("list_ids").array(), // Array of lead list IDs to target
  templateId: varchar("template_id"), // Reference to email template (for single email campaigns)
  sequenceId: varchar("sequence_id"), // Reference to email sequence (for drip campaigns)
  campaignType: text("campaign_type").default("template"), // "template" or "sequence"
  name: text("name").notNull(),
  subject: text("subject"), // Can be null if using template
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

// Lead List - groups of leads for organization
export const leadLists = pgTable("lead_lists", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  leadCount: integer("lead_count").default(0),
  createdAt: text("created_at").notNull(),
});

export const insertLeadListSchema = createInsertSchema(leadLists).omit({ id: true });
export type InsertLeadList = z.infer<typeof insertLeadListSchema>;
export type LeadList = typeof leadLists.$inferSelect;

// Lead List Membership - junction table for many-to-many relationship
// Note: leadId + listId should be unique (enforced in application layer)
export const leadListMemberships = pgTable("lead_list_memberships", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadId: varchar("lead_id").notNull(),
  listId: varchar("list_id").notNull(),
  addedAt: text("added_at").notNull(),
});

export const insertLeadListMembershipSchema = createInsertSchema(leadListMemberships).omit({ id: true });
export type InsertLeadListMembership = z.infer<typeof insertLeadListMembershipSchema>;
export type LeadListMembership = typeof leadListMemberships.$inferSelect;

// Lead - contact information
export const leads = pgTable("leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listId: varchar("list_id"), // Reference to lead list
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

// Email Queue - for scheduled/throttled sending
export const emailQueue = pgTable("email_queue", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").notNull(),
  recipientId: varchar("recipient_id").notNull(),
  smtpAccountId: varchar("smtp_account_id"),
  status: text("status").notNull().default("queued"), // queued, processing, sent, failed, retry_pending
  priority: integer("priority").default(5), // 1=highest, 10=lowest
  scheduledAt: text("scheduled_at"),
  processedAt: text("processed_at"),
  attempts: integer("attempts").default(0),
  maxAttempts: integer("max_attempts").default(3),
  nextRetryAt: text("next_retry_at"),
  errorMessage: text("error_message"),
  createdAt: text("created_at").notNull(),
});

export const insertEmailQueueSchema = createInsertSchema(emailQueue).omit({ id: true });
export type InsertEmailQueue = z.infer<typeof insertEmailQueueSchema>;
export type EmailQueue = typeof emailQueue.$inferSelect;

// Email Templates - reusable email templates
export const emailTemplates = pgTable("email_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  subject: text("subject").notNull(),
  htmlContent: text("html_content"),
  textContent: text("text_content"),
  category: text("category").default("general"),
  isActive: boolean("is_active").default(true),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at"),
});

export const insertEmailTemplateSchema = createInsertSchema(emailTemplates).omit({ id: true });
export type InsertEmailTemplate = z.infer<typeof insertEmailTemplateSchema>;
export type EmailTemplate = typeof emailTemplates.$inferSelect;

// Email Sequences - drip/follow-up campaigns
export const emailSequences = pgTable("email_sequences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").default(true),
  createdAt: text("created_at").notNull(),
});

export const insertEmailSequenceSchema = createInsertSchema(emailSequences).omit({ id: true });
export type InsertEmailSequence = z.infer<typeof insertEmailSequenceSchema>;
export type EmailSequence = typeof emailSequences.$inferSelect;

// Sequence Steps - individual steps in a sequence
export const sequenceSteps = pgTable("sequence_steps", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sequenceId: varchar("sequence_id").notNull(),
  templateId: varchar("template_id"),
  stepOrder: integer("step_order").notNull(),
  delayDays: integer("delay_days").default(1),
  delayHours: integer("delay_hours").default(0),
  delayMinutes: integer("delay_minutes").default(0),
  sendAtTime: text("send_at_time"), // Specific time of day to send (e.g., "09:00")
  useSpecificTime: boolean("use_specific_time").default(false), // Whether to use specific time vs delay
  subject: text("subject"),
  htmlContent: text("html_content"),
  textContent: text("text_content"),
  stopOnReply: boolean("stop_on_reply").default(true),
  stopOnClick: boolean("stop_on_click").default(false),
});

export const insertSequenceStepSchema = createInsertSchema(sequenceSteps).omit({ id: true });
export type InsertSequenceStep = z.infer<typeof insertSequenceStepSchema>;
export type SequenceStep = typeof sequenceSteps.$inferSelect;

// Sequence Enrollments - leads enrolled in sequences
export const sequenceEnrollments = pgTable("sequence_enrollments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sequenceId: varchar("sequence_id").notNull(),
  leadId: varchar("lead_id").notNull(),
  currentStep: integer("current_step").default(1),
  status: text("status").default("active"), // active, paused, completed, stopped
  enrolledAt: text("enrolled_at").notNull(),
  nextSendAt: text("next_send_at"),
  completedAt: text("completed_at"),
  stoppedReason: text("stopped_reason"),
  // Processing lock to prevent double-sends
  isProcessing: boolean("is_processing").default(false),
  processingStartedAt: text("processing_started_at"),
  lastStepSentAt: text("last_step_sent_at"),
});

export const insertSequenceEnrollmentSchema = createInsertSchema(sequenceEnrollments).omit({ id: true });
export type InsertSequenceEnrollment = z.infer<typeof insertSequenceEnrollmentSchema>;
export type SequenceEnrollment = typeof sequenceEnrollments.$inferSelect;

// Unsubscribes - email unsubscribe management
export const unsubscribes = pgTable("unsubscribes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull(),
  leadId: varchar("lead_id"),
  campaignId: varchar("campaign_id"),
  reason: text("reason"),
  unsubscribedAt: text("unsubscribed_at").notNull(),
  token: text("token").notNull(),
});

export const insertUnsubscribeSchema = createInsertSchema(unsubscribes).omit({ id: true });
export type InsertUnsubscribe = z.infer<typeof insertUnsubscribeSchema>;
export type Unsubscribe = typeof unsubscribes.$inferSelect;

// Blacklist - blocked domains and emails
export const blacklist = pgTable("blacklist", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(), // email, domain
  value: text("value").notNull(),
  reason: text("reason"),
  createdAt: text("created_at").notNull(),
});

export const insertBlacklistSchema = createInsertSchema(blacklist).omit({ id: true });
export type InsertBlacklist = z.infer<typeof insertBlacklistSchema>;
export type Blacklist = typeof blacklist.$inferSelect;

// A/B Test Variants - for split testing
export const abTestVariants = pgTable("ab_test_variants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").notNull(),
  variantName: text("variant_name").notNull(), // A, B, C, etc.
  subject: text("subject").notNull(),
  htmlContent: text("html_content"),
  textContent: text("text_content"),
  weight: integer("weight").default(50), // percentage weight
  sentCount: integer("sent_count").default(0),
  openCount: integer("open_count").default(0),
  clickCount: integer("click_count").default(0),
  isWinner: boolean("is_winner").default(false),
});

export const insertAbTestVariantSchema = createInsertSchema(abTestVariants).omit({ id: true });
export type InsertAbTestVariant = z.infer<typeof insertAbTestVariantSchema>;
export type AbTestVariant = typeof abTestVariants.$inferSelect;

// Scheduled Campaigns
export const scheduledCampaigns = pgTable("scheduled_campaigns", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").notNull(),
  scheduledAt: text("scheduled_at").notNull(),
  timezone: text("timezone").default("UTC"),
  status: text("status").default("pending"), // pending, running, completed, cancelled
  createdAt: text("created_at").notNull(),
});

export const insertScheduledCampaignSchema = createInsertSchema(scheduledCampaigns).omit({ id: true });
export type InsertScheduledCampaign = z.infer<typeof insertScheduledCampaignSchema>;
export type ScheduledCampaign = typeof scheduledCampaigns.$inferSelect;

// Email Send Log - tracks every email sent
export const emailLogs = pgTable("email_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id"),
  campaignName: text("campaign_name"),
  recipientId: varchar("recipient_id"),
  leadId: varchar("lead_id"),
  leadEmail: text("lead_email").notNull(),
  leadName: text("lead_name"),
  smtpAccountId: varchar("smtp_account_id"),
  smtpAccountLabel: text("smtp_account_label"),
  subject: text("subject"),
  status: text("status").notNull().default("sent"), // sent, failed, bounced
  errorMessage: text("error_message"),
  emailType: text("email_type").default("campaign"), // campaign, sequence, warmup
  sequenceStep: integer("sequence_step"),
  sentAt: text("sent_at").notNull(),
});

export const insertEmailLogSchema = createInsertSchema(emailLogs).omit({ id: true });
export type InsertEmailLog = z.infer<typeof insertEmailLogSchema>;
export type EmailLog = typeof emailLogs.$inferSelect;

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

// SMTP Verification Result type
export type SmtpVerificationResult = {
  connection: { success: boolean; message: string };
  authentication: { success: boolean; message: string };
  domainMx: { success: boolean; records: string[]; message: string };
  domainSpf: { success: boolean; record: string | null; message: string };
  testEmail: { success: boolean; message: string } | null;
  overall: boolean;
};

// Warmup Schedule type
export type WarmupSchedule = {
  stage: number;
  name: string;
  dailyLimit: number;
  daysInStage: number;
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

// SMTP Rotation State - persists rotation cursor across restarts
export const smtpRotationState = pgTable("smtp_rotation_state", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id"), // null for global rotation
  currentSmtpIndex: integer("current_smtp_index").default(0),
  lastRotatedAt: text("last_rotated_at"),
  updatedAt: text("updated_at").notNull(),
});

export const insertSmtpRotationStateSchema = createInsertSchema(smtpRotationState).omit({ id: true });
export type InsertSmtpRotationState = z.infer<typeof insertSmtpRotationStateSchema>;
export type SmtpRotationState = typeof smtpRotationState.$inferSelect;

// Dashboard Stats Cache - caches aggregated stats for performance
export const dashboardStatsCache = pgTable("dashboard_stats_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  totalLeads: integer("total_leads").default(0),
  totalCampaigns: integer("total_campaigns").default(0),
  emailsSent: integer("emails_sent").default(0),
  openRate: integer("open_rate").default(0), // stored as percentage * 100
  clickRate: integer("click_rate").default(0),
  bounceRate: integer("bounce_rate").default(0),
  verifiedEmails: integer("verified_emails").default(0),
  invalidEmails: integer("invalid_emails").default(0),
  cachedAt: text("cached_at").notNull(),
  expiresAt: text("expires_at").notNull(),
});

export const insertDashboardStatsCacheSchema = createInsertSchema(dashboardStatsCache).omit({ id: true });
export type InsertDashboardStatsCache = z.infer<typeof insertDashboardStatsCacheSchema>;
export type DashboardStatsCache = typeof dashboardStatsCache.$inferSelect;

// SMTP Quota Tracking - persists daily/hourly send counts across restarts
export const smtpQuotaTracking = pgTable("smtp_quota_tracking", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  smtpAccountId: varchar("smtp_account_id").notNull(),
  dateKey: text("date_key").notNull(), // YYYY-MM-DD format
  hourKey: text("hour_key"), // YYYY-MM-DD-HH format for hourly tracking
  dailyCount: integer("daily_count").default(0),
  hourlyCount: integer("hourly_count").default(0),
  lastSentAt: text("last_sent_at"),
  createdAt: text("created_at").notNull(),
});

export const insertSmtpQuotaTrackingSchema = createInsertSchema(smtpQuotaTracking).omit({ id: true });
export type InsertSmtpQuotaTracking = z.infer<typeof insertSmtpQuotaTrackingSchema>;
export type SmtpQuotaTracking = typeof smtpQuotaTracking.$inferSelect;

// Warmup Day Tracking - tracks actual sending days for warmup progression
export const warmupDayTracking = pgTable("warmup_day_tracking", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  smtpAccountId: varchar("smtp_account_id").notNull(),
  warmupStage: integer("warmup_stage").notNull(),
  dayNumber: integer("day_number").notNull(), // which day in the stage (1, 2, 3...)
  dateKey: text("date_key").notNull(), // YYYY-MM-DD when emails were actually sent
  emailsSent: integer("emails_sent").default(0),
  createdAt: text("created_at").notNull(),
});

export const insertWarmupDayTrackingSchema = createInsertSchema(warmupDayTracking).omit({ id: true });
export type InsertWarmupDayTracking = z.infer<typeof insertWarmupDayTrackingSchema>;
export type WarmupDayTracking = typeof warmupDayTracking.$inferSelect;

// Shared Zod validation schemas for frontend/backend consistency
export const leadFormSchema = z.object({
  email: z.string().email("Invalid email format"),
  firstName: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
  company: z.string().optional().nullable(),
  title: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  tags: z.string().optional().nullable(),
});

export const smtpAccountFormSchema = z.object({
  label: z.string().min(1, "Label is required"),
  host: z.string().min(1, "SMTP host is required"),
  port: z.coerce.number().min(1).max(65535),
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
  encryption: z.enum(["none", "ssl", "tls"]).default("tls"),
  fromName: z.string().min(1, "From name is required"),
  fromEmail: z.string().email("Invalid from email"),
  replyTo: z.string().email("Invalid reply-to email").optional().nullable().or(z.literal("")),
  dailyLimit: z.coerce.number().min(1).default(500),
  hourlyLimit: z.coerce.number().min(1).default(50),
  throttleDelay: z.coerce.number().min(0).default(10),
});

export const campaignFormSchema = z.object({
  name: z.string().min(1, "Campaign name is required"),
  subject: z.string().optional().nullable(),
  htmlContent: z.string().optional().nullable(),
  textContent: z.string().optional().nullable(),
  smtpAccountIds: z.array(z.string()).min(1, "At least one SMTP account required"),
  listIds: z.array(z.string()).min(1, "At least one lead list required"),
  templateId: z.string().optional().nullable(),
  sequenceId: z.string().optional().nullable(),
  campaignType: z.enum(["template", "sequence"]).default("template"),
});

export const templateFormSchema = z.object({
  name: z.string().min(1, "Template name is required"),
  subject: z.string().min(1, "Subject is required"),
  htmlContent: z.string().optional().nullable(),
  textContent: z.string().optional().nullable(),
  category: z.string().default("general"),
});

export const sequenceFormSchema = z.object({
  name: z.string().min(1, "Sequence name is required"),
  description: z.string().optional().nullable(),
});

export const sequenceStepFormSchema = z.object({
  stepOrder: z.coerce.number().min(1),
  subject: z.string().min(1, "Subject is required"),
  htmlContent: z.string().optional().nullable(),
  textContent: z.string().optional().nullable(),
  delayDays: z.coerce.number().min(0).default(1),
  delayHours: z.coerce.number().min(0).max(23).default(0),
  delayMinutes: z.coerce.number().min(0).max(59).default(0),
  stopOnReply: z.boolean().default(true),
  stopOnClick: z.boolean().default(false),
});

export const leadListFormSchema = z.object({
  name: z.string().min(1, "List name is required"),
  description: z.string().optional().nullable(),
});
