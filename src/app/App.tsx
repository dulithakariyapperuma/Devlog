import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import AccountPage from "@/features/account/AccountPage";
import { AuthProvider, useAuth } from "@/features/auth/AuthContext";
import CodePage from "@/features/auth/CodePage";
import LoginPage from "@/features/auth/LoginPage";
import NewPasswordPage from "@/features/auth/NewPasswordPage";
import OfficeSetupPage from "@/features/auth/OfficeSetupPage";
import { ChatProvider } from "@/features/chat/ChatContext";
import MyWorkPage from "@/features/my-work/MyWorkPage";
import PeoplePage from "@/features/people/PeoplePage";
import ProjectPage from "@/features/projects/ProjectPage";
import ProjectsPage from "@/features/projects/ProjectsPage";
import SearchPage from "@/features/search/SearchPage";
import SettingsPage from "@/features/settings/SettingsPage";
import TaskPage from "@/features/tasks/TaskPage";
import AppLayout from "./AppLayout";
import ErrorBoundary from "./ErrorBoundary";
import NotFoundPage from "./NotFoundPage";
import { WorkspaceProvider } from "./WorkspaceContext";

function AppRoutes() {
  const { currentUser, office, isLoading, loadError, needsCode, mustSetPassword } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background" role="status">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-muted-foreground">Connecting to DevLog…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center bg-background" role="alert">
        <p className="font-semibold text-foreground">DevLog couldn't load your account.</p>
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    );
  }

  if (!currentUser) return <LoginPage />;
  if (needsCode) return <CodePage />;
  if (mustSetPassword) return <NewPasswordPage />;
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
            <Route path="account" element={<AccountPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ChatProvider>
    </WorkspaceProvider>
  );
}

const App = () => (
  <ErrorBoundary>
    <BrowserRouter>
      <AuthProvider>
        <Toaster />
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  </ErrorBoundary>
);

export default App;
