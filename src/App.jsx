import React, { useState, useEffect, useMemo } from "react";
import {
  ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts";

/*
 * 아파트 시장 모니터링 대시보드
 * 데이터: 한국부동산원 R-ONE Open API (심부름꾼 /api/reb 경유)
 *   - (월) 지역별 매매지수_아파트(실거래 기반)  A_2024_00178
 *   - (월) 행정구역별 아파트매매거래현황  A_2024_00554
 *   - (월) 매매가격지수_아파트(시군구)  A_2024_00045
 */

const C = {
  ink:"#161A22", sub:"#5B6472", faint:"#9AA3B2", line:"#E6E8EE",
  paper:"#F4F6F9", brand:"#1F3A5F",
  up:"#C5283D", down:"#1F6FD8", flat:"#7A8494",
  warnBg:"#FCEDEE", warnFg:"#A21B2B", cautBg:"#FFF6E6", cautFg:"#9A6B00", okBg:"#EAF4EC", okFg:"#2E7D43",
};
const font = `-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Malgun Gothic", system-ui, sans-serif`;

const won = (n) => (n == null ? "—" : n.toLocaleString("ko-KR"));
const pct = (n) => `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
const pct1 = (n) => `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;
const colorFor = (n) => (n > 0.02 ? C.up : n < -0.02 ? C.down : C.flat);

function riskOf(d) {
  if (d.chg < -0.2 && d.volChg < -3) return { tier:"경고", bg:C.warnBg, fg:C.warnFg, reason:"가격 하락 + 거래 위축 동반 — 담보가치·환금성 약화 신호" };
  if (d.chg < 0 || d.volChg < -2) return { tier:"주의", bg:C.cautBg, fg:C.cautFg, reason: d.chg < 0 ? "가격지수 하락 전환" : "거래량 위축" };
  return { tier:"안정", bg:C.okBg, fg:C.okFg, reason:"가격·거래 동반 양호" };
}

export default function App() {
  const [state, setState] = useState({ loading: true, error: null, d: null });
  const [tab, setTab] = useState("개요");

  useEffect(() => {
    fetch("/api/reb")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setState({ loading: false, error: d.error, d: null });
        else setState({ loading: false, error: null, d });
      })
      .catch((e) => setState({ loading: false, error: String(e), d: null }));
  }, []);

  const { loading, error, d } = state;
  const tabs = ["개요", "지역 분석", "리스크 모니터", "정책 동향", "업권 주담대", "AI 리포트"];
  const own = tab==="정책 동향" || tab==="업권 주담대"; // 부동산원 자료를 쓰지 않는 탭

  return (
    <div style={{ fontFamily: font, background: C.paper, color: C.ink, minHeight: "100vh", padding: 20 }}>
      <div style={{ maxWidth: 1080, margin: "0 auto" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end", flexWrap:"wrap", gap:12, marginBottom:14 }}>
          <div>
            <h1 style={{ fontSize:25, fontWeight:800, margin:0, letterSpacing:"-0.02em" }}>OK모기지사업본부 부동산 시장·정책 모니터링</h1>
          </div>
          <div style={{ textAlign:"right", fontSize:12, color:C.sub, lineHeight:1.7 }}>
            <div><b style={{ color:C.ink }}>한국부동산원</b> R-ONE 실시간 연동</div>
            <div>{d ? `${d.latestMonth} 공표 기준` : "데이터 불러오는 중…"}</div>
          </div>
        </div>

        <div style={{ display:"flex", gap:4, borderBottom:`1px solid ${C.line}`, marginBottom:16, overflowX:"auto" }}>
          {tabs.map((t) => (
            <button key={t} onClick={() => setTab(t)} style={{
              fontSize:13.5, fontWeight:700, padding:"9px 16px", cursor:"pointer", border:"none", background:"none", whiteSpace:"nowrap",
              color: tab===t ? C.brand : C.faint, borderBottom:`2px solid ${tab===t ? C.brand : "transparent"}` }}>{t}</button>
          ))}
        </div>

        {tab==="정책 동향" && <Policy />}
        {tab==="업권 주담대" && <Mortgage />}
        {!own && loading && <Splash text="부동산원에서 최신 자료를 불러오는 중…" />}
        {!own && error && <ErrorBox msg={error} />}

        {!own && d && (
          <>
            {tab==="개요" && <Overview d={d} />}
            {tab==="지역 분석" && <Regional d={d} />}
            {tab==="리스크 모니터" && <RiskMonitor d={d} />}
            {tab==="AI 리포트" && <Report d={d} />}

            <div style={{ fontSize:11, color:C.faint, marginTop:14, lineHeight:1.6 }}>
              집계기준: 한국부동산원 부동산거래현황(기집계) — 국토부 실거래가 공개시스템과 집계기준 상이.
              상승=빨강 / 하락=파랑. 최신월은 신고지연으로 잠정치.
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Overview({ d }) {
  const upCount = d.regions.filter((r) => r.chg > 0).length;
  const downCount = d.regions.filter((r) => r.chg < 0).length;
  const top = [...d.regions].filter(r=>r.chg!=null).sort((a, b) => b.chg - a.chg)[0];

  return (
    <>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))", gap:12, marginBottom:14 }}>
        <Kpi label="전국 아파트 실거래가격지수" value={d.nationalIndex?.toFixed(1) ?? "—"} sub="2026.06 = 100" note="최신 공표"/>
        <Kpi label="아파트 매매거래 (전국·월)" value={won(d.nationalVol)} sub="단위: 호" note="최신 공표"/>
        <Kpi label="상승 / 하락 지역" value={`${upCount} / ${downCount}`} sub="17개 시·도 중" chip={upCount>downCount?"상승우세":downCount>upCount?"하락우세":"혼조"} chipColor={C.flat} note="지수 전월비"/>
        <Kpi label="최고 상승 지역" value={top?.name ?? "—"} sub={top?pct(top.chg):""} chip="상승률 1위" chipColor={C.up} note="지수 전월비"/>
      </div>

      <Card>
        <CardHead title="가격지수 vs 거래량" right={<span style={{ fontSize:11, color:C.faint }}>디커플링 = 시장 전환 신호</span>}/>
        <div style={{ height:250, marginTop:6 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={d.series} margin={{ top:10, right:8, left:-8, bottom:0 }}>
              <CartesianGrid stroke={C.line} vertical={false}/>
              <XAxis dataKey="ym" tick={{ fontSize:10.5, fill:C.faint }} axisLine={false} tickLine={false}/>
              <YAxis yAxisId="L" tick={{ fontSize:10.5, fill:C.faint }} axisLine={false} tickLine={false} domain={["auto","auto"]}/>
              <YAxis yAxisId="R" orientation="right" tick={{ fontSize:10.5, fill:C.faint }} axisLine={false} tickLine={false}/>
              <Tooltip contentStyle={{ fontFamily:font, fontSize:12, borderRadius:8, border:`1px solid ${C.line}` }}/>
              <Legend wrapperStyle={{ fontSize:11.5, fontFamily:font }}/>
              <Bar yAxisId="R" dataKey="vol" name="거래호수" fill="#D7DEE8" radius={[3,3,0,0]} barSize={16}/>
              <Line yAxisId="L" type="monotone" dataKey="index" name="가격지수" stroke={C.brand} strokeWidth={2.4} dot={false}/>
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div style={{ fontSize:11, color:C.faint, marginTop:4 }}>최근월 거래량은 신고지연으로 <b style={{ color:C.sub }}>잠정치</b>.</div>
      </Card>
    </>
  );
}

function Regional({ d }) {
  const [sido, setSido] = useState("서울");
  const [metric, setMetric] = useState("vol");
  const valid = d.regions.filter((r) => (metric==="vol" ? r.vol!=null : r.chg!=null));
  const sorted = useMemo(() => [...valid].sort((a,b)=> metric==="vol" ? b.vol-a.vol : b.chg-a.chg), [metric, d]);
  const maxVol = Math.max(...valid.map((r)=>r.vol||0), 1);
  const maxAbs = Math.max(...valid.map((r)=>Math.abs(r.chg)||0), 0.1);
  const gu = (d.sigungu?.[sido] || []).filter((g) => (metric==="vol" ? g.vol : g.chg) != null);

  return (
    <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,340px),1fr))", gap:14 }}>
      <Card>
        <CardHead title="시·도별 현황 (월)" right={
          <div style={{ display:"flex", gap:6 }}>
            <Mini label="거래호수" active={metric==="vol"} onClick={()=>setMetric("vol")}/>
            <Mini label="지수변동률" active={metric==="chg"} onClick={()=>setMetric("chg")}/>
          </div>}/>
        <div style={{ marginTop:8, maxHeight:330, overflowY:"auto", paddingRight:4 }}>
          {sorted.map((r) => {
            const isVol = metric==="vol";
            const w = isVol ? (r.vol/maxVol)*100 : (Math.abs(r.chg)/maxAbs)*100;
            const col = isVol ? C.brand : colorFor(r.chg);
            const has = !!d.sigungu?.[r.name]?.length;
            return (
              <div key={r.name} onClick={()=>has&&setSido(r.name)} style={{ display:"grid", gridTemplateColumns:"58px 1fr 64px", alignItems:"center", gap:8, padding:"5px 0", cursor:has?"pointer":"default" }}>
                <span style={{ fontSize:12.5, fontWeight:sido===r.name?800:600, color:sido===r.name?C.brand:C.ink }}>{r.name}{has&&<span style={{ fontSize:9, color:C.faint }}> ▸</span>}</span>
                <div style={{ background:"#EEF1F5", borderRadius:5, height:16, overflow:"hidden" }}>
                  <div style={{ width:`${w}%`, height:"100%", background:col, borderRadius:5, transition:"width .3s" }}/>
                </div>
                <span style={{ fontSize:12, textAlign:"right", fontVariantNumeric:"tabular-nums", color:isVol?C.sub:col, fontWeight:600 }}>{isVol?won(r.vol):pct(r.chg)}</span>
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHead title={`${sido} 시·군·구 (월)`} right={<span style={{ fontSize:11, color:C.faint }}>{d.latestMonth} · {gu.length}곳</span>}/>
        {gu.length ? (
          <div style={{ marginTop:8 }}>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 54px 66px 62px", gap:8, fontSize:10.5, color:C.faint, fontWeight:600, padding:"0 14px 6px 0", borderBottom:`1px solid ${C.line}` }}>
              <span>지역</span><span style={{textAlign:"right"}}>지수</span><span style={{textAlign:"right"}}>전월비</span><span style={{textAlign:"right"}}>거래호수</span>
            </div>
            <div style={{ maxHeight:290, overflowY:"auto", paddingRight:4 }}>
              {gu.sort((a,b)=> metric==="vol" ? b.vol-a.vol : b.chg-a.chg).map((g) => (
                <div key={g.name} style={{ display:"grid", gridTemplateColumns:"1fr 54px 66px 62px", gap:8, fontSize:12.5, padding:"7px 0", borderBottom:"1px solid #F2F4F7", fontVariantNumeric:"tabular-nums" }}>
                  <span style={{fontWeight:600}}>{g.name}</span>
                  <span style={{textAlign:"right"}}>{g.idx==null ? "—" : g.idx.toFixed(1)}</span>
                  <span style={{textAlign:"right", color:g.chg==null ? C.faint : colorFor(g.chg), fontWeight:600}}>{g.chg==null ? "—" : pct(g.chg)}</span>
                  <span style={{textAlign:"right", color:C.sub}}>{won(g.vol)}</span>
                </div>
              ))}
            </div>
            <div style={{ fontSize:11, color:C.faint, marginTop:8, lineHeight:1.6 }}>지수는 매매가격지수(2026.06 = 100)로, 왼쪽 시·도의 실거래 기반 지수와 산정 방식이 다릅니다. —는 지수를 공표하지 않는 곳입니다.</div>
          </div>
        ) : (
          <div style={{ marginTop:30, textAlign:"center", fontSize:12.5, color:C.faint }}>
            {sido}의 시·군·구 자료가 없어요.<br/><span style={{ fontSize:11 }}>좌측에서 ▸ 표시된 시·도를 선택하세요.</span>
          </div>
        )}
      </Card>
    </div>
  );
}

function RiskMonitor({ d }) {
  const scored = d.regions.filter(r=>r.chg!=null && r.volChg!=null).map((r) => ({ ...r, risk: riskOf(r) }));
  const order = { 경고:0, 주의:1, 안정:2 };
  scored.sort((a,b)=>order[a.risk.tier]-order[b.risk.tier]);
  const counts = scored.reduce((m,d)=>{ m[d.risk.tier]=(m[d.risk.tier]||0)+1; return m; }, {});

  return (
    <>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:14 }}>
        <RiskCount tier="경고" n={counts["경고"]||0} bg={C.warnBg} fg={C.warnFg} desc="가격↓ + 거래 위축"/>
        <RiskCount tier="주의" n={counts["주의"]||0} bg={C.cautBg} fg={C.cautFg} desc="가격 또는 거래 약화"/>
        <RiskCount tier="안정" n={counts["안정"]||0} bg={C.okBg} fg={C.okFg} desc="동반 양호"/>
      </div>
      <Card>
        <CardHead title="지역별 시장 신호" right={<span style={{ fontSize:11, color:C.faint }}>담보가치·환금성 모니터링 관점</span>}/>
        <div style={{ marginTop:8 }}>
          {scored.map((r) => (
            <div key={r.name} style={{ display:"grid", gridTemplateColumns:"56px 64px 1fr 92px", alignItems:"center", gap:10, padding:"9px 0", borderBottom:"1px solid #F2F4F7" }}>
              <span style={{ fontSize:13, fontWeight:700 }}>{r.name}</span>
              <span style={{ fontSize:11, fontWeight:700, textAlign:"center", padding:"3px 0", borderRadius:6, background:r.risk.bg, color:r.risk.fg }}>{r.risk.tier}</span>
              <span style={{ fontSize:12, color:C.sub }}>{r.risk.reason}</span>
              <span style={{ fontSize:11.5, textAlign:"right", fontVariantNumeric:"tabular-nums" }}>
                <span style={{ color:colorFor(r.chg) }}>{pct(r.chg)}</span>
                <span style={{ color:C.faint }}> / 거래 </span>
                <span style={{ color:r.volChg<0?C.down:C.up }}>{pct1(r.volChg)}</span>
              </span>
            </div>
          ))}
        </div>
        <div style={{ fontSize:11, color:C.faint, marginTop:10, lineHeight:1.6 }}>
          판정(결정적): 지수 전월비 &lt; −0.2% <b>그리고</b> 거래 전월비 &lt; −3% → 경고. 시장 모니터링 신호이며 개별 여신 판단을 대체하지 않습니다.
        </div>
      </Card>
    </>
  );
}

// 만든 리포트를 기억해, 다른 탭에 다녀와도 다시 기다리지 않게 합니다. (새로고침하면 비워짐)
let savedReport = null;

function Report({ d }) {
  const [state, setState] = useState({ loading: false, sections: savedReport, error: null });

  const generate = () => {
    setState({ loading: true, sections: null, error: null });
    fetch("/api/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...d, sigungu: undefined }), // 시·군·구는 리포트에 쓰지 않음
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.error) setState({ loading: false, sections: null, error: res.error });
        else { savedReport = res.sections; setState({ loading: false, sections: res.sections, error: null }); }
      })
      .catch((e) => setState({ loading: false, sections: null, error: String(e) }));
  };

  const { loading, sections, error } = state;

  return (
    <>
      <Card>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10 }}>
          <div>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <span style={{ fontSize:11, fontWeight:800, letterSpacing:"0.08em", color:C.brand, background:"#E8EEF6", padding:"3px 8px", borderRadius:6 }}>AI 시장 리포트</span>
              <span style={{ fontSize:15, fontWeight:700 }}>{d.latestMonth} 부동산 시장 보고서</span>
            </div>
            <div style={{ fontSize:11.5, color:C.faint, marginTop:6 }}>
              수치는 코드가 계산한 확정값을 인용 · AI는 서술만 담당 (숫자 생성 안 함)
            </div>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            {sections && <button onClick={() => window.print()} style={btnGhost}>인쇄 / PDF</button>}
            <button onClick={generate} disabled={loading} style={btnPrimary(loading)}>
              {loading ? "생성 중…" : sections ? "다시 생성" : "리포트 생성"}
            </button>
          </div>
        </div>
      </Card>

      {loading && <div style={{ marginTop:14 }}><Splash text="AI가 최신 지표로 보고서를 작성하는 중…" /></div>}

      {error && (
        <div style={{ marginTop:14, background:C.warnBg, border:"1px solid #F0C9CE", borderRadius:14, padding:"18px 20px", color:C.warnFg, fontSize:13 }}>
          리포트를 생성하지 못했어요. Vercel 환경변수 <b>GEMINI_API_KEY</b>가 설정됐는지 확인해 주세요.<br/>
          <span style={{ fontSize:11, opacity:0.8 }}>상세: {error}</span>
        </div>
      )}

      {sections && (
        <div style={{ marginTop:14 }}>
          <Card>
            <div style={{ borderBottom:`2px solid ${C.brand}`, paddingBottom:12, marginBottom:16 }}>
              <div style={{ fontSize:12, color:C.brand, fontWeight:700, letterSpacing:"0.06em" }}>APARTMENT MARKET REPORT</div>
              <h2 style={{ fontSize:20, fontWeight:800, margin:"4px 0 0" }}>{d.latestMonth} 아파트 시장 분석 보고서</h2>
              <div style={{ fontSize:11.5, color:C.faint, marginTop:4 }}>출처: 한국부동산원 R-ONE · 작성 보조: Gemini</div>
            </div>
            {sections.map((s, i) => (
              <div key={i} style={{ marginBottom:18 }}>
                <h3 style={{ fontSize:14.5, fontWeight:700, margin:"0 0 7px", color:C.brand }}>{i + 1}. {s.heading}</h3>
                <p style={{ fontSize:13.5, lineHeight:1.8, margin:0, color:C.ink, whiteSpace:"pre-wrap" }}>{s.body}</p>
              </div>
            ))}
            <div style={{ fontSize:11, color:C.faint, marginTop:8, borderTop:`1px solid ${C.line}`, paddingTop:10, lineHeight:1.6 }}>
              본 보고서의 수치는 부동산원 공표 확정값이며, 서술은 AI 보조로 작성됨. 시장 모니터링 목적이며 개별 여신 판단을 대체하지 않습니다.
            </div>
          </Card>
        </div>
      )}

      {!sections && !loading && !error && (
        <div style={{ marginTop:14, textAlign:"center", fontSize:13, color:C.faint, padding:"30px 0" }}>
          위 <b>리포트 생성</b> 버튼을 누르면 {d.latestMonth} 지표로 4개 섹션 보고서를 만들어요.<br/>
          <span style={{ fontSize:11.5 }}>시장 요약 · 지역별 동향 · 리스크 진단 · 종합 의견</span>
        </div>
      )}
    </>
  );
}

