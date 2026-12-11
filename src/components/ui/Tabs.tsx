import type { ReactNode } from "react";

export interface TabOption<K extends string> {
    key: K;
    label: string;
    badge?: ReactNode;
}

export function Tabs<K extends string>({
    tabs,
    active,
    onChange,
}: {
    tabs: ReadonlyArray<TabOption<K>>;
    active: K;
    onChange: (key: K) => void;
}) {
    return (
        <div className="flex items-center gap-1 border-b border-slate-200">
            {tabs.map((tab) => {
                const isActive = tab.key === active;
                return (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => onChange(tab.key)}
                        className={`relative -mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
                            isActive
                                ? "border-blue-600 text-blue-600"
                                : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
                        }`}
                    >
                        <span>{tab.label}</span>
                        {tab.badge}
                    </button>
                );
            })}
        </div>
    );
}
