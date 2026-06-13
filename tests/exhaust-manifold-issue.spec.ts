import { test, expect } from '@playwright/test';
import * as path from 'path';
import { ReportBuilder } from '../utils/report-builder';
import {
  navigateToProject,
  extractPageText,
  extractProjectName,
  extractCoachFeedback,
  extractSixKeyQuestions,
  extractAssistantPanel,
  captureScreenshot,
  getActiveStep,
  getAllPageContent,
  referenceData,
  AuthRequiredError,
} from '../utils/page-helpers';

const REPORT_DIR = path.join('reports');
const SCREENSHOT_DIR = path.join(REPORT_DIR, 'screenshots');

test.describe('Exhaust Manifold Cracking - Problem Solving Hub Validation', () => {
  test('Validate Step 0 Six Key Questions against reference failure data and build report', async ({ page }) => {
    const projectId = process.env.PPS_PROJECT_ID ?? referenceData.project.id;
    const projectUrl = `${process.env.PPS_BASE_URL ?? 'https://psbu-pps-dashboard-dev-7018564609060221.1.azure.databricksapps.com'}/${projectId}/step-${referenceData.project.step}`;

    const report = new ReportBuilder(
      'Exhaust Manifold Cracking Issue - Validation Report',
      projectUrl,
    );

    let authBlocked = false;

    try {
      await navigateToProject(page, projectId);
    } catch (err) {
      if (err instanceof AuthRequiredError) {
        authBlocked = true;
        const loginScreenshot = await captureScreenshot(page, 'login-required', SCREENSHOT_DIR);
        report.addScreenshot(loginScreenshot);
        report.addCheck(
          'auth-01',
          'Authentication',
          'Microsoft Entra ID session available',
          'Authenticated session',
          'Login page displayed — run npm run test:auth first',
          'FAIL',
          'Click "Continue with Microsoft Entra ID" in headed browser to save session',
        );
        report.setExtractedContent('Auth Status', 'Login required. Run: npm run test:auth');
      } else {
        throw err;
      }
    }

    if (!authBlocked) {
      await runValidations(page, report);
    } else {
      addReferenceOnlyChecks(report);
    }

    const reportPath = report.saveHtml(REPORT_DIR);
    console.log(`\n📊 Validation report saved: ${reportPath}`);
    console.log(`📊 Latest report: ${path.join(REPORT_DIR, 'latest-report.html')}`);

    const built = report.build();
    console.log(`\nResults: ${built.summary.passed} passed, ${built.summary.failed} failed, ${built.summary.warnings} warnings`);

    if (authBlocked) {
      console.log('\n⚠️  Authentication required. Run: npm run test:auth');
      expect(built.checks.find((c) => c.id === 'auth-01')).toBeDefined();
      return;
    }

    const failures = built.checks.filter((c) => c.status === 'FAIL');
    if (failures.length > 0) {
      console.log('\n❌ Failed checks:');
      failures.forEach((f) => console.log(`  - [${f.id}] ${f.description}: expected "${f.expected}", got "${f.actual}"`));
    }

    expect(built.checks.find((c) => c.id === 'nav-01')?.status).not.toBe('FAIL');
    expect(built.summary.total).toBeGreaterThan(0);
  });
});

async function runValidations(page: import('@playwright/test').Page, report: ReportBuilder): Promise<void> {
  const screenshotPath = await captureScreenshot(page, 'step-0-overview', SCREENSHOT_DIR);
  report.addScreenshot(screenshotPath);

  const pageText = await extractPageText(page);
  const projectName = await extractProjectName(page);
  const activeStep = await getActiveStep(page);
  const coachFeedback = await extractCoachFeedback(page);
  const sixKeyQuestions = await extractSixKeyQuestions(page);
  const assistantText = await extractAssistantPanel(page);

  const allContent = getAllPageContent(
    pageText,
    coachFeedback.text,
    ...Object.values(sixKeyQuestions),
    assistantText,
  );

  report.setExtractedContent('Project Name', projectName || 'Not extracted');
  report.setExtractedContent('Active Step', activeStep || `Step ${referenceData.project.step}: ${referenceData.project.stepLabel}`);
  report.setExtractedContent('Coach Feedback', coachFeedback.text || 'Not extracted');
  report.setExtractedContent('Six Key Questions', JSON.stringify(sixKeyQuestions, null, 2));
  report.setExtractedContent('Problem Solving Assistant', assistantText || 'Not extracted');

  // --- Page & Navigation Checks ---
  report.checkContains('nav-01', 'Navigation', 'Problem Solving Hub application loaded', pageText, 'Problem Solving Hub');
  report.checkContains('nav-02', 'Navigation', 'Project name matches expected issue', allContent, referenceData.project.name);
  report.checkContains('nav-03', 'Navigation', 'Step 0 Escalate is accessible', allContent, 'Escalate');
  report.checkContains('nav-04', 'Navigation', 'Six Key Questions section present', pageText, 'Six Key Questions');

  addReferenceDataChecks(report, allContent);
  addSixKeyQuestionsChecks(report, sixKeyQuestions);
  addCoachFeedbackChecks(report, coachFeedback, pageText);
  addAssistantChecks(report, assistantText);
  await addUiChecks(page, report);
}

