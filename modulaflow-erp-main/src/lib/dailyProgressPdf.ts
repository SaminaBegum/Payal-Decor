export interface DailyProgressPdfEntry {
  id?: number | string;
  employee_name?: string | null;
  progress_date: string;
  work_summary: string;
  completed_work?: string | null;
  pending_work?: string | null;
  blockers?: string | null;
  hours_worked?: number | string | null;
  created_at?: string | null;
}

export interface DailyProgressPdfOptions {
  reports: DailyProgressPdfEntry[];
  employeeName?: string;
  filterLabel?: string;
  generatedAt?: Date;
}

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN_LEFT = 44;
const MARGIN_RIGHT = 44;
const MARGIN_TOP = 44;
const MARGIN_BOTTOM = 48;
const USABLE_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

function sanitizePdfText(value: string): string {
  const normalized = value
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/[\u2022\u00B7]/g, "*")
    .replace(/\u20B9/g, "Rs. ")
    .replace(/\u2026/g, "...")
    .replace(/\t/g, "  ");

  let ascii = "";
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    if (code >= 32 && code <= 126) {
      ascii += normalized[i];
    } else if (code === 10 || code === 13) {
      ascii += " ";
    } else {
      ascii += "?";
    }
  }
  return ascii;
}

function escapePdfString(value: string): string {
  return sanitizePdfText(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function formatDateLabel(value?: string | null): string {
  if (!value) return "--";
  const raw = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(
        Number(raw.slice(0, 4)),
        Number(raw.slice(5, 7)) - 1,
        Number(raw.slice(8, 10)),
      )
    : new Date(raw);

  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTimeLabel(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function wrapLines(text: string, maxChars: number): string[] {
  const paragraphs = String(text || "")
    .replace(/\r\n/g, "\n")
    .split("\n");
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const clean = sanitizePdfText(paragraph).trim();
    if (!clean) continue;

    const words = clean.split(/\s+/);
    let current = "";

    for (const word of words) {
      if (word.length > maxChars) {
        if (current) {
          lines.push(current);
          current = "";
        }
        for (let i = 0; i < word.length; i += maxChars) {
          lines.push(word.slice(i, i + maxChars));
        }
        continue;
      }

      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }

    if (current) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : ["--"];
}

function stringToAsciiBytes(str: string): Uint8Array {
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) {
    bytes[i] = str.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function buildDailyProgressPdfFilename(
  reports: DailyProgressPdfEntry[],
  referenceDate: Date = new Date(),
): string {
  if (reports.length === 1 && reports[0]?.progress_date) {
    const raw = String(reports[0].progress_date);
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? null : new Date(raw);
    const dateSlug = /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? raw
      : parsed && !Number.isNaN(parsed.getTime())
        ? `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`
        : "";
    if (dateSlug) {
      return `daily-progress-${dateSlug}.pdf`;
    }
  }

  const stamp = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, "0")}-${String(referenceDate.getDate()).padStart(2, "0")}`;
  return `daily-progress-report-${stamp}.pdf`;
}

export function buildDailyProgressPdf(
  options: DailyProgressPdfOptions,
): Uint8Array {
  const reports = Array.isArray(options.reports) ? options.reports : [];
  const generatedAt = options.generatedAt ?? new Date();
  const employeeName =
    options.employeeName ||
    reports.find((r) => r.employee_name)?.employee_name ||
    "Employee";
  const filterLabel = options.filterLabel || "All Reports";

  const totalHours = reports.reduce((sum, item) => {
    const hrs = Number(item.hours_worked);
    return Number.isFinite(hrs) ? sum + hrs : sum;
  }, 0);
  const formattedHours = Number.isInteger(totalHours)
    ? `${totalHours}h`
    : `${totalHours.toFixed(1)}h`;

  const generatedStamp = `${generatedAt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })} ${generatedAt.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })}`;

  const pages: string[][] = [];
  let currentOps: string[] = [];
  let y = PAGE_HEIGHT - MARGIN_TOP;

  const pushText = (
    text: string,
    x: number,
    yPos: number,
    font: "F1" | "F2",
    size: number,
    rgb: [number, number, number] = [0.12, 0.14, 0.18],
  ) => {
    currentOps.push(
      `BT /${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(2)} ${yPos.toFixed(2)} Td (${escapePdfString(text)}) Tj ET`,
    );
  };

  const pushRect = (
    x: number,
    yPos: number,
    w: number,
    h: number,
    rgb: [number, number, number],
  ) => {
    currentOps.push(
      `${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(2)} ${yPos.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`,
    );
  };

  const pushLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rgb: [number, number, number] = [0.85, 0.87, 0.9],
    width = 0.75,
  ) => {
    currentOps.push(
      `${width} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`,
    );
  };

  const startNewPage = (isFirst: boolean) => {
    if (currentOps.length > 0) {
      pages.push(currentOps);
    }
    currentOps = [];
    y = PAGE_HEIGHT - MARGIN_TOP;

    if (isFirst) {
      pushRect(MARGIN_LEFT, y - 44, USABLE_WIDTH, 48, [0.49, 0.29, 0.11]);
      pushText("PAYAL DECOR ERP", MARGIN_LEFT + 14, y - 14, "F2", 10, [
        0.96, 0.89, 0.8,
      ]);
      pushText(
        "Employee Daily Progress Report",
        MARGIN_LEFT + 14,
        y - 34,
        "F2",
        16,
        [1, 1, 1],
      );
      y -= 62;

      pushRect(MARGIN_LEFT, y - 42, USABLE_WIDTH, 44, [0.97, 0.97, 0.98]);
      pushText(
        `Employee: ${employeeName}`,
        MARGIN_LEFT + 12,
        y - 14,
        "F2",
        10,
      );
      pushText(
        `Filter: ${filterLabel}`,
        MARGIN_LEFT + 280,
        y - 14,
        "F1",
        10,
      );
      pushText(
        `Reports Included: ${reports.length}   |   Total Hours: ${formattedHours}`,
        MARGIN_LEFT + 12,
        y - 31,
        "F1",
        9.5,
        [0.32, 0.35, 0.42],
      );
      pushText(
        `Generated: ${generatedStamp}`,
        MARGIN_LEFT + 280,
        y - 31,
        "F1",
        9.5,
        [0.32, 0.35, 0.42],
      );
      y -= 60;
    } else {
      pushText(
        `Payal Decor ERP - Daily Progress Report (${employeeName})`,
        MARGIN_LEFT,
        y,
        "F2",
        10,
        [0.4, 0.43, 0.5],
      );
      y -= 10;
      pushLine(MARGIN_LEFT, y, PAGE_WIDTH - MARGIN_RIGHT, y);
      y -= 20;
    }
  };

  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < MARGIN_BOTTOM + 18) {
      startNewPage(false);
    }
  };

  startNewPage(true);

  if (reports.length === 0) {
    pushText(
      "No daily progress reports matched the selected criteria.",
      MARGIN_LEFT,
      y,
      "F1",
      11,
      [0.4, 0.43, 0.5],
    );
  } else {
    for (let idx = 0; idx < reports.length; idx += 1) {
      const item = reports[idx];
      const dateStr = formatDateLabel(item.progress_date);
      const timeStr = formatTimeLabel(item.created_at);
      const hoursStr =
        item.hours_worked != null && item.hours_worked !== ""
          ? `${item.hours_worked}h worked`
          : "";

      const summaryLines = wrapLines(item.work_summary, 86);
      const completedLines = item.completed_work
        ? wrapLines(`Completed: ${item.completed_work}`, 86)
        : [];
      const pendingLines = item.pending_work
        ? wrapLines(`Pending: ${item.pending_work}`, 86)
        : [];
      const blockerLines = item.blockers
        ? wrapLines(`Blockers: ${item.blockers}`, 86)
        : [];

      const detailLinesCount =
        summaryLines.length +
        completedLines.length +
        pendingLines.length +
        blockerLines.length;
      const estimatedHeight = 36 + detailLinesCount * 14 + 18;

      ensureSpace(Math.min(estimatedHeight, 130));

      // Header bar for report entry
      pushRect(MARGIN_LEFT, y - 16, USABLE_WIDTH, 22, [0.95, 0.96, 0.97]);
      const leftHeader = timeStr
        ? `#${idx + 1}  ${dateStr}  |  Submitted at ${timeStr}`
        : `#${idx + 1}  ${dateStr}`;
      pushText(leftHeader, MARGIN_LEFT + 10, y - 9, "F2", 9.5, [0.15, 0.17, 0.22]);
      if (hoursStr) {
        pushText(hoursStr, PAGE_WIDTH - MARGIN_RIGHT - 78, y - 9, "F2", 9.5, [
          0.49, 0.29, 0.11,
        ]);
      }
      y -= 32;

      // Summary section label + lines
      ensureSpace(20);
      pushText("Work Summary:", MARGIN_LEFT + 8, y, "F2", 9.5, [0.22, 0.25, 0.32]);
      y -= 14;
      for (const line of summaryLines) {
        ensureSpace(16);
        pushText(line, MARGIN_LEFT + 8, y, "F1", 10, [0.1, 0.12, 0.16]);
        y -= 14;
      }

      const writeLabeledBlock = (lines: string[]) => {
        if (lines.length === 0) return;
        y -= 2;
        for (let i = 0; i < lines.length; i += 1) {
          ensureSpace(16);
          pushText(
            lines[i],
            MARGIN_LEFT + 8,
            y,
            i === 0 ? "F1" : "F1",
            9.5,
            [0.25, 0.28, 0.35],
          );
          y -= 13.5;
        }
      };

      writeLabeledBlock(completedLines);
      writeLabeledBlock(pendingLines);
      writeLabeledBlock(blockerLines);

      y -= 6;
      pushLine(MARGIN_LEFT, y, PAGE_WIDTH - MARGIN_RIGHT, y);
      y -= 18;
    }
  }

  if (currentOps.length > 0) {
    pages.push(currentOps);
  }

  // Add page numbers & footer on every page
  const totalPages = pages.length;
  for (let p = 0; p < totalPages; p += 1) {
    const ops = pages[p];
    ops.push(
      `0.6 w 0.87 0.88 0.91 RG ${MARGIN_LEFT.toFixed(2)} ${(MARGIN_BOTTOM - 10).toFixed(2)} m ${(PAGE_WIDTH - MARGIN_RIGHT).toFixed(2)} ${(MARGIN_BOTTOM - 10).toFixed(2)} l S`,
    );
    ops.push(
      `BT /F1 8.5 Tf 0.45 0.48 0.55 rg ${MARGIN_LEFT.toFixed(2)} ${(MARGIN_BOTTOM - 22).toFixed(2)} Td (${escapePdfString(`Payal Decor ERP - Daily Progress Report`)}) Tj ET`,
    );
    ops.push(
      `BT /F1 8.5 Tf 0.45 0.48 0.55 rg ${(PAGE_WIDTH - MARGIN_RIGHT - 65).toFixed(2)} ${(MARGIN_BOTTOM - 22).toFixed(2)} Td (${escapePdfString(`Page ${p + 1} of ${totalPages}`)}) Tj ET`,
    );
  }

  // Assemble PDF 1.4 binary with byte-exact xref offsets
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  for (let p = 0; p < totalPages; p += 1) {
    pageObjNums.push(5 + p * 2);
  }

  objects[1] = "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${totalPages} >>\nendobj\n`;
  objects[3] =
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n";
  objects[4] =
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n";

  for (let p = 0; p < totalPages; p += 1) {
    const pageObj = 5 + p * 2;
    const contentObj = 6 + p * 2;
    const streamBody = `${pages[p].join("\n")}\n`;
    objects[pageObj] =
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`;
    objects[contentObj] =
      `${contentObj} 0 obj\n<< /Length ${streamBody.length} >>\nstream\n${streamBody}endstream\nendobj\n`;
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (let i = 1; i < objects.length; i += 1) {
    offsets[i] = pdf.length;
    pdf += objects[i];
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return stringToAsciiBytes(pdf);
}

export function downloadDailyProgressPdf(
  options: DailyProgressPdfOptions,
): { filename: string; byteLength: number } {
  const bytes = buildDailyProgressPdf(options);
  const filename = buildDailyProgressPdfFilename(
    options.reports,
    options.generatedAt,
  );
  const pdfBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  const blob = new Blob([pdfBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { filename, byteLength: bytes.byteLength };
}
