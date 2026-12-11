import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, BookOpenCheck, Lock } from "lucide-react";
import { Button, Card, CardBody, FormField, Input } from "@/components/ui";
import { normalizeApiError } from "@/lib/errors";
import { useAuth } from "./AuthContext";

const loginSchema = z.object({
    email: z.string().trim().email("Enter a valid administrator email address"),
    password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
    const { admin, login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [submitError, setSubmitError] = useState<string | null>(null);

    const fromPath =
        (location.state as { from?: string } | null)?.from &&
        (location.state as { from?: string }).from !== "/login"
            ? (location.state as { from: string }).from
            : "/";

    useEffect(() => {
        if (admin) {
            navigate(fromPath, { replace: true });
        }
    }, [admin, navigate, fromPath]);

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<LoginFormValues>({
        resolver: zodResolver(loginSchema),
        defaultValues: { email: "", password: "" },
    });

    const onSubmit = async (values: LoginFormValues) => {
        setSubmitError(null);
        try {
            await login(values.email, values.password);
            navigate(fromPath, { replace: true });
        } catch (err) {
            const apiErr = normalizeApiError(err);
            setSubmitError(
                apiErr.status === 429
                    ? "Too many sign-in attempts. Wait 20 seconds and try again."
                    : `${apiErr.title}: ${apiErr.detail}`,
            );
        }
    };

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
            <div className="w-full max-w-sm space-y-5">
                <div className="flex flex-col items-center text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                        <BookOpenCheck className="h-5 w-5" />
                    </div>
                    <h1 className="mt-3 text-lg font-semibold tracking-tight text-slate-900">
                        Sign in to Arohan Console
                    </h1>
                    <p className="mt-1 text-xs text-slate-500">
                        ECCE Curriculum, Rubrics, Activities &amp; Assessment Authoring
                    </p>
                </div>

                <Card>
                    <CardBody className="p-6">
                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                            {submitError && (
                                <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
                                    <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                                    <span>{submitError}</span>
                                </div>
                            )}

                            <FormField label="Admin Email" htmlFor="login-email" required error={errors.email?.message}>
                                <Input
                                    id="login-email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="admin@appshala.com"
                                    hasError={Boolean(errors.email)}
                                    {...register("email")}
                                />
                            </FormField>

                            <FormField
                                label="Password"
                                htmlFor="login-password"
                                required
                                error={errors.password?.message}
                            >
                                <Input
                                    id="login-password"
                                    type="password"
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    hasError={Boolean(errors.password)}
                                    {...register("password")}
                                />
                            </FormField>

                            <Button
                                type="submit"
                                variant="primary"
                                className="w-full"
                                loading={isSubmitting}
                                leftIcon={<Lock className="h-3.5 w-3.5" />}
                            >
                                Sign in
                            </Button>
                        </form>
                    </CardBody>
                </Card>

                <p className="text-center text-[11px] text-slate-400">
                    Protected by HttpOnly cookie authentication · Audience restricted to Arohan Admins
                </p>
            </div>
        </div>
    );
}
