import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  ChartColumnIncreasing,
  FileSearch,
  FileText,
  ReceiptIndianRupee,
  IndianRupee,
  PieChart as PieIcon,
  ArrowUpRight,
  ArrowDownRight,
  FolderPlus,
  Calculator,
  FilePlus2,
  ShoppingCart,
  ClipboardPlus,
  PackagePlus,
  UserPlus,
  TriangleAlert,
  Wallet,
  Factory,
  Calendar,
  Download,
  RefreshCw,
  Clock,
  ArrowRight,
  Users,
  ShoppingBag,
  Truck,
  Wrench,
  BookOpen,
  BarChart3,
  Boxes,
  Settings,
  type LucideIcon,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import "@/i18n";
import { AppShell } from "@/components/erp/AppShell";
import {
  useDashboardData,
  formatMoney,
  formatDate,
  timeAgo,
  type KpiKey,
} from "@/hooks/useDashboardData";
import { INR, NUM } from "@/lib/erp/units";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Translation: English -> Marathi / Hindi                            */
/*  To add a word, add one line in WORDS: [English, Marathi, Hindi]    */
/* ------------------------------------------------------------------ */

type L = "mr" | "hi";

const WORDS: [string, string, string][] = [
  // Header / toolbar
  ["Refresh", "रिफ्रेश", "रिफ्रेश"],
  ["View All", "सर्व पहा", "सभी देखें"],
  ["Export", "निर्यात", "निर्यात"],
  ["Live ERP", "थेट ईआरपी", "लाइव ईआरपी"],
  ["Operational Overview", "कामकाज आढावा", "संचालन अवलोकन"],
  ["Payal Decor Modular Furniture", "पायल डेकोर मॉड्युलर फर्निचर", "पायल डेकोर मॉड्यूलर फर्नीचर"],
  ["Client Meetings", "क्लायंट मीटिंग्ज", "क्लाइंट मीटिंग"],

  // KPI cards
  ["Total Sales", "एकूण विक्री", "कुल बिक्री"],
  ["Total Projects", "एकूण प्रकल्प", "कुल प्रोजेक्ट्स"],
  ["Total Orders", "एकूण ऑर्डर", "कुल ऑर्डर"],
  ["Total Quotations", "एकूण कोटेशन", "कुल कोटेशन"],
  ["Total Invoices", "एकूण इन्व्हॉइस", "कुल इनवॉइस"],
  ["Outstanding", "थकबाकी", "बकाया"],
  ["CRM Leads", "सीआरएम लीड्स", "सीआरएम लीड्स"],
  ["vs last month", "मागील महिन्याच्या तुलनेत", "पिछले महीने की तुलना में"],
  ["unpaid invoices", "न भरलेली इन्व्हॉइस", "अवैतनिक इनवॉइस"],

  // Panels
  ["Sales & Profit Overview", "विक्री आढावा", "बिक्री अवलोकन"],
  ["Sales Overview", "विक्री आढावा", "बिक्री अवलोकन"],
  ["Monthly invoiced sales for the last 6 months", "मागील ६ महिन्यांची मासिक बिल विक्री", "पिछले 6 महीनों की मासिक इनवॉइस बिक्री"],
  ["Monthly", "मासिक", "मासिक"],
  ["Sales", "विक्री", "बिक्री"],
  ["Sales (₹)", "विक्री (₹)", "बिक्री (₹)"],
  ["6-Month Total", "६ महिन्यांची एकूण", "6 महीने का कुल"],
  ["Sales by Category", "श्रेणीनुसार विक्री", "श्रेणी के अनुसार बिक्री"],
  ["Revenue share across product categories", "उत्पादन श्रेण्यांमधील महसूल वाटा", "उत्पाद श्रेणियों में राजस्व हिस्सेदारी"],
  ["Catalog value across inventory categories", "इन्व्हेंटरी श्रेण्यांमधील कॅटलॉग मूल्य", "इन्वेंटरी श्रेणियों में कैटलॉग मूल्य"],
  ["Catalog value across product categories", "उत्पादन श्रेण्यांमधील कॅटलॉग मूल्य", "उत्पाद श्रेणियों में कैटलॉग मूल्य"],
  ["Spend share across procurement categories", "खरेदी श्रेण्यांमधील खर्च वाटा", "खरीद श्रेणियों में व्यय हिस्सेदारी"],
  ["Total Sales", "एकूण विक्री", "कुल बिक्री"],
  ["Total", "एकूण", "कुल"],
  ["Recent Activities", "अलीकडील क्रियाकलाप", "हाल की गतिविधियाँ"],
  ["Latest leads, quotations, and orders", "अलीकडील लीड्स, कोटेशन आणि ऑर्डर", "नवीनतम लीड्स, कोटेशन और ऑर्डर"],
  ["Quick Links", "जलद दुवे", "त्वरित लिंक"],
  ["One-click access to create records and manage modules", "नोंदी तयार करण्यासाठी आणि मॉड्यूल्स व्यवस्थापित करण्यासाठी थेट प्रवेश", "रिकॉर्ड बनाने और मॉड्यूल प्रबंधित करने के लिए एक-क्लिक पहुंच"],
  ["Top Projects", "प्रमुख प्रकल्प", "शीर्ष प्रोजेक्ट्स"],
  ["High-value projects and current status", "उच्च मूल्याचे प्रकल्प आणि सद्यस्थिती", "उच्च मूल्य के प्रोजेक्ट और वर्तमान स्थिति"],
  ["Inventory Summary", "इन्व्हेंटरी सारांश", "इन्वेंटरी सारांश"],
  ["Products in your inventory, by category", "श्रेणीनुसार इन्व्हेंटरीमधील उत्पादने", "श्रेणी के अनुसार आपकी इन्वेंटरी में उत्पाद"],
  ["Outstanding Invoices", "थकबाकी इन्व्हॉइस", "बकाया इनवॉइस"],
  ["Unpaid invoices, oldest first", "प्रलंबित इन्व्हॉइस, सर्वात जुनी प्रथम", "अवैतनिक इनवॉइस, सबसे पुराना पहले"],
  ["Total receivable", "एकूण येणे रक्कम", "कुल प्राप्य राशि"],
  ["Peak Sales", "सर्वोच्च विक्री", "शीर्ष बिक्री"],

  // Quick links
  ["CRM", "CRM", "CRM"],
  ["Projects", "प्रकल्प", "प्रोजेक्ट्स"],
  ["Estimation & BOQ", "अंदाज आणि BOQ", "अनुमान और BOQ"],
  ["Quotations", "कोटेशन", "कोटेशन"],
  ["Sales Orders", "विक्री ऑर्डर्स", "सेल्स ऑर्डर्स"],
  ["Work Orders", "वर्क ऑर्डर्स", "वर्क ऑर्डर्स"],
  ["Production", "उत्पादन", "उत्पादन"],
  ["Inventory", "इन्व्हेंटरी", "इन्वेंटरी"],
  ["Purchase", "खरेदी", "खरीद"],
  ["Vendors", "विक्रेते", "विक्रेता"],
  ["Dispatch & Delivery", "डिस्पॅच आणि डिलिव्हरी", "डिस्पैच और डिलीवरी"],
  ["Installation", "इन्स्टॉलेशन", "इंस्टॉलेशन"],
  ["Invoicing", "इन्व्हॉइसिंग", "इनवॉइसिंग"],
  ["Payments", "पेमेंट्स", "भुगतान"],
  ["Accounts", "अकाउंट्स", "खाते"],
  ["Reports", "अहवाल", "रिपोर्ट्स"],
  ["Masters", "मास्टर्स", "मास्टर्स"],
  ["Admin", "प्रशासक", "प्रशासन"],
  ["New Project", "नवीन प्रकल्प", "नया प्रोजेक्ट"],
  ["New BOQ", "नवीन BOQ", "नया BOQ"],
  ["New Quotation", "नवीन कोटेशन", "नया कोटेशन"],
  ["New Sales Order", "नवीन विक्री ऑर्डर", "नया सेल्स ऑर्डर"],
  ["New Invoice", "नवीन इन्व्हॉइस", "नया इनवॉइस"],
  ["New Work Order", "नवीन वर्क ऑर्डर", "नया वर्क ऑर्डर"],
  ["Add Material", "माल जोडा", "सामग्री जोड़ें"],
  ["Add Vendor", "विक्रेता जोडा", "विक्रेता जोड़ें"],

  // Activities
  ["New Quotation created", "नवीन कोटेशन तयार केले", "नया कोटेशन बनाया गया"],
  ["New lead enquiry", "नवीन लीड चौकशी", "नई लीड पूछताछ"],
  ["Invoice generated", "इन्व्हॉइस तयार केले", "इनवॉइस जनरेट किया गया"],
  ["Sales order booked", "विक्री ऑर्डर नोंदवली", "सेल्स ऑर्डर बुक किया गया"],

  // Tables
  ["Project Name", "प्रकल्पाचे नाव", "प्रोजेक्ट का नाम"],
  ["Customer", "ग्राहक", "ग्राहक"],
  ["Status", "स्थिती", "स्थिति"],
  ["Progress", "प्रगती", "प्रगति"],
  ["Value (₹)", "मूल्य (₹)", "मूल्य (₹)"],
  ["Invoice No.", "इन्व्हॉइस क्र.", "इनवॉइस क्र."],
  ["Invoice Date", "इन्व्हॉइस तारीख", "इनवॉइस तिथि"],
  ["Amount (₹)", "रक्कम (₹)", "राशि (₹)"],

  // Status values
  ["In Progress", "प्रगतीत", "प्रगति में"],
  ["Completed", "पूर्ण", "पूर्ण"],
  ["Pending", "प्रलंबित", "लंबित"],
  ["On Hold", "थांबलेले", "होल्ड पर"],
  ["Low Stock", "साठा कमी", "स्टॉक कम"],
  ["In Stock", "साठा उपलब्ध", "स्टॉक में"],

  // Empty states
  ["No data yet.", "अजून डेटा नाही.", "अभी कोई डेटा नहीं।"],
];

