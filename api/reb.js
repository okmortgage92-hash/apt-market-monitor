// ───────────────────────────────────────────────────────────────
// 심부름꾼 (Vercel 서버리스 함수)  ─  /api/reb
// 브라우저는 보안(CORS)상 부동산원에 직접 못 물어보므로 이 함수가 대신 호출합니다.
// 인증키는 Vercel 환경변수(REB_KEY)에 숨겨두고, 화면 코드엔 절대 노출하지 않습니다.
// 하는 일: ① 최신 공표월 자동 탐색 ② 최근 N개월 데이터 수집
//          ③ 시도별 정리·전월비 계산 ④ 차트용 전국 시계열 생성
// ───────────────────────────────────────────────────────────────

const BASE = "https://www.reb.or.kr/r-one/openapi/SttsApiTblData.do";
const STATBL = {
  index: "A_2024_00178", // (월) 지역별 매매지수_아파트 (실거래 기반, 시·도까지)
  price: "A_2024_00045", // (월) 매매가격지수_아파트 (시·군·구까지)
  trade: "A_2024_00554", // (월) 행정구역별 아파트매매거래현황
};
const SIDO_ORDER = [
  "서울","경기","인천","부산","대구","대전","광주","울산","세종",
  "강원","충북","충남","전북","전남","경북","경남","제주",
];
const WINDOW = 7; // 차트에 보여줄 개월 수

async function fetchMonth(statblId, ym, key) {
  const url = `${BASE}?KEY=${key}&Type=xml&STATBL_ID=${statblId}&DTACYCLE_CD=MM&WRTTIME_IDTFR_ID=${ym}&pIndex=1&pSize=1000`;
  const res = await fetch(url);
  const xml = await res.text();
  return parseRows(xml);
}

function parseRows(xml) {
  const rows = [];
  const blocks = xml.split("<row>").slice(1);
  for (const b of blocks) {
    const body = b.split("</row>")[0];
    const get = (t) => {
      const m = body.match(new RegExp(`<${t}>([^<]*)</${t}>`));
      return m ? m[1].replace(/&gt;/g, ">").trim() : "";
    };
    rows.push({
      CLS_NM: get("CLS_NM"),
      CLS_FULLNM: get("CLS_FULLNM"),
      ITM_NM: get("ITM_NM"),
      DTA_VAL: get("DTA_VAL"),
    });
  }
  // 거래현황에는 '동(호)수'와 '면적'이 함께 옵니다. 거래 건수만 씁니다.
  return rows.filter((r) => r.ITM_NM !== "면적");
}

const ymOf = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
const ymLabel = (ym) => `'${ym.slice(2, 4)}.${ym.slice(4)}`;
const round2 = (v) => Math.round(parseFloat(v) * 100) / 100;

async function findLatestMonth(key) {
  const now = new Date();
  for (let i = 1; i <= 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const rows = await fetchMonth(STATBL.index, ymOf(d), key);
    if (rows.length > 0) return ymOf(d);
  }
  return null;
}

// 지역 이름을 [시도, 시군구]로 나눕니다. 시도 자체면 시군구는 "". 쓰지 않는 묶음이면 null.
//   "서울>강북지역>도심권>종로구" → [서울, 종로구],  "경기>성남시>분당구" → [경기, 성남시 분당구]
// 광주·전남은 통계에서 '전남광주'로 합쳐져 있어 다시 나눕니다.
const GWANGJU = ["동구", "서구", "남구", "북구", "광산구"];
function place(full) {
  let seg = full.split(">").map((s) => s.trim());
  if (seg.some((s) => s.startsWith("(구)"))) return null; // 없어진 행정구역
  if (seg[0] === "전남광주") {
    if (!seg[1]) return null;
    seg = seg[1] === "전남" || seg[1] === "광주" ? seg.slice(1) : [GWANGJU.includes(seg[1]) ? "광주" : "전남", ...seg.slice(1)];
  }
  if (!SIDO_ORDER.includes(seg[0])) return null;
  if (seg.length > 1 && /(권|지역)$/.test(seg[seg.length - 1])) return null;
  return [seg[0], seg.slice(1).filter((s) => !/(권|지역)$/.test(s)).join(" ")];
}
// { 서울: { "": 시도값, 종로구: 값, … }, … }
function placeMap(rows) {
  const m = {};
  for (const r of rows) {
    const p = place(r.CLS_FULLNM), v = round2(r.DTA_VAL);
    if (p && Number.isFinite(v)) (m[p[0]] ??= {})[p[1]] = v;
  }
  return m;
}
// 거래 건수: 시도 합계 행이 없으면(광주·전남) 시군구를 더합니다. 시 아래 구는 시에 이미 들어 있어 뺍니다.
function tradeMap(rows) {
  const m = placeMap(rows);
  for (const v of Object.values(m)) {
    if (v[""] == null) v[""] = Object.keys(v).filter((k) => k && !k.includes(" ")).reduce((s, k) => s + v[k], 0);
  }
  return m;
}
const change = (a, b, digits) => (a == null || !b ? null : +(((a - b) / b) * 100).toFixed(digits));
function national(rows) {
  const r = rows.find((x) => x.CLS_NM === "전국" && !x.CLS_FULLNM.includes(">"));
  return r ? round2(r.DTA_VAL) : null;
}

