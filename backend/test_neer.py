import pytest, os, tempfile
from pathlib import Path
temp=tempfile.TemporaryDirectory()
os.environ["NEER_DB"]=str(Path(temp.name)/"test.db")
os.environ.pop("MONGO_URI",None)
from fastapi.testclient import TestClient
from app.main import app,read,write,ensure_case_study
from app.engine import demo,calculate,Record
from app.case_study import CASE_KEY, published_village_record, village_record
client=TestClient(app)
def test_totals():
    a=demo()
    d=calculate(a)
    y=d['year']
    assert (y['rain'],d['area'],y['runoff'],y['harvest'],y['demand'],y['deficit'])==(950,25000,16862500,13490000,24090000,10600000)
    assert round(y['coverage'],1)==56
    assert sum(r['harvest'] for r in d['sites'])==y['harvest']
    assert sum(r['runoff'] for r in d['monthly'])==y['runoff']
    assert sum(r['rain'] for r in d['seasonal'])==950
    for s in a.sites:s.coefficient=.8
    assert calculate(a)['year']['harvest']==15200000

def test_calendar():
    a=demo()
    a.year=2024
    assert calculate(a)['monthly'][1]['demand']==29*66000
    a.population=0
    assert calculate(a)['year']['coverage'] is None
    a.rain[6]=None
    assert calculate(a)['year']['harvest'] is None

@pytest.mark.parametrize('capacity',[0,200000,10000000])
def test_storage(capacity):
    a=demo()
    a.capacity=capacity
    a.loss=3
    a.initial=a.reserve=capacity/2
    d=calculate(a)
    level=a.initial
    for r,m in zip(d['storage'],d['monthly']):
        assert level+m['harvest']==pytest.approx(r['loss']+r['overflow']+r['level']+r['supplied'])
        level=r['level']
        assert 0<=level<=capacity

def test_scoring():
    a=demo()
    row=calculate(a)['ranking'][0]
    assert row['score']==pytest.approx(88)
    assert row['net']==61600 and row['lifecycle']==406000
    assert row['payback']==pytest.approx(280000/61600)
    a.options[0].risk="Critical"
    assert calculate(a)['ranking'][0]['name']=='Recharge pits'
    a.budget=None
    assert all(r['score'] is None for r in calculate(a)['ranking'])

@pytest.mark.parametrize('bad',[dict(weights=[0]*4),dict(population=-1),dict(initial=2e6),dict(latitude=91),dict(rain=[-1]*12)])
def test_invalid(bad):
    assert client.post('/api/v1/calculate',json={**demo().model_dump(),**bad}).status_code==422

def test_csv():
    s="year,month,rainfall_mm,source\n2025,1,5,Test\n"
    def post(extra):return client.post('/api/v1/rainfall',json=dict(year=2025,content=s+extra))
    assert post('').json()['rain'][1] is None
    for m in ["1,1","13,1","2,-3"]:assert post("2025,"+m+",Test").status_code==422

def test_api():
    path='/api/v1/villages/local-2025'
    r=client.put(path,json={**demo().model_dump(),"village":"local"})
    assert r.status_code==200
    assert client.post('/api/v1/reset').status_code==200
    assert read()['local-2025']['population']==1200
    assert client.get(path+'/report').content.startswith(b'%PDF')
    assert client.delete(path).status_code==200
    assert 'local-2025' not in read()

def test_selected_village():
    data = client.get("/api/v1/villages").json()
    assert data["default_id"] == "hesaraghatta-2023"
    assert set(data["records"]) == {"hesaraghatta-2023"}
    record = Record(**data["records"][data["default_id"]])
    assert (record.population, record.households) == (8166, 2002)
    result = calculate(record)
    assert result["year"]["rain"] == pytest.approx(671.3)
    assert result["area"] == 85000
    assert result["year"]["harvest"] == pytest.approx(
        671.3 * ((40000 * .85 + 25000 * .8 + 8000 * .9) * .8 + 12000 * .75 * .65)
    )
    assert 0 < result["year"]["supplied"] <= result["year"]["harvest"]
    assert len(result["storage"]) == 12
    assert result["ranking"][0]["name"] == "Rooftop tanks"
    assert result["ranking"][0]["score"] is not None
    assert client.get(f"/api/v1/villages/{CASE_KEY}/report").content.startswith(b"%PDF")

def test_case_study_upgrade_keeps_existing_edits():
    original = published_village_record()
    original.created = original.updated = "2025-01-01T00:00:00+00:00"
    try:
        write(CASE_KEY, original)
        ensure_case_study()
        upgraded = read()[CASE_KEY]
        assert len(upgraded["sites"]) == 4
        assert upgraded["created"] == original.created

        original.daily = 60
        write(CASE_KEY, original)
        ensure_case_study()
        assert read()[CASE_KEY]["daily"] == 60
        assert read()[CASE_KEY]["sites"] == []
    finally:
        write(CASE_KEY, village_record())

def test_household():
    inputs = dict(members=4, roof_area=100, roof="concrete", tank_capacity=2000)
    before = read()
    response = client.post("/api/v1/household", json=inputs)
    assert response.status_code == 200
    result = response.json()
    annual = result["annual"]
    assert annual["harvest"] == pytest.approx(45648.4)
    assert annual["demand"] == 80300
    assert annual["supplied"] + annual["unmet"] == pytest.approx(annual["demand"])
    assert len(result["monthly"]) == 12
    assert all(row["level"] <= inputs["tank_capacity"] for row in result["monthly"])
    assert read() == before
    for invalid in ({"roof": "unknown"}, {"roof_area": 0}, {"members": -1}, {"tank_capacity": -1}):
        assert client.post("/api/v1/household", json={**inputs, **invalid}).status_code == 422
