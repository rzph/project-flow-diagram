#!/usr/bin/env node
/**
 * Install the project-flow-diagram skill into the agent's skills directory.
 * Default target: ~/.agents/skills/project-flow-diagram/ (Pi).
 * --claude: target ~/.claude/skills/project-flow-diagram/ (Claude Code).
 */
const fs = require("fs");
const path = require("path");
const os = require("os");

const NAME = "project-flow-diagram";
const FILES = ["SKILL.md", "render.js", "flow.json", "example.html"];
const useClaude = process.argv.includes("--claude");
const destDir = path.join(os.homedir(), useClaude ? ".claude" : ".agents", "skills", NAME);

fs.mkdirSync(destDir, { recursive: true });
for (const f of FILES) {
  const src = path.join(__dirname, f);
  if (!fs.existsSync(src)) {
    console.error(`Missing file in package: ${f}`);
    process.exit(1);
  }
  fs.copyFileSync(src, path.join(destDir, f));
}
console.log(`Skill installed: ${destDir}`);
console.log("Restart the agent session for the skill to load.");
if (!useClaude) console.log("For Claude Code: npx project-flow-diagram --claude");
