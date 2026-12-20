# Stored inputs

The SQLite records table uses id = village-year and a JSON data column. MongoDB uses the same id as _id in neer.assessments. Each document contains the full year. Deleting the year removes embedded children. Site and option positions are local to the document.

- village is a stable identifier, name is the display name, year is a Gregorian year, created and updated use UTC ISO timestamps. source, notes and verified describe the profile. latitude and longitude are optional decimal degrees.
- profile contains survey, community and environmental text keyed by the UI label, with units in labels. markers contain kind, name, coordinates, optional annual supply in L and source metadata.
- population and households are counts. daily is L/person/day. additional contains livestock, agricultural, institutional and other L/day in order.
- rain contains twelve nullable mm values from January. rainSource and rainVerified cover the year. season maps each month to winter (0), summer (1), monsoon (2) or post-monsoon (3).
- sites contains name, surface, area in m², count, coefficient and efficiency fractions, method, source, coordinates, verification and notes.
- capacity, reserve and initial are L. eligible and loss are percentages.
- budget and options.capital are currency amounts. maintenance is annual, life is years, usable is annual m³, price is currency/m³. date and source describe cost estimates.
- options follow the seven structures returned by GET villages. selected means shortlisted. risk, site and land are explicit screening flags. criteria contain name, dimension, evidence, verified, relative weight and score. weights sum to 100. moderate and high set score cutoffs.
- scenarios maps names to independent input snapshots. reportNote adds summary text. Derived charts and PDFs are rebuilt from inputs. Theme, units and defaults live in browser storage.
