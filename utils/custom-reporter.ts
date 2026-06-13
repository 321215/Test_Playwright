import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';
import * as fs from 'fs';
import * as path from 'path';

class CustomReporter implements Reporter {
  private results: { title: string; status: string; duration: number }[] = [];

  onTestEnd(test: TestCase, result: TestResult): void {
    this.results.push({
      title: test.title,
      status: result.status,
      duration: result.duration,
    });
  }

  onEnd(result: FullResult): void {
    const reportDir = path.join('reports');
    fs.mkdirSync(reportDir, { recursive: true });

    const summary = {
      timestamp: new Date().toISOString(),
      status: result.status,
      duration: result.duration,
      tests: this.results,
      reportLinks: {
        html: path.join(reportDir, 'latest-report.html'),
        json: path.join(reportDir, 'latest-report.json'),
      },
    };

    fs.writeFileSync(
      path.join(reportDir, 'test-run-summary.json'),
      JSON.stringify(summary, null, 2),
    );

    console.log('\n══════════════════════════════════════════════════');
    console.log('  Exhaust Manifold Issue - Automation Complete');
    console.log('══════════════════════════════════════════════════');
    console.log(`  Run Status : ${result.status.toUpperCase()}`);
    console.log(`  Duration   : ${(result.duration / 1000).toFixed(1)}s`);
    console.log(`  HTML Report: ${path.resolve(reportDir, 'latest-report.html')}`);
    console.log('══════════════════════════════════════════════════\n');
  }
}

export default CustomReporter;
