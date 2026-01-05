# Design Guidelines: Cold Email Outreach System

## Design Approach
**System Selection:** Fluent Design System (Microsoft)
**Rationale:** Windows desktop application focused on productivity, data management, and professional workflows. Fluent provides robust patterns for complex data tables, dashboard layouts, and command-driven interfaces.

## Core Design Principles
1. **Data-First Interface:** Prioritize information density and scanability
2. **Efficient Workflows:** Minimize clicks for common operations
3. **Clear Hierarchy:** Use typography and spacing to guide users through complex tasks
4. **Professional Aesthetic:** Clean, business-appropriate visual language

## Typography System
**Font Family:** Segoe UI (native Windows), fallback to system fonts
- **Headers (H1):** 32px, Semibold - Dashboard titles, main sections
- **Headers (H2):** 24px, Semibold - Card headers, section titles
- **Headers (H3):** 18px, Medium - Subsections, table headers
- **Body:** 14px, Regular - Primary content, form fields
- **Caption:** 12px, Regular - Metadata, timestamps, helper text
- **Data/Numbers:** 16px, Medium - Statistics, metrics

## Layout System
**Spacing Scale:** Tailwind units of 2, 4, 6, 8, and 12 (p-2, m-4, gap-6, p-8, mb-12)
**Container Strategy:**
- Sidebar navigation: Fixed 240px width
- Main content: Fluid with max-w-7xl
- Dashboard cards: Grid-based with consistent gaps (gap-6)
- Data tables: Full-width within content area

## Component Library

### Navigation
- **Vertical Sidebar:** Fixed left navigation with icon + label format, collapsible sections for Campaigns, Leads, Analytics, Settings
- **Top Bar:** Search, notifications, user profile, quick actions

### Dashboard Components
- **Stat Cards:** 4-column grid displaying key metrics (emails sent, open rate, click rate, bounce rate)
- **Charts:** Line graphs for email performance over time, bar charts for campaign comparisons
- **Activity Feed:** Recent actions, email status updates

### Data Tables
- **Email Lists:** Sortable columns (Name, Email, Status, Last Contacted, Actions)
- **Campaign Manager:** Multi-select rows, bulk actions toolbar
- **Verification Results:** Status indicators (verified/invalid/risky), batch processing queue
- **Lead Database:** Filterable, searchable with advanced filters panel

### Forms & Input
- **Email Composer:** Full WYSIWYG editor, variable insertion, template selector
- **SMTP Configuration:** Sectioned form with validation feedback
- **Bulk Upload:** Drag-and-drop CSV import with preview table
- **Campaign Settings:** Scheduling picker, throttle controls, A/B test configuration

### Tracking & Analytics
- **Email Performance Cards:** Open rates, click maps, geographic distribution
- **Real-time Dashboard:** Live updating metrics with WebSocket connection indicators
- **Link Tracking Table:** Individual link performance breakdown

### Action Components
- **Primary Actions:** Solid buttons for Send Campaign, Extract Leads, Verify Emails
- **Secondary Actions:** Outlined buttons for Preview, Save Draft
- **Bulk Operations:** Multi-select toolbar with dropdown actions menu
- **Quick Actions:** Icon buttons for Edit, Delete, Duplicate, Archive

### Status Indicators
- **Email Status Badges:** Sent (green), Opened (blue), Clicked (purple), Bounced (red), Pending (yellow)
- **Verification Badges:** Valid (green), Invalid (red), Catch-all (orange)
- **Progress Indicators:** Linear progress bars for batch operations, circular for individual tasks

### Modals & Overlays
- **Confirmation Dialogs:** For bulk operations, delete actions
- **Detail Views:** Email preview, lead profile, campaign analytics
- **Settings Panels:** Slide-in from right for configuration

## Animations
**Minimal & Purposeful:**
- Table row hover: Subtle background shift (50ms)
- Loading states: Skeleton screens for data tables
- Success feedback: Brief checkmark animation (300ms)
- NO scroll animations or decorative effects

## Images
**Icon Strategy:** Use Fluent System Icons via CDN for consistency with Windows design language
**No Hero Images:** This is a productivity tool - maximize screen space for data and functionality
**Visual Elements:** Charts and graphs as primary visual content, email template thumbnails in selectors

## Accessibility
- High contrast mode support for Windows
- Keyboard navigation for all data tables (arrow keys, Enter, Escape)
- Screen reader labels for all icon-only buttons
- Focus indicators on all interactive elements
- ARIA labels for dynamic content updates

## Layout Sections
1. **Dashboard View:** 4-column stat cards, 2-column chart layout, activity feed sidebar
2. **Campaign Manager:** Full-width table with filters, bulk action toolbar above
3. **Email Composer:** 2-column layout (editor left, preview/settings right)
4. **Lead Extractor:** 3-step wizard interface with progress indicator
5. **Analytics:** Mixed layout with full-width charts, metric cards grid
6. **Settings:** Tabbed interface with left navigation for sub-sections