const DICT: Record<L, Record<string, string>> = { mr: {}, hi: {} };
WORDS.forEach(([en, mr, hi]) => {
  DICT.mr[en] = mr;
  DICT.hi[en] = hi;
});

const MONTHS: Record<L, Record<string, string>> = {
  mr: {
    Jan: "जाने", Feb: "फेब्रु", Mar: "मार्च", Apr: "एप्रिल", May: "मे", Jun: "जून",
    Jul: "जुलै", Aug: "ऑगस्ट", Sep: "सप्टें", Oct: "ऑक्टो", Nov: "नोव्हें", Dec: "डिसें",
  },
  hi: {
    Jan: "जन", Feb: "फ़र", Mar: "मार्च", Apr: "अप्रैल", May: "मई", Jun: "जून",
    Jul: "जुल", Aug: "अग", Sep: "सित", Oct: "अक्टू", Nov: "नव", Dec: "दिस",
  },
};
const MONTH_RE = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g;

type Tr = (s: string) => string;
type Pattern = {
  re: RegExp;
  mr: (m: RegExpMatchArray, tr: Tr) => string;
  hi: (m: RegExpMatchArray, tr: Tr) => string;
};

const PATTERNS: Pattern[] = [
  { re: /^vs (.+)$/, mr: (m, tr) => `${tr(m[1])} च्या तुलनेत`, hi: (m, tr) => `${tr(m[1])} की तुलना में` },
  { re: /^(\d+) mins? ago$/, mr: (m) => `${m[1]} मिनिटांपूर्वी`, hi: (m) => `${m[1]} मिनट पहले` },
  { re: /^(\d+) hours? ago$/, mr: (m) => `${m[1]} तासांपूर्वी`, hi: (m) => `${m[1]} घंटे पहले` },
  { re: /^(\d+) days? ago$/, mr: (m) => `${m[1]} दिवसांपूर्वी`, hi: (m) => `${m[1]} दिन पहले` },
];

