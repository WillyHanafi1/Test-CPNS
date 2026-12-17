const path = require("node:path");
const folder =
  process.env.EXAM_LOAD_OUTPUT ||
  path.resolve(__dirname, "../../../tmp/exam-load");
const frontend = path.resolve(__dirname, "../../../frontend");
require("node:fs").mkdirSync(folder, { recursive: true });
module.exports = {
  testDir: __dirname,
  testMatch: /check-(ui|score|poll)\.spec\.cjs$/,
  timeout: 180000,
  use: { baseURL: "http://localhost:3429" },
  workers: 1,
  reporter: "list",
  webServer: {
    cwd: frontend,
    command: "npm run start -- --port 3429 --hostname localhost",
    url: "http://localhost:3429",
    timeout: 90000,
  },
  outputDir: path.join(folder, "ui-checks"),
};
