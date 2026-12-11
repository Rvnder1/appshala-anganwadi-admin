import type { ReactNode } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import type { PaginationMeta } from "@/lib/types";
import { Button } from "./Button";

export interface ColumnDef<T> {
    key: string;
    header: ReactNode;
    align?: "left" | "right";
    width?: string;
    render: (row: T) => ReactNode;
}

export function DataTable<T>({
    rows,
    columns,
    rowKey,
    onRowClick,
}: {
    rows: T[];
    columns: ColumnDef<T>[];
    rowKey: (row: T) => string;
    onRowClick?: (row: T) => void;
}) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
                <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                        {columns.map((col) => (
                            <th
                                key={col.key}
                                className={`px-4 py-2.5 ${col.align === "right" ? "text-right" : "text-left"} ${col.width ?? ""}`}
                            >
                                {col.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => (
                        <tr
                            key={rowKey(row)}
                            onClick={onRowClick ? () => onRowClick(row) : undefined}
                            className={`transition-colors ${
                                onRowClick ? "cursor-pointer hover:bg-slate-50" : "hover:bg-slate-50/50"
                            }`}
                        >
                            {columns.map((col) => (
                                <td
                                    key={col.key}
                                    className={`px-4 py-2.5 align-middle text-slate-700 ${
                                        col.align === "right" ? "text-right" : "text-left"
                                    }`}
                                >
                                    {col.render(row)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function PaginationBar({
    pagination,
    onPageChange,
}: {
    pagination: PaginationMeta;
    onPageChange: (nextOffset: number) => void;
}) {
    const start = pagination.total === 0 ? 0 : pagination.offset + 1;
    const end = Math.min(pagination.offset + pagination.limit, pagination.total);

    return (
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/40 px-4 py-2.5 text-xs text-slate-600">
            <span className="tabular-nums">
                Showing <span className="font-medium text-slate-900">{start}</span>–
                <span className="font-medium text-slate-900">{end}</span> of{" "}
                <span className="font-medium text-slate-900">{pagination.total}</span>
            </span>
            <div className="flex items-center gap-1.5">
                <Button
                    size="sm"
                    variant="secondary"
                    disabled={pagination.offset <= 0}
                    onClick={() => onPageChange(Math.max(0, pagination.offset - pagination.limit))}
                    leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                    Prev
                </Button>
                <Button
                    size="sm"
                    variant="secondary"
                    disabled={!pagination.hasMore}
                    onClick={() => onPageChange(pagination.offset + pagination.limit)}
                >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                </Button>
            </div>
        </div>
    );
}

export function EmptyState({
    icon,
    title,
    description,
    action,
}: {
    icon?: ReactNode;
    title: string;
    description: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-400">
                {icon ?? <Inbox className="h-5 w-5" />}
            </div>
            <p className="text-sm font-medium text-slate-900">{title}</p>
            <p className="mt-1 max-w-md text-xs text-slate-500">{description}</p>
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

export function ErrorState({
    title = "Failed to load data",
    detail,
    onRetry,
}: {
    title?: string;
    detail: string;
    onRetry?: () => void;
}) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-600">
                <AlertTriangle className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-slate-900">{title}</p>
            <p className="mt-1 max-w-lg text-xs text-slate-600">{detail}</p>
            {onRetry && (
                <Button size="sm" variant="secondary" onClick={onRetry} className="mt-4">
                    Retry
                </Button>
            )}
        </div>
    );
}
