import { describe, expect, it } from "vitest";

import { parseCspViolationReports } from "@/lib/csp-report";

describe("parseCspViolationReports", () => {
  it("parses legacy CSP report-uri payloads", () => {
    expect(parseCspViolationReports({
      "csp-report": {
        "document-uri": "https://jaview.example/properties/villa?token=secret#map",
        "violated-directive": "script-src-elem",
        "blocked-uri": "https://evil.example/payload.js",
      },
    })).toEqual([{
      documentUri: "https://jaview.example/properties/villa",
      directive: "script-src-elem",
      blockedUri: "https://evil.example/payload.js",
    }]);
  });

  it("supports modern Reporting API array payloads", () => {
    expect(parseCspViolationReports([{
      type: "csp-violation",
      body: {
        documentURL: "https://jaview.example/dashboard?session=secret",
        effectiveDirective: "connect-src",
        blockedURL: "https://tracker.example/collect?user=private",
      },
    }])).toEqual([{
      documentUri: "https://jaview.example/dashboard",
      directive: "connect-src",
      blockedUri: "https://tracker.example/collect",
    }]);
  });

  it("accepts flat legacy fields and keeps special blocked URI labels", () => {
    expect(parseCspViolationReports({
      "document-uri": "https://jaview.example/",
      "violated-directive": "style-src",
      "blocked-uri": "inline",
    })).toEqual([{
      documentUri: "https://jaview.example/",
      directive: "style-src",
      blockedUri: "inline",
    }]);
  });

  it("does not log data/blob URL payloads", () => {
    expect(parseCspViolationReports({
      body: {
        documentURL: "https://jaview.example/page",
        effectiveDirective: "img-src",
        blockedURL: "data:image/svg+xml;base64,very-secret-payload",
      },
    })[0].blockedUri).toBe("data:");
  });

  it("ignores malformed reports and caps the batch size", () => {
    expect(parseCspViolationReports("not a report")).toEqual([]);
    expect(parseCspViolationReports(Array.from({ length: 30 }, () => ({
      body: { effectiveDirective: "script-src" },
    }))).length).toBe(20);
  });

  it("truncates oversized fields", () => {
    const reports = parseCspViolationReports({
      "violated-directive": "x".repeat(500),
    });
    expect(reports[0].directive).toHaveLength(300);
  });
});