function translateText(s: string, lang: string): string {
  if (lang !== "mr" && lang !== "hi") return s;
  const l = lang as L;
  const exact = DICT[l][s];
  if (exact) return exact;
  for (const p of PATTERNS) {
    const m = s.match(p.re);
    if (m) return p[l](m, (x) => translateText(x, lang));
  }
  return s.replace(MONTH_RE, (mo) => MONTHS[l][mo] ?? mo);
}

function useTr(): Tr {
  const { i18n } = useTranslation();
  const lang = (i18n.language || "en").slice(0, 2);
  return (s: string) => translateText(s, lang);
}

/* ------------------------------------------------------------------ */

type KpiIcon = "sales" | "orders" | "quotations" | "invoices" | "outstanding" | "margin" | "leads";
type KpiTone = "primary" | "info" | "chart" | "warning" | "accent" | "success";

const KPI_ICONS: Record<KpiIcon, LucideIcon> = {
  sales: ChartColumnIncreasing,
  orders: FileSearch,
  quotations: FileText,
  invoices: ReceiptIndianRupee,
  outstanding: IndianRupee,
  margin: PieIcon,
  leads: Users,
};

const KPI_META: Record<KpiKey, { icon: KpiIcon; tone: KpiTone; to: string }> = {
  sales: { icon: "sales", tone: "primary", to: "/invoicing" },
  projects: { icon: "orders", tone: "info", to: "/projects" },
  quotations: { icon: "quotations", tone: "chart", to: "/quotations" },
  invoices: { icon: "invoices", tone: "warning", to: "/invoicing" },
  outstanding: { icon: "outstanding", tone: "accent", to: "/invoicing" },
  leads: { icon: "leads", tone: "success", to: "/crm" },
};

