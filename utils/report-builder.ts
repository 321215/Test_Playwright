import * as fs from 'fs';
import * as path from 'path';

export type CheckStatus = 'PASS' | 'FAIL' | 'WARN' | 'INFO';

export interface ValidationCheck {
  id: string;
  category: string;
  description: string;
  expected: string;
  actual: string;
  status: CheckStatus;
  details?: string;
}

export interface TestReport {
  title: string;
  generatedAt: string;
  projectUrl: string;
  summary: {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
  };
  checks: ValidationCheck[];
  screenshots: string[];
  extractedContent: Record<string, string>;
}

export class ReportBuilder {
  private checks: ValidationCheck[] = [];
  private screenshots: string[] = [];
  private extractedContent: Record<string, string> = {};
  private projectUrl: string;

  constructor(
    private title: string,
    projectUrl: string,
  ) {
    this.projectUrl = projectUrl;
  }

  setExtractedContent(key: string, value: string): void {
    this.extractedContent[key] = value;
  }

  addScreenshot(filePath: string): void {
    this.screenshots.push(filePath);
  }

  addCheck(
    id: string,
    category: string,
    description: string,
    expected: string,
    actual: string,
    status: CheckStatus,
    details?: string,
  ): void {
    this.checks.push({ id, category, description, expected, actual, status, details });
  }

  checkContains(
    id: string,
    category: string,
    description: string,
    haystack: string,
    needle: string | number,
    caseInsensitive = true,
  ): void {
    const expected = String(needle);
    const source = caseInsensitive ? haystack.toLowerCase() : haystack;
    const target = caseInsensitive ? expected.toLowerCase() : expected;
    const found = source.includes(target);
    this.addCheck(
      id,
      category,
      description,
      `Contains "${expected}"`,
      found ? `Found "${expected}"` : `Not found in content`,
      found ? 'PASS' : 'FAIL',
      found ? undefined : `Searched in: ${haystack.slice(0, 200)}...`,
    );
  }

  checkKeywords(
    id: string,
    category: string,
    description: string,
    haystack: string,
    keywords: string[],
    minMatchRatio = 0.6,
  ): void {
    const source = haystack.toLowerCase();
    const matched = keywords.filter((k) => source.includes(k.toLowerCase()));
    const ratio = matched.length / keywords.length;
    const status: CheckStatus = ratio >= minMatchRatio ? 'PASS' : ratio >= 0.4 ? 'WARN' : 'FAIL';
    this.addCheck(
      id,
      category,
      description,
      `At least ${Math.ceil(keywords.length * minMatchRatio)} of ${keywords.length} keywords`,
      `${matched.length}/${keywords.length} matched: ${matched.join(', ') || 'none'}`,
      status,
      `Missing: ${keywords.filter((k) => !matched.includes(k)).join(', ')}`,
    );
  }

  checkNumeric(
    id: string,
    category: string,
    description: string,
    haystack: string,
    expected: number,
  ): void {
    const pattern = new RegExp(`\\b${expected}\\b`);
    const found = pattern.test(haystack);
    this.addCheck(
      id,
      category,
      description,
      String(expected),
      found ? String(expected) : 'Value not found',
      found ? 'PASS' : 'FAIL',
    );
  }

  checkConfidence(
    id: string,
    actualConfidence: number | null,
    minConfidence: number,
  ): void {
    if (actualConfidence === null) {
      this.addCheck(id, 'Coach Feedback', 'Confidence score visible', `>= ${minConfidence}%`, 'Not found', 'WARN');
      return;
    }
    const status: CheckStatus = actualConfidence >= minConfidence ? 'PASS' : 'WARN';
    this.addCheck(
      id,
      'Coach Feedback',
      'Coach feedback confidence level',
      `>= ${minConfidence}%`,
      `${actualConfidence}%`,
      status,
    );
  }

  build(): TestReport {
    const passed = this.checks.filter((c) => c.status === 'PASS').length;
    const failed = this.checks.filter((c) => c.status === 'FAIL').length;
    const warnings = this.checks.filter((c) => c.status === 'WARN').length;

    return {
      title: this.title,
      generatedAt: new Date().toISOString(),
      projectUrl: this.projectUrl,
      summary: {
        total: this.checks.length,
        passed,
        failed,
        warnings,
      },
      checks: this.checks,
      screenshots: this.screenshots,
      extractedContent: this.extractedContent,
    };
  }

