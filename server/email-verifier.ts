import dns from "dns";
import net from "net";
import { promisify } from "util";

const resolveMx = promisify(dns.resolveMx);
const resolveTxt = promisify(dns.resolveTxt);
const resolve4 = promisify(dns.resolve4);

export interface VerificationResult {
  email: string;
  status: "valid" | "invalid" | "risky" | "unknown";
  score: number;
  reason: string;
  details: VerificationDetails;
}

export interface VerificationDetails {
  syntaxValid: boolean;
  domainExists: boolean;
  mxRecordsFound: boolean;
  mxRecords: string[];
  smtpConnectable: boolean;
  smtpResponse?: string;
  isDisposable: boolean;
  isFreeProvider: boolean;
  isRoleBased: boolean;
  hasCatchAll: boolean;
  hasSpf: boolean;
  hasDmarc: boolean;
  domainAge?: string;
  suggestions?: string[];
}

const DISPOSABLE_DOMAINS = new Set([
  "tempmail.com", "throwaway.com", "mailinator.com", "guerrillamail.com",
  "10minutemail.com", "temp-mail.org", "fakeinbox.com", "trashmail.com",
  "getnada.com", "mohmal.com", "tempail.com", "burnermail.io",
  "maildrop.cc", "yopmail.com", "dispostable.com", "sharklasers.com",
  "spam4.me", "grr.la", "guerrillamail.info", "pokemail.net",
  "spamgourmet.com", "mytrashmail.com", "mailnesia.com", "spamex.com",
  "safetymail.info", "binkmail.com", "spamobox.com", "tempr.email",
  "dropmail.me", "emailondeck.com", "33mail.com", "discard.email",
  "discardmail.com", "disposableaddress.com", "disposableemailaddresses.com",
  "emailmiser.com", "emailsensei.com", "emailtemporanea.com", "ephemail.net",
  "explodemail.com", "fakemailgenerator.com", "filzmail.com", "freemail.ms",
  "getairmail.com", "guerrillamail.biz", "guerrillamail.de", "guerrillamail.net",
  "guerrillamail.org", "guerrillamailblock.com", "harakirimail.com", "imstations.com",
  "inboxalias.com", "incognitomail.com", "incognitomail.net", "jetable.com",
  "kasmail.com", "mailcatch.com", "maileater.com", "mailexpire.com",
  "mailfork.com", "mailfreeonline.com", "mailguard.me", "mailin8r.com",
  "mailincubator.com", "mailmate.com", "mailmoat.com", "mailnull.com",
  "mailsac.com", "mailslite.com", "mailzilla.com", "mintemail.com",
  "mmmmail.com", "moakt.com", "nobulk.com", "noclickemail.com",
  "nogmailspam.info", "nomail.xl.cx", "nomail2me.com", "nomorespamemails.com",
  "notmailinator.com", "nowmymail.com", "nurfuerspam.de", "obobbo.com",
  "oneoffemail.com", "onewaymail.com", "otherinbox.com", "owlpic.com",
  "pjjkp.com", "politikerclub.de", "pookmail.com", "privacy.net",
  "proxymail.eu", "prtnx.com", "putthisinyourspamdatabase.com", "quickinbox.com",
  "rcpt.at", "recode.me", "recursor.net", "regbypass.com", "rmqkr.net",
  "rppkn.com", "rtrtr.com", "s0ny.net", "safe-mail.net", "safersignup.de",
  "safetypost.de", "sandelf.de", "saynotospams.com", "selfdestructingmail.com",
  "sendspamhere.com", "shortmail.net", "sibmail.com", "skeefmail.com",
  "slaskpost.se", "slopsbox.com", "smellfear.com", "snakemail.com",
  "sneakemail.com", "snkmail.com", "sofimail.com", "sofort-mail.de",
  "sogetthis.com", "soodonims.com", "spam.la", "spam.su", "spambob.com",
  "spambob.net", "spambob.org", "spambog.com", "spambog.de", "spambog.net",
  "spambog.ru", "spambox.info", "spambox.irishspringrealty.com", "spambox.us",
  "spamcannon.com", "spamcannon.net", "spamcero.com", "spamcon.org",
  "spamcorptastic.com", "spamcowboy.com", "spamcowboy.net", "spamcowboy.org",
  "spamday.com", "spameater.com", "spameater.org", "spamex.com",
  "spamfree24.com", "spamfree24.de", "spamfree24.eu", "spamfree24.info",
  "spamfree24.net", "spamfree24.org", "spamgoes.in", "spamherelots.com",
  "spamhole.com", "spamify.com", "spaminator.de", "spamkill.info",
]);

