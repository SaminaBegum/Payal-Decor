import { describe, expect, it, vi } from "vitest";
import {
  buildDailyProgressPdf,
  buildDailyProgressPdfFilename,
  downloadDailyProgressPdf,
  type DailyProgressPdfEntry,
} from "./dailyProgressPdf";

function decodeAscii(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => String.fromCharCode(b)).join("");
}

describe("Daily Progress PDF generator", () => {
  const sampleReport: DailyProgressPdfEntry = {
    id: "dp-1",
    employee_name: "Disha",
    progress_date: "2026-12-02",
    work_summary:
      "Completed site visit (Phase 2) & updated measurements — ₹25,000 estimate",
    completed_work: "Laser site dimensions verified across 3 rooms",
    pending_work: "Finalize kitchen hardware BOM",
    blockers: "None",
    hours_worked: 7.5,
    created_at: "2026-12-02T11:30:00.000Z",
  };

  it("generates a valid PDF 1.4 document with exact xref byte offsets", () => {
    const bytes = buildDailyProgressPdf({
      reports: [sampleReport],
      employeeName: "Disha",
      filterLabel: "All Reports",
      generatedAt: new Date("2026-12-03T05:15:00.000Z"),
    });

    const text = decodeAscii(bytes);
    expect(text.startsWith("%PDF-1.4\n")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);

    const xrefMatch = text.match(/xref\n0 (\d+)\n([\s\S]*?)trailer\n/);
    expect(xrefMatch).not.toBeNull();
    const totalObjs = Number(xrefMatch?.[1]);
    const entries = (xrefMatch?.[2] || "")
      .trim()
      .split("\n")
      .slice(1);
    expect(entries).toHaveLength(totalObjs - 1);

    entries.forEach((line, index) => {
      const offset = Number(line.slice(0, 10));
      const objHeader = `${index + 1} 0 obj\n`;
      expect(text.slice(offset, offset + objHeader.length)).toBe(objHeader);
    });

    const startXrefMatch = text.match(/startxref\n(\d+)\n%%EOF/);
    expect(startXrefMatch).not.toBeNull();
    const startXrefOffset = Number(startXrefMatch?.[1]);
    expect(text.slice(startXrefOffset, startXrefOffset + 5)).toBe("xref\n");

    expect(text).toContain("PAYAL DECOR ERP");
    expect(text).toContain("Employee Daily Progress Report");
    expect(text).toContain("Employee: Disha");
    expect(text).toContain("7.5h worked");
    expect(text).toContain("Completed site visit \\(Phase 2\\)");
    expect(text).toContain("Rs. 25,000");
    expect(text).toContain("Laser site dimensions verified across 3 rooms");
    expect(text).toContain("Finalize kitchen hardware BOM");
    expect(text).toContain("Page 1 of 1");
  });

  it("paginates automatically across multiple pages when reports exceed one page", () => {
    const manyReports: DailyProgressPdfEntry[] = Array.from(
      { length: 12 },
      (_, i) => ({
        id: `dp-${i + 1}`,
        progress_date: "2026-12-02",
        work_summary: `Report #${i + 1}: Installation and carpentry inspection across Block A and Block B`,
        completed_work: `Installed modular cabinetry batch ${i + 1} and checked door alignment`,
        pending_work: `Pending edge-band finishing for wing ${i + 1}`,
        blockers: i % 2 === 0 ? "None" : "Awaiting hinge delivery",
        hours_worked: 8,
      }),
    );

    const bytes = buildDailyProgressPdf({
      reports: manyReports,
      employeeName: "Mayuri",
    });
    const text = decodeAscii(bytes);

    expect(text).toMatch(/\/Count [2-9]/);
    expect(text).toContain("Page 1 of ");
    expect(text).toContain("Page 2 of ");
    expect(text).toContain("Report #12:");
  });

  it("builds predictable filenames for single and multi-report exports", () => {
    expect(buildDailyProgressPdfFilename([sampleReport])).toBe(
      "daily-progress-2026-12-02.pdf",
    );
    expect(
      buildDailyProgressPdfFilename(
        [sampleReport, { ...sampleReport, id: "dp-2" }],
        new Date(2026, 11, 3),
      ),
    ).toBe("daily-progress-report-2026-12-03.pdf");
  });

  it("triggers browser download with an application/pdf Blob", () => {
    const mockLink = {
      href: "",
      download: "",
      style: { display: "" },
      click: vi.fn(),
    };
    const appendChild = vi.fn();
    const removeChild = vi.fn();
    vi.stubGlobal("document", {
      createElement: vi.fn(() => mockLink),
      body: { appendChild, removeChild },
    });
    const createObjectURLSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:http://localhost/daily-progress-test");
    const revokeObjectURLSpy = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});

    try {
      const result = downloadDailyProgressPdf({
        reports: [sampleReport],
        employeeName: "Disha",
        filterLabel: "All Reports",
      });

      expect(result.filename).toBe("daily-progress-2026-12-02.pdf");
      expect(result.byteLength).toBeGreaterThan(500);
      expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
      const blobArg = createObjectURLSpy.mock.calls[0]?.[0] as Blob;
      expect(blobArg).toBeInstanceOf(Blob);
      expect(blobArg.type).toBe("application/pdf");
      expect(mockLink.download).toBe("daily-progress-2026-12-02.pdf");
      expect(mockLink.click).toHaveBeenCalledTimes(1);
      expect(appendChild).toHaveBeenCalledWith(mockLink);
      expect(removeChild).toHaveBeenCalledWith(mockLink);
    } finally {
      vi.unstubAllGlobals();
      createObjectURLSpy.mockRestore();
      revokeObjectURLSpy.mockRestore();
    }
  });
});
