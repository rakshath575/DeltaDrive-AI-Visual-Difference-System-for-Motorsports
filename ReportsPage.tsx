import { useState } from "react";
import {
  FileText,
  Download,
  Eye,
  CheckCircle,
  Clock,
  AlertTriangle,
} from "lucide-react";
import jsPDF from "jspdf";

// 🟥 Haas car image used as watermark in the PDF
import haasCar from "../assets/hass_front.png"; // <- put your image here

interface Finding {
  category: string;
  description: string;
  severity: "critical" | "high" | "medium" | "low" | string;
}

interface Report {
  id: number;
  title: string;
  type: "post-race" | "pre-race" | "incident" | "maintenance" | string;
  date: string;
  status: "final" | "draft" | "archived" | string;
  generatedBy: string;
  summary: string;
  findings: Finding[];
  recommendations: string[];
}

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

export default function ReportsPage() {
  const [selectedReport, setSelectedReport] = useState<number | null>(null);

  const reports: Report[] = [
    {
      id: 1,
      title: "Post-Race Technical Analysis - Bahrain GP",
      type: "post-race",
      date: "2025-03-15 18:45:00",
      status: "final",
      generatedBy: "AI",
      summary:
        "Comprehensive analysis of car performance and component integrity following the Bahrain Grand Prix. Multiple high-severity anomalies detected requiring immediate attention.",
      findings: [
        {
          category: "Critical",
          description:
            "Front wing endplate crack detected - 45mm propagation.",
          severity: "critical",
        },
        {
          category: "High",
          description:
            "Brake disc heat damage on FL corner - material loss in ventilation slots.",
          severity: "high",
        },
        {
          category: "Medium",
          description:
            "Tyre wear exceeding expected levels by 12% on rear axle.",
          severity: "medium",
        },
        {
          category: "Low",
          description: "Minor debris accumulation in brake ducts.",
          severity: "low",
        },
      ],
      recommendations: [
        "Replace front wing endplate before next session.",
        "Inspect and potentially replace front left brake disc.",
        "Review tyre pressure and camber settings.",
        "Clean brake duct systems thoroughly.",
      ],
    },
    {
      id: 2,
      title: "Pre-Race Inspection Report - Testing Day 3",
      type: "pre-race",
      date: "2025-03-14 09:30:00",
      status: "final",
      generatedBy: "AI",
      summary:
        "All systems operational and within acceptable parameters. Minor recommendations for optimization before race day.",
      findings: [
        {
          category: "Low",
          description:
            "DRS actuator response time 2ms slower than baseline.",
          severity: "low",
        },
        {
          category: "Low",
          description:
            "Tyre temperature distribution slightly uneven across the axle.",
          severity: "low",
        },
      ],
      recommendations: [
        "Calibrate DRS actuator mechanism.",
        "Fine-tune tyre pressure for optimal temperature distribution.",
      ],
    },
    {
      id: 3,
      title: "Incident Analysis - Turn 4 Contact",
      type: "incident",
      date: "2025-03-13 14:22:00",
      status: "final",
      generatedBy: "Manual",
      summary:
        "Analysis of contact incident at Turn 4 during practice session. Minor damage to rear wing and floor components.",
      findings: [
        {
          category: "Medium",
          description:
            "Rear wing endplate surface damage - 15cm² affected area.",
          severity: "medium",
        },
        {
          category: "Medium",
          description: "Floor edge wear accelerated by contact.",
          severity: "medium",
        },
        {
          category: "Low",
          description:
            "Minor vibration detected in rear suspension during high-speed corners.",
          severity: "low",
        },
      ],
      recommendations: [
        "Replace rear wing endplate.",
        "Inspect floor for structural integrity.",
        "Perform full suspension geometry check.",
        "Monitor vibration levels during next session.",
      ],
    },
    {
      id: 4,
      title: "Weekly Maintenance Summary",
      type: "maintenance",
      date: "2025-03-12 17:00:00",
      status: "draft",
      generatedBy: "AI",
      summary:
        "Routine maintenance report covering all scheduled inspections and component lifecycle tracking for the week.",
      findings: [
        {
          category: "Info",
          description: "Gearbox approaching 5000km service interval.",
          severity: "low",
        },
        {
          category: "Info",
          description: "Engine ICE hours: 1847 / 2000 limit.",
          severity: "low",
        },
        {
          category: "Low",
          description: "Brake pad wear at 65% – schedule replacement.",
          severity: "low",
        },
      ],
      recommendations: [
        "Schedule gearbox service for next test window.",
        "Monitor engine performance parameters closely.",
        "Prepare replacement brake pads for next session.",
      ],
    },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "final":
        return "bg-green-500/20 text-green-400 border-green-500/30";
      case "draft":
        return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
      case "archived":
        return "bg-gray-500/20 text-gray-400 border-gray-500/30";
      default:
        return "bg-gray-500/20 text-gray-400 border-gray-500/30";
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "pre-race":
        return "bg-blue-500/20 text-blue-400";
      case "post-race":
        return "bg-purple-500/20 text-purple-400";
      case "incident":
        return "bg-red-500/20 text-red-400";
      case "maintenance":
        return "bg-cyan-500/20 text-cyan-400";
      default:
        return "bg-gray-500/20 text-gray-400";
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-red-500/20 text-red-400 border border-red-500/30";
      case "high":
        return "bg-orange-500/20 text-orange-400 border border-orange-500/30";
      case "medium":
        return "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30";
      case "low":
        return "bg-blue-500/20 text-blue-400 border border-blue-500/30";
      default:
        return "bg-gray-500/20 text-gray-400 border border-gray-500/30";
    }
  };

  // ---------- Haas-themed PDF helpers ----------

  const getEventFromTitle = (title: string) => {
    const parts = title.split(" - ");
    return parts[1] || "—";
  };

  const drawHaasBackground = (
    pdf: jsPDF,
    pageWidth: number,
    pageHeight: number,
    carImg: HTMLImageElement | null
  ) => {
    // White base
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, pageWidth, pageHeight, "F");

    // Full-page Haas watermark
    if (carImg) {
      const imgRatio = carImg.width / carImg.height;
      const pageRatio = pageWidth / pageHeight;

      let drawWidth = pageWidth;
      let drawHeight = pageHeight;

      // cover the whole page while keeping aspect ratio
      if (imgRatio > pageRatio) {
        // image wider than page → match height, extend width
        drawHeight = pageHeight;
        drawWidth = drawHeight * imgRatio;
      } else {
        // image taller than page → match width, extend height
        drawWidth = pageWidth;
        drawHeight = drawWidth / imgRatio;
      }

      const x = (pageWidth - drawWidth) / 2;
      const y = (pageHeight - drawHeight) / 2;

      const anyPdf: any = pdf;
      try {
        // use transparency if available
        if (anyPdf.GState) {
          const gs = anyPdf.GState({ opacity: 0.15 }); // ~15% opacity
          anyPdf.setGState(gs);
          pdf.addImage(carImg, "PNG", x, y, drawWidth, drawHeight, undefined, "FAST");
          const resetGs = anyPdf.GState({ opacity: 1 });
          anyPdf.setGState(resetGs);
        } else {
          pdf.addImage(carImg, "PNG", x, y, drawWidth, drawHeight, undefined, "FAST");
        }
      } catch {
        pdf.addImage(carImg, "PNG", x, y, drawWidth, drawHeight, undefined, "FAST");
      }
    }

    // Haas red header bar on top of the watermark
    pdf.setFillColor(195, 0, 30);
    pdf.rect(0, 0, pageWidth, 14, "F");

    // Thin grey line under header
    pdf.setDrawColor(220, 220, 220);
    pdf.setLineWidth(0.2);
    pdf.line(0, 14, pageWidth, 14);
  };


  const createReportPdf = async (report: Report) => {
    const pdf = new jsPDF("p", "mm", "a4");
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const marginX = 20;
    let y = 24;

    const maxWidth = pageWidth - marginX * 2;

    // load Haas image once
    let carImg: HTMLImageElement | null = null;
    try {
      carImg = await loadImage(haasCar);
    } catch {
      carImg = null;
    }

    drawHaasBackground(pdf, pageWidth, pageHeight, carImg);

    const ensureSpace = (needed: number) => {
      if (y + needed > pageHeight - 20) {
        pdf.addPage();
        drawHaasBackground(pdf, pageWidth, pageHeight, carImg);
        y = 24;
      }
    };

    // Header text in red bar
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(11);
    pdf.text("MoneyGram Haas F1 Team", marginX, 9);
    pdf.setFontSize(8);
    pdf.text("DeltaDrive · Technical Inspection Report", marginX, 12);

    // Title
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(0, 0, 0);
    pdf.setFontSize(18);
    const titleLines = pdf.splitTextToSize(report.title, maxWidth);
    titleLines.forEach((line: string) => {
      pdf.text(line, marginX, y);
      y += 7;
    });
    y += 3;

    // Subheading line
    const event = getEventFromTitle(report.title);
    pdf.setFontSize(12);
    pdf.setTextColor(195, 0, 30);
    pdf.text(`Event: ${event}`, marginX, y);
    y += 8;

    // Meta info box
    pdf.setDrawColor(200, 200, 200);
    pdf.setLineWidth(0.3);
    pdf.rect(marginX, y - 6, maxWidth, 20);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(0, 0, 0);

    const dateStr = new Date(report.date).toLocaleString();
    pdf.text(
      `Report ID: RPT-${report.id.toString().padStart(6, "0")}`,
      marginX + 3,
      y
    );
    pdf.text(
      `Status: ${report.status.toUpperCase()} · Type: ${report.type
        .toUpperCase()
        .replace("-", " ")}`,
      marginX + 3,
      y + 5
    );
    pdf.text(
      `Generated by: ${report.generatedBy}`,
      marginX + 3,
      y + 10
    );
    pdf.text(
      `Generated at: ${dateStr}`,
      marginX + 3,
      y + 15
    );

    y += 24;

    // Section helper
    const addSectionTitle = (label: string) => {
      ensureSpace(12);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);
      pdf.setTextColor(195, 0, 30); // Haas red
      pdf.text(label, marginX, y);
      y += 7;

      pdf.setDrawColor(195, 0, 30);
      pdf.setLineWidth(0.4);
      pdf.line(marginX, y, marginX + 40, y);
      y += 5;

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.setTextColor(0, 0, 0);
    };

    // EXECUTIVE SUMMARY
    addSectionTitle("Executive Summary");
    const summaryLines = pdf.splitTextToSize(report.summary, maxWidth);
    summaryLines.forEach((line: string) => {
      ensureSpace(6);
      pdf.text(line, marginX, y);
      y += 5;
    });
    y += 6;

    // FINDINGS
    addSectionTitle(`Findings (${report.findings.length})`);
    report.findings.forEach((f, index) => {
      ensureSpace(10);
      const prefix = `${index + 1}. [${f.category.toUpperCase()}] `;
      const lines = pdf.splitTextToSize(prefix + f.description, maxWidth);
      lines.forEach((line: string) => {
        ensureSpace(6);
        pdf.text(line, marginX, y);
        y += 5;
      });
      y += 3;
    });

    // RECOMMENDATIONS
    y += 4;
    addSectionTitle(`Recommendations (${report.recommendations.length})`);
    report.recommendations.forEach((rec, index) => {
      ensureSpace(10);
      const prefix = `${index + 1}. `;
      const lines = pdf.splitTextToSize(prefix + rec, maxWidth);
      lines.forEach((line: string) => {
        ensureSpace(6);
        pdf.text(line, marginX, y);
        y += 5;
      });
      y += 3;
    });

    // Simple footer
    ensureSpace(10);
    pdf.setFont("helvetica", "italic");
    pdf.setFontSize(8);
    pdf.setTextColor(120, 120, 120);
    pdf.text(
      "Confidential · MoneyGram Haas F1 Team · Generated via DeltaDrive",
      marginX,
      pageHeight - 10
    );

    return pdf;
  };

  const currentReport = reports.find((r) => r.id === selectedReport);

  const handlePreviewReport = async () => {
    if (!currentReport) return;
    const pdf = await createReportPdf(currentReport);
    const blobUrl = pdf.output("bloburl");
    window.open(blobUrl, "_blank");
  };

  const handleDownloadReport = async () => {
    if (!currentReport) return;
    const pdf = await createReportPdf(currentReport);
    const fileName =
      currentReport.title
        .replace(/[^a-z0-9]+/gi, "_")
        .replace(/_+/g, "_")
        .toLowerCase() || "report";
    pdf.save(`${fileName}.pdf`);
  };

  // ---------- UI ----------

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-gray-900 to-black pt-20 pb-8 px-6">
      <div className="container mx-auto">
        <div className="mb-6">
          <h2 className="text-4xl font-bold text-white mb-2">
            Inspection Reports
          </h2>
          <p className="text-cyan-400 text-sm">
            AI-generated reports &amp; technical analysis documentation
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Left: report list */}
          <div className="xl:col-span-1 space-y-4">
            <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-4 shadow-lg">
              <h3 className="text-white font-bold mb-4 flex items-center space-x-2">
                <FileText className="w-5 h-5 text-cyan-400" />
                <span>All Reports</span>
              </h3>

              <div className="space-y-3">
                {reports.map((report) => (
                  <button
                    key={report.id}
                    onClick={() => setSelectedReport(report.id)}
                    className={`w-full text-left p-4 rounded-lg transition-all duration-300 ${
                      selectedReport === report.id
                        ? "bg-gradient-to-r from-red-600 to-red-700 shadow-lg shadow-red-500/30"
                        : "bg-gray-800/50 hover:bg-gray-800"
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <span
                        className={`px-2 py-1 rounded text-xs font-bold ${getTypeColor(
                          report.type
                        )}`}
                      >
                        {report.type.toUpperCase().replace("-", " ")}
                      </span>
                      <span
                        className={`px-2 py-1 rounded text-xs font-bold border ${getStatusColor(
                          report.status
                        )}`}
                      >
                        {report.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-white text-sm font-medium mb-2">
                      {report.title}
                    </p>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-400">
                        {new Date(report.date).toLocaleDateString()}
                      </span>
                      <span className="text-gray-500">
                        {report.generatedBy}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <button className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold py-3 rounded-lg transition-all duration-300 flex items-center justify-center space-x-2 shadow-lg shadow-cyan-500/30">
              <FileText className="w-5 h-5" />
              <span>Generate New Report</span>
            </button>
          </div>

          {/* Right: report details */}
          <div className="xl:col-span-2">
            {currentReport ? (
              <div className="space-y-6">
                <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-6 shadow-lg">
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex-1">
                      <h3 className="text-white font-bold text-2xl mb-2">
                        {currentReport.title}
                      </h3>
                      <div className="flex items-center space-x-3 mb-3">
                        <span
                          className={`px-3 py-1 rounded-lg text-xs font-bold ${getTypeColor(
                            currentReport.type
                          )}`}
                        >
                          {currentReport.type
                            .toUpperCase()
                            .replace("-", " ")}
                        </span>
                        <span
                          className={`px-3 py-1 rounded-lg text-xs font-bold border ${getStatusColor(
                            currentReport.status
                          )}`}
                        >
                          {currentReport.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="flex items-center space-x-6 text-sm">
                        <div className="flex items-center space-x-2 text-gray-400">
                          <Clock className="w-4 h-4" />
                          <span>
                            {new Date(currentReport.date).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2 text-gray-400">
                          <span>
                            Generated by:{" "}
                            <span className="text-cyan-400">
                              {currentReport.generatedBy}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        className="p-2 bg-cyan-600 hover:bg-cyan-700 rounded-lg transition-colors"
                        onClick={handlePreviewReport}
                      >
                        <Eye className="w-5 h-5 text-white" />
                      </button>
                      <button
                        className="p-2 bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
                        onClick={handleDownloadReport}
                      >
                        <Download className="w-5 h-5 text-white" />
                      </button>
                    </div>
                  </div>

                  <div className="bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-500/30 rounded-lg p-5 mb-6">
                    <h4 className="text-cyan-400 font-bold text-sm uppercase tracking-wider mb-3">
                      Executive Summary
                    </h4>
                    <p className="text-white leading-relaxed">
                      {currentReport.summary}
                    </p>
                  </div>

                  <div className="mb-6">
                    <h4 className="text-white font-bold text-lg mb-4 flex items-center space-x-2">
                      <AlertTriangle className="w-5 h-5 text-yellow-400" />
                      <span>
                        Findings ({currentReport.findings.length})
                      </span>
                    </h4>
                    <div className="space-y-3">
                      {currentReport.findings.map((finding, idx) => (
                        <div
                          key={idx}
                          className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 hover:bg-gray-800/70 transition-colors"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center space-x-3 mb-2">
                                <span
                                  className={`px-3 py-1 rounded-full text-xs font-bold ${getSeverityBadge(
                                    finding.severity
                                  )}`}
                                >
                                  {finding.category.toUpperCase()}
                                </span>
                              </div>
                              <p className="text-white">
                                {finding.description}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-white font-bold text-lg mb-4 flex items-center space-x-2">
                      <CheckCircle className="w-5 h-5 text-green-400" />
                      <span>
                        Recommendations (
                        {currentReport.recommendations.length})
                      </span>
                    </h4>
                    <div className="space-y-2">
                      {currentReport.recommendations.map((rec, idx) => (
                        <div
                          key={idx}
                          className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 flex items-start space-x-3"
                        >
                          <div className="w-6 h-6 bg-green-500/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                            <span className="text-green-400 text-xs font-bold">
                              {idx + 1}
                            </span>
                          </div>
                          <p className="text-white flex-1">{rec}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-purple-500/30 p-6 shadow-lg">
                  <h4 className="text-white font-bold text-lg mb-4">
                    Report Metadata
                  </h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-400 mb-1">Report ID</p>
                      <p className="text-white font-mono">
                        RPT-{currentReport.id.toString().padStart(6, "0")}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-400 mb-1">
                        Generation Method
                      </p>
                      <p className="text-white">
                        {currentReport.generatedBy}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-400 mb-1">Report Type</p>
                      <p className="text-white capitalize">
                        {currentReport.type.replace("-", " ")}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-400 mb-1">Status</p>
                      <p className="text-white capitalize">
                        {currentReport.status}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-400 mb-1">Generated At</p>
                      <p className="text-white">
                        {new Date(currentReport.date).toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-400 mb-1">Total Findings</p>
                      <p className="text-white">
                        {currentReport.findings.length}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-12 shadow-lg flex items-center justify-center min-h-[600px]">
                <div className="text-center">
                  <FileText className="w-20 h-20 text-gray-600 mx-auto mb-4" />
                  <p className="text-white text-xl font-bold mb-2">
                    No Report Selected
                  </p>
                  <p className="text-gray-400">
                    Select a report from the list to view details
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