const FREE_EMAIL_PROVIDERS = new Set([
  "gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com",
  "icloud.com", "mail.com", "protonmail.com", "zoho.com", "yandex.com",
  "gmx.com", "gmx.net", "live.com", "msn.com", "me.com", "mac.com",
  "inbox.com", "fastmail.com", "tutanota.com", "mailfence.com",
  "hushmail.com", "runbox.com", "posteo.de", "disroot.org",
  "yahoo.co.uk", "yahoo.co.in", "yahoo.fr", "yahoo.de", "yahoo.es",
  "hotmail.co.uk", "hotmail.fr", "hotmail.de", "hotmail.es", "hotmail.it",
  "outlook.co.uk", "outlook.fr", "outlook.de", "outlook.es", "outlook.it",
  "live.co.uk", "live.fr", "live.de", "live.nl", "live.it",
  "googlemail.com", "rocketmail.com", "ymail.com", "att.net", "sbcglobal.net",
  "bellsouth.net", "charter.net", "cox.net", "earthlink.net", "juno.com",
  "btinternet.com", "virginmedia.com", "blueyonder.co.uk", "freeserve.co.uk",
  "ntlworld.com", "o2.co.uk", "orange.net", "sky.com", "talktalk.co.uk",
  "tiscali.co.uk", "virgin.net", "wanadoo.co.uk", "bt.com",
  "comcast.net", "verizon.net", "rogers.com", "shaw.ca", "sympatico.ca",
  "telus.net", "optusnet.com.au", "bigpond.com", "bigpond.net.au",
]);

const ROLE_BASED_PREFIXES = [
  "info", "admin", "support", "sales", "contact", "noreply", "no-reply",
  "help", "service", "billing", "accounts", "enquiries", "feedback",
  "hello", "hi", "team", "office", "mail", "email", "webmaster",
  "postmaster", "hostmaster", "abuse", "security", "privacy", "legal",
  "hr", "jobs", "careers", "recruitment", "marketing", "press",
  "media", "news", "newsletter", "subscribe", "unsubscribe", "list",
  "orders", "shipping", "returns", "refunds", "payments", "invoice",
  "customerservice", "customercare", "techsupport", "tech", "it",
  "dev", "development", "engineering", "ops", "operations", "system",
  "root", "administrator", "reception", "general", "all", "everyone",
  "staff", "members", "users", "clients", "partners", "vendors",
];

const DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.om": "gmail.com",
  "gmaill.com": "gmail.com",
  "hotmal.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "hotmail.cm": "hotmail.com",
  "hotnail.com": "hotmail.com",
  "hotmial.com": "hotmail.com",
  "yahooo.com": "yahoo.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "yahoo.cm": "yahoo.com",
  "yhaoo.com": "yahoo.com",
  "outlok.com": "outlook.com",
  "outllok.com": "outlook.com",
  "outlook.co": "outlook.com",
  "outlook.cm": "outlook.com",
  "outloo.com": "outlook.com",
  "iclould.com": "icloud.com",
  "icould.com": "icloud.com",
  "icloud.co": "icloud.com",
  "aol.co": "aol.com",
  "aoll.com": "aol.com",
};

function validateSyntax(email: string): { valid: boolean; reason?: string } {
  if (!email || typeof email !== "string") {
    return { valid: false, reason: "Email is empty or not a string" };
  }

  email = email.trim().toLowerCase();

  if (email.length > 254) {
    return { valid: false, reason: "Email exceeds maximum length of 254 characters" };
  }

  const atIndex = email.indexOf("@");
  if (atIndex === -1) {
    return { valid: false, reason: "Missing @ symbol" };
  }

  const localPart = email.substring(0, atIndex);
  const domainPart = email.substring(atIndex + 1);

  if (localPart.length === 0) {
    return { valid: false, reason: "Empty local part before @" };
  }

  if (localPart.length > 64) {
    return { valid: false, reason: "Local part exceeds 64 characters" };
  }

  if (domainPart.length === 0) {
    return { valid: false, reason: "Empty domain part after @" };
  }

  if (domainPart.length > 253) {
    return { valid: false, reason: "Domain exceeds 253 characters" };
  }

  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
  if (!emailRegex.test(email)) {
    return { valid: false, reason: "Invalid email format" };
  }

  if (localPart.startsWith(".") || localPart.endsWith(".")) {
    return { valid: false, reason: "Local part cannot start or end with a dot" };
  }

  if (localPart.includes("..")) {
    return { valid: false, reason: "Local part cannot have consecutive dots" };
  }

  const tld = domainPart.split(".").pop();
  if (!tld || tld.length < 2) {
    return { valid: false, reason: "Invalid top-level domain" };
  }

  return { valid: true };
}