const KPI_THEMES: Record<
  KpiTone,
  { iconWrap: string; accentBar: string; badge: string }
> = {
  primary: {
    iconWrap: "bg-primary/10 text-primary border border-primary/20",
    accentBar: "bg-primary",
    badge: "bg-primary/10 text-primary",
  },
  info: {
    iconWrap: "bg-info/15 text-info border border-info/20",
    accentBar: "bg-info",
    badge: "bg-info/10 text-info",
  },
  chart: {
    iconWrap: "bg-chart-4/15 text-chart-4 border border-chart-4/20",
    accentBar: "bg-chart-4",
    badge: "bg-chart-4/10 text-chart-4",
  },
  warning: {
    iconWrap: "bg-warning/20 text-warning-foreground border border-warning/30",
    accentBar: "bg-warning",
    badge: "bg-warning/15 text-warning-foreground",
  },
  accent: {
    iconWrap: "bg-accent/20 text-primary border border-accent/30",
    accentBar: "bg-accent",
    badge: "bg-accent/15 text-primary",
  },
  success: {
    iconWrap: "bg-success/15 text-success border border-success/20",
    accentBar: "bg-success",
    badge: "bg-success/10 text-success",
  },
};

const PIE_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-4)",
  "var(--color-chart-3)",
  "var(--color-chart-5)",
  "var(--color-chart-6)",
];

function EmptyState({ text = "No data yet." }: { text?: string }) {
  const tr = useTr();
  return (
    <div className="flex flex-1 items-center justify-center py-8">
      <p className="text-center text-xs text-muted-foreground">{tr(text)}</p>
    </div>
  );
}