export default async function handler(req, res) {
  const key = process.env.REB_KEY;
  if (!key) return res.status(500).json({ error: "REB_KEY 환경변수가 설정되지 않았습니다." });

  try {
    const latest = await findLatestMonth(key);
    if (!latest) return res.status(502).json({ error: "최근 공표 데이터를 찾지 못했습니다." });

    // 최신월부터 과거로 WINDOW개월의 'YYYYMM' 목록
    const baseDate = new Date(+latest.slice(0, 4), +latest.slice(4) - 1, 1);
    const months = [];
    for (let i = WINDOW - 1; i >= 0; i--) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
      months.push(ymOf(d));
    }

    // 모든 달의 지수·거래현황을 한꺼번에 수집
    const idxByMonth = {};
    const trByMonth = {};
    await Promise.all(
      months.flatMap((ym) => [
        fetchMonth(STATBL.index, ym, key).then((r) => (idxByMonth[ym] = r)),
        fetchMonth(STATBL.trade, ym, key).then((r) => (trByMonth[ym] = r)),
      ])
    );

    // 시·군·구 지수는 최신월과 전월만. 실패해도 나머지 화면은 보여줍니다.
    const [priceNow, pricePrev] = (await Promise.all([latest, months[months.length - 2]].map((ym) => fetchMonth(STATBL.price, ym, key).catch(() => [])))).map(placeMap);

    // 차트용 전국 시계열
    const series = months.map((ym, i) => ({
      ym: ymLabel(ym),
      index: national(idxByMonth[ym] || []),
      vol: national(trByMonth[ym] || []),
      provisional: i === months.length - 1, // 최신월은 잠정
    }));

    // 시도별 현황 + 전월비 (결정적 계산)
    const prev = months[months.length - 2];
    const idxNow = placeMap(idxByMonth[latest]);
    const idxPrev = placeMap(idxByMonth[prev] || []);
    const trNow = tradeMap(trByMonth[latest]);
    const trPrev = tradeMap(trByMonth[prev] || []);

    // 자료가 없으면 0이 아니라 null로 둡니다.
    const regions = SIDO_ORDER.map((name) => {
      const idx = idxNow[name]?.[""] ?? null, vol = trNow[name]?.[""] ?? null;
      return {
        name, idx, vol,
        chg: change(idx, idxPrev[name]?.[""], 2),
        volChg: change(vol, trPrev[name]?.[""], 1),
      };
    });

    const sigungu = {};
    for (const name of SIDO_ORDER) {
      const p = priceNow[name] || {}, t = trNow[name] || {};
      const keys = [...new Set([...Object.keys(t), ...Object.keys(p)])].filter(Boolean);
      sigungu[name] = keys
        .filter((k) => !keys.some((o) => o.startsWith(`${k} `))) // 구로 나뉜 시는 구만 표시
        .map((k) => ({ name: k, idx: p[k] ?? null, chg: change(p[k], pricePrev[name]?.[k], 2), vol: t[k] ?? null }));
    }
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).json({
      latestMonth: ymLabel(latest).replace("'", "20"),
      nationalIndex: national(idxByMonth[latest]),
      nationalVol: national(trByMonth[latest]),
      series,
      regions,
      sigungu,
    });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
}