  saveHtml(outputDir: string): string {
    const report = this.build();
    fs.mkdirSync(outputDir, { recursive: true });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `exhaust-manifold-validation-${timestamp}.html`;
    const filePath = path.join(outputDir, fileName);

    const statusColor: Record<CheckStatus, string> = {
      PASS: '#22c55e',
      FAIL: '#ef4444',
      WARN: '#f59e0b',
      INFO: '#3b82f6',
    };

    const checksHtml = report.checks
      .map(
        (c) => `
      <tr>
        <td><span class="badge" style="background:${statusColor[c.status]}">${c.status}</span></td>
        <td>${c.category}</td>
        <td>${c.description}</td>
        <td>${c.expected}</td>
        <td>${c.actual}</td>
        <td class="details">${c.details ?? '—'}</td>
      </tr>`,
      )
      .join('');

    const screenshotsHtml = report.screenshots
      .map((s) => `<div class="screenshot"><img src="${path.basename(s)}" alt="screenshot"/><p>${path.basename(s)}</p></div>`)
      .join('');

    const extractedHtml = Object.entries(report.extractedContent)
      .map(([k, v]) => `<div class="extracted"><h4>${k}</h4><pre>${escapeHtml(v)}</pre></div>`)
      .join('');

    const overallStatus = report.summary.failed > 0 ? 'FAIL' : report.summary.warnings > 0 ? 'WARN' : 'PASS';
    const overallColor = statusColor[overallStatus as CheckStatus];

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${report.title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; background: #f8fafc; color: #1e293b; padding: 2rem; }
    .header { background: linear-gradient(135deg, #b91c1c, #dc2626); color: white; padding: 2rem; border-radius: 12px; margin-bottom: 2rem; }
    .header h1 { font-size: 1.75rem; margin-bottom: 0.5rem; }
    .header .meta { opacity: 0.9; font-size: 0.9rem; }
    .overall { display: inline-block; padding: 0.5rem 1.5rem; border-radius: 8px; font-weight: 700; font-size: 1.25rem; margin-top: 1rem; background: ${overallColor}; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-bottom: 2rem; }
    .card { background: white; border-radius: 10px; padding: 1.25rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); text-align: center; }
    .card .num { font-size: 2rem; font-weight: 700; }
    .card.pass .num { color: #22c55e; }
    .card.fail .num { color: #ef4444; }
    .card.warn .num { color: #f59e0b; }
    .card.total .num { color: #3b82f6; }
    table { width: 100%; border-collapse: collapse; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 2rem; }
    th { background: #1e293b; color: white; padding: 0.75rem 1rem; text-align: left; font-size: 0.85rem; }
    td { padding: 0.75rem 1rem; border-bottom: 1px solid #e2e8f0; font-size: 0.85rem; vertical-align: top; }
    tr:hover td { background: #f1f5f9; }
    .badge { color: white; padding: 0.2rem 0.6rem; border-radius: 4px; font-size: 0.75rem; font-weight: 600; }
    .details { color: #64748b; font-size: 0.8rem; max-width: 200px; }
    .section { margin-bottom: 2rem; }
    .section h2 { font-size: 1.25rem; margin-bottom: 1rem; color: #b91c1c; border-bottom: 2px solid #fecaca; padding-bottom: 0.5rem; }
    .extracted { background: white; border-radius: 8px; padding: 1rem; margin-bottom: 1rem; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
    .extracted h4 { color: #b91c1c; margin-bottom: 0.5rem; }
    .extracted pre { white-space: pre-wrap; font-size: 0.85rem; color: #334155; max-height: 300px; overflow-y: auto; }
    .screenshots { display: flex; flex-wrap: wrap; gap: 1rem; }
    .screenshot { background: white; border-radius: 8px; padding: 0.5rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .screenshot img { max-width: 400px; border-radius: 4px; }
    .screenshot p { font-size: 0.75rem; color: #64748b; margin-top: 0.25rem; }
    a { color: #dc2626; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${report.title}</h1>
    <div class="meta">
      Generated: ${new Date(report.generatedAt).toLocaleString()}<br/>
      URL: <a href="${report.projectUrl}" style="color:#fecaca">${report.projectUrl}</a>
    </div>
    <div class="overall">Overall: ${overallStatus}</div>
  </div>

  <div class="summary">
    <div class="card total"><div class="num">${report.summary.total}</div><div>Total Checks</div></div>
    <div class="card pass"><div class="num">${report.summary.passed}</div><div>Passed</div></div>
    <div class="card fail"><div class="num">${report.summary.failed}</div><div>Failed</div></div>
    <div class="card warn"><div class="num">${report.summary.warnings}</div><div>Warnings</div></div>
  </div>

  <div class="section">
    <h2>Validation Results</h2>
    <table>
      <thead><tr><th>Status</th><th>Category</th><th>Check</th><th>Expected</th><th>Actual</th><th>Details</th></tr></thead>
      <tbody>${checksHtml}</tbody>
    </table>
  </div>

  <div class="section">
    <h2>Extracted Content</h2>
    ${extractedHtml || '<p>No content extracted.</p>'}
  </div>

  <div class="section">
    <h2>Screenshots</h2>
    <div class="screenshots">${screenshotsHtml || '<p>No screenshots captured.</p>'}</div>
  </div>
</body>
</html>`;

    fs.writeFileSync(filePath, html, 'utf-8');

    const latestPath = path.join(outputDir, 'latest-report.html');
    fs.copyFileSync(filePath, latestPath);

    const jsonPath = path.join(outputDir, 'latest-report.json');
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf-8');

    return filePath;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
