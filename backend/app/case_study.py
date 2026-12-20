"""Published baseline for the selected village and household estimates."""

from typing import Literal

from pydantic import Field

from .engine import Assessment, Model, Record, Site, calculate

VILLAGE = "hesaraghatta"
VILLAGE_NAME = "Hesaraghatta"
RAIN_YEAR = 2023
CASE_KEY = f"{VILLAGE}-{RAIN_YEAR}"
CENSUS_URL = (
    "https://censusindia.gov.in/nada/index.php/catalog/584/download/1984/"
    "DH_2011_2918_PART_A_DCHB_BANGALORE.pdf#page=170"
)
RAIN_URL = (
    "https://archive-api.open-meteo.com/v1/archive?latitude=13.122&longitude=77.4717"
    "&start_date=2023-01-01&end_date=2023-12-31&daily=precipitation_sum"
    "&timezone=Asia%2FKolkata"
)
MONTHLY_RAIN_MM = (1.6, 0, 2.7, 22.5, 112.7, 75.9, 158.9, 40.4, 116.4, 32.5, 98.5, 9.2)
RAIN_SOURCE = "Open-Meteo Historical Weather API, 2023 (gridded estimate, not a village gauge)"
ROOF_COEFFICIENTS = {"concrete": 0.85, "tile": 0.80, "metal": 0.90}
COLLECTION_EFFICIENCY = 0.80
DAILY_LITRES = 55
PLANNING_SOURCE = "Hesaraghatta planning assumptions"


def published_village_record():
    return Record(
        name=VILLAGE_NAME, village=VILLAGE, year=RAIN_YEAR,
        population=8166, households=2002, daily=DAILY_LITRES,
        latitude=13.122, longitude=77.4717,
        source=f"Census of India 2011, village 612865. {CENSUS_URL}",
        notes="Census counts are from 2011. The map pin is an approximate village location.",
        profile={
            "Taluk": "Bangalore North (2011 Census)",
            "District": "Bengaluru Urban",
            "State": "Karnataka",
            "Country": "India",
            "Village area (ha)": "630.4 (2011 Census)",
            "Census year": "2011",
        },
        rain=list(MONTHLY_RAIN_MM), rainSource=f"{RAIN_SOURCE}. {RAIN_URL}",
        reportNote=(
            "This case study compares 2023 gridded rainfall with a demand scenario based on "
            "2011 Census counts and an assumed daily allowance. Site measurements and "
            "feasibility ratings require a field survey."
        ),
    )


def village_record():
    village = published_village_record()
    village.budget = 4_500_000
    village.capacity = 5_000_000
    village.loss = 2
    village.profile.update({
        "Soil type": "Mixed loam assumed for screening",
        "Available land": "0.5 ha assumed for screening",
        "Groundwater depth (m)": "12 assumed for screening",
    })
    village.reportNote = (
        "Planning model using the 2011 Census and 2023 gridded rainfall. "
        "Roof areas, site conditions, storage, costs and feasibility scores are planning "
        "assumptions. Confirm them locally before selecting or sizing a system."
    )

    catchments = (
        ("Concrete roofs", "Concrete rooftops", 40_000, 800, 0.85, 0.80),
        ("Tiled roofs", "Tiled rooftops", 25_000, 500, 0.80, 0.80),
        ("Metal roofs", "Metal rooftops", 8_000, 160, 0.90, 0.80),
        ("Paved courtyards", "Paved surfaces", 12_000, 1, 0.75, 0.65),
    )
    village.sites = [
        Site(name=name, surface=surface, area=area, count=count, coefficient=coefficient,
             efficiency=efficiency, source=PLANNING_SOURCE, method="Assumed total catchment area")
        for name, surface, area, count, coefficient, efficiency in catchments
    ]

    # Costs, lifetime and scores are inputs to the comparison, not survey findings.
    options = (
        (3_800_000, 125_000, 20, (91, 82, 86, 89)),
        (800_000, 35_000, 15, (79, 89, 87, 79)),
        (1_250_000, 50_000, 15, (76, 82, 89, 75)),
        (2_650_000, 110_000, 20, (69, 67, 78, 69)),
        (2_800_000, 95_000, 15, (74, 72, 78, 71)),
        (4_300_000, 160_000, 20, (70, 63, 81, 79)),
        (5_700_000, 180_000, 25, (64, 52, 68, 67)),
    )
    for option, (capital, maintenance, life, ratings) in zip(village.options, options):
        option.selected = True
        option.site, option.land, option.risk = "Suitable", "Available", "Clear"
        option.capital, option.maintenance, option.life = capital, maintenance, life
        option.source = PLANNING_SOURCE
        for criterion, score in zip(option.criteria, ratings):
            criterion.score = score
            criterion.evidence = "Planning score for comparing options. Field review required."

    village.options[0].usable = 15_000
    village.options[0].price = 50
    village.options[3].risk = "Unknown"
    return village


def is_previous_baseline(record):
    """Upgrade the original seed only when its assessment inputs are unchanged."""
    metadata = {"created", "updated"}
    return (
        Record.model_validate(record).model_dump(exclude=metadata)
        == published_village_record().model_dump(exclude=metadata)
    )


class HouseholdInput(Model):
    members: int = Field(ge=1, le=50)
    roof_area: float = Field(gt=0, le=10000)
    roof: Literal["concrete", "tile", "metal"]
    tank_capacity: float = Field(ge=0, le=1000000)
    daily_litres: float = Field(default=DAILY_LITRES, gt=0, le=500)


def estimate_household(inputs: HouseholdInput):
    coefficient = ROOF_COEFFICIENTS[inputs.roof]
    assessment = Assessment(
        name="Household", village=VILLAGE, year=RAIN_YEAR, population=inputs.members,
        daily=inputs.daily_litres, rain=list(MONTHLY_RAIN_MM),
        capacity=inputs.tank_capacity,
        sites=[Site(name="Household roof", surface=inputs.roof, area=inputs.roof_area,
                    coefficient=coefficient, efficiency=COLLECTION_EFFICIENCY)],
    )
    result = calculate(assessment)
    return {
        "village": VILLAGE_NAME, "rain_year": RAIN_YEAR, "rain_source": RAIN_SOURCE,
        "coefficient": coefficient, "efficiency": COLLECTION_EFFICIENCY,
        "annual": result["year"],
        "monthly": [
            {**month, **storage}
            for month, storage in zip(result["monthly"], result["storage"])
        ],
    }