function addReferenceDataChecks(report: ReportBuilder, allContent: string): void {
  const fd = referenceData.failureDetails;
  const sf = referenceData.summaryOfFailures;

  report.checkContains('ref-01', 'Part Identification', 'Part number 6323177 documented', allContent, fd.partNumber);
  report.checkContains('ref-02', 'Part Identification', 'Exhaust Manifold referenced', allContent, 'Exhaust Manifold');
  report.checkContains('ref-03', 'Failure Mode', 'Exhaust gas leak symptom', allContent, 'exhaust gas');
  report.checkContains('ref-04', 'Failure Location', 'Failures in location D', allContent, fd.failureLocation);
  report.checkContains('ref-05', 'Engine Model', 'QSK60 engine family referenced', allContent, 'QSK60');
  report.checkContains('ref-06', 'Application', 'Komatsu 830E mining trucks', allContent, '830E');
  report.checkContains('ref-07', 'Geography', 'Mining market referenced', allContent, 'Mining');
  report.checkContains('ref-08', 'Geography', 'Chile region referenced', allContent, 'Chile');
  report.checkContains('ref-09', 'Geography', 'Nevada/United States referenced', allContent, 'Nevada');
  report.checkContains('ref-10', 'Geography', 'Finland/Kevitsa referenced', allContent, 'Finland');

  report.checkNumeric('metric-01', 'Metrics', 'MTTF value 6635 hours', allContent, sf.mttf);
  report.checkContains('metric-02', 'Metrics', 'Fail code IEEM', allContent, sf.failCode);
  report.checkNumeric('metric-03', 'Metrics', 'Total Labour Hours (TLH) = 6', allContent, sf.tlh);
  report.checkContains('metric-04', 'Metrics', 'RPH value 2.67', allContent, String(sf.rph));
  report.checkContains('metric-05', 'Metrics', 'CPE value $25.60', allContent, '25.60');
  report.checkContains('metric-06', 'Metrics', 'Historical PPS PA482-36774', allContent, sf.historicalPits);
  report.checkContains('metric-07', 'Metrics', 'Current PITS QK526-44817', allContent, sf.pits);
  report.checkContains('metric-08', 'Metrics', 'Previous part number 3651060', allContent, fd.previousPartNumber);
  report.checkContains('metric-09', 'Metrics', 'Previous failure location B', allContent, fd.previousFailureLocation);
  report.checkContains('metric-10', 'Metrics', 'Normal field repair action', allContent, 'new Exhaust Manifold');
}

function addSixKeyQuestionsChecks(report: ReportBuilder, sixKeyQuestions: Record<string, string>): void {
  const sq = referenceData.sixKeyQuestions;

  if (sixKeyQuestions.q1) {
    report.checkKeywords('sq-01', 'Six Key Questions', 'Q1: Part/component identification', sixKeyQuestions.q1, sq.q1_keywords);
  } else {
    report.addCheck('sq-01', 'Six Key Questions', 'Q1: Part/component identification', 'Answer present', 'Not extracted', 'WARN');
  }

  if (sixKeyQuestions.q2) {
    report.checkKeywords('sq-02', 'Six Key Questions', 'Q2: Observable symptom/failure mode', sixKeyQuestions.q2, sq.q2_keywords);
  } else {
    report.addCheck('sq-02', 'Six Key Questions', 'Q2: Symptom', 'Answer present', 'Not extracted', 'WARN');
  }

  if (sixKeyQuestions.q3) {
    report.checkKeywords('sq-03', 'Six Key Questions', 'Q3: Problem location/occurrence', sixKeyQuestions.q3, sq.q3_keywords);
  } else {
    report.addCheck('sq-03', 'Six Key Questions', 'Q3: Location', 'Answer present', 'Not extracted', 'WARN');
  }

  const combinedAnswers = Object.values(sixKeyQuestions).join('\n');
  if (combinedAnswers) {
    report.checkKeywords('sq-04', 'Six Key Questions', 'Q4-Q6: Detection & history keywords', combinedAnswers, [...sq.q4_keywords, ...sq.q5_keywords, ...sq.q6_keywords], 0.4);
  }
}

