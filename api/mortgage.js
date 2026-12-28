// 비은행·은행 주택관련대출 (한국은행 ECOS)  ─  /api/mortgage
// 인증키는 Vercel 환경변수 ECOS_KEY 에 숨깁니다.
import { collectMortgage, getJson } from "../lib/mortgage.js";

export default async function handler(req, res) {
  const key = process.env.ECOS_KEY;
  if (!key) return res.status(500).json({ error: "ECOS_KEY 환경변수가 설정되지 않았습니다." });
  try {
    const data = await collectMortgage({ getJson, key });
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).json(data);
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
}
