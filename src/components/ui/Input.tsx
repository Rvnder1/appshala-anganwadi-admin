import {
    forwardRef,
    type InputHTMLAttributes,
    type ReactNode,
    type TextareaHTMLAttributes,
} from "react";

export interface FormFieldProps {
    label?: string;
    htmlFor?: string;
    hint?: string;
    error?: string;
    required?: boolean;
    rightSlot?: ReactNode;
    children: ReactNode;
    className?: string;
}

export function FormField({
    label,
    htmlFor,
    hint,
    error,
    required,
    rightSlot,
    children,
    className = "",
}: FormFieldProps) {
    return (
        <div className={`space-y-1.5 ${className}`}>
            {(label || rightSlot) && (
                <div className="flex items-center justify-between gap-2">
                    {label ? (
                        <label htmlFor={htmlFor} className="block text-xs font-medium text-slate-700">
                            {label}
                            {required && <span className="ml-0.5 text-red-500">*</span>}
                        </label>
                    ) : (
                        <span />
                    )}
                    {rightSlot}
                </div>
            )}
            {children}
            {error ? (
                <p className="text-xs text-red-600">{error}</p>
            ) : hint ? (
                <p className="text-xs text-slate-500">{hint}</p>
            ) : null}
        </div>
    );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    hasError?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
    ({ hasError = false, className = "", ...rest }, ref) => {
        return (
            <input
                ref={ref}
                className={`block w-full h-9 rounded-md border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-500 ${
                    hasError
                        ? "border-red-300 focus:border-red-500 focus:ring-red-500/20"
                        : "border-slate-300 focus:border-blue-500 focus:ring-blue-500/20"
                } ${className}`}
                {...rest}
            />
        );
    },
);
Input.displayName = "Input";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
    hasError?: boolean;
    mono?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
    ({ hasError = false, mono = false, className = "", ...rest }, ref) => {
        return (
            <textarea
                ref={ref}
                className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-500 ${
                    mono ? "font-mono text-xs leading-relaxed" : ""
                } ${
                    hasError
                        ? "border-red-300 focus:border-red-500 focus:ring-red-500/20"
                        : "border-slate-300 focus:border-blue-500 focus:ring-blue-500/20"
                } ${className}`}
                {...rest}
            />
        );
    },
);
Textarea.displayName = "Textarea";