function Panel({
  title,
  action,
  className,
  children,
  subtitle,
}: {
  title: string;
  action?: React.ReactNode;
  className?: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const tr = useTr();
  return (
    <section
      className={cn(
        "group relative flex h-full flex-col rounded-xl border border-border bg-card shadow-[var(--shadow-card)] transition-all duration-200 hover:border-border/80 hover:shadow-md",
        className,
      )}
    >
      <header className="flex min-h-[68px] items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold tracking-tight text-foreground">{tr(title)}</h2>
          {subtitle && (
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{tr(subtitle)}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      <div className="flex flex-1 flex-col px-5 pt-4 pb-5">{children}</div>
    </section>
  );
}

function ViewAll({ to }: { to: string }) {
  const tr = useTr();
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-primary/80 hover:underline"
    >
      <span>{tr("View All")}</span>
      <ArrowRight className="size-3" />
    </Link>
  );
}

const QUICK_LINKS: { label: string; icon: LucideIcon; to: string; tag: string }[] = [
  { label: "CRM", icon: Users, to: "/crm", tag: "Sales" },
  { label: "Projects", icon: FolderPlus, to: "/projects", tag: "Projects" },
  { label: "Estimation & BOQ", icon: Calculator, to: "/estimation", tag: "Estimation" },
  { label: "Quotations", icon: FilePlus2, to: "/quotations", tag: "Sales" },
  { label: "Sales Orders", icon: ShoppingCart, to: "/sales-orders", tag: "Orders" },
  { label: "Work Orders", icon: ClipboardPlus, to: "/work-orders", tag: "Factory" },
  { label: "Production", icon: Factory, to: "/production", tag: "Workshop" },
  { label: "Inventory", icon: PackagePlus, to: "/inventory", tag: "Stock" },
  { label: "Purchase", icon: ShoppingBag, to: "/purchase", tag: "Procurement" },
  { label: "Vendors", icon: UserPlus, to: "/vendors", tag: "Suppliers" },
  { label: "Dispatch & Delivery", icon: Truck, to: "/dispatch", tag: "Logistics" },
  { label: "Installation", icon: Wrench, to: "/installation", tag: "Services" },
  { label: "Invoicing", icon: ReceiptIndianRupee, to: "/invoicing", tag: "Billing" },
  { label: "Payments", icon: Wallet, to: "/payments", tag: "Finance" },
  { label: "Accounts", icon: BookOpen, to: "/accounts", tag: "Finance" },
  { label: "Reports", icon: BarChart3, to: "/reports", tag: "Analytics" },
  { label: "Masters", icon: Boxes, to: "/masters", tag: "Config" },
  { label: "Admin", icon: Settings, to: "/admin", tag: "System" },
];

const ACTIVITY_ICON = {
  quotation: FileText,
  production: Factory,
  invoice: ReceiptIndianRupee,
  payment: Wallet,
  alert: TriangleAlert,
} as const;

function Dashboard() {
  const tr = useTr();
  const [activeCategoryIndex, setActiveCategoryIndex] = useState<number | null>(null);
  const { data, loading, error, reload } = useDashboardData();

  const kpis = data?.kpis ?? [];
  const salesTrend = data?.salesTrend ?? [];
  const salesByCategory = data?.salesByCategory ?? [];
  const salesByCategorySubtitle =
    data?.salesByCategorySubtitle || "Revenue share across product categories";
  const activities = data?.activities ?? [];
  const topProjects = data?.topProjects ?? [];
  const inventorySummary = data?.inventorySummary ?? [];
  const outstandingInvoices = data?.outstandingInvoices ?? [];
  const totalReceivable =
    data?.outstandingTotal ??
    kpis.find((k) => k.key === "outstanding")?.value ??
    outstandingInvoices.reduce((s, i) => s + i.amount, 0);

  const categoryTotal = salesByCategory.reduce((s, c) => s + c.amount, 0);
  const sixMonthTotal = salesTrend.reduce((s, m) => s + m.sales, 0);
  const peak = salesTrend.reduce<(typeof salesTrend)[number] | null>(
    (best, m) => (m.sales > (best?.sales ?? 0) ? m : best),
    null,
  );

  const today = new Date();
  const fyStart = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
  const fyLabel = `FY ${fyStart}-${String(fyStart + 1).slice(2)}`;
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const monthRange = `${fmt(new Date(today.getFullYear(), today.getMonth(), 1))} – ${fmt(
    new Date(today.getFullYear(), today.getMonth() + 1, 0),
  )}`;

  return (
    <AppShell title="Dashboard">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-border/80 bg-gradient-to-r from-card via-card to-muted/40 p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
              <span className="size-1.5 rounded-full bg-success animate-pulse" />
              {tr("Live ERP")}
            </span>
            <span className="text-xs text-muted-foreground">
              {tr("Payal Decor Modular Furniture")} • {fyLabel}
            </span>
          </div>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {tr("Operational Overview")}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-client-calendar"))}
            title={tr("Client Meetings")}
            className="inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-xs transition-colors hover:border-primary/50 hover:bg-muted cursor-pointer"
          >
            <Calendar className="size-3.5 shrink-0 text-primary" />
            <span>{monthRange}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-muted cursor-pointer"
          >
            <Download className="size-3.5 shrink-0 text-muted-foreground" />
            <span>{tr("Export")}</span>
          </button>
          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-muted cursor-pointer"
          >
            <RefreshCw className={cn("size-3.5 shrink-0 text-muted-foreground", loading && "animate-spin")} />
            <span>{tr("Refresh")}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive">
          {error}
        </div>
      )}

      {/* KPI cards: 6 cards divide evenly across 1 / 2 (sm) / 3 (md-lg) / 6 (xl) columns */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        {loading && kpis.length === 0 &&
          Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={`kpi-skeleton-${idx}`}
              className="h-[126px] animate-pulse rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]"
            >
              <div className="size-9 rounded-lg bg-muted" />
              <div className="mt-4 h-3 w-20 rounded bg-muted" />
              <div className="mt-2 h-6 w-24 rounded bg-muted" />
            </div>
          ))}
        {kpis.length === 0 && !loading && (
          <div className="col-span-full rounded-xl border border-border bg-card">
            <EmptyState />
          </div>
        )}
        {kpis.map((k) => {
          const meta = KPI_META[k.key] ?? { icon: "sales", tone: "primary", to: "/" };
          const Icon = KPI_ICONS[meta.icon];
          const theme = KPI_THEMES[meta.tone];
          const up = (k.delta ?? 0) >= 0;
          return (
            <Link key={k.key} to={meta.to} className="block h-full">
              <article className="group relative flex h-full flex-col justify-between overflow-hidden rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                <div className={cn("absolute inset-x-0 top-0 h-1", theme.accentBar)} />
                <div className="flex items-start justify-between gap-2">
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg shadow-xs", theme.iconWrap)}>
                    <Icon className="size-4.5" />
                  </span>
                  {k.delta !== null && (
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold tabular",
                        up ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive",
                      )}
                    >
                      {up ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                      {Math.abs(k.delta)}%
                    </span>
                  )}
                </div>
                <div className="mt-3 min-w-0">
                  <p className="truncate text-xs font-medium text-muted-foreground">{tr(k.label)}</p>
                  <p className="tabular mt-0.5 truncate text-xl xl:text-lg 2xl:text-xl font-bold tracking-tight text-foreground">
                    {k.kind === "money" ? formatMoney(k.value) : NUM.format(k.value)}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">{tr(k.compare)}</p>
                </div>
              </article>
            </Link>
          );
        })}
      </div>

      {/* Charts & activities */}
      <div className="mt-4 grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
        <Panel
          title="Sales Overview"
          subtitle="Monthly invoiced sales for the last 6 months"
          className="xl:col-span-5"
          action={
            <span className="inline-flex items-center rounded-lg border border-border bg-muted/60 px-2.5 py-1 text-xs font-semibold text-foreground">
              {tr("Monthly")}
            </span>
          }
        >
          {salesTrend.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="flex flex-1 flex-col">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-chart-1" />
                  <span className="text-muted-foreground">{tr("Peak Sales")}:</span>
                  <span className="font-semibold tabular text-foreground">
                    {peak && peak.sales > 0 ? `₹ ${peak.sales} L (${tr(peak.month)})` : "—"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">{tr("6-Month Total")}:</span>
                  <span className="font-semibold tabular text-foreground">
                    {sixMonthTotal > 0 ? `₹ ${sixMonthTotal.toFixed(2)} L` : "₹ 0"}
                  </span>
                </div>
              </div>

              <div className="min-h-[250px] flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={salesTrend} margin={{ top: 10, right: 12, bottom: 0, left: -4 }}>
                    <defs>
                      <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tickFormatter={(v: string) => tr(String(v))}
                      tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--color-border)" }}
                    />
                    <YAxis
                      width={46}
                      tickFormatter={(v: number) => `${v}L`}
                      tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      formatter={(v: number) => [`₹ ${v} Lakh`, tr("Sales")]}
                      contentStyle={{
                        borderRadius: 10,
                        border: "1px solid var(--color-border)",
                        background: "var(--color-card)",
                        boxShadow: "var(--shadow-pop)",
                        fontSize: 12,
                      }}
                    />
                    <Legend
                      formatter={() => tr("Sales (₹)")}
                      iconType="circle"
                      wrapperStyle={{ fontSize: 12, paddingTop: 4 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke="var(--color-chart-1)"
                      strokeWidth={2.5}
                      fill="url(#salesGradient)"
                      activeDot={{ r: 5, stroke: "var(--color-card)", strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </Panel>

        <Panel
          title="Sales by Category"
          subtitle={salesByCategorySubtitle}
          className="xl:col-span-4"
          action={
            salesByCategory.length > 0 ? (
              <span className="inline-flex items-center whitespace-nowrap rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular text-primary">
                {formatMoney(categoryTotal)} {tr("Total")}
              </span>
            ) : undefined
          }
        >
          {salesByCategory.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="flex flex-1 flex-col justify-between">
              <div className="relative mx-auto h-[175px] w-full max-w-[200px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={salesByCategory}
                      dataKey="value"
                      innerRadius={54}
                      outerRadius={80}
                      paddingAngle={2}
                      stroke="var(--color-card)"
                      strokeWidth={2}
                      onMouseEnter={(_, idx) => setActiveCategoryIndex(idx)}
                      onMouseLeave={() => setActiveCategoryIndex(null)}
                    >
                      {salesByCategory.map((entry, i) => (
                        <Cell
                          key={entry.name}
                          fill={PIE_COLORS[i % PIE_COLORS.length]}
                          opacity={activeCategoryIndex === null || activeCategoryIndex === i ? 1 : 0.4}
                          className="cursor-pointer transition-opacity duration-200"
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => [`${v}%`, "Share"]}
                      contentStyle={{
                        borderRadius: 10,
                        border: "1px solid var(--color-border)",
                        background: "var(--color-card)",
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-2 text-center">
                  {activeCategoryIndex !== null && salesByCategory[activeCategoryIndex] ? (
                    <div className="w-[100px]">
                      <p className="truncate text-[11px] font-semibold text-primary">
                        {salesByCategory[activeCategoryIndex].name}
                      </p>
                      <p className="tabular text-sm font-bold text-foreground">
                        {formatMoney(salesByCategory[activeCategoryIndex].amount)}
                      </p>
                      <span className="mt-0.5 inline-block rounded-full bg-primary/10 px-1.5 text-[10px] font-bold text-primary">
                        {salesByCategory[activeCategoryIndex].value}%
                      </span>
                    </div>
                  ) : (
                    <div className="w-[100px]">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        {tr("Total Sales")}
                      </p>
                      <p className="tabular text-sm font-bold text-foreground">
                        {formatMoney(categoryTotal)}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border/60 pt-3">
                {salesByCategory.map((c, i) => {
                  const isHovered = activeCategoryIndex === i;
                  return (
                    <div
                      key={c.name}
                      onMouseEnter={() => setActiveCategoryIndex(i)}
                      onMouseLeave={() => setActiveCategoryIndex(null)}
                      className={cn(
                        "group flex h-full min-w-0 cursor-pointer flex-col justify-between rounded-lg border p-2 text-left transition-all duration-150",
                        isHovered
                          ? "border-primary/40 bg-muted shadow-xs"
                          : "border-border/50 bg-card hover:border-border hover:bg-muted/40",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ background: PIE_COLORS[i % PIE_COLORS.length] }}
                        />
                        <span className="truncate text-xs font-medium text-foreground" title={c.name}>
                          {c.name}
                        </span>
                      </div>
                      <div className="mt-1 flex items-baseline justify-between gap-1">
                        <span className="tabular text-[11px] text-muted-foreground">
                          {formatMoney(c.amount)}
                        </span>
                        <span className="tabular text-xs font-semibold text-foreground">{c.value}%</span>
                      </div>
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, c.value)}%`,
                            background: PIE_COLORS[i % PIE_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Panel>

        <Panel
          title="Recent Activities"
          subtitle="Latest leads, quotations, and orders"
          className="xl:col-span-3"
        >
          {activities.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="relative flex-1">
              <div className="absolute bottom-3 left-[13.5px] top-3 w-px bg-border/80" />
              <ul className="space-y-3.5">
                {activities.map((a) => {
                  const Icon = ACTIVITY_ICON[a.kind] ?? FileText;
                  return (
                    <li key={a.id} className="relative flex items-start gap-3">
                      <span
                        className={cn(
                          "relative z-10 grid size-7 shrink-0 place-items-center rounded-full border border-background shadow-xs",
                          a.kind === "alert"
                            ? "bg-destructive text-destructive-foreground ring-4 ring-destructive/15"
                            : a.kind === "payment"
                              ? "bg-success text-success-foreground"
                              : a.kind === "invoice"
                                ? "bg-info text-white"
                                : "bg-primary text-primary-foreground",
                        )}
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="truncate text-xs font-semibold text-foreground">{tr(a.title)}</p>
                          <span className="shrink-0 whitespace-nowrap text-[10px] text-muted-foreground">
                            {tr(timeAgo(a.at))}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-muted-foreground" title={a.detail}>
                          {a.detail}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      {/* Quick links: 18 modules divide evenly across 2 / 3 / 6 / 9 columns */}
      <Panel
        title="Quick Links"
        subtitle="One-click access to create records and manage modules"
        className="mt-4"
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6 xl:grid-cols-9">
          {QUICK_LINKS.map((q) => (
            <Link
              key={q.label}
              to={q.to}
              className="group flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-xl border border-border/80 bg-card p-3.5 text-center text-xs transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:bg-muted/60 hover:shadow-md"
            >
              <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                <q.icon className="size-5" />
              </div>
              <span className="font-semibold leading-tight text-foreground">{tr(q.label)}</span>
              <span className="text-[10px] text-muted-foreground">{q.tag}</span>
            </Link>
          ))}
        </div>
      </Panel>

      {/* Lower row */}
      <div className="mt-4 grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
        <Panel
          title="Top Projects"
          subtitle="High-value projects and current status"
          className="xl:col-span-5"
          action={<ViewAll to="/projects" />}
        >
          {topProjects.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs whitespace-nowrap text-muted-foreground">
                    <th className="pb-2.5 pr-2 font-medium">{tr("Project Name")}</th>
                    <th className="pb-2.5 pr-2 font-medium">{tr("Customer")}</th>
                    <th className="pb-2.5 pr-2 font-medium">{tr("Status")}</th>
                    <th className="pb-2.5 pr-2 font-medium">{tr("Progress")}</th>
                    <th className="pb-2.5 text-right font-medium">{tr("Value (₹)")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {topProjects.map((p, idx) => (
                    <tr key={p.id ?? `${p.name}-${idx}`} className="transition-colors hover:bg-muted/40">
                      <td className="max-w-[140px] truncate py-2.5 pr-2 font-medium text-foreground" title={p.name}>
                        {p.name}
                      </td>
                      <td className="max-w-[120px] truncate py-2.5 pr-2 text-xs text-muted-foreground" title={p.customer}>
                        {p.customer}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-2">
                        <StatusChip status={p.status} />
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-2">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all duration-500"
                              style={{ width: `${p.progress}%` }}
                            />
                          </div>
                          <span className="tabular text-xs font-semibold">{p.progress}%</span>
                        </div>
                      </td>
                      <td className="tabular whitespace-nowrap py-2.5 text-right font-medium text-foreground">
                        {NUM.format(p.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel
          title="Inventory Summary"
          subtitle="Products in your inventory, by category"
          className="xl:col-span-3"
          action={<ViewAll to="/inventory" />}
        >
          {inventorySummary.length === 0 ? (
            <EmptyState />
          ) : (
            <ul className="space-y-2.5 text-sm">
              {inventorySummary.map((i) => {
                const isLow = i.status === "Low Stock";
                return (
                  <li key={i.item}>
                    <Link
                      to={`/inventory?category=${encodeURIComponent(i.item)}`}
                      title={`Open ${i.item} in Inventory`}
                      className="group flex items-center gap-3 rounded-lg border border-border/50 p-2.5 transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <span
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-md shadow-xs",
                          isLow ? "bg-destructive/10 text-destructive" : "bg-secondary text-secondary-foreground",
                        )}
                      >
                        <PackagePlus className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-foreground" title={i.item}>
                          {i.item}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold tabular",
                          i.status
                            ? isLow
                              ? "bg-destructive/15 text-destructive"
                              : "bg-success/15 text-success"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {i.status ? tr(i.status) : i.qty}
                      </span>
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel
          title="Outstanding Invoices"
          subtitle="Unpaid invoices, oldest first"
          className="xl:col-span-4"
          action={<ViewAll to="/invoicing" />}
        >
          {outstandingInvoices.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="flex flex-1 flex-col">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs whitespace-nowrap text-muted-foreground">
                      <th className="pb-2.5 pr-2 font-medium">{tr("Invoice No.")}</th>
                      <th className="pb-2.5 pr-2 font-medium">{tr("Customer")}</th>
                      <th className="pb-2.5 pr-2 font-medium">{tr("Invoice Date")}</th>
                      <th className="pb-2.5 text-right font-medium">{tr("Amount (₹)")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {outstandingInvoices.map((inv, idx) => (
                      <tr key={`${inv.no}-${idx}`} className="transition-colors hover:bg-muted/40">
                        <td className="whitespace-nowrap py-2.5 pr-2 font-medium text-foreground">{inv.no}</td>
                        <td className="max-w-[130px] truncate py-2.5 pr-2 text-xs text-muted-foreground" title={inv.customer}>
                          {inv.customer}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-2 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3 shrink-0 text-warning" />
                            {formatDate(inv.due)}
                          </span>
                        </td>
                        <td className="tabular whitespace-nowrap py-2.5 text-right font-semibold text-destructive">
                          {NUM.format(inv.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-auto pt-3">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/5 p-3">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{tr("Total receivable")}</p>
                    <p className="tabular text-base font-bold text-destructive">
                      {INR.format(totalReceivable)}
                    </p>
                  </div>
                  <Link
                    to="/invoicing"
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/20"
                  >
                    <span>{tr("View All")}</span>
                    <ArrowRight className="size-3" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </AppShell>
  );
}

function StatusChip({ status }: { status: "In Progress" | "Completed" | "Pending" | "On Hold" }) {
  const tr = useTr();
  const tone =
    status === "Completed"
      ? "bg-success/15 text-success border-success/30"
      : status === "Pending"
        ? "bg-warning/25 text-warning-foreground border-warning/40"
        : status === "On Hold"
          ? "bg-muted text-muted-foreground border-border"
          : "bg-info/15 text-info border-info/30";
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold", tone)}>
      {tr(status)}
    </span>
  );
}

export default Dashboard;