// 업권 주담대 탭의 자료 정리 (api/mortgage.js가 사용)
//   한국은행 ECOS : 비은행·은행 주택관련대출 (가계대출, 월, 십억원)
// 계산은 모두 여기서 합니다. AI는 쓰지 않습니다.

const SIDO = ["서울","경기","인천","부산","대구","대전","광주","울산","세종","강원","충북","충남","전북","전남","경북","경남","제주"];

const ymOf = (d) => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
const monthsAgo = (now, n) => ymOf(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - n, 1)));
const yearBefore = (ym) => `${+ym.slice(0, 4) - 1}${ym.slice(4)}`;
const prevMonth = (ym) => ymOf(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(4) - 2, 1)));
const num = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
const pct = (a, b) => (a == null || !b ? null : +(((a - b) / b) * 100).toFixed(2));
const jo = (v) => (v == null ? null : +v.toFixed(4)); // 조원. 화면에서 한 번만 반올림하도록 넉넉히 남깁니다.

async function ecosRows(getJson, key, path) {
  const j = await getJson(`https://ecos.bok.or.kr/api/StatisticSearch/${key}/json/kr/1/1000/${path}`);
  const s = j.StatisticSearch;
  if (!s?.row?.length) throw new Error(`한국은행 응답 오류: ${j.RESULT?.MESSAGE || "자료 없음"}`);
  if (s.list_total_count > s.row.length) throw new Error("한국은행 자료가 일부만 왔습니다.");
  const odd = s.row.find((r) => r.UNIT_NAME.trim() !== "십억원");
  if (odd) throw new Error(`한국은행 자료의 단위가 바뀌었습니다: ${odd.UNIT_NAME}`);
  return s.row;
}

function summarize(rows) {
  const by = Object.fromEntries(rows.map((r) => [r.TIME, num(r.DATA_VALUE)]));
  const series = Object.keys(by).sort().map((ym) => ({ ym, value: jo(by[ym] / 1000) }));
  const latest = series[series.length - 1].ym;
  return {
    latest,
    value: jo(by[latest] / 1000),
    // 증감은 반올림 전 값으로 계산합니다.
    monthDiff: by[prevMonth(latest)] == null ? null : jo((by[latest] - by[prevMonth(latest)]) / 1000),
    yearDiff: by[yearBefore(latest)] == null ? null : jo((by[latest] - by[yearBefore(latest)]) / 1000),
    yearPct: pct(by[latest], by[yearBefore(latest)]),
    series,
  };
}

export async function collectMortgage({ getJson, key, now = new Date() }) {
  const range = `${monthsAgo(now, 27)}/${ymOf(now)}`;
  const [nonbank, bank, region] = await Promise.all([
    ecosRows(getJson, key, `151Y005/M/${range}/11A00A0`),
    ecosRows(getJson, key, `151Y005/M/${range}/11110A0`),
    ecosRows(getJson, key, `151Y006/M/${monthsAgo(now, 18)}/${ymOf(now)}/11A00A0`),
  ]);

  const latest = region.reduce((m, r) => (r.TIME > m ? r.TIME : m), "");
  const at = (ym, name) => num(region.find((r) => r.TIME === ym && r.ITEM_NAME2 === name)?.DATA_VALUE);
  const regions = SIDO.map((name) => {
    const v = at(latest, name), p = at(yearBefore(latest), name);
    return { name, value: v == null ? null : jo(v / 1000), yearPct: pct(v, p) };
  });
  return { nonbank: summarize(nonbank), bank: summarize(bank), region: { latest, regions } };
}

export async function getJson(url) {
  let res;
  // 오류 문구에 주소(인증키 포함)가 섞이지 않게 합니다.
  try { res = await fetch(url, { signal: AbortSignal.timeout(20000) }); }
  catch { throw new Error("기관 서버에 연결하지 못했습니다."); }
  if (!res.ok) throw new Error(`기관 서버 오류 HTTP ${res.status}`);
  try { return await res.json(); } catch { throw new Error("기관 응답을 읽지 못했습니다."); }
}
