import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { AuthProvider, useAuth } from "@/features/auth/AuthContext";
import { ChatProvider } from "@/features/chat/ChatContext";
import LoginPage from "@/features/auth/LoginPage";
import OfficeSetupPage from "@/features/auth/OfficeSetupPage";
import MyWorkPage from "@/features/my-work/MyWorkPage";
import ProjectsPage from "@/features/projects/ProjectsPage";
import ProjectPage from "@/features/projects/ProjectPage";
import TaskPage from "@/features/tasks/TaskPage";
import SearchPage from "@/features/search/SearchPage";
import PeoplePage from "@/features/people/PeoplePage";
import SettingsPage from "@/features/settings/SettingsPage";
import AppLayout from "./AppLayout";
import NotFoundPage from "./NotFoundPage";
import { WorkspaceProvider } from "./WorkspaceContext";

const queryClient = new QueryClient();

function AppRoutes() {
  const { currentUser, office, isLoading, loadError } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Connecting to DevLog…</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center bg-background">
        <p className="font-semibold text-foreground">DevLog couldn't load your account.</p>
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    );
  }

  if (!currentUser) return <LoginPage />;
  if (!office) return <OfficeSetupPage />;

  // The address stays the same through sign-in, so a link to a task from an
  // email still opens that task afterwards.
  return (
    <WorkspaceProvider key={`${office.id}:${currentUser.id}`}>
      <ChatProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/my-work" replace />} />
            <Route path="my-work" element={<MyWorkPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/:projectId/:tab?" element={<ProjectPage />} />
            <Route path="tasks/:taskId" element={<TaskPage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="people" element={<PeoplePage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ChatProvider>
    </WorkspaceProvider>
  );
}

const App = () => (
  <BrowserRouter>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <AppRoutes />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </BrowserRouter>
);

export default App;
