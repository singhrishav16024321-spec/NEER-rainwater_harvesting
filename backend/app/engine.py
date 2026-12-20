import calendar
from typing import Annotated, Literal
from pydantic import BaseModel, Field, ConfigDict, model_validator

Amount = Annotated[float, Field(ge=0,le=1e12)]
Fraction = Annotated[float, Field(ge=0,le=1)]
Score = Annotated[float, Field(ge=0,le=100)]
Count = Annotated[int, Field(ge=0,le=10**9)]
Name = Annotated[str, Field(min_length=1,max_length=150)]

class Model(BaseModel):
    model_config=ConfigDict(extra="forbid",allow_inf_nan=False,str_max_length=2000,str_strip_whitespace=True)

class Location(Model):
    name: Name
    latitude: float|None=Field(None,ge=-90,le=90)
    longitude: float|None=Field(None,ge=-180,le=180)
    source:str=""
    notes:str=""
    verified:bool=False

class Site(Location):
    surface:Name
    area:Amount
    coefficient:Fraction
    efficiency:Fraction
    count:int=Field(1,ge=1)
    method:str=""

class Marker(Location):
    kind:Name
    supply:Amount|None=None

class Criterion(Model):
    dimension:Literal["Technical","Economic","Environmental","Social"]
    name:Name
    weight:Score=100
    score:Score|None=None
    evidence:str=""
    verified:bool=False

dimensions=["Technical","Economic","Environmental","Social"]
structures=["Rooftop tanks","Recharge pits","Recharge trenches","Recharge wells","Farm ponds","Community ponds","Check dams"]
seasons=["Winter","Summer","Monsoon","Post-monsoon"]

class Option(Model):
    selected:bool=False
    site:Literal["Unknown","Suitable","Unsuitable"]="Unknown"
    land:Literal["Unknown","Available","Unavailable"]="Unknown"
    risk:Literal["Unknown","Clear","Critical"]="Unknown"
    capital:Amount|None=None
    maintenance:Amount|None=None
    life:Amount|None=None
    usable:Amount|None=None
    price:Amount|None=None
    source:str=""
    date:str=""
    criteria:list[Criterion]=[Criterion(name=d,dimension=d) for d in dimensions]

class Assessment(Location):
    village:Name
    year:int=Field(ge=1900,le=2200)
    population:Count
    households:Count|None=None
    daily:Amount=55
    additional:list[Amount]=Field([0]*4,min_length=4,max_length=4)
    profile:dict[str,str]={}
    budget:Amount|None=None
    rain:list[Amount|None]=Field([None]*12,min_length=12,max_length=12)
    rainSource:str=""
    rainVerified:bool=False
    sites:list[Site]=[]
    markers:list[Marker]=[]
    capacity:Amount=0
    initial:Amount=0
    reserve:Amount=0
    loss:Score=0
    eligible:Score=100
    weights:list[Score]=Field([35,30,20,15],min_length=4,max_length=4)
    high:Score=80
    moderate:Score=60
    season:list[Annotated[int,Field(ge=0,le=3)]]=Field([0,0,1,1,1,2,2,2,2,3,3,3],min_length=12,max_length=12)
    options:list[Option]=Field([Option() for _ in structures],min_length=7,max_length=7)
    currency:Literal["INR","USD","EUR"]="INR"
    reportNote:str=""
    @model_validator(mode="after")
    def valid(self):
        if abs(sum(self.weights)-100)>1e-7: raise ValueError("Weights must total 100%")
        if self.moderate>=self.high: raise ValueError("High threshold must exceed moderate")
        if max(self.initial,self.reserve)>self.capacity: raise ValueError("Initial and reserve cannot exceed capacity")
        if len(set(self.season))!=4: raise ValueError("Assign at least one month per season")
        if self.village=="demo" and (self.verified or self.rainVerified): raise ValueError("Fictional data cannot be verified")
        return self

class Record(Assessment):
    scenarios:dict[Name,Assessment]={}
    created:str=""
    updated:str=""

def demo():
    a=Record(name="NEER Demonstration Village",village="demo",year=2025,population=1200,households=250,
        source="Fictional example",rainSource="Illustrative",budget=500000,capacity=1000000,
        profile={"Soil type":"Loam","Groundwater depth (m)":"12","Available land":"Community plot"},
        rain=[5,10,20,40,85,140,190,175,150,95,30,10])
    for i,(n,c) in enumerate(zip(["Concrete rooftops","Tiled rooftops","Paved surfaces","Open land"],[.85,.8,.75,.3])):
        a.sites.append(Site(name=n,surface=n,area=5000 if i else 10000,coefficient=c,efficiency=.8,source="Illustrative"))
    for i,o in enumerate(a.options):
        o.selected=True
        o.site,o.land,o.risk="Suitable","Available","Clear"
        o.capital=[280000,90000,140000,260000,380000,470000,900000][i]
        o.maintenance=o.capital*.03
        o.life=15
        o.source="Illustrative"
        if i==0: o.usable,o.price=3500,20
        for c,v in zip(o.criteria,[[92,85,84,90],[80,89,88,76],[74,80,85,70],[67,61,80,60],[72,64,70,73],[69,55,78,83],[63,42,61,62]][i]):
            c.score=v
            c.evidence="Illustrative rating for comparison only"
    return a