async function checkMxRecords(domain: string): Promise<{ found: boolean; records: string[] }> {
  try {
    const mxRecords = await resolveMx(domain);
    if (mxRecords && mxRecords.length > 0) {
      const sorted = mxRecords.sort((a, b) => a.priority - b.priority);
      return { found: true, records: sorted.map((r) => r.exchange) };
    }
    return { found: false, records: [] };
  } catch {
    return { found: false, records: [] };
  }
}

async function checkDomainExists(domain: string): Promise<boolean> {
  try {
    await resolve4(domain);
    return true;
  } catch {
    try {
      const mxResult = await checkMxRecords(domain);
      return mxResult.found;
    } catch {
      return false;
    }
  }
}

async function checkSpfRecord(domain: string): Promise<boolean> {
  try {
    const txtRecords = await resolveTxt(domain);
    for (const record of txtRecords) {
      const txt = record.join("");
      if (txt.toLowerCase().startsWith("v=spf1")) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

async function checkDmarcRecord(domain: string): Promise<boolean> {
  try {
    const dmarcDomain = `_dmarc.${domain}`;
    const txtRecords = await resolveTxt(dmarcDomain);
    for (const record of txtRecords) {
      const txt = record.join("");
      if (txt.toLowerCase().startsWith("v=dmarc1")) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

async function checkSmtpConnection(mxHost: string, email: string): Promise<{ connectable: boolean; response?: string; catchAll?: boolean }> {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      socket.destroy();
      resolve({ connectable: false, response: "Connection timeout" });
    }, 10000);

    const socket = net.createConnection(25, mxHost);
    let stage = 0;
    let response = "";

    socket.on("connect", () => {
      socket.setEncoding("utf8");
    });

    socket.on("data", (data: string) => {
      response += data;
      
      if (stage === 0 && data.includes("220")) {
        stage = 1;
        socket.write(`EHLO verify.local\r\n`);
      } else if (stage === 1 && (data.includes("250") || data.includes("220"))) {
        stage = 2;
        socket.write(`MAIL FROM:<verify@verify.local>\r\n`);
      } else if (stage === 2 && data.includes("250")) {
        stage = 3;
        socket.write(`RCPT TO:<${email}>\r\n`);
      } else if (stage === 3) {
        clearTimeout(timeout);
        socket.write("QUIT\r\n");
        socket.end();
        
        if (data.includes("250") || data.includes("251")) {
          resolve({ connectable: true, response: "Email accepted", catchAll: false });
        } else if (data.includes("550") || data.includes("551") || data.includes("552") || data.includes("553") || data.includes("554")) {
          resolve({ connectable: false, response: "Mailbox does not exist" });
        } else if (data.includes("450") || data.includes("451") || data.includes("452")) {
          resolve({ connectable: true, response: "Temporary failure, try later" });
        } else {
          resolve({ connectable: true, response: data.substring(0, 100) });
        }
      }
    });

    socket.on("error", () => {
      clearTimeout(timeout);
      resolve({ connectable: false, response: "Connection failed" });
    });

    socket.on("close", () => {
      clearTimeout(timeout);
    });
  });
}

async function checkCatchAll(mxHost: string, domain: string): Promise<boolean> {
  const randomEmail = `nonexistent_${Date.now()}_${Math.random().toString(36).substring(7)}@${domain}`;
  const result = await checkSmtpConnection(mxHost, randomEmail);
  return result.connectable && result.response === "Email accepted";
}

export async function verifyEmailAdvanced(email: string, deepCheck: boolean = true): Promise<VerificationResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const details: VerificationDetails = {
    syntaxValid: false,
    domainExists: false,
    mxRecordsFound: false,
    mxRecords: [],
    smtpConnectable: false,
    isDisposable: false,
    isFreeProvider: false,
    isRoleBased: false,
    hasCatchAll: false,
    hasSpf: false,
    hasDmarc: false,
    suggestions: [],
  };

  const syntaxResult = validateSyntax(normalizedEmail);
  details.syntaxValid = syntaxResult.valid;

  if (!syntaxResult.valid) {
    return {
      email: normalizedEmail,
      status: "invalid",
      score: 0,
      reason: syntaxResult.reason || "Invalid syntax",
      details,
    };
  }

  const domain = normalizedEmail.split("@")[1];
  const localPart = normalizedEmail.split("@")[0];

  if (DOMAIN_TYPOS[domain]) {
    details.suggestions = [`Did you mean ${localPart}@${DOMAIN_TYPOS[domain]}?`];
    return {
      email: normalizedEmail,
      status: "invalid",
      score: 10,
      reason: `Possible typo: did you mean ${DOMAIN_TYPOS[domain]}?`,
      details,
    };
  }

  if (DISPOSABLE_DOMAINS.has(domain)) {
    details.isDisposable = true;
    return {
      email: normalizedEmail,
      status: "invalid",
      score: 5,
      reason: "Disposable/temporary email domain",
      details,
    };
  }

  details.isFreeProvider = FREE_EMAIL_PROVIDERS.has(domain);

  if (ROLE_BASED_PREFIXES.some((prefix) => localPart === prefix || localPart.startsWith(`${prefix}.`) || localPart.startsWith(`${prefix}_`) || localPart.startsWith(`${prefix}-`))) {
    details.isRoleBased = true;
  }

  details.domainExists = await checkDomainExists(domain);
  if (!details.domainExists) {
    return {
      email: normalizedEmail,
      status: "invalid",
      score: 5,
      reason: "Domain does not exist",
      details,
    };
  }

  const mxResult = await checkMxRecords(domain);
  details.mxRecordsFound = mxResult.found;
  details.mxRecords = mxResult.records;

  if (!mxResult.found) {
    return {
      email: normalizedEmail,
      status: "invalid",
      score: 10,
      reason: "No MX records found for domain",
      details,
    };
  }

  const [hasSpf, hasDmarc] = await Promise.all([
    checkSpfRecord(domain),
    checkDmarcRecord(domain),
  ]);
  details.hasSpf = hasSpf;
  details.hasDmarc = hasDmarc;

  if (deepCheck && mxResult.records.length > 0) {
    try {
      const smtpResult = await checkSmtpConnection(mxResult.records[0], normalizedEmail);
      details.smtpConnectable = smtpResult.connectable;
      details.smtpResponse = smtpResult.response;

      if (smtpResult.connectable && smtpResult.response === "Email accepted") {
        const catchAllResult = await checkCatchAll(mxResult.records[0], domain);
        details.hasCatchAll = catchAllResult;
      }
    } catch {
      details.smtpConnectable = false;
      details.smtpResponse = "SMTP check failed";
    }
  }

  let score = 50;
  const reasons: string[] = [];

  if (details.syntaxValid) score += 10;
  if (details.domainExists) score += 10;
  if (details.mxRecordsFound) score += 15;
  if (details.hasSpf) score += 5;
  if (details.hasDmarc) score += 5;

  if (deepCheck) {
    if (details.smtpConnectable) {
      if (details.smtpResponse === "Email accepted") {
        score += 15;
      } else if (details.smtpResponse === "Mailbox does not exist") {
        score -= 50;
        reasons.push("Mailbox does not exist");
      }
    }
  }

  if (details.hasCatchAll) {
    score -= 10;
    reasons.push("Domain accepts all emails (catch-all)");
  }

  if (details.isRoleBased) {
    score -= 15;
    reasons.push("Role-based email address");
  }

  if (details.isFreeProvider) {
    score -= 5;
    reasons.push("Free email provider");
  }

  score = Math.max(0, Math.min(100, score));

  let status: "valid" | "invalid" | "risky" | "unknown";
  let mainReason: string;

  if (score >= 80) {
    status = "valid";
    mainReason = "Email appears valid and deliverable";
  } else if (score >= 50) {
    status = "risky";
    mainReason = reasons.length > 0 ? reasons.join("; ") : "Email may have deliverability issues";
  } else if (score >= 20) {
    status = "risky";
    mainReason = reasons.length > 0 ? reasons.join("; ") : "Email has significant risk factors";
  } else {
    status = "invalid";
    mainReason = reasons.length > 0 ? reasons.join("; ") : "Email is likely invalid";
  }

  return {
    email: normalizedEmail,
    status,
    score,
    reason: mainReason,
    details,
  };
}

export async function bulkVerifyEmails(
  emails: string[],
  deepCheck: boolean = false,
  onProgress?: (current: number, total: number, result: VerificationResult) => void
): Promise<VerificationResult[]> {
  const results: VerificationResult[] = [];
  const batchSize = deepCheck ? 5 : 20;

  for (let i = 0; i < emails.length; i += batchSize) {
    const batch = emails.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map((email) => verifyEmailAdvanced(email, deepCheck))
    );

    for (const result of batchResults) {
      results.push(result);
      if (onProgress) {
        onProgress(results.length, emails.length, result);
      }
    }

    if (deepCheck && i + batchSize < emails.length) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  return results;
}