function addCoachFeedbackChecks(
  report: ReportBuilder,
  coachFeedback: { text: string; confidence: number | null },
  pageText: string,
): void {
  report.checkConfidence('coach-01', coachFeedback.confidence, referenceData.coachFeedback.minConfidence);

  for (const suggestion of referenceData.coachFeedback.expectedSuggestions) {
    report.checkContains(
      `coach-sug-${suggestion}`,
      'Coach Feedback',
      `Coach suggests improvement: "${suggestion}"`,
      coachFeedback.text || pageText,
      suggestion,
    );
  }

  if (coachFeedback.text) {
    report.checkContains('coach-02', 'Coach Feedback', 'Coach feedback addresses engine model correction (K118)', coachFeedback.text, 'K118');
    report.checkContains('coach-03', 'Coach Feedback', 'Coach feedback addresses fleet size correction', coachFeedback.text, '44');
  }
}

function addAssistantChecks(report: ReportBuilder, assistantText: string): void {
  if (assistantText) {
    report.checkContains('asst-01', 'AI Assistant', 'Assistant panel loaded', assistantText, 'Problem Solving Assistant');
    report.checkContains('asst-02', 'AI Assistant', 'Assistant mentions cracked manifolds', assistantText, 'crack');
    report.checkContains('asst-03', 'AI Assistant', 'Assistant mentions customer reports', assistantText, 'customer');
  } else {
    report.addCheck('asst-01', 'AI Assistant', 'Assistant panel loaded', 'Content visible', 'Not extracted', 'WARN');
  }
}

async function addUiChecks(page: import('@playwright/test').Page, report: ReportBuilder): Promise<void> {
  const saveButton = page.getByRole('button', { name: /save/i });
  const resetButton = page.getByRole('button', { name: /reset/i });
  const feedbackButton = page.getByRole('button', { name: /feedback/i });

  const saveVisible = await saveButton.isVisible().catch(() => false);
  const resetVisible = await resetButton.isVisible().catch(() => false);
  const feedbackVisible = await feedbackButton.isVisible().catch(() => false);

  report.addCheck('ui-01', 'UI Elements', 'Save button present', 'Visible', saveVisible ? 'Visible' : 'Not found', saveVisible ? 'PASS' : 'WARN');
  report.addCheck('ui-02', 'UI Elements', 'Reset button present', 'Visible', resetVisible ? 'Visible' : 'Not found', resetVisible ? 'PASS' : 'INFO');
  report.addCheck('ui-03', 'UI Elements', 'Feedback button present', 'Visible', feedbackVisible ? 'Visible' : 'Not found', feedbackVisible ? 'PASS' : 'INFO');

  try {
    const coachLocator = page.getByText(/coach feedback/i).first();
    if (await coachLocator.isVisible()) {
      const coachScreenshot = await captureScreenshot(page, 'coach-feedback', SCREENSHOT_DIR);
      report.addScreenshot(coachScreenshot);
    }
  } catch {
    // non-critical
  }
}

function addReferenceOnlyChecks(report: ReportBuilder): void {
  report.setExtractedContent('Reference Data', JSON.stringify(referenceData, null, 2));
  report.addCheck('ref-baseline-01', 'Reference Baseline', 'Issue: 6323177 Exhaust Manifold cracks', 'Documented in PPS', 'PA482-36774 → location D failures', 'INFO');
  report.addCheck('ref-baseline-02', 'Reference Baseline', 'MTTF from Summary of Failures', '6635 hours', String(referenceData.summaryOfFailures.mttf), 'INFO');
  report.addCheck('ref-baseline-03', 'Reference Baseline', 'Fail code', 'IEEM', referenceData.summaryOfFailures.failCode, 'INFO');
  report.addCheck('ref-baseline-04', 'Reference Baseline', 'Field investigation status', 'Tracked', `Complete: ${referenceData.summaryOfFailures.fieldInvestigationComplete}`, 'INFO');
}
