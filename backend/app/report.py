from io import BytesIO
from datetime import date
from textwrap import wrap
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from .engine import calculate,structures,dimensions

about={
"Rainwater Harvesting Potential and Feasibility Assessment for a Selected Village":"BMS Institute of Technology and Management | Computer Science and Engineering | Environmental Science (EVS)",
"Faculty guide":"Mrs. Geeta Patil",
"Project team":"Darsh Mishra - 1BY24CS065 | Dheeraj Kumar Adiandhra - 1TE24CS104 | Ashish Ranjan - 1TE24CS073 | Rishav Kumar Singh - 1TE24CS243",
"Objective":"Seasonal runoff can leave villages short of water in dry months. Estimate collection potential, test storage against demand and screen alternatives for field investigation.",
"Methodology":"Village selection > Data collection > Rainfall analysis > Catchment mapping > Runoff estimation > Water demand analysis > RWH structure selection > Technical feasibility > Economic feasibility > Final recommendation. Evaluate erosion and water quality alongside community participation and maintenance ownership.",
"SDG impact":"SDG 6: water efficiency (6.4), integrated planning (6.5) and harvesting technology (6.a). Local storage can improve community resilience (11), conserve treated supplies through suitable non-potable use (12) and buffer rainfall variability (13).",
"Limits":"Preliminary planning only. Potential is not measured supply or recharge. Verify engineering, geology and water quality before implementation. Drinking use requires appropriate treatment and testing. Ratings and thresholds are illustrative.",
"References":"Central Ground Water Board, Manual on Artificial Recharge of Ground Water (2007) | BIS IS 15797:2008 Roof Top Rainwater Harvesting | Agarwal and Narain, Dying Wisdom, CSE (1997) | SEI and UNEP, Rainwater Harvesting: A Lifeline for Human Well-being (2009) | UN 2030 Agenda (2015) and SDG 6 | IMD rainfall data (reference only).",
"Technology":"React, Vite, Recharts, Leaflet, FastAPI, SQLite or MongoDB, ReportLab"
}

def report(a):
    b=BytesIO()
    c=Canvas(b,pagesize=A4)
    d=calculate(a)
    y=0
    def page():
        nonlocal y
        if y:c.showPage()
        c.setFillColorRGB(.06,.25,.21)
        c.rect(0,772,596,70,fill=1,stroke=0)
        c.setFillColorRGB(1,1,1)
        c.setFont("Helvetica-Bold",16)
        c.drawString(38,800,f"NEER    /    {a.year}")
        c.setFont("Helvetica",10)
        c.drawRightString(554,801,("FICTIONAL DEMO" if a.village=="demo" else "User assessment")+f"     /     {date.today()}     /     {c.getPageNumber()}")
        y=740
    def line(s,bold=False):
        nonlocal y
        for part in wrap(str(s),55 if bold else 92) or [""]:
            if y<52: page()
            c.setFillColorRGB(.07,.36,.29) if bold else c.setFillColorRGB(.14,.22,.21)
            c.setFont("Helvetica-Bold" if bold else "Helvetica",14 if bold else 10)
            c.drawString(38,y,part)
            y-=23 if bold else 15
        y-=5
    def fmt(v):return "-" if v is None else f"{v:,.2f}" if isinstance(v,(float,int)) else v
    def table(rows,keys):
        nonlocal y
        if y<65+len(rows)*18:page()
        width=520/len(keys)
        for j,r in enumerate([dict(zip(keys,keys)),*rows]):
            c.setFillColorRGB(.88,.95,.92) if j%2==0 else c.setFillColorRGB(.96,.98,.97)
            c.rect(37,y-5,520,17,fill=1,stroke=0)
            c.setFillColorRGB(.07,.23,.19)
            for i,k in enumerate(keys):
                s=str(fmt(r.get(k)))
                c.setFont("Helvetica",min(9,(width-5)/max(1,c.stringWidth(s,"Helvetica",1))))
                c.drawString(40+i*width,y,s)
            y-=18
        y-=12
    page()
    line("Rainwater Harvesting Potential and Feasibility Assessment Report",True)
    line(a.name,True)
    for k,v in list(about.items())[:4]:line(k,True);line(v)
    line("Executive summary",True)
    yr=d["year"]
    line(f"Annual potential {fmt(yr['harvest'])} L against {fmt(yr['demand'])} L demand. Coverage {fmt(yr['coverage'])}%. Deficit {fmt(yr['deficit'])} L. Dashes indicate unavailable results.")
    line(a.reportNote)
    page()
    line("Village profile and sources",True)
    line(f"Population {a.population}, households {fmt(a.households)}, daily allowance {a.daily} L/person. Source: {a.source}. Verified: {a.verified}. {a.notes}")
    for k,v in a.profile.items():
        if v:line(k+" - "+v)
    line(f"Rainfall: {a.rainSource}. Verified: {a.rainVerified}")
    line("Catchment assessment",True)
    line("Runoff (L) = rain (mm) x total area (m2) x coefficient. Harvest = sum of runoff x individual collection efficiency. Demand = (population x allowance + extra daily uses) x calendar days.")
    for s,r in zip(a.sites,d["sites"]):line(f"{s.name} / {s.surface}: {s.area} m2 x {s.coefficient} x {s.efficiency}. Harvest {fmt(r['harvest'])} L. {s.source}")
    page()
    line("Monthly and seasonal balance / mm, litres and %",True)
    table(d["monthly"]+d["seasonal"]+[yr],["name","rain","runoff","harvest","demand","balance","coverage"])
    line("Rainfall distribution / mm",True)
    for r in d["monthly"]:
        c.setFillColorRGB(.09,.55,.44)
        c.rect(75,y,400*(r["rain"] or 0)/max([1]+[x or 0 for x in a.rain]),8,fill=1,stroke=0)
        line(r["name"])
    page()
    line("Monthly storage approximation / L",True)
    line(f"Capacity {a.capacity}, initial {a.initial}, reserve {a.reserve}. Apply {a.loss}% loss before serving {a.eligible}% eligible demand. Event overflow may be underestimated. Satisfaction {fmt(yr.get('satisfaction'))}%.")
    table(d["storage"],["name","level","supplied","unmet","loss","overflow"])
    line("Preliminary comparison / "+a.currency,True)
    line("Weighted mean of technical, economic, environmental and social scores. Weights (%): "+str(a.weights)+". Only eligible sites are ranked.")
    best=next((r["name"] for r in d["ranking"] if r["score"] is not None),None)
    line("Investigate "+best+" first based on the highest eligible score." if best else "Insufficient eligible evidence for a recommendation.")
    for r in d["ranking"]:
        line(r["name"]+" / "+r["status"],True)
        line("  |  ".join(k+" "+str(fmt(v)) for k,v in list(r.items())[2:]))
        o=a.options[structures.index(r["name"])]
        line(f"{o.site}, land {o.land}, risk {o.risk}. Cost source: {o.source} {o.date}")
        for item in o.criteria:line(f"{item.dimension} / {item.name} ({item.weight}): {fmt(item.score)} - {item.evidence}")
    for k,v in list(about.items())[4:]:line(k,True);line(v)
    c.save()
    return b.getvalue()
