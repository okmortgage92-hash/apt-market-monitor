// ───────────────────────────────────────────────────────────────
// AI 리포트 심부름꾼 (Vercel 서버리스 함수)  ─  POST /api/report
// Google Gemini 무료 API 사용. 대시보드가 '코드로 이미 계산해둔 수치'를 받아,
// Gemini에게 "이 숫자로 보고서 문장을 써라"고만 시킵니다.
// 숫자 계산·판정은 절대 AI가 하지 않음. API 키는 환경변수 GEMINI_API_KEY 에 숨김.
// ───────────────────────────────────────────────────────────────

const MODEL = "gemini-3.5-flash-lite"; // 속도 우선 무료 등급 모델. 최신 모델명은 ai.google.dev 참고해 교체 가능

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST만 허용" });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY 환경변수가 설정되지 않았습니다." });

  try {
    const d = req.body; // { latestMonth, nationalIndex, nationalVol, series, regions }

    // 코드가 계산한 값들을 '사실'로 정리 (AI는 이 값만 사용, 재계산 금지)
    const up = d.regions.filter((r) => r.chg > 0);
    const down = d.regions.filter((r) => r.chg < 0);
    const topUp = [...d.regions].filter((r) => r.chg != null).sort((a, b) => b.chg - a.chg).slice(0, 3);
    const topDown = [...d.regions].filter((r) => r.chg != null).sort((a, b) => a.chg - b.chg).slice(0, 3);
    const risk = d.regions.filter((r) => r.chg < -0.2 && r.volChg < -3);

    const facts = {
      기준월: d.latestMonth,
      전국_실거래가격지수: d.nationalIndex,
      전국_매매거래호수: d.nationalVol,
      집계_시도수: d.regions.filter((r) => r.chg != null).length,
      상승지역수: up.length,
      하락지역수: down.length,
      보합지역수: d.regions.filter((r) => r.chg === 0).length,
      시계열_기간: `${d.series[0].ym}~${d.series[d.series.length - 1].ym}`,
      상승상위: topUp.map((r) => `${r.name} ${r.chg > 0 ? "+" : ""}${r.chg}%`),
      하락상위: topDown.map((r) => `${r.name} ${r.chg}%`),
      리스크경고지역: risk.map((r) => `${r.name}(지수 ${r.chg}%, 거래 ${r.volChg}%)`),
      시계열: d.series.map((s) => `${s.ym}: 지수 ${s.index}, 거래 ${s.vol}호`),
    };

    const prompt = `당신은 저축은행 여신부의 부동산시장 애널리스트입니다.
아래는 코드가 이미 정확히 계산한 한국부동산원 아파트 시장 지표입니다. 이 수치를 그대로 인용해 보고서를 작성하세요.

[규칙]
- 주어진 숫자만 사용하고, 새로운 수치를 계산하거나 지어내지 마세요. 지역 수를 더해서 전체 시도 수로 쓰지 말고 '집계_시도수'를 쓰세요.
- 시계열은 '시계열_기간'의 자료뿐입니다. '연중 최고', '역대' 같은 표현 대신 '해당 기간 중'이라고 쓰세요.
- 담보가치·환금성 관점의 시사점을 포함하되, 개별 여신 승인 판단은 하지 마세요.
- 과장·투자권유 표현 금지. 사실 기반의 절제된 톤.

[확정 수치]
${JSON.stringify(facts, null, 2)}

[출력 형식]
아래 4개 섹션을 JSON 배열로만 응답하세요. 다른 텍스트·마크다운·백틱 없이 JSON 배열만:
[
  {"heading": "시장 요약", "body": "..."},
  {"heading": "지역별 동향", "body": "..."},
  {"heading": "리스크 진단", "body": "..."},
  {"heading": "종합 의견", "body": "..."}
]
각 body는 2~4문장의 한국어 서술.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 4000 },
      }),
    });

    const data = await resp.json();
    if (data.error) return res.status(502).json({ error: data.error.message || "Gemini API 오류" });

    const text = (data.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || "").join("").trim();

    // 응답에서 JSON 배열만 뽑아내기 (앞뒤 설명·백틱 제거)
    let sections = null;
    const start = text.indexOf("[");
    const end = text.lastIndexOf("]");
    if (start !== -1 && end !== -1 && end > start) {
      const jsonStr = text.slice(start, end + 1);
      try {
        sections = JSON.parse(jsonStr);
      } catch {
        sections = null;
      }
    }

    // 그래도 안 되면, heading/body를 정규식으로 최대한 살려내기
    if (!Array.isArray(sections) || sections.length === 0) {
      const items = [];
      const re = /"heading"\s*:\s*"([^"]*)"\s*,\s*"body"\s*:\s*"([\s\S]*?)"\s*}/g;
      let m;
      while ((m = re.exec(text)) !== null) {
        items.push({ heading: m[1], body: m[2].replace(/\\n/g, " ").replace(/\\"/g, '"') });
      }
      sections = items.length > 0 ? items : [{ heading: "AI 시장 리포트", body: text }];
    }

    res.status(200).json({ latestMonth: d.latestMonth, sections });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
}
