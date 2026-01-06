# ColdReach - Email Outreach System

## Overview
ColdReach is a comprehensive cold email outreach system built for Windows-style productivity workflows. It provides SMTP integration, bulk email sending, email tracking, email verification, and lead extraction capabilities.

## Core Features
- **Dashboard**: Overview of email outreach performance with stats and charts
- **Campaigns**: Create campaigns by selecting email templates or sequences and multi-SMTP accounts, targeting specific lead lists
- **Templates**: Create reusable email templates with personalization variables
- **Sequences**: Build multi-step drip campaigns with configurable delays
- **Leads**: Manage contact database with lead lists for organization
- **Lead Lists**: Create lists to organize leads by import date or category (e.g., "January 2026 Leads")
- **Email Verification**: Verify email addresses to improve deliverability
- **Lead Extractor**: Extract leads from websites, CSV files, or LinkedIn
- **Analytics**: View campaign performance with charts and export data to CSV
- **Suppression**: Manage unsubscribes and blacklist (email/domain blocking)
- **Email History**: View complete log of all sent emails with filtering by status, type, and search
- **SMTP Settings**: Configure multiple SMTP accounts with warmup and rotation

## Project Architecture

### Frontend (React + TypeScript)
- **Framework**: React with Vite
- **Routing**: Wouter
- **State Management**: TanStack Query v5
- **UI Components**: Shadcn/ui with Radix primitives
- **Styling**: Tailwind CSS
- **Charts**: Recharts

### Backend (Express + TypeScript)
- **Framework**: Express.js
- **Email**: Nodemailer for SMTP integration
- **Database**: PostgreSQL with Drizzle ORM
- **Storage**: DatabaseStorage class with persistent storage

### Project Structure
```
client/
├── src/
│   ├── components/      # Reusable UI components
│   │   ├── ui/          # Shadcn components
│   │   ├── app-sidebar.tsx
│   │   ├── theme-provider.tsx
│   │   ├── theme-toggle.tsx
│   │   ├── stat-card.tsx
│   │   ├── status-badge.tsx
│   │   ├── empty-state.tsx
│   │   ├── loading-skeleton.tsx
│   │   └── activity-feed.tsx
│   ├── pages/           # Route pages
│   │   ├── dashboard.tsx
│   │   ├── campaigns.tsx
│   │   ├── campaign-detail.tsx
│   │   ├── leads.tsx
│   │   ├── verification.tsx
│   │   ├── extractor.tsx
│   │   ├── email-history.tsx
│   │   └── settings.tsx
│   ├── hooks/           # Custom hooks
│   ├── lib/             # Utilities
│   └── App.tsx          # Main app with routing
server/
├── routes.ts            # API endpoints
├── storage.ts           # In-memory data storage
└── index.ts             # Server entry point
shared/
└── schema.ts            # Data models and types
```

## API Endpoints

### Dashboard
- `GET /api/stats` - Get dashboard statistics
- `GET /api/activities` - Get recent activity logs
- `GET /api/email-logs` - Get email send history (supports limit query param)

### SMTP Accounts
- `GET /api/smtp-accounts` - List all SMTP accounts
- `POST /api/smtp-accounts` - Create SMTP account
- `PATCH /api/smtp-accounts/:id` - Update SMTP account
- `DELETE /api/smtp-accounts/:id` - Delete SMTP account
- `POST /api/smtp-accounts/:id/test` - Test SMTP connection

### Campaigns
- `GET /api/campaigns` - List all campaigns
- `GET /api/campaigns/:id` - Get campaign details
- `POST /api/campaigns` - Create campaign
- `PATCH /api/campaigns/:id` - Update campaign
- `DELETE /api/campaigns/:id` - Delete campaign
- `POST /api/campaigns/:id/start` - Start sending campaign
- `POST /api/campaigns/:id/pause` - Pause campaign
- `GET /api/campaigns/:id/recipients` - Get campaign recipients
- `POST /api/campaigns/:id/recipients` - Add recipients to campaign

### Leads
- `GET /api/leads` - List all leads
- `POST /api/leads` - Create lead
- `POST /api/leads/bulk` - Bulk import leads from CSV
- `PATCH /api/leads/:id` - Update lead
- `DELETE /api/leads/:id` - Delete lead

### Verification
- `GET /api/verifications` - List verification jobs
- `POST /api/verifications` - Start verification job
- `GET /api/verifications/:id/results` - Get verification results

### Lead Extraction
- `GET /api/lead-extractor` - List extraction jobs
- `POST /api/lead-extractor` - Start extraction job

### Tracking
- `GET /api/tracking/pixel/:campaignId/:recipientId` - Track email opens
- `GET /api/tracking/click/:campaignId/:recipientId` - Track link clicks

## Data Models

### SmtpAccount
- id, label, host, port, username, password, encryption, fromName, fromEmail, replyTo, dailyLimit, isActive

### Campaign
- id, templateId, smtpAccountIds (array), listIds (array), name, subject, htmlContent, textContent, status, scheduledAt, createdAt, sentCount, openCount, clickCount, bounceCount

### Lead
- id, firstName, lastName, email, company, title, phone, sourceUrl, tags, verificationStatus, listId (optional), createdAt

### LeadList
- id, name, description, leadCount, createdAt

### VerificationJob
- id, status, total, valid, invalid, risky, createdAt, completedAt

### LeadExtractionJob
- id, sourceType, sourceValue, status, totalFound, createdAt, completedAt, errorMessage

## Running the Project
The app runs on port 5000 with `npm run dev`. The Vite dev server handles both frontend and backend.

## Security
- SMTP passwords are masked in API responses (shown as ********)
- Email validation on lead creation to prevent invalid entries
- Duplicate email detection for leads

## Recent Updates (Jan 2026)
- Migrated from in-memory storage to PostgreSQL database with Drizzle ORM
- Added input validation for leads and SMTP accounts
- SMTP passwords are now masked in all API responses
- Email format validation on lead creation
- Duplicate email prevention for leads
- Data now persists across server restarts and page refreshes

### Data Integrity Fixes
- **Cascade Delete**: Deleting a lead list now cascades to remove all memberships
- **Duplicate Prevention**: `addLeadToList` checks for existing membership before inserting
- **Bulk Import Deduplication**: CSV imports now deduplicate within batch AND check existing emails
- **Email Validation**: Bulk import validates email format before inserting
- **Sequence Processing Lock**: Uses `isProcessing` flag with try-finally to prevent double-sends
- **Lead-List Relationship**: Many-to-many via `leadListMemberships` table with proper cascade

### Schema Additions
- `sequenceEnrollments`: Added `isProcessing`, `processingStartedAt`, `lastStepSentAt` for race condition prevention
- `storage.ts`: Added `lockEnrollmentForProcessing()` and `unlockEnrollment()` methods

## Design System
Follows Fluent Design principles with:
- Segoe UI typography
- Data-first interface with information density
- Professional, Windows-style aesthetic
- Dark/light mode support

## Local Windows Setup
See `LOCAL_SETUP.md` for instructions on running this application locally on a Windows computer. The app can be downloaded and run locally with Node.js and PostgreSQL installed.

## Database Configuration
- **On Replit**: Uses PostgreSQL (automatic, via DATABASE_URL)
- **Local/Windows**: Uses SQLite (automatic when no DATABASE_URL, stores data in `coldreach.db` file)

The app automatically detects which database to use - no configuration needed.
