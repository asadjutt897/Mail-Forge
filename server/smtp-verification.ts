import dns from "dns";
import { promisify } from "util";
import nodemailer from "nodemailer";
import type { SmtpVerificationResult } from "@shared/schema";

const resolveMx = promisify(dns.resolveMx);
const resolveTxt = promisify(dns.resolveTxt);

export interface SmtpConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  encryption: string;
  fromEmail: string;
  fromName?: string;
}

export async function verifySmtpConnection(config: SmtpConfig): Promise<{ success: boolean; message: string }> {
  try {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.encryption === "ssl",
      auth: {
        user: config.username,
        pass: config.password,
      },
      tls: config.encryption === "tls" ? { rejectUnauthorized: false } : undefined,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    });

    await transporter.verify();
    return { success: true, message: "SMTP connection established successfully" };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to connect to SMTP server" };
  }
}

export async function verifyDomainMx(email: string): Promise<{ success: boolean; records: string[]; message: string }> {
  try {
    const domain = email.split("@")[1];
    if (!domain) {
      return { success: false, records: [], message: "Invalid email format" };
    }

    const mxRecords = await resolveMx(domain);
    if (!mxRecords || mxRecords.length === 0) {
      return { success: false, records: [], message: "No MX records found for domain" };
    }

    const records = mxRecords
      .sort((a, b) => a.priority - b.priority)
      .map((r) => `${r.exchange} (priority: ${r.priority})`);

    return { success: true, records, message: `Found ${mxRecords.length} MX record(s)` };
  } catch (error: any) {
    if (error.code === "ENOTFOUND" || error.code === "ENODATA") {
      return { success: false, records: [], message: "Domain does not exist or has no MX records" };
    }
    return { success: false, records: [], message: error.message || "Failed to lookup MX records" };
  }
}

export async function verifyDomainSpf(email: string): Promise<{ success: boolean; record: string | null; message: string }> {
  try {
    const domain = email.split("@")[1];
    if (!domain) {
      return { success: false, record: null, message: "Invalid email format" };
    }

    const txtRecords = await resolveTxt(domain);
    const spfRecord = txtRecords.flat().find((r) => r.startsWith("v=spf1"));

    if (spfRecord) {
      return { success: true, record: spfRecord, message: "SPF record found" };
    }

    return { success: false, record: null, message: "No SPF record found (recommended for deliverability)" };
  } catch (error: any) {
    if (error.code === "ENOTFOUND" || error.code === "ENODATA") {
      return { success: false, record: null, message: "No TXT records found for domain" };
    }
    return { success: false, record: null, message: error.message || "Failed to lookup SPF records" };
  }
}

export async function sendTestEmail(config: SmtpConfig, testEmail: string): Promise<{ success: boolean; message: string }> {
  try {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.encryption === "ssl",
      auth: {
        user: config.username,
        pass: config.password,
      },
      tls: config.encryption === "tls" ? { rejectUnauthorized: false } : undefined,
    });

    await transporter.sendMail({
      from: `"${config.fromName || "Test"}" <${config.fromEmail}>`,
      to: testEmail,
      subject: "SMTP Verification Test",
      text: "This is a test email to verify your SMTP configuration is working correctly.",
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #0078d4;">SMTP Verification Successful</h2>
          <p>This is a test email to verify your SMTP configuration is working correctly.</p>
          <p style="color: #666; font-size: 14px;">
            Sent from: ${config.fromEmail}<br>
            SMTP Server: ${config.host}:${config.port}
          </p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #999; font-size: 12px;">This email was sent as part of SMTP verification.</p>
        </div>
      `,
    });

    return { success: true, message: `Test email sent successfully to ${testEmail}` };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to send test email" };
  }
}

export async function performFullVerification(
  config: SmtpConfig,
  testEmailAddress?: string
): Promise<SmtpVerificationResult> {
  const connection = await verifySmtpConnection(config);
  
  const authentication = connection.success
    ? { success: true, message: "SMTP authentication successful" }
    : { success: false, message: connection.message };

  const domainMx = await verifyDomainMx(config.fromEmail);
  const domainSpf = await verifyDomainSpf(config.fromEmail);

  let testEmail: { success: boolean; message: string } | null = null;
  if (testEmailAddress && connection.success) {
    testEmail = await sendTestEmail(config, testEmailAddress);
  }

  const overall = connection.success && domainMx.success;

  return {
    connection,
    authentication,
    domainMx,
    domainSpf,
    testEmail,
    overall,
  };
}

export const WARMUP_SCHEDULES = [
  { stage: 0, name: "Not Started", dailyLimit: 0, daysInStage: 0 },
  { stage: 1, name: "Initial", dailyLimit: 10, daysInStage: 3 },
  { stage: 2, name: "Building", dailyLimit: 25, daysInStage: 4 },
  { stage: 3, name: "Growing", dailyLimit: 50, daysInStage: 5 },
  { stage: 4, name: "Expanding", dailyLimit: 100, daysInStage: 7 },
  { stage: 5, name: "Established", dailyLimit: 250, daysInStage: 7 },
  { stage: 6, name: "Full Capacity", dailyLimit: 500, daysInStage: -1 }, // -1 = permanent
];

export function getWarmupLimit(stage: number): number {
  const schedule = WARMUP_SCHEDULES.find((s) => s.stage === stage);
  return schedule?.dailyLimit || 500;
}

export function getNextWarmupStage(currentStage: number): number {
  if (currentStage >= 6) return 6;
  return currentStage + 1;
}
