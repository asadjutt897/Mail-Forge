import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import NotFound from "@/pages/not-found";
import DashboardPage from "@/pages/dashboard";
import CampaignsPage from "@/pages/campaigns";
import CampaignDetailPage from "@/pages/campaign-detail";
import LeadsPage from "@/pages/leads";
import VerificationPage from "@/pages/verification";
import ExtractorPage from "@/pages/extractor";
import SettingsPage from "@/pages/settings";
import TemplatesPage from "@/pages/templates";
import SequencesPage from "@/pages/sequences";
import AnalyticsPage from "@/pages/analytics";
import SuppressionPage from "@/pages/suppression";
import EmailHistoryPage from "@/pages/email-history";

function Router() {
  return (
    <Switch>
      <Route path="/" component={DashboardPage} />
      <Route path="/campaigns" component={CampaignsPage} />
      <Route path="/campaigns/:id" component={CampaignDetailPage} />
      <Route path="/templates" component={TemplatesPage} />
      <Route path="/sequences" component={SequencesPage} />
      <Route path="/leads" component={LeadsPage} />
      <Route path="/analytics" component={AnalyticsPage} />
      <Route path="/email-history" component={EmailHistoryPage} />
      <Route path="/verification" component={VerificationPage} />
      <Route path="/extractor" component={ExtractorPage} />
      <Route path="/suppression" component={SuppressionPage} />
      <Route path="/settings" component={SettingsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light" storageKey="coldreach-theme">
        <TooltipProvider>
          <SidebarProvider style={style as React.CSSProperties}>
            <div className="flex h-screen w-full">
              <AppSidebar />
              <div className="flex flex-col flex-1 min-w-0">
                <header className="flex items-center justify-between gap-2 p-3 border-b bg-background sticky top-0 z-50">
                  <SidebarTrigger data-testid="button-sidebar-toggle" />
                  <ThemeToggle />
                </header>
                <main className="flex-1 overflow-auto">
                  <Router />
                </main>
              </div>
            </div>
          </SidebarProvider>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