// ── 정책 동향 ── public/policy.json (GitHub Actions가 매일 아침 갱신)
const SOURCE_NAME = { fsc:"금융위원회", fss:"금융감독원", molit:"국토교통부" };
const kst = (iso) => new Date(iso).toLocaleString("ko-KR", { timeZone:"Asia/Seoul", month:"long", day:"numeric", hour:"numeric", minute:"2-digit" });

function Policy() {
  const [state, setState] = useState({ data: null, error: null });
  const [source, setSource] = useState("전체");
  const [level, setLevel] = useState("전체");
  const [limit, setLimit] = useState(30);

  useEffect(() => {
    fetch("/policy.json", { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((data) => setState({ data, error: null }))
      .catch((e) => setState({ data: null, error: String(e) }));
  }, []);

  const { data, error } = state;
  if (error) return (
    <div style={{ background:C.warnBg, border:"1px solid #F0C9CE", borderRadius:14, padding:"18px 20px", color:C.warnFg, fontSize:13 }}>
      정책 자료를 불러오지 못했어요. GitHub의 Actions 탭에서 '정책 동향 수집'이 실행됐는지 확인해 주세요.<br/>
      <span style={{ fontSize:11 }}>상세: {error}</span>
    </div>
  );
  if (!data) return <Splash text="정책 자료를 불러오는 중…" />;

  const has = (it, s) => it.source === s || (it.also || []).some((a) => a.source === s);
  const list = data.items.filter((it) => (source === "전체" || has(it, source)) && (level === "전체" || it.level === level));
  const shown = list.slice(0, limit);
  const days = [...new Set(shown.map((it) => it.date))];
  const stale = Date.now() - Date.parse(data.updatedAt) > 3 * 86400000;
  const failed = data.sources.filter((s) => !s.ok);

  return (
    <>
      {(stale || failed.length > 0) && (
        <div style={{ background:C.cautBg, color:C.cautFg, borderRadius:10, padding:"10px 14px", fontSize:12.5, marginBottom:12, lineHeight:1.6 }}>
          {stale && <div>마지막 수집 후 3일이 지났습니다. 최신 발표가 빠져 있을 수 있습니다.</div>}
          {failed.map((s) => <div key={s.id}>{s.name} 자료를 수집하지 못했습니다.{s.lastOk ? ` 마지막 성공: ${kst(s.lastOk)}` : ""}</div>)}
        </div>
      )}
      <Card>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10 }}>
          <div>
            <h3 style={{ fontSize:14, fontWeight:700, margin:0 }}>부동산·대출 정책 발표</h3>
            <div style={{ fontSize:11.5, color:C.sub, marginTop:4 }}>{kst(data.updatedAt)} 수집 · {list.length}건</div>
          </div>
          <div style={{ display:"flex", gap:14, flexWrap:"wrap" }}>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              {["전체", "fsc", "fss", "molit"].map((s) => <Mini key={s} label={SOURCE_NAME[s] || s} active={source===s} onClick={() => { setSource(s); setLimit(30); }}/>)}
            </div>
            <div style={{ display:"flex", gap:6 }}>
              {["전체", "상", "중"].map((l) => <Mini key={l} label={l==="전체" ? "관련도 전체" : `관련도 ${l}`} active={level===l} onClick={() => { setLevel(l); setLimit(30); }}/>)}
            </div>
          </div>
        </div>

        {days.map((day) => (
          <div key={day} style={{ marginTop:20 }}>
            <div style={{ fontSize:12.5, fontWeight:700, color:C.sub, paddingBottom:6, borderBottom:`1px solid ${C.line}`, fontVariantNumeric:"tabular-nums" }}>{day}</div>
            {shown.filter((it) => it.date === day).map((it) => <PolicyItem key={it.key} it={it}/>)}
          </div>
        ))}
        {!list.length && <div style={{ textAlign:"center", color:C.sub, fontSize:13, padding:"36px 0" }}>조건에 맞는 발표가 없습니다.</div>}
        {list.length > limit && <div style={{ textAlign:"center", marginTop:16 }}><button onClick={() => setLimit(limit + 30)} style={btnGhost}>이전 발표 더 보기</button></div>}
      </Card>
      <div style={{ fontSize:11.5, color:C.sub, marginTop:14, lineHeight:1.6 }}>
        관련도는 제목과 본문의 키워드로 정한 값입니다(상: 주담대·DSR·가계대출·저축은행·규제지역 등). 본문이 첨부파일에만 있는 자료는 제목과 부제목으로 분류합니다.
        '예고'는 아직 확정되지 않은 개정안입니다. 요약은 AI가 도울 수 있으므로 인용하기 전에 원문을 확인하세요.
      </div>
    </>
  );
}

