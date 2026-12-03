import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

export interface SearchItem {
    label: string;
    to: string;
    icon: LucideIcon;
}

/**
 * Simple header search: type a page name, pick from the dropdown.
 * Ctrl/Cmd+K focuses the box. Up/Down to move, Enter to open, Esc to clear.
 */
export function GlobalSearch({ items }: { items: SearchItem[] }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(false);
    const [index, setIndex] = useState(0);
    const wrapRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const results = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return [];
        return items
            .map((item) => ({ item, text: t(`nav.${item.label}`, { defaultValue: item.label }) }))
            .filter(({ item, text }) => text.toLowerCase().includes(q) || item.label.toLowerCase().includes(q))
            .sort(
                (a, b) =>
                    Number(!a.text.toLowerCase().startsWith(q)) - Number(!b.text.toLowerCase().startsWith(q)),
            )
            .slice(0, 8);
    }, [items, query, t]);

    const go = (to: string) => {
        setQuery("");
        setOpen(false);
        inputRef.current?.blur();
        navigate(to);
    };

    // Ctrl+K / Cmd+K focuses the search box
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                inputRef.current?.focus();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    // Click outside closes the dropdown
    useEffect(() => {
        const onDown = (e: MouseEvent) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
    }, []);

    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setIndex((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setIndex((i) => Math.max(i - 1, 0));
        } else if (e.key === "Enter") {
            const target = results[index];
            if (target) go(target.item.to);
        } else if (e.key === "Escape") {
            setQuery("");
            setOpen(false);
            inputRef.current?.blur();
        }
    };

    return (
        <div ref={wrapRef} className="relative mx-auto hidden w-full max-w-md md:block">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/60 px-3 py-2 text-sm text-muted-foreground focus-within:border-primary/50 focus-within:bg-card">
                <Search className="size-4 shrink-0" />
                <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setIndex(0);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={onKeyDown}
                    placeholder={t("search", { defaultValue: "Search anything..." })}
                    autoComplete="off"
                    className="w-full bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
                />
                <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px]">Ctrl + K</kbd>
            </div>

            {open && query.trim() && (
                <ul className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-border bg-card py-1 shadow-lg">
                    {results.length === 0 ? (
                        <li className="px-3 py-3 text-sm text-muted-foreground">No matching page</li>
                    ) : (
                        results.map(({ item, text }, i) => (
                            <li key={item.to}>
                                <button
                                    type="button"
                                    onMouseEnter={() => setIndex(i)}
                                    onClick={() => go(item.to)}
                                    className={cn(
                                        "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-foreground",
                                        i === index && "bg-muted",
                                    )}
                                >
                                    <item.icon className="size-4 shrink-0 text-muted-foreground" />
                                    <span className="truncate">{text}</span>
                                </button>
                            </li>
                        ))
                    )}
                </ul>
            )}
        </div>
    );
}