/**
 * Resume el último análisis de SonarQube: Quality Gate y avisos del código nuevo (ver docs/SONARQUBE.md).
 *
 * En integración continua el registro es público, así que de los avisos de seguridad solo se da el número: el detalle se
 * mira en un SonarQube local.
 */
import { appendFileSync } from "node:fs";

const [project] = process.argv.slice(2);
const { SONAR_HOST_URL, SONAR_TOKEN, CI, GITHUB_STEP_SUMMARY } = process.env;
const MAX_ISSUES = 100;

async function api(path, params) {
  const response = await fetch(`${SONAR_HOST_URL}/api/${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${SONAR_TOKEN}:`).toString("base64")}` },
  });
  if (!response.ok) throw new Error(`SonarQube respondió ${response.status} en ${path}`);
  return response.json();
}

const { projectStatus } = await api("qualitygates/project_status", { projectKey: project });
const search = { components: project, inNewCodePeriod: "true", resolved: "false", ps: String(MAX_ISSUES) };
const quality = await api("issues/search", { ...search, types: "BUG,CODE_SMELL" });
const security = await api("issues/search", { ...search, types: "VULNERABILITY" });
const hotspots = await api("hotspots/search", { project, inNewCodePeriod: "true", status: "TO_REVIEW" });
const describe = (issue) => `- ${issue.component.replace(`${project}:`, "")}:${issue.line ?? 1} ${issue.message} (${issue.rule})`;

const lines = [
  `Quality Gate: ${projectStatus.status === "OK" ? "aprobado" : "no aprobado"}`,
  `Avisos en el código nuevo: ${quality.total}`,
  ...quality.issues.map(describe),
  ...(quality.total > MAX_ISSUES ? [`- … y ${quality.total - MAX_ISSUES} más`] : []),
  `Avisos de seguridad en el código nuevo: ${security.total + hotspots.paging.total}`,
  ...(CI ? [] : security.issues.map(describe)),
];
const failed = projectStatus.conditions.filter((condition) => condition.status === "ERROR");
if (failed.length > 0) lines.push(`Condiciones que fallan: ${failed.map((c) => `${c.metricKey} = ${c.actualValue}`).join(", ")}`);

console.log(lines.join("\n"));
if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `${lines.join("\n\n")}\n`);
