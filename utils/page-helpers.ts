import { Page } from '@playwright/test';
import referenceData from '../fixtures/reference-data.json';

export class AuthRequiredError extends Error {
  constructor(message = 'Microsoft Entra ID login required. Run: npm run test:auth') {
    super(message);
    this.name = 'AuthRequiredError';
  }
}

export async function isLoginPage(page: Page): Promise<boolean> {
  const loginIndicators = [
    page.getByRole('heading', { name: /log in/i }),
    page.getByRole('link', { name: /continue with microsoft entra id/i }),
    page.getByText('Azure Databricks'),
  ];

  for (const locator of loginIndicators) {
    if (await locator.first().isVisible().catch(() => false)) return true;
  }
  return false;
}

export async function navigateToProject(page: Page, projectId?: string): Promise<void> {
  const id = projectId ?? referenceData.project.id;
  const step = referenceData.project.step;
  const url = `/${id}/step-${step}`;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);

  if (await isLoginPage(page)) {
    throw new AuthRequiredError();
  }

  await waitForAppReady(page);
}

export async function waitForAppReady(page: Page): Promise<void> {
  if (await isLoginPage(page)) {
    throw new AuthRequiredError();
  }

  const candidates = [
    page.getByText('Problem Solving Hub'),
    page.getByText('Six Key Questions'),
    page.getByText('Escalate'),
    page.getByRole('button', { name: /save/i }),
  ];

  for (const locator of candidates) {
    try {
      await locator.first().waitFor({ state: 'visible', timeout: 15_000 });
      return;
    } catch {
      if (await isLoginPage(page)) throw new AuthRequiredError();
    }
  }

  throw new Error('Problem Solving Hub did not load. Expected "Six Key Questions" or "Escalate" step.');
}

export async function extractPageText(page: Page): Promise<string> {
  return page.locator('body').innerText();
}

export async function extractProjectName(page: Page): Promise<string> {
  const patterns = [
    page.getByText(/Project Name/i).locator('..'),
    page.locator('[class*="project"]').filter({ hasText: /Exhaust/i }),
    page.getByText(/Exhaust Manifold/i),
  ];

  for (const locator of patterns) {
    try {
      const text = await locator.first().innerText({ timeout: 5000 });
      if (text) return text;
    } catch {
      // continue
    }
  }
  return '';
}

export async function extractCoachFeedback(page: Page): Promise<{ text: string; confidence: number | null }> {
  let text = '';
  let confidence: number | null = null;

  const feedbackLocators = [
    page.getByText(/coach feedback/i).locator('..').locator('..'),
    page.locator('[class*="coach"]'),
    page.locator('[class*="feedback"]').filter({ hasText: /confidence/i }),
    page.getByText(/Six Key Questions coach feedback/i).locator('..'),
  ];

  for (const locator of feedbackLocators) {
    try {
      const content = await locator.first().innerText({ timeout: 5000 });
      if (content && content.length > 50) {
        text = content;
        break;
      }
    } catch {
      // continue
    }
  }

  if (!text) {
    const body = await extractPageText(page);
    const match = body.match(/Six Key Questions coach feedback([\s\S]*?)(?:\d+\.|Reset|Save|Problem Solving Assistant)/i);
    if (match) text = match[0];
  }

  const confMatch = text.match(/Confidence\s*(\d+)\s*%/i) ?? (await extractPageText(page)).match(/Confidence\s*(\d+)\s*%/i);
  if (confMatch) confidence = parseInt(confMatch[1], 10);

  return { text, confidence };
}

export async function extractSixKeyQuestions(page: Page): Promise<Record<string, string>> {
  const bodyText = await extractPageText(page);
  const questions: Record<string, string> = {};

  const questionPatterns = [
    { key: 'q1', pattern: /Which specific part[^?]*\?\s*([\s\S]*?)(?=What is the observable|2\.|$)/i },
    { key: 'q2', pattern: /What is the observable symptom[^?]*\?\s*([\s\S]*?)(?=Where does|3\.|$)/i },
    { key: 'q3', pattern: /Where does the problem occur[^?]*\?\s*([\s\S]*?)(?=When was|4\.|$)/i },
    { key: 'q4', pattern: /When was the problem first detected[^?]*\?\s*([\s\S]*?)(?=What is the scope|5\.|$)/i },
    { key: 'q5', pattern: /What is the scope and impact[^?]*\?\s*([\s\S]*?)(?=What is the history|6\.|$)/i },
    { key: 'q6', pattern: /What is the history[^?]*\?\s*([\s\S]*?)(?=Reset|Save|Problem Solving Assistant|$)/i },
  ];

  for (const { key, pattern } of questionPatterns) {
    const match = bodyText.match(pattern);
    if (match) questions[key] = match[1].trim();
  }

  if (Object.keys(questions).length === 0) {
    const textareas = page.locator('textarea');
    const count = await textareas.count();
    for (let i = 0; i < count && i < 6; i++) {
      const value = await textareas.nth(i).inputValue().catch(async () => textareas.nth(i).innerText());
      if (value) questions[`q${i + 1}`] = value;
    }
  }

  return questions;
}

export async function extractAssistantPanel(page: Page): Promise<string> {
  const locators = [
    page.getByText(/Problem Solving Assistant/i).locator('..').locator('..'),
    page.locator('[class*="assistant"]'),
    page.locator('[class*="chat"]'),
  ];

  for (const locator of locators) {
    try {
      const text = await locator.first().innerText({ timeout: 5000 });
      if (text && text.length > 30) return text;
    } catch {
      // continue
    }
  }

  const body = await extractPageText(page);
  const match = body.match(/Problem Solving Assistant([\s\S]*?)(?:Type a message|Send|$)/i);
  return match ? match[0] : '';
}

export async function captureScreenshot(page: Page, name: string, dir: string): Promise<string> {
  const fs = await import('fs');
  const path = await import('path');
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${name}.png`);
  await page.screenshot({ path: filePath, fullPage: true });
  return filePath;
}

export async function getActiveStep(page: Page): Promise<string> {
  const activeStep = page.locator('[class*="active"], [aria-selected="true"], [class*="selected"]')
    .filter({ hasText: /Step|Escalate|Define|Measure/i });
  try {
    return await activeStep.first().innerText({ timeout: 5000 });
  } catch {
    return '';
  }
}

export function getAllPageContent(...parts: string[]): string {
  return parts.filter(Boolean).join('\n\n');
}

export { referenceData };
