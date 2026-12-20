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


def village_record():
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
