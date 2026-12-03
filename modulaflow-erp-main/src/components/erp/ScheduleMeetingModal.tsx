// src/components/crm/ScheduleMeetingModal.tsx
import { useState } from "react";
import {
    Video,
    MapPin,
    X,
    Check,
    ExternalLink,
    MessageSquare,
    Mail,
    CalendarPlus,
    AlertCircle,
} from "lucide-react";
import type { CRMLead } from "@/data/crm-data";
import { getAuthToken } from "@/lib/auth";

type Props = {
    lead: CRMLead;
    /** Pass the CRM page's existing apiFetch (keeps the /api proxy fallback) */
    apiFetch: (endpoint: string, options?: RequestInit) => Promise<Response>;
    onClose: () => void;
    onSaved?: (message: string) => void;
};

type MeetingType = "Site Visit" | "Design Review" | "Commercial" | "Factory Inspection";

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const nextHour = () => {
    const d = new Date();
    d.setHours(d.getHours() + 1, 0, 0, 0);
    return toLocalInput(d);
};


const inputClass =
    "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

/* ---------------- link builders (same style as the CRM's WhatsApp/Gmail helpers) ---------------- */

function fmtDateLabel(d: Date) {
    return d.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}
function fmtTimeLabel(s: Date, e: Date) {
    const f = (d: Date) =>
        d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
    return `${f(s)} - ${f(e)}`;
}

function buildMessage(opts: {
    businessName: string;
    start: Date;
    end: Date;
    meetLink: string;
    location: string;
    isMeet: boolean;
    agenda: string;
}) {
    const where = opts.isMeet
        ? opts.meetLink
            ? `Google Meet link: ${opts.meetLink}`
            : "Google Meet (link will be shared shortly)"
        : `Location: ${opts.location}`;

    return `Hello ${opts.businessName} Team,

This is from Payal Decor, Pune. As discussed, we would like to confirm a meeting with you.

Date: ${fmtDateLabel(opts.start)}
Time: ${fmtTimeLabel(opts.start, opts.end)}
${where}
${opts.agenda ? `Agenda: ${opts.agenda}\n` : ""}
Please confirm if this time works for you.

Regards,
Team Payal Decor`;
}

function whatsappUrl(phone: string, message: string) {
    const clean = phone.replace(/[^0-9]/g, "");
    if (!clean) return "";
    const formatted = clean.startsWith("91") ? clean : `91${clean.replace(/^0+/, "")}`;
    return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
}