def ratio(x,y):
    return x/y*100 if y and x is not None else None

def rank(a,ready):
    results=[]
    for i,o in enumerate(a.options):
        if not o.selected: continue
        scores=[]
        for d in dimensions:
            rows=[c for c in o.criteria if c.dimension==d]
            w=sum(c.weight for c in rows)
            scores.append(sum(c.score*c.weight for c in rows)/w if w and all(c.score is not None and c.evidence for c in rows) else None)
        k,m,t,u,p=o.capital,o.maintenance,o.life,o.usable,o.price
        cost=k+m*t if t and None not in (k,m) else None
        gross=u*p if None not in (u,p) and i not in (1,2,3,6) else None
        net=gross-m if None not in (gross,m) else None
        status="Eligible"
        if "Critical"==o.risk or o.site=="Unsuitable" or o.land=="Unavailable": status="Not suitable"
        elif None not in (k,a.budget) and k>a.budget: status="Over budget"
        elif not ready or None in [*scores,k,m,a.budget] or not o.source: status="Insufficient data"
        elif "Unknown" in [o.site,o.land,o.risk] or not all(a.profile.get(x) for x in ["Soil type","Available land","Groundwater depth (m)"]): status="Field investigation"
        score=sum(x*y for x,y in zip(scores,a.weights))/100 if status=="Eligible" else None
        results.append(dict(name=structures[i],status=status,score=score,grade=("High" if score>=a.high else "Moderate" if score>=a.moderate else "Low") if score is not None else "Incomplete",
            **dict(zip(dimensions,scores)),capital=k,maintenance=m,lifecycle=cost,gross=gross,net=net,
            payback=k/net if net and net>0 and k is not None else None,
            perM3=cost/(u*t) if cost is not None and u else None))
    return sorted(results,key=lambda r: -(r["score"] if r["score"] is not None else -1))

def calculate(a):
    area=sum(s.area for s in a.sites)
    effective=sum(s.area*s.coefficient for s in a.sites)
    capture=sum(s.area*s.coefficient*s.efficiency for s in a.sites)
    daily=a.population*a.daily+sum(a.additional)
    def summary(name,months):
        demand=daily*sum(calendar.monthrange(a.year,i+1)[1] for i in months)
        rain=None if any(a.rain[i] is None for i in months) else sum(a.rain[i] for i in months)
        known=rain is not None and bool(a.sites)
        harvest=rain*capture if known else None
        balance=harvest-demand if known else None
        return dict(name=name,rain=rain,runoff=rain*effective if known else None,harvest=harvest,demand=demand,balance=balance,
            surplus=max(0,balance) if known else None,deficit=max(0,-balance) if known else None,coverage=ratio(harvest,demand),
            losses=rain*(effective-capture) if known else None)
    year=summary(str(a.year),range(12))
    monthly=[summary(calendar.month_abbr[i+1],[i]) for i in range(12)]
    seasonal=[summary(n,[j for j,v in enumerate(a.season) if v==i]) for i,n in enumerate(seasons)]
    storage=[]
    level=a.initial
    for r in monthly:
        if r["harvest"] is None: break
        available=level+r["harvest"]
        loss=available*(a.loss/100)
        target=r["demand"]*a.eligible/100
        supplied=min(target,max(0,available-loss-a.reserve))
        left=max(0,available-loss-supplied)
        level=min(a.capacity,left)
        storage.append(dict(name=r["name"],level=level,supplied=supplied,unmet=target-supplied,overflow=max(0,left-level),loss=loss))
    if len(storage)==12:
        year.update({k:sum(r[k] for r in storage) for k in ["supplied","unmet","overflow","loss"]})
        year["satisfaction"]=ratio(year["supplied"],year["demand"]*a.eligible/100)
    sites=[]
    rain=year["rain"]
    for s in a.sites:
        runoff=s.area*s.coefficient*rain if rain is not None else None
        water=runoff*s.efficiency if runoff is not None else None
        sites.append(dict(name=s.name,surface=s.surface,area=s.area,coefficient=s.coefficient,efficiency=s.efficiency,runoff=runoff,harvest=water,share=ratio(water,year["harvest"])))
    return dict(year=year,monthly=monthly,seasonal=seasonal,storage=storage,sites=sites,area=area,effective=effective,
        coefficient=effective/area if area else None,daily=daily,ranking=rank(a,bool(year["harvest"])))
