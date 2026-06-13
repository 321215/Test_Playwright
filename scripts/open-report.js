const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const reportPath = path.resolve('reports', 'latest-report.html');

if (!fs.existsSync(reportPath)) {
  console.error('No report found. Run "npm test" first.');
  process.exit(1);
}

const cmd = process.platform === 'win32'
  ? `start "" "${reportPath}"`
  : process.platform === 'darwin'
    ? `open "${reportPath}"`
    : `xdg-open "${reportPath}"`;

exec(cmd, (err) => {
  if (err) {
    console.log(`Report available at: ${reportPath}`);
  } else {
    console.log(`Opened report: ${reportPath}`);
  }
});
