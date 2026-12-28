// 정책 동향 수집 실행: node scripts/collect.js
// 결과는 public/policy.json 에 저장되고, 대시보드 '정책 동향' 탭이 이 파일을 읽습니다.
import { readFile, writeFile } from "node:fs/promises";
import { collect, geminiSummarizer, makeGet } from "../lib/policy.js";

const FILE = new URL("../public/policy.json", import.meta.url);

let previous = null;
try { previous = JSON.parse(await readFile(FILE, "utf8")); }
catch (e) { if (e.code !== "ENOENT") throw e; }

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
if (!apiKey) console.log("GEMINI_API_KEY가 없어 AI 요약 없이 수집합니다.");

const result = await collect({
  get: makeGet(),
  previous,
  summarize: apiKey ? geminiSummarizer({ apiKey, model }) : null,
  log: console.log,
});
await writeFile(FILE, JSON.stringify(result, null, 1) + "\n");
console.log(`저장 완료: ${result.items.length}건`);
for (const s of result.sources.filter((s) => !s.ok)) console.log(`::warning::${s.name} 수집 실패 - ${s.error}`);
if (apiKey && result.aiError) console.log(`::warning::AI 요약 실패 - ${result.aiError}`);
