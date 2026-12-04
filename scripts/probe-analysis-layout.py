#!/usr/bin/env python3
"""Read-only official 2026 Valencia Analysis integration test.

Use verified Results session metadata; never guess PDF URLs. Parse on demand,
expose only aggregate validation, and do not persist document bytes or laps.
"""
from io import BytesIO
from pypdf import PdfReader
import importlib.util
import json
from pathlib import Path
import urllib.parse
import urllib.request

ROOT = "https://api.motogp.pulselive.com/motogp/v1"
PACKAGE = Path(__file__).resolve().parents[1] / "custom_components/motogp_sensor"

def load(name):
    spec = importlib.util.spec_from_file_location(name, PACKAGE / (name+".py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

pdf_parser = load("analysis_sector_pdf")
theory = load("theoretical_lap")
source = load("historical_timing_source")

def request(url, accept, limit=1500000):
    req=urllib.request.Request(url,headers={
        "Accept": accept, "User-Agent": "HA-MGP-API-Diagnostics/1.0"
    })
    with urllib.request.urlopen(req,timeout=22) as response:
        if response.status!=200 or response.geturl()!=url:
            raise RuntimeError("Unexpected status or redirect")
        data=response.read(limit+1)
    if len(data)>limit:
        raise RuntimeError("Oversized response")
    return data

def api(path, params=None):
    url=ROOT+path+("?"+urllib.parse.urlencode(params) if params else "")
    return json.loads(request(url,"application/json"))

season=next(x for x in api("/results/seasons") if str(x.get("year"))=="2026")
categories=api("/results/categories",{"seasonUuid":season["id"]})
events=api("/results/events",{"seasonUuid":season["id"]})
event=next(x for x in events if "VALENCIA" in str(x.get("name","")).upper() and not x.get("test"))

EXPECTED = {
    ("MotoGP","q2"): "1:27.844",
    ("MotoGP","sprint"): "1:28.888",
    ("MotoGP","race"): "1:29.458",
    ("Moto2","q2"): "1:31.389",
    ("Moto2","race"): "1:32.123",
    ("Moto3","q2"): "1:35.938",
    ("Moto3","race"): "1:37.219",
}
passed=[]
for name in ("MotoGP","Moto2","Moto3"):
    category=next(c for c in categories if name.lower() in str(c["name"]).lower())
    sessions=api("/results/sessions",{"eventUuid":event["id"],"categoryUuid":category["id"]})
    for kind in ("q2","sprint","race"):
        if (name,kind) not in EXPECTED:
            continue
        selected=[
            x for x in sessions if x.get("status","").upper() in
            ("OFFICIAL","FINISHED","FINAL","COMPLETED")
            and ((kind=="q2" and (x.get("type")=="Q" and str(x.get("number"))=="2" or x.get("type")=="Q2"))
                or (kind=="sprint" and x.get("type")=="SPR")
                or (kind=="race" and x.get("type")=="RAC"))
        ]
        if len(selected)!=1:
            raise RuntimeError(f"Unclear official {name} {kind} identity")
        session=selected[0]
        url=source.analysis_pdf_from_session(session)
        if not url:
            raise RuntimeError(f"No official Analysis link for {name} {kind}")
        content=request(url,"application/pdf")
        rows=pdf_parser.parse_analysis_pdf(content,session_id=session["id"],category=category["id"])
        result=theory.theoretical_session_lap(rows,session_id=session["id"],category=category["id"])
        if not result.get("available") or result.get("valid_laps",0)<5:
            raise RuntimeError(f"No validated sectors for {name} {kind}")
        if result["fastest_actual_time"]!=EXPECTED[(name,kind)]:
            raise RuntimeError(f"Fastest actual mismatch in {name} {kind}")
        if not 0<=result["gap_to_actual_ms"]<=5000:
            raise RuntimeError(f"Unplausible ideal gain in {name} {kind}")
        print(f"PASS {name} {kind}: valid_laps={len(rows)}, "
              f"riders={len(set(x['rider'] for x in rows))}, "
              f"actual={result['fastest_actual_time']}, ideal={result['theoretical_time']}, "
              f"gain_ms={result['gap_to_actual_ms']}",flush=True)
        passed.append((name,kind))
if set(passed)!=set(EXPECTED):
    raise RuntimeError("Incomplete official validation matrix")
print("VALENCIA THEORETICAL 7/7 verified",flush=True)

print("=== MISANO 2026 Q2 TARGETED DIAGNOSTIC ===",flush=True)
misano=next((x for x in events if "SAN MARINO" in
             " ".join(str(x.get(k) or "") for k in ("name","sponsored_name","short_name")).upper()
             and not x.get("test")),None)
if misano is None:
    print("MISANO Q2 event not found",flush=True)
else:
    cat=next(x for x in categories if "motogp" in str(x.get("name","")).lower())
    sess=api("/results/sessions",{"eventUuid":misano["id"],"categoryUuid":cat["id"]})
    print("MISANO SESSIONS",[(x.get("type"),x.get("number"),x.get("shortname"),x.get("status"),bool(source.analysis_pdf_from_session(x))) for x in sess if x.get("type") in ("Q","Q2","QUALIFYING")],flush=True)
    q2=next((x for x in sess if x.get("status","").upper() in
             ("OFFICIAL","FINISHED","FINAL","COMPLETED")
             and ((x.get("type")=="Q" and str(x.get("number"))=="2") or x.get("type")=="Q2")),None)
    if q2:
        link=source.analysis_pdf_from_session(q2)
        if link:
            raw=request(link,"application/pdf")
            laps=pdf_parser.parse_analysis_pdf(raw,session_id=q2["id"],category=cat["id"])
            computed=theory.theoretical_session_lap(laps,session_id=q2["id"],category=cat["id"])
            classification=api("/results/session/"+q2["id"]+"/classification")
            p1=next((v for v in classification.get("classification",[]) if str(v.get("position"))=="1"),{})
            print("MISANO Q2 summary",{
              "pages":len(PdfReader(BytesIO(raw)).pages) if False else "-",
              "valid":len(laps),"riders":len(set(x["rider"] for x in laps)),
              "actual":computed.get("fastest_actual_time"),
              "ideal":computed.get("theoretical_time"),
              "pole_time":p1.get("time"),"best_lap":p1.get("best_lap"),
              "p1_keys":list(p1)[:25]
            },flush=True)
            if computed.get("fastest_actual_time")!="1:29.982":
                raise RuntimeError("Misano Q2 PDF parser included cancelled or pit lap")
            print("MISANO Q2 VERIFIED:",computed["fastest_actual_time"],
                  computed["theoretical_time"],"valid",len(laps),flush=True)
            print("MISANO Q2 rider_samples",list(sorted(set(x["rider"] for x in laps)))[:20],flush=True)
            for item in sorted(laps,key=lambda v: float(v["lap_time"].split(":")[0])*60+float(v["lap_time"].split(":")[1]))[:12]:
                print("MISANO Q2 FAST ROW",item["rider"],"lap",item["lap"],
                      item["lap_time"],item["sectors"],flush=True)
            pdf=PdfReader(BytesIO(raw))
            for pno,page in enumerate(pdf.pages):
                for line in (page.extract_text(extraction_mode="layout") or "").splitlines():
                    if ("1'28.554" in line or "1'29.982" in line or
                        "CANCELLED" in line.upper() or "CANCEL" in line.upper()):
                        print("MISANO Q2 PDF LAYOUT",pno,repr(line[:210]),flush=True)
            for pno,page in enumerate(pdf.pages):
                fr=pdf_parser._read_fragments(page)
                for idx,(x,y,val) in enumerate(fr):
                    if "1'28.554" in val:
                        print("MISANO Q2 RAW FRAG",pno,idx,fr[max(idx-3,0):idx+12],flush=True)

        else:
            print("MISANO Q2 no verified Analysis PDF",flush=True)