function PolicyItem({ it }) {
  const high = it.level === "상";
  const stage = it.ai?.stage || it.stage;
  return (
    <div style={{ padding:"12px 0", borderBottom:"1px solid #F2F4F7" }}>
      <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap", fontSize:11.5, color:C.sub, marginBottom:5 }}>
        <span style={{ fontWeight:700, padding:"2px 7px", borderRadius:6, background:high?C.warnBg:"#EEF1F5", color:high?C.warnFg:C.sub }}>관련도 {it.level}</span>
        <span style={{ fontWeight:700, color:stage==="예고"?C.cautFg:C.brand }}>{stage}</span>
        <span>{SOURCE_NAME[it.source]}{it.dept ? ` · ${it.dept}` : ""}</span>
      </div>
      <a href={it.url} target="_blank" rel="noreferrer" style={{ fontSize:14, fontWeight:700, color:C.ink, lineHeight:1.5, wordBreak:"keep-all", overflowWrap:"anywhere" }}>{it.title}</a>
      {(it.ai?.summary || it.lead) && <p style={{ fontSize:13, lineHeight:1.7, color:C.sub, margin:"5px 0 0", wordBreak:"keep-all", overflowWrap:"anywhere" }}>{it.ai?.summary || it.lead}</p>}
      {it.ai?.change && <p style={{ fontSize:13, lineHeight:1.7, margin:"3px 0 0", wordBreak:"keep-all" }}><b>달라진 점</b> {it.ai.change}</p>}
      {it.ai?.effective && <p style={{ fontSize:13, lineHeight:1.7, margin:"3px 0 0" }}><b>시행 시기</b> {it.ai.effective}</p>}
      {(it.also || []).map((a) => <a key={a.key} href={a.url} target="_blank" rel="noreferrer" style={{ display:"inline-block", marginTop:5, fontSize:12, color:C.brand }}>{SOURCE_NAME[a.source]} 원문</a>)}
    </div>
  );
}