function gmailUrl(email: string, subject: string, body: string) {
    if (!email) return "";
    return (
        "https://mail.google.com/mail/?view=cm&fs=1" +
        `&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    );
}

function calendarUrl(opts: {
    title: string;
    start: Date;
    end: Date;
    details: string;
    location: string;
    email: string;
}) {
    const fmt = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
    return (
        "https://calendar.google.com/calendar/render?action=TEMPLATE" +
        `&text=${encodeURIComponent(opts.title)}` +
        `&dates=${fmt(opts.start)}/${fmt(opts.end)}` +
        `&details=${encodeURIComponent(opts.details)}` +
        `&location=${encodeURIComponent(opts.location)}` +
        (opts.email ? `&add=${encodeURIComponent(opts.email)}` : "")
    );
}

/* ------------------------------------ component ------------------------------------ */

export function ScheduleMeetingModal({ lead, apiFetch, onClose, onSaved }: Props) {
    const [title, setTitle] = useState(`Meeting with ${lead.businessName}`);
    const [startInput, setStartInput] = useState(nextHour());
    const [duration, setDuration] = useState(60);
    const [type, setType] = useState<MeetingType>("Commercial");
    const [mode, setMode] = useState<"meet" | "inperson">("meet");
    const [meetLink, setMeetLink] = useState("");
    const [location, setLocation] = useState(lead.address || "");
    const [agenda, setAgenda] = useState(lead.requirements || "");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);

    const start = new Date(startInput);
    const end = new Date(start.getTime() + duration * 60000);
    const isMeet = mode === "meet";
    const link = isMeet ? meetLink.trim() : "";
    const locationText = isMeet ? link || "Google Meet" : location.trim() || "Payal Decor HQ";

    const message = buildMessage({
        businessName: lead.businessName,
        start,
        end,
        meetLink: link,
        location: locationText,
        isMeet,
        agenda: agenda.trim(),
    });

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        if (!title.trim() || Number.isNaN(start.getTime())) {
            setError("Please enter a title and a valid date and time.");
            return;
        }
        if (link && !/^https?:\/\//i.test(link)) {
            setError("Google Meet link must start with https://");
            return;
        }

        setSaving(true);
        try {
            const token = getAuthToken();
            const res = await apiFetch("/header/meetings", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify({
                    title: title.trim(),
                    clientName: lead.businessName,
                    clientCompany: lead.category || "",
                    phone: lead.primaryPhone || "",
                    scheduledAt: start.toISOString(),
                    endAt: end.toISOString(),
                    type,
                    location: isMeet ? "Google Meet" : locationText,
                    isVirtual: isMeet,
                    meetingLink: link || undefined,
                    agenda: agenda.trim(),
                    leadId: lead.id,
                }),
            });

            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || `Request failed (${res.status})`);
            }

            setSaved(true);
            onSaved?.(`Meeting with "${lead.businessName}" saved. It now appears in the meetings calendar.`);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to save meeting");
        } finally {
            setSaving(false);
        }
    };

    const waHref = lead.primaryPhone ? whatsappUrl(lead.primaryPhone, message) : "";
    const mailHref = gmailUrl(
        lead.secondaryEmail || "",
        `Meeting Confirmation - Payal Decor & ${lead.businessName}`,
        message,
    );
    const calHref = calendarUrl({
        title,
        start,
        end,
        details: message,
        location: locationText,
        email: lead.secondaryEmail || "",
    });

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gray-900/60 p-4 backdrop-blur-xs">
            <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
                {/* Header */}
                <div className="flex items-center justify-between border-b pb-4">
                    <div className="flex items-center gap-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                            <Video className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">Schedule Meeting</h3>
                            <p className="mt-0.5 text-xs text-gray-500">{lead.businessName}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-label="Close modal"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {saved ? (
                    /* ---------------- Step 2: meeting saved, share it ---------------- */
                    <div className="mt-5 space-y-4">
                        <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                            <Check className="mt-0.5 h-4 w-4 shrink-0" />
                            <div>
                                <p className="font-semibold">Meeting saved.</p>
                                <p className="text-xs">
                                    {fmtDateLabel(start)}, {fmtTimeLabel(start, end)}. Now send the details to the client:
                                </p>
                            </div>
                        </div>

                        <div className="grid gap-2">
                            {waHref ? (
                                <a
                                    href={waHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700"
                                >
                                    <MessageSquare className="h-4 w-4" />
                                    Send on WhatsApp
                                </a>
                            ) : (
                                <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                                    No phone number on this lead, so WhatsApp is unavailable.
                                </p>
                            )}

                            {mailHref && (
                                <a
                                    href={mailHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100"
                                >
                                    <Mail className="h-4 w-4" />
                                    Send via Gmail
                                    <ExternalLink className="h-3 w-3" />
                                </a>
                            )}

                            <a
                                href={calHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                            >
                                <CalendarPlus className="h-4 w-4" />
                                Add to Google Calendar
                                <ExternalLink className="h-3 w-3" />
                            </a>
                        </div>

                        <div className="flex justify-end border-t pt-3">
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-lg bg-gray-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                ) : (
                    /* ---------------- Step 1: meeting form ---------------- */
                    <form onSubmit={handleSave} className="mt-4 space-y-4">
                        {error && (
                            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                                <AlertCircle className="h-4 w-4 shrink-0" />
                                {error}
                            </div>
                        )}

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-gray-700">Meeting Title</label>
                            <input
                                required
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div className="sm:col-span-2">
                                <label className="mb-1 block text-xs font-semibold text-gray-700">Date &amp; Time</label>
                                <input
                                    required
                                    type="datetime-local"
                                    value={startInput}
                                    onChange={(e) => setStartInput(e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">Duration</label>
                                <select
                                    value={duration}
                                    onChange={(e) => setDuration(Number(e.target.value))}
                                    className={inputClass}
                                >
                                    <option value={30}>30 min</option>
                                    <option value={45}>45 min</option>
                                    <option value={60}>1 hour</option>
                                    <option value={90}>1.5 hours</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-gray-700">Meeting Type</label>
                            <select
                                value={type}
                                onChange={(e) => setType(e.target.value as MeetingType)}
                                className={inputClass}
                            >
                                <option value="Commercial">Commercial &amp; Quotation</option>
                                <option value="Site Visit">Site Visit &amp; Measurement</option>
                                <option value="Design Review">Design &amp; Finish Review</option>
                                <option value="Factory Inspection">Factory Inspection</option>
                            </select>
                        </div>

                        {/* Mode */}
                        <div className="grid grid-cols-2 gap-3">
                            <label
                                className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-xs font-semibold transition-colors ${isMeet ? "border-indigo-500 bg-indigo-50/60 text-indigo-900" : "border-gray-200 text-gray-700"
                                    }`}
                            >
                                <input type="radio" checked={isMeet} onChange={() => setMode("meet")} />
                                <Video className="h-4 w-4" /> Google Meet
                            </label>
                            <label
                                className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-xs font-semibold transition-colors ${!isMeet ? "border-emerald-500 bg-emerald-50/60 text-emerald-900" : "border-gray-200 text-gray-700"
                                    }`}
                            >
                                <input type="radio" checked={!isMeet} onChange={() => setMode("inperson")} />
                                <MapPin className="h-4 w-4" /> In person
                            </label>
                        </div>

                        {isMeet ? (
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">Google Meet link</label>
                                <div className="flex gap-2">
                                    <input
                                        value={meetLink}
                                        onChange={(e) => setMeetLink(e.target.value)}
                                        placeholder="https://meet.google.com/abc-defg-hij"
                                        className={inputClass}
                                    />
                                    <a
                                        href="https://meet.google.com/new"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                                    >
                                        Create link
                                        <ExternalLink className="h-3 w-3" />
                                    </a>
                                </div>
                                <p className="mt-1 text-[11px] text-gray-500">
                                    Click &quot;Create link&quot;, copy the link Google shows, and paste it here. You can leave it empty and share it later.
                                </p>
                            </div>
                        ) : (
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">Location</label>
                                <input
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    placeholder="Site address or Payal Decor showroom"
                                    className={inputClass}
                                />
                            </div>
                        )}

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-gray-700">Agenda / Notes</label>
                            <textarea
                                rows={2}
                                value={agenda}
                                onChange={(e) => setAgenda(e.target.value)}
                                placeholder="e.g. Discuss 50 bunk beds and study desks"
                                className={inputClass}
                            />
                        </div>

                        <div className="flex items-center justify-end gap-3 border-t pt-3">
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                            >
                                <Check className="h-4 w-4" />
                                {saving ? "Saving..." : "Save Meeting"}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}