from contextlib import closing
import os, sqlite3, csv, io, json
from pathlib import Path
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException, Response, Request
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from .engine import Record, Assessment, calculate, demo, Model, dimensions, seasons, structures
from .report import report, about
from .case_study import (
    CASE_KEY, VILLAGE, HouseholdInput, estimate_household, is_previous_baseline, village_record,
)

app=FastAPI(title="NEER",version="1.0")
public_demo = os.getenv("NEER_PUBLIC_DEMO") == "1"
origins=["http://"+host+":"+port for host in ("localhost","127.0.0.1") for port in ("5173","8000","8011")]
app.add_middleware(CORSMiddleware,allow_origins=origins,allow_methods=["GET","POST","PUT","DELETE"],allow_headers=["Content-Type"])

@app.middleware("http")
async def limits(request:Request,call_next):
    if request.method in ("POST","PUT","DELETE"):
        if not public_demo and request.headers.get("origin") not in [None,*origins]: return Response(status_code=403)
        if int(request.headers.get("content-length","0"))>4000000: return Response(status_code=413)
    return await call_next(request)

db=os.getenv("NEER_DB","neer.db")
focus_village = None if not public_demo and os.getenv("NEER_WORKSPACE_MODE") == "all" else VILLAGE
mongo=None
if public_demo:
    public_record = village_record()
elif os.getenv("MONGO_URI"):
    from pymongo import MongoClient
    mongo=MongoClient(os.environ["MONGO_URI"]).neer.assessments
else:
    with closing(sqlite3.connect(db)) as con, con:
        con.execute("CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, data TEXT NOT NULL)")

def read():
    if public_demo: return {CASE_KEY: public_record.model_dump()}
    if mongo is not None: return {r["_id"]:r["data"] for r in mongo.find()}
    with closing(sqlite3.connect(db)) as con, con:
        return {k:json.loads(v) for k,v in con.execute("SELECT id,data FROM records")}

def write(key,a=None):
    if public_demo: raise HTTPException(403, "The public assessment is read-only")
    if mongo is not None:
        if a: mongo.replace_one({"_id":key},{"data":a.model_dump()},upsert=True)
        else: mongo.delete_one({"_id":key})
    else:
        with closing(sqlite3.connect(db)) as con, con:
            if a: con.execute("INSERT OR REPLACE INTO records VALUES(?,?)",(key,a.model_dump_json()))
            else: con.execute("DELETE FROM records WHERE id=?",(key,))

base="/api/v1"
@app.get(base+"/health")
def health(): return {"status":"ok"}

@app.get(base+"/villages")
def all_records():
    records = read()
    if focus_village:
        records = {key: value for key, value in records.items() if value["village"] == focus_village}
    return dict(records=records, default_id=CASE_KEY if focus_village else "demo-2025",
                focus_village=focus_village, read_only=public_demo, about=about, dimensions=dimensions,
                structures=structures, seasons=seasons)

@app.put(base+"/villages/{key}")
def save(key:str,a:Record):
    if key!=f"{a.village}-{a.year}" or not key.replace("-","").isalnum(): raise HTTPException(422,"Invalid village or year")
    now=datetime.now(timezone.utc).isoformat()
    before=read().get(key)
    if before and before["updated"]!=a.updated: raise HTTPException(409,"Changed elsewhere. Reload before saving.")
    a.created=before["created"] if before else now
    a.updated=now
    write(key,a)
    return a

@app.post(base+"/reset")
def reset():
    a=demo()
    a.updated=read().get("demo-2025",{}).get("updated","")
    return save("demo-2025",a)

def ensure_case_study():
    previous = read().get(CASE_KEY)
    if previous is None or is_previous_baseline(previous):
        record = village_record()
        if previous:
            record.updated = previous["updated"]
        save(CASE_KEY, record)

if not public_demo:
    if "demo-2025" not in read(): reset()
    ensure_case_study()

@app.delete(base+"/villages/{key}")
def remove(key:str):
    if key in {"demo-2025", CASE_KEY}: raise HTTPException(400,"The baseline assessment cannot be deleted")
    write(key)
    return {"deleted":key}

@app.post(base+"/calculate")
def compute(a:Record): return calculate(a)

@app.post(base+"/household")
def household(inputs: HouseholdInput):
    return estimate_household(inputs)

@app.get(base+"/villages/{key}/report")
def export(key:str):
    r=read().get(key)
    if not r: raise HTTPException(404)
    return Response(report(Record(**r)),media_type="application/pdf",headers={"Content-Disposition":"attachment; filename=NEER-report.pdf"})

class Upload(Model):
    content:str
    year:int

@app.post(base+"/rainfall")
def parse(data:Upload):
    rain=[None]*12
    sources=set()
    rows=csv.DictReader(io.StringIO(data.content.lstrip("\ufeff")))
    try:
        for i,r in enumerate(rows,2):
            m=int(r["month"])
            if int(r["year"])!=data.year: raise ValueError("Select matching assessment year")
            if not 1<=m<=12: raise ValueError("Invalid month")
            if rain[m-1] is not None: raise ValueError("Duplicate month")
            value=float(r["rainfall_mm"])
            if not 0<=value<=1e12: raise ValueError("Invalid rainfall")
            rain[m-1]=value
            sources.add(r.get("source") or "")
        if not sources: raise ValueError("Empty file")
    except (ValueError,KeyError,TypeError,csv.Error) as e:
        raise HTTPException(422,f"Row {rows.line_num}: {e}")
    return dict(rain=rain,rainSource=", ".join(sorted(sources)),rainVerified=False)

dist=Path(__file__).resolve().parents[2]/"frontend"/"dist"
if dist.exists(): app.mount("/",StaticFiles(directory=dist,html=True),name="frontend")