// ── 업권 주담대 ── 한국은행 ECOS(/api/mortgage)
const useJson = (url) => {
  const [state, setState] = useState({ data: null, error: null });
  useEffect(() => {
    fetch(url)
      .then((r) => r.json())
      .then((j) => setState(j.error ? { data: null, error: j.error } : { data: j, error: null }))
      .catch((e) => setState({ data: null, error: String(e) }));
  }, [url]);
  return state;
};
const ymText = (ym) => `${ym.slice(0, 4)}년 ${+ym.slice(4)}월`;
const ymTick = (ym) => `'${ym.slice(2, 4)}.${ym.slice(4)}`;
const joText = (v) => (v == null ? "—" : `${v.toLocaleString("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}조원`);
const diffText = (v) => (v == null ? "—" : `${v > 0 ? "+" : ""}${joText(v)}`);
const pctText = (v) => (v == null ? "—" : pct(v));

const NONBANK = "비은행(저축은행·신협·상호금융·새마을금고 등)";

function Mortgage() {
  const m = useJson("/api/mortgage");
  const n = m.data?.nonbank, b = m.data?.bank;
  const regions = m.data ? m.data.region.regions.filter((r) => r.value != null).sort((x, y) => y.value - x.value) : [];
  const max = Math.max(...regions.map((r) => r.value), 1);

  return (
    <>
      {m.error && <Notice text="비은행 주담대 자료를 불러오지 못했어요. Vercel 환경변수 ECOS_KEY(한국은행)가 설정됐는지 확인해 주세요." detail={m.error}/>}
      {!m.data && !m.error && <Splash text="한국은행에서 주택관련대출을 불러오는 중…"/>}
      {m.data && (
        <>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:12, marginBottom:14 }}>
            <Kpi label={`${NONBANK} 주택관련대출 잔액`} value={joText(n.value)} sub={`전월보다 ${diffText(n.monthDiff)}`} note={ymText(n.latest)}/>
            <Kpi label={`${NONBANK} 1년 증가율`} value={pctText(n.yearPct)} sub={`1년간 ${diffText(n.yearDiff)}`} note={ymText(n.latest)}/>
            <Kpi label="은행 1년 증가율 (비교)" value={pctText(b.yearPct)} sub={`잔액 ${joText(b.value)}`} note={ymText(b.latest)}/>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,400px),1fr))", gap:14, marginBottom:14 }}>
            <Card>
              <CardHead title={`${NONBANK} 주택관련대출 추이`} right={<Unit text="조원, 월말"/>}/>
              <Trend data={n.series} name="비은행 잔액"/>
              <Numbers rows={n.series.map((x) => [ymText(x.ym), joText(x.value)])} head={["시점", "잔액"]}/>
            </Card>
            <Card>
              <CardHead title={`지역별 ${NONBANK} 주택관련대출`} right={<Unit text={`${ymText(m.data.region.latest)} · 1년 증가율`}/>}/>
              <div style={{ marginTop:8, maxHeight:290, overflowY:"auto", paddingRight:4 }}>
                {regions.map((r) => (
                  <div key={r.name} style={{ display:"grid", gridTemplateColumns:"40px 1fr 66px 64px", alignItems:"center", gap:8, padding:"4px 0", fontSize:12.5, fontVariantNumeric:"tabular-nums" }}>
                    <span style={{ fontWeight:600 }}>{r.name}</span>
                    <div style={{ background:"#EEF1F5", borderRadius:4, height:14, overflow:"hidden" }}><div style={{ width:`${(r.value / max) * 100}%`, height:"100%", background:C.brand, borderRadius:4 }}/></div>
                    <span style={{ textAlign:"right" }}>{joText(r.value)}</span>
                    <span style={{ textAlign:"right", color:C.sub }}>{pctText(r.yearPct)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      <div style={{ fontSize:11.5, color:C.sub, marginTop:14, lineHeight:1.7 }}>
        가계가 받은 주택관련대출만 집계한 값으로, 기업대출은 들어 있지 않습니다. 한국은행 분류라 전세자금대출 등이 포함될 수 있습니다.
        비은행은 예금을 받는 기관의 합계이며 캐피탈은 빠져 있습니다. 저축은행 주담대만 따로 나눈 공개 통계는 찾지 못해 넣지 않았습니다.<br/>
        출처: 한국은행 경제통계시스템(ECOS)
      </div>
    </>
  );
}

const Unit = ({ text }) => <span style={{ fontSize:11.5, color:C.sub }}>{text}</span>;
function Notice({ text, detail }) {
  return (
    <div style={{ background:C.cautBg, borderRadius:14, padding:"16px 18px", color:C.cautFg, fontSize:13, lineHeight:1.6, marginBottom:14 }}>
      {text}<br/><span style={{ fontSize:11.5 }}>상세: {detail}</span>
    </div>
  );
}
function Trend({ data, name }) {
  return (
    <div style={{ height:230, marginTop:10 }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top:10, right:8, left:-14, bottom:0 }}>
          <CartesianGrid stroke={C.line} vertical={false}/>
          <XAxis dataKey="ym" tickFormatter={ymTick} minTickGap={24} tick={{ fontSize:11, fill:C.sub }} axisLine={false} tickLine={false}/>
          <YAxis tick={{ fontSize:11, fill:C.sub }} axisLine={false} tickLine={false} domain={["auto", "auto"]}/>
          <Tooltip labelFormatter={ymText} formatter={(v) => [joText(v), name]} contentStyle={{ fontFamily:font, fontSize:12, borderRadius:8, border:`1px solid ${C.line}` }}/>
          <Line type="linear" dataKey="value" stroke={C.brand} strokeWidth={2} dot={false} activeDot={{ r:4 }}/>
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
function Numbers({ head, rows }) {
  return (
    <details style={{ marginTop:8, fontSize:12.5 }}>
      <summary style={{ cursor:"pointer", color:C.sub }}>표로 보기</summary>
      <table style={{ width:"100%", borderCollapse:"collapse", marginTop:6, fontVariantNumeric:"tabular-nums" }}>
        <thead><tr>{head.map((h, i) => <th key={h} style={{ textAlign:i ? "right" : "left", padding:"5px 0", color:C.sub, fontWeight:600, borderBottom:`1px solid ${C.line}` }}>{h}</th>)}</tr></thead>
        <tbody>{[...rows].reverse().map((r) => <tr key={r[0]}>{r.map((v, i) => <td key={i} style={{ textAlign:i ? "right" : "left", padding:"5px 0", borderBottom:"1px solid #F2F4F7" }}>{v}</td>)}</tr>)}</tbody>
      </table>
    </details>
  );
}

const btnPrimary = (loading) => ({  fontSize:12.5, fontWeight:700, padding:"8px 16px", borderRadius:9, cursor: loading ? "default" : "pointer",
  border:"none", background: loading ? "#9AA9BE" : "#1F3A5F", color:"#fff",
});
const btnGhost = {
  fontSize:12.5, fontWeight:600, padding:"8px 14px", borderRadius:9, cursor:"pointer",
  border:"1px solid #E6E8EE", background:"#fff", color:"#5B6472",
};

function Splash({ text }) {
  return (
    <div style={{ background:"#fff", border:`1px solid ${C.line}`, borderRadius:14, padding:"50px 20px", textAlign:"center", color:C.sub, fontSize:13.5 }}>
      <div style={{ width:26, height:26, border:`3px solid ${C.line}`, borderTopColor:C.brand, borderRadius:"50%", margin:"0 auto 14px", animation:"spin 0.8s linear infinite" }}/>
      {text}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
function ErrorBox({ msg }) {
  return (
    <div style={{ background:C.warnBg, border:`1px solid #F0C9CE`, borderRadius:14, padding:"18px 20px", color:C.warnFg, fontSize:13 }}>
      데이터를 불러오지 못했어요. Vercel 환경변수 <b>REB_KEY</b>가 설정됐는지 확인해 주세요.<br/>
      <span style={{ fontSize:11, opacity:0.8 }}>상세: {msg}</span>
    </div>
  );
}
function Card({ children, accent }) { return <div style={{ background:"#fff", border:`1px solid ${accent?"#D9E2EF":"#EAEDF2"}`, borderRadius:14, padding:16, boxShadow:"0 1px 2px rgba(20,24,34,0.03)" }}>{children}</div>; }
function CardHead({ title, right }) { return <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}><h3 style={{ fontSize:14, fontWeight:700, margin:0 }}>{title}</h3>{right}</div>; }
function Kpi({ label, value, sub, chip, chipColor, note }) {
  return (
    <div style={{ background:"#fff", border:"1px solid #EAEDF2", borderRadius:14, padding:"14px 15px" }}>
      <div style={{ fontSize:11.5, color:"#5B6472", marginBottom:8, fontWeight:600 }}>{label}</div>
      <div style={{ display:"flex", alignItems:"baseline", gap:8 }}>
        <span style={{ fontSize:24, fontWeight:800, letterSpacing:"-0.02em", fontVariantNumeric:"tabular-nums" }}>{value}</span>
        {chip && <span style={{ fontSize:11, color:chipColor, fontWeight:700 }}>{chip}</span>}
      </div>
      <div style={{ display:"flex", justifyContent:"space-between", marginTop:6 }}>
        <span style={{ fontSize:10.5, color:"#9AA3B2" }}>{sub}</span>
        <span style={{ fontSize:10.5, color:"#9AA3B2" }}>{note}</span>
      </div>
    </div>
  );
}
function RiskCount({ tier, n, bg, fg, desc }) {
  return (
    <div style={{ background:bg, borderRadius:14, padding:"14px 16px" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline" }}>
        <span style={{ fontSize:13, fontWeight:800, color:fg }}>{tier}</span>
        <span style={{ fontSize:26, fontWeight:800, color:fg, fontVariantNumeric:"tabular-nums" }}>{n}</span>
      </div>
      <div style={{ fontSize:11, color:fg, opacity:0.8, marginTop:2 }}>{desc}</div>
    </div>
  );
}
function Mini({ label, active, onClick }) {
  return <button onClick={onClick} style={{ fontSize:11.5, fontWeight:600, padding:"4px 9px", borderRadius:7, cursor:"pointer", border:`1px solid ${active?"#1F3A5F":"#E6E8EE"}`, background:active?"#EEF3F9":"#fff", color:active?"#1F3A5F":"#9AA3B2" }}>{label}</button>;
}
