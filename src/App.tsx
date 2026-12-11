import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { ToastProvider } from "@/components/ui";
import { ActivitiesPage } from "@/features/activities/ActivitiesPage";
import { ActivityBuilderPage } from "@/features/activity-builder/ActivityBuilderPage";
import { AssessmentBuilderPage } from "@/features/assessments/AssessmentBuilderPage";
import { AssessmentsPage } from "@/features/assessments/AssessmentsPage";
import { AuthProvider } from "@/features/auth/AuthContext";
import { LoginPage } from "@/features/auth/LoginPage";
import { RequireAuth } from "@/features/auth/RequireAuth";
import { MediaPage } from "@/features/media/MediaPage";
import { OverviewPage } from "@/features/overview/OverviewPage";
import { RubricsPage } from "@/features/rubrics/RubricsPage";
import { SettingsPage } from "@/features/settings/SettingsPage";

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 20_000,
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
                const status =
                    error && typeof error === "object" && "status" in error
                        ? Number((error as { status: unknown }).status)
                        : 0;
                if (status >= 400 && status < 500) return false;
                return failureCount < 1;
            },
        },
    },
});

export function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <ToastProvider>
                <AuthProvider>
                    <BrowserRouter>
                        <Routes>
                            <Route path="/login" element={<LoginPage />} />
                            <Route
                                path="/*"
                                element={
                                    <RequireAuth>
                                        <AppShell>
                                            <Routes>
                                                <Route path="/" element={<OverviewPage />} />
                                                <Route path="/rubrics" element={<RubricsPage />} />
                                                <Route path="/activities" element={<ActivitiesPage />} />
                                                <Route
                                                    path="/activities/:activityId/builder"
                                                    element={<ActivityBuilderPage />}
                                                />
                                                <Route path="/assessments" element={<AssessmentsPage />} />
                                                <Route
                                                    path="/assessments/:assessmentId"
                                                    element={<AssessmentBuilderPage />}
                                                />
                                                <Route path="/media" element={<MediaPage />} />
                                                <Route path="/settings" element={<SettingsPage />} />
                                                <Route path="*" element={<Navigate to="/" replace />} />
                                            </Routes>
                                        </AppShell>
                                    </RequireAuth>
                                }
                            />
                        </Routes>
                    </BrowserRouter>
                </AuthProvider>
            </ToastProvider>
        </QueryClientProvider>
    );
}

export default App;
