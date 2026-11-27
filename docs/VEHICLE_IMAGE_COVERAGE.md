# Vehicle image coverage and missing assets

Source: `g_rides_cameroon_vehicle_catalog.xlsx`, sheet **Vehicle Catalog**, imported 2026-10-21. 678 models / 58 brands.

## Naming and matching rules

- Canonical model IDs use `brand--model`; image IDs use `brand--model--YYYY-YYYY` (or one year). Display names retain catalogue spelling/case.
- `2010 - 2015`, `2010–2015` and `2010—2015` mean an inclusive year range, not part of a model name. Peugeot **2008** remains a model name, not a year.
- Asset filenames use `<image-id>.png`; all existing mobile imports were updated. The manifest preserves each previous filename in `originalPath` for traceability.
- Active range mappings below use years explicitly supplied by the asset filenames. They are not independently verified generation/facelift claims. Single-year files are not extrapolated.
- A catalogue model can span multiple generations, body styles and production gaps. Missing ranges below describe catalogue coverage gaps, NOT a request to reuse one image for the whole range. Verify generation/body style/facelift boundaries before sourcing and split ranges accordingly.
- The workbook labels its years as provider-listed, not verified production dates. No production-history corrections were invented. Preserve source notes in `catalog/vehicles.json`.
- Unmatched or ambiguous selections use a neutral vehicle icon. Owner photos remain separate gallery content.

## Available mappings

| Model | Image covers (inclusive) | Current path | Consistent image name |
|---|---|---|---|
| Ford Focus | 2006–2007 | `Ford/focus/ford--focus--2006-2007.png` | `ford--focus--2006-2007.png` |
| Ford Focus | 2008–2011 | `Ford/focus/ford--focus--2008-2011.png` | `ford--focus--2008-2011.png` |
| Mercedes-Benz GLK-Class | 2010–2015 | `Benz/GLK/mercedes-benz--glk-class--2010-2015.png` | `mercedes-benz--glk-class--2010-2015.png` |
| Opel Insignia | 2010–2015 | `Opel/Insignia/opel--insignia--2010-2015.png` | `opel--insignia--2010-2015.png` |
| Toyota Yaris | 2010 | `toyota/Yaris/toyota--yaris--2010.png` | `toyota--yaris--2010.png` |
| Toyota Yaris | 2012 | `toyota/Yaris/toyota--yaris--2012.png` | `toyota--yaris--2012.png` |
| Toyota Yaris | 2013 | `toyota/Yaris/toyota--yaris--2013.png` | `toyota--yaris--2013.png` |
| Lexus RX 400h | 2005–2011 | `Lexus/RX/lexus--rx-400h--2005-2011.png` | `lexus--rx-400h--2005-2011.png` |
| Toyota Corolla | 2004 | `toyota/Corolla/toyota--corolla--2004.png` | `toyota--corolla--2004.png` |
| Toyota Corolla | 2010 | `toyota/Corolla/toyota--corolla--2010.png` | `toyota--corolla--2010.png` |
| Toyota Corolla | 2015 | `toyota/Corolla/toyota--corolla--2015.png` | `toyota--corolla--2015.png` |
| Toyota Camry | 2012 | `toyota/Camry/toyota--camry--2012.png` | `toyota--camry--2012.png` |
| Toyota Camry | 2018 | `toyota/Camry/toyota--camry--2018.png` | `toyota--camry--2018.png` |
| Toyota RAV4 | 2004 | `toyota/RAV4/toyota--rav4--2004.png` | `toyota--rav4--2004.png` |
| Toyota RAV4 | 2010 | `toyota/RAV4/toyota--rav4--2010.png` | `toyota--rav4--2010.png` |
| Toyota RAV4 | 2015 | `toyota/RAV4/toyota--rav4--2015.png` | `toyota--rav4--2015.png` |
| Toyota RAV4 | 2020 | `toyota/RAV4/toyota--rav4--2020.png` | `toyota--rav4--2020.png` |
| Toyota Yaris | 2006 | `toyota/Yaris/toyota--yaris--2006.png` | `toyota--yaris--2006.png` |
| Toyota Yaris | 2015 | `toyota/Yaris/toyota--yaris--2015.png` | `toyota--yaris--2015.png` |
| Toyota Highlander | 2012 | `toyota/highlander/toyota--highlander--2012.png` | `toyota--highlander--2012.png` |
| Toyota Corolla | 2008 | `toyota/Corolla/toyota--corolla--2008.png` | `toyota--corolla--2008.png` |
| Toyota Corolla | 2018 | `toyota/Corolla/toyota--corolla--2018.png` | `toyota--corolla--2018.png` |
| Toyota Camry | 2010 | `toyota/Camry/toyota--camry--2010.png` | `toyota--camry--2010.png` |
| Toyota RAV4 | 2008 | `toyota/RAV4/toyota--rav4--2008.png` | `toyota--rav4--2008.png` |
| Toyota Yaris | 2008 | `toyota/Yaris/toyota--yaris--2008.png` | `toyota--yaris--2008.png` |
| Toyota Highlander | 2015 | `toyota/highlander/toyota--highlander--2015.png` | `toyota--highlander--2015.png` |
| Toyota Hilux | 2020 | `toyota/Hilux/toyota--hilux--2020.png` | `toyota--hilux--2020.png` |
| Toyota Land Cruiser | 2015 | `toyota/land-cruiser/toyota--land-cruiser--2015.png` | `toyota--land-cruiser--2015.png` |
| Toyota Avensis | 2012 | `toyota/Avensis/toyota--avensis--2012.png` | `toyota--avensis--2012.png` |
| Toyota Avensis | 2015 | `toyota/Avensis/toyota--avensis--2015.png` | `toyota--avensis--2015.png` |
| Toyota Auris | 2015 | `toyota/auris/toyota--auris--2015.png` | `toyota--auris--2015.png` |
| Toyota Hiace | 2020 | `toyota/hiace/toyota--hiace--2020.png` | `toyota--hiace--2020.png` |
| Toyota Hilux | 2015 | `toyota/Hilux/toyota--hilux--2015.png` | `toyota--hilux--2015.png` |
| Toyota Hilux | 2022 | `toyota/Hilux/toyota--hilux--2022.png` | `toyota--hilux--2022.png` |
| Toyota Corolla | 2012 | `toyota/Corolla/toyota--corolla--2012.png` | `toyota--corolla--2012.png` |
| Toyota Camry | 2005 | `toyota/Camry/toyota--camry--2005.png` | `toyota--camry--2005.png` |
| Toyota Camry | 2015 | `toyota/Camry/toyota--camry--2015.png` | `toyota--camry--2015.png` |
| Toyota RAV4 | 2002 | `toyota/RAV4/toyota--rav4--2002.png` | `toyota--rav4--2002.png` |
| Toyota RAV4 | 2018 | `toyota/RAV4/toyota--rav4--2018.png` | `toyota--rav4--2018.png` |
| Toyota Yaris | 2018 | `toyota/Yaris/toyota--yaris--2018.png` | `toyota--yaris--2018.png` |
| Toyota Highlander | 2008 | `toyota/highlander/toyota--highlander--2008.png` | `toyota--highlander--2008.png` |
| Toyota Highlander | 2020 | `toyota/highlander/toyota--highlander--2020.png` | `toyota--highlander--2020.png` |
| Toyota Land Cruiser | 2008 | `toyota/land-cruiser/toyota--land-cruiser--2008.png` | `toyota--land-cruiser--2008.png` |
| Toyota Corolla | 2020 | `toyota/Corolla/toyota--corolla--2020.png` | `toyota--corolla--2020.png` |
| Toyota Camry | 2020 | `toyota/Camry/toyota--camry--2020.png` | `toyota--camry--2020.png` |
| Toyota RAV4 | 2012 | `toyota/RAV4/toyota--rav4--2012.png` | `toyota--rav4--2012.png` |

## Existing images needing review (not automatically selected)

| Current path | Filename year range | Review needed |
|---|---|---|
| `toyota/4runner/toyota--4runner--years-unconfirmed.png` | Not supplied | No year supplied. Confirm generation and facelift range before enabling automatic matching. |
| `Benz/GLE/mercedes-benz--gle-amg-coupe--2020-2026--review.png` | 2020–2026 | Image shows the AMG coupe body. GLE-Class selection does not distinguish coupe/standard SUV; confirm variant and facelift years before mapping. |
| `toyota/4runner/toyota--4runner--2010.png` | 2010 | Source-labelled year appears inconsistent with visible generation. Asset retained with shadow, excluded from automatic matching until verified. |
| `toyota/4runner/toyota--4runner--2020.png` | 2020 | Source-labelled year appears inconsistent with visible generation. Asset retained with shadow, excluded from automatic matching until verified. |

## Missing image coverage

Every uncovered catalogue interval is listed. Ranges may require several images. Check the review table before sourcing replacements. Source row refers to Vehicle Catalog in the workbook.

| Brand | Model | Missing catalogue years | Source row |
|---|---|---|---|
| Acura | ILX | 2013–2026 | 2 |
| Acura | Integra | 1990–2027 | 3 |
| Acura | MDX | 2001–2027 | 4 |
| Acura | RDX | 2007–2027 | 5 |
| Acura | RL | 1990–2012 | 6 |
| Acura | RLX | 2014–2026 | 7 |
| Acura | TL | 1990–2014 | 8 |
| Acura | TLX | 2015–2026 | 9 |
| Acura | TSX | 2004–2014 | 10 |
| Audi | A3 | 1990–2027 | 11 |
| Audi | A3 Sportback | 2006–2026 | 12 |
| Audi | A4 | 1992–2026 | 13 |
| Audi | A5 | 1996–2027 | 14 |
| Audi | A5 Sportback | 2010–2025 | 15 |
| Audi | A6 | 1991–2027 | 16 |
| Audi | A7 | 2010–2026 | 17 |
| Audi | A8 | 1994–2026 | 18 |
| Audi | Q2 | 2016–2026 | 19 |
| Audi | Q3 | 2011–2027 | 20 |
| Audi | Q5 | 2000–2027 | 21 |
| Audi | Q7 | 2001–2027 | 22 |
| Audi | Q8 | 2018–2027 | 23 |
| Audi | TT | 1997–2026 | 24 |
| BAIC | B30 | 2025–2026 | 25 |
| BAIC | BJ30 | 2025 | 26 |
| BAIC | BJ40 | 2024–2026 | 27 |
| BAIC | BJ40 Pro | 2025 | 28 |
| BAIC | BJ60 | 2025 | 29 |
| BAIC | X7 | 2025 | 32 |
| BAIC | X35 | 2022–2025 | 30 |
| BAIC | X55 | 2021–2026 | 31 |
| BAIC | X75 | 2023–2025 | 33 |
| BMW | 3 Series | 1990–2026 | 34 |
| BMW | 4 Series | 2011–2026 | 36 |
| BMW | 5 Series | 1990–2026 | 37 |
| BMW | 6 Series | 1990–2025 | 40 |
| BMW | 7 Series | 1990–2026 | 41 |
| BMW | 330i | 2000–2026 | 35 |
| BMW | 530i | 1993–2027 | 38 |
| BMW | 540i | 1992–2027 | 39 |
| BMW | 740i | 1992–2027 | 42 |
| BMW | M3 | 1990–2027 | 43 |
| BMW | M340i | 2020–2026 | 44 |
| BMW | X1 | 1997–2027 | 45 |
| BMW | X3 | 2000–2027 | 46 |
| BMW | X5 | 1994–2026 | 47 |
| BMW | X7 | 2019–2027 | 48 |
| BMW | XM | 2023–2027 | 49 |
| BYD | Atto 1 | 2026 | 50 |
| BYD | Atto 2 | 2024–2026 | 51 |
| BYD | Atto 3 | 2022–2026 | 52 |
| BYD | Denza D9 | 2025 | 53 |
| BYD | Dolphin | 2023–2026 | 54 |
| BYD | Dolphin Surf | 2025–2026 | 55 |
| BYD | e6 | 2011–2026 | 56 |
| BYD | Han | 2022–2026 | 57 |
| BYD | Seagull | 2025 | 58 |
| BYD | Seal | 2023–2026 | 59 |
| BYD | Seal 6 | 2025–2026 | 60 |
| BYD | Seal U | 2023–2026 | 61 |
| BYD | Sealion | 2024–2026 | 62 |
| BYD | Sealion 6 | 2024–2026 | 63 |
| BYD | Sealion 7 | 2024–2026 | 64 |
| Cadillac | CT4 | 2020–2027 | 65 |
| Cadillac | CT5 | 2020–2027 | 66 |
| Cadillac | CTS | 2003–2019 | 67 |
| Cadillac | Escalade | 1999–2027 | 68 |
| Cadillac | Escalade ESV | 2015–2027 | 69 |
| Cadillac | XT4 | 2019–2026 | 70 |
| Cadillac | XT5 | 2016–2027 | 71 |
| Cadillac | XT6 | 2020–2026 | 72 |
| Changan | Alsvin Plus | 2026 | 73 |
| Changan | CS35 | 2026 | 74 |
| Changan | CS35 Max | 2026 | 75 |
| Changan | CS55 Plus | 2026 | 76 |
| Changan | CS75 Plus | 2026 | 77 |
| Changan | CS75 Pro | 2026 | 78 |
| Changan | CS95 | 2026 | 79 |
| Changan | Deepal S07 EV | 2025 | 80 |
| Changan | Eado | 2025–2026 | 81 |
| Changan | Eado Plus | 2026 | 82 |
| Changan | Hunter | 2026 | 83 |
| Changan | UNI-K | 2026 | 84 |
| Changan | UNI-T | 2026 | 85 |
| Changan | UNI-V | 2026 | 86 |
| Changan | UNI-Z | 2026 | 87 |
| Changan | X5 Plus | 2025–2026 | 88 |
| Changan | X7 Plus | 2026 | 89 |
| Chery | J1 | 2010–2013 | 90 |
| Chery | J3 | 2011–2017 | 91 |
| Chery | Jaecoo J7 | 2024–2026 | 92 |
| Chery | Omoda 5 | 2024–2026 | 93 |
| Chery | Omoda 7 | 2025–2026 | 94 |
| Chery | Omoda 9 | 2024–2026 | 95 |
| Chery | Tiggo 2 | 2019–2020 | 96 |
| Chery | Tiggo 3 | 2025 | 97 |
| Chery | Tiggo 4 Pro | 2025–2026 | 98 |
| Chery | Tiggo 7 | 2023–2026 | 99 |
| Chery | Tiggo 7 Pro | 2024–2026 | 100 |
| Chery | Tiggo 8 | 2025–2026 | 101 |
| Chery | Tiggo 8 Pro | 2024–2026 | 102 |
| Chery | Tiggo 9 | 2025–2026 | 103 |
| Chery | Tiggo Cross | 2025–2026 | 104 |
| Chevrolet | Aveo | 2004–2026 | 105 |
| Chevrolet | Camaro | 1990–2026 | 106 |
| Chevrolet | Sonic | 2011–2026 | 107 |
| Chevrolet | Spark | 2008–2026 | 108 |
| Chevrolet | Suburban | 1990–2027 | 109 |
| Citroen | Berlingo | 1995–2026 | 110 |
| Citroen | C-Elysee | 2012–2022 | 111 |
| Citroen | C3 | 2000–2026 | 112 |
| Citroen | C3 Aircross | 2010–2026 | 113 |
| Citroen | C3 Picasso | 2009–2019 | 114 |
| Citroen | C4 | 2000–2026 | 115 |
| Citroen | C4 Cactus | 2014–2024 | 116 |
| Citroen | C4 Picasso | 2006–2019 | 117 |
| Citroen | C5 | 2001–2025 | 118 |
| Citroen | C5 Aircross | 2018–2026 | 119 |
| Citroen | C5 X | 2021–2026 | 120 |
| Citroen | Jumper | 1995–2026 | 121 |
| Citroen | Jumpy | 1996–2026 | 122 |
| Dacia | Bigster | 2025–2026 | 123 |
| Dacia | Dokker | 2012–2022 | 124 |
| Dacia | Duster | 1990–2026 | 125 |
| Dacia | Jogger | 2022–2026 | 126 |
| Dacia | Lodgy | 2012–2023 | 127 |
| Dacia | Logan | 2005–2025 | 128 |
| Dacia | Sandero | 2008–2026 | 129 |
| Dacia | Spring | 2020–2026 | 130 |
| Daewoo | Cielo | 1996–1997 | 131 |
| Daewoo | Kalos | 2002–2022 | 132 |
| Daewoo | Lacetti | 2003–2005 | 133 |
| Daewoo | Lanos | 1997–2018 | 134 |
| Daewoo | Leganza | 1997–2003 | 135 |
| Daewoo | Matiz | 1998–2012 | 136 |
| Daewoo | Nexia | 1995–1999 | 137 |
| Daewoo | Nubira | 1997–2007 | 138 |
| DFSK | 580 | 2018–2025 | 139 |
| DFSK | C31 | 2017–2025 | 140 |
| DFSK | C32 | 2017–2025 | 141 |
| DFSK | E5 | 2024–2026 | 142 |
| DFSK | Fengon 5 | 2021–2025 | 143 |
| DFSK | Fengon 7 | 2023–2025 | 147 |
| DFSK | Fengon 500 | 2021–2025 | 144 |
| DFSK | Fengon 580 | 2022–2025 | 145 |
| DFSK | Fengon 600 | 2024–2025 | 146 |
| DFSK | IX5 | 2020–2024 | 148 |
| DFSK | K01H | 2014–2025 | 149 |
| DFSK | Seres 3 | 2021–2025 | 150 |
| DFSK | Seres 5 | 2023–2024 | 151 |
| Dodge | Avenger | 1995–2014 | 152 |
| Dodge | Caliber | 2006–2015 | 153 |
| Dodge | Challenger | 2008–2026 | 154 |
| Dodge | Charger | 2006–2027 | 155 |
| Dodge | Durango | 1995–2027 | 156 |
| Dodge | Grand Caravan | 1990–2023 | 157 |
| Dodge | Journey | 2008–2023 | 158 |
| Dodge | Nitro | 2007–2017 | 159 |
| Dongfeng | 007 | 2026 | 160 |
| Dongfeng | Box | 2024–2026 | 161 |
| Dongfeng | DF6 | 2025 | 162 |
| Dongfeng | Rich6 | 2024–2025 | 163 |
| Dongfeng | Vigo | 2025–2026 | 164 |
| Fiat | Doblo | 2000–2025 | 165 |
| Fiat | Ducato | 1990–2026 | 166 |
| Fiat | Palio | 1996–2017 | 167 |
| Fiat | Panda | 1990–2026 | 168 |
| Fiat | Pulse | 2021–2026 | 169 |
| Fiat | Punto | 1994–2025 | 170 |
| Fiat | Qubo | 2008–2020 | 171 |
| Ford | C-Max | 1995–2020 | 172 |
| Ford | EcoSport | 2002–2026 | 173 |
| Ford | Edge | 2007–2026 | 174 |
| Ford | Escape | 2000–2027 | 175 |
| Ford | Expedition | 1997–2027 | 176 |
| Ford | Explorer | 1991–2027 | 177 |
| Ford | F-150 | 1990–2027 | 178 |
| Ford | F-250 | 1990–2027 | 179 |
| Ford | Fiesta | 1990–2026 | 180 |
| Ford | Focus | 1990–2005, 2012–2026 | 181 |
| Ford | Fusion | 2002–2022 | 182 |
| Ford | Kuga | 2008–2026 | 183 |
| Ford | Mondeo | 1992–2024 | 184 |
| Ford | Mustang | 1990–2027 | 185 |
| Ford | Ranger | 1990–2027 | 186 |
| Ford | S-Max | 2004–2024 | 187 |
| Ford | Taurus | 1990–2019 | 188 |
| Ford | Territory | 2007–2026 | 189 |
| Ford | Transit | 1990–2027 | 190 |
| Ford | Transit Connect | 2002–2026 | 191 |
| Foton | Auman | 2020–2026 | 192 |
| Foton | Aumark | 2013–2026 | 193 |
| Foton | Sauvana | 2018–2020 | 194 |
| Foton | Tunland | 2012–2026 | 195 |
| Foton | Tunland V9 | 2025 | 196 |
| Foton | View | 2014–2026 | 197 |
| Foton | View CS2 | 2015–2019 | 198 |
| GAC | Aion ES | 2024 | 199 |
| GAC | Aion UT | 2026 | 200 |
| GAC | Aion V | 2026 | 201 |
| GAC | Emkoo | 2024–2026 | 202 |
| GAC | GS3 | 2022–2026 | 203 |
| GAC | GS3 Emzoom | 2026 | 204 |
| GAC | M8 | 2024–2026 | 205 |
| GAC | M8 PHEV | 2026 | 206 |
| Geely | Atlas Pro | 2023–2024 | 207 |
| Geely | Cityray | 2025 | 208 |
| Geely | Coolray | 2024–2025 | 209 |
| Geely | E5 | 2026 | 210 |
| Geely | EX5 | 2025–2026 | 211 |
| Geely | Riddara RD6 | 2025–2026 | 212 |
| Geely | Starray | 2024–2025 | 213 |
| Geely | Starray EM-i | 2025–2026 | 214 |
| Genesis | G70 | 2019–2027 | 215 |
| Genesis | G80 | 2017–2027 | 216 |
| Genesis | G90 | 2017–2027 | 217 |
| Genesis | GV60 | 2022–2027 | 218 |
| Genesis | GV70 | 2021–2027 | 219 |
| Genesis | GV80 | 2021–2027 | 220 |
| GMC | Acadia | 2007–2027 | 221 |
| GMC | Canyon | 2004–2027 | 222 |
| GMC | Envoy | 2002–2009 | 223 |
| Great Wall | GWM Cannon | 2020–2024 | 224 |
| Great Wall | Haval H6 | 2024–2026 | 225 |
| Great Wall | ORA 03 | 2024–2025 | 226 |
| Great Wall | Poer | 2021–2024 | 227 |
| Great Wall | Steed | 2011–2024 | 228 |
| Great Wall | Tank 300 | 2024–2026 | 229 |
| Great Wall | Tank 500 | 2025–2026 | 230 |
| Great Wall | Wingle | 2015–2019 | 231 |
| GWM | Cannon | 2021–2026 | 232 |
| GWM | Haval H6 | 2022–2026 | 233 |
| GWM | Haval H9 | 2025–2026 | 234 |
| GWM | Haval Jolion | 2023–2026 | 235 |
| GWM | ORA 03 | 2023–2026 | 236 |
| GWM | Poer | 2025–2026 | 237 |
| GWM | Tank 300 | 2024–2026 | 238 |
| Haval | H2 | 2016–2021 | 239 |
| Haval | H6 | 2017–2024 | 240 |
| Haval | H9 | 2018–2021 | 241 |
| Haval | Jolion | 2021–2026 | 242 |
| Honda | Accord | 1990–2027 | 243 |
| Honda | City | 1990–2026 | 244 |
| Honda | Civic | 1990–2027 | 245 |
| Honda | CR-V | 1991–2027 | 246 |
| Honda | Element | 2003–2011 | 247 |
| Honda | Fit | 1997–2026 | 248 |
| Honda | Freed | 2008–2026 | 249 |
| Honda | HR-V | 1998–2027 | 250 |
| Honda | Insight | 1999–2026 | 251 |
| Honda | Jazz | 1990–2026 | 252 |
| Honda | Odyssey | 1994–2027 | 253 |
| Honda | Passport | 1994–2027 | 254 |
| Honda | Pilot | 2003–2027 | 255 |
| Honda | Ridgeline | 2006–2027 | 256 |
| Honda | Stream | 2000–2026 | 257 |
| Honda | Vezel | 2013–2024 | 258 |
| Honda | WR-V | 2017–2026 | 259 |
| Hyundai | Accent | 1994–2026 | 260 |
| Hyundai | Atos | 1998–2006 | 261 |
| Hyundai | Atoz | 1998–2011 | 262 |
| Hyundai | Azera | 2006–2019 | 263 |
| Hyundai | Creta | 2016–2026 | 264 |
| Hyundai | Elantra | 1992–2027 | 265 |
| Hyundai | Getz | 2002–2021 | 266 |
| Hyundai | Grand Santa Fe | 2013–2019 | 267 |
| Hyundai | H-1 | 1998–2026 | 268 |
| Hyundai | i10 | 2008–2026 | 269 |
| Hyundai | i20 | 1998–2026 | 270 |
| Hyundai | i30 | 1999–2025 | 271 |
| Hyundai | Ioniq 5 | 2021–2027 | 272 |
| Hyundai | Kona | 2017–2027 | 273 |
| Hyundai | Palisade | 2020–2027 | 274 |
| Hyundai | Santa Fe | 1999–2027 | 275 |
| Hyundai | Santa Fe Sport | 2013–2018 | 276 |
| Hyundai | Sonata | 1990–2027 | 277 |
| Hyundai | Staria | 2021–2026 | 278 |
| Hyundai | Tucson | 2003–2027 | 279 |
| Hyundai | Venue | 2019–2027 | 280 |
| Infiniti | EX35 | 2008–2013 | 281 |
| Infiniti | FX35 | 2003–2012 | 282 |
| Infiniti | FX50 | 2008–2015 | 283 |
| Infiniti | G35 | 2003–2009 | 284 |
| Infiniti | G37 | 2007–2018 | 285 |
| Infiniti | Q50 | 2013–2026 | 286 |
| Infiniti | Q60 | 2014–2022 | 287 |
| Infiniti | Q70 | 2012–2022 | 288 |
| Infiniti | QX50 | 2014–2026 | 289 |
| Infiniti | QX60 | 2014–2027 | 290 |
| Infiniti | QX70 | 2012–2019 | 291 |
| Infiniti | QX80 | 2014–2027 | 292 |
| Isuzu | D-Max | 2004–2026 | 293 |
| Isuzu | D-Max V-Cross | 2025 | 294 |
| Isuzu | Elf | 1990–2024 | 295 |
| Isuzu | Forward | 1990–2025 | 296 |
| Isuzu | MU-X | 2013–2026 | 297 |
| Isuzu | NPR | 1990–2022 | 298 |
| Isuzu | NQR | 1999–2022 | 299 |
| Isuzu | Rodeo | 1990–2013 | 300 |
| Isuzu | Trooper | 1990–2022 | 301 |
| JAC | 8 Pro | 2023–2025 | 302 |
| JAC | E-JS4 | 2023–2024 | 303 |
| JAC | E30X | 2025 | 304 |
| JAC | IEV7S | 2019–2022 | 305 |
| JAC | J2 | 2011–2015 | 306 |
| JAC | J3 | 2010–2015 | 307 |
| JAC | J6 | 2010–2015 | 308 |
| JAC | N55 | 2025 | 309 |
| JAC | N60 | 2025–2026 | 310 |
| JAC | N90 | 2025–2026 | 311 |
| JAC | T9 | 2024–2026 | 312 |
| Jaecoo | J5 | 2026 | 313 |
| Jaecoo | J7 | 2024–2026 | 314 |
| Jaecoo | Jaecoo 5 | 2025 | 315 |
| Jaecoo | Jaecoo 7 | 2024–2026 | 316 |
| Jaecoo | Jaecoo 8 PHEV | 2026 | 317 |
| Jeep | Cherokee | 1990–2027 | 318 |
| Jeep | Compass | 2006–2027 | 319 |
| Jeep | Gladiator | 2019–2027 | 320 |
| Jeep | Grand Cherokee | 1992–2027 | 321 |
| Jeep | Grand Cherokee L | 2021–2027 | 322 |
| Jeep | Renegade | 2014–2026 | 323 |
| Jeep | Wagoneer | 1990–2025 | 324 |
| Jeep | Wrangler | 1990–2027 | 325 |
| Jeep | Wrangler Unlimited | 2007–2026 | 326 |
| Jetour | Dashing | 2024–2026 | 327 |
| Jetour | Kaiyi | 2025 | 328 |
| Jetour | T1 | 2025–2026 | 329 |
| Jetour | T2 | 2024–2026 | 330 |
| Jetour | VT9 | 2025–2026 | 331 |
| Jetour | X70 Plus | 2024–2025 | 332 |
| Kia | Bongo | 1997–2026 | 333 |
| Kia | Carens | 2000–2023 | 334 |
| Kia | Carnival | 2000–2027 | 335 |
| Kia | Ceed | 2006–2026 | 336 |
| Kia | Cerato | 2004–2026 | 337 |
| Kia | Forte | 2010–2026 | 338 |
| Kia | K4 | 2025–2027 | 339 |
| Kia | K5 | 2021–2027 | 340 |
| Kia | Morning | 2011–2015 | 341 |
| Kia | Niro | 2016–2027 | 342 |
| Kia | Optima | 2001–2024 | 343 |
| Kia | Picanto | 2004–2026 | 344 |
| Kia | Rio | 2000–2025 | 345 |
| Kia | Sedona | 1997–2021 | 346 |
| Kia | Seltos | 2019–2027 | 347 |
| Kia | Sonet | 2025–2026 | 348 |
| Kia | Sorento | 2001–2027 | 349 |
| Kia | Soul | 2001–2026 | 350 |
| Kia | Sportage | 1994–2027 | 351 |
| Kia | Stonic | 2017–2026 | 352 |
| Kia | Telluride | 2020–2027 | 353 |
| Land Rover | Defender | 1990–2027 | 354 |
| Land Rover | Defender 90 | 1995–2026 | 356 |
| Land Rover | Defender 110 | 1996–2026 | 355 |
| Land Rover | Discovery | 1990–2027 | 357 |
| Land Rover | Discovery Sport | 2014–2027 | 358 |
| Land Rover | LR2 | 2008–2015 | 359 |
| Land Rover | LR4 | 2010–2016 | 360 |
| Land Rover | Range Rover | 1990–2027 | 361 |
| Land Rover | Range Rover Evoque | 1999–2027 | 362 |
| Land Rover | Range Rover Sport | 1993–2027 | 363 |
| Land Rover | Range Rover Velar | 2016–2027 | 364 |
| Lexus | CT 200h | 2011–2022 | 365 |
| Lexus | ES | 1990–2027 | 366 |
| Lexus | ES 300h | 2013–2026 | 367 |
| Lexus | GS 350 | 2005–2020 | 368 |
| Lexus | GX | 2003–2026 | 369 |
| Lexus | GX 550 | 2024–2026 | 370 |
| Lexus | IS | 2001–2027 | 371 |
| Lexus | IS 250 | 2005–2016 | 372 |
| Lexus | IS 300 | 2001–2025 | 373 |
| Lexus | IS 350 | 2005–2024 | 374 |
| Lexus | LS | 1990–2027 | 375 |
| Lexus | LX | 1996–2027 | 376 |
| Lexus | LX 570 | 2008–2021 | 377 |
| Lexus | LX 600 | 2022–2026 | 378 |
| Lexus | NX | 2014–2027 | 379 |
| Lexus | NX 300 | 2014–2022 | 380 |
| Lexus | RX | 1999–2027 | 381 |
| Lexus | RX 350 | 2006–2026 | 382 |
| Lexus | RX 450h | 2009–2026 | 383 |
| Lexus | RX 500h | 2023–2025 | 384 |
| Lexus | UX | 2019–2027 | 385 |
| Lincoln | Aviator | 2003–2027 | 386 |
| Lincoln | Corsair | 2020–2027 | 387 |
| Lincoln | MKX | 2007–2019 | 388 |
| Lincoln | MKZ | 2007–2020 | 389 |
| Lincoln | Nautilus | 2019–2027 | 390 |
| Lincoln | Navigator | 1998–2027 | 391 |
| Mahindra | Bolero | 2023–2025 | 392 |
| Mahindra | Bolero Neo | 2025 | 393 |
| Mahindra | KUV 100 | 2020–2021 | 394 |
| Mahindra | Pikup | 2013–2025 | 395 |
| Mahindra | Scorpio | 2015–2024 | 396 |
| Mahindra | Scorpio N | 2023–2026 | 397 |
| Mahindra | Thar | 2023–2025 | 398 |
| Mahindra | XUV 500 | 2012–2021 | 399 |
| Mazda | 2 | 2003–2025 | 400 |
| Mazda | 3 | 1992–2026 | 401 |
| Mazda | 5 | 1993–2026 | 403 |
| Mazda | 6 | 2002–2026 | 404 |
| Mazda | 323 | 1990–2018 | 402 |
| Mazda | 626 | 1990–2016 | 405 |
| Mazda | B-Series | 1990–2010 | 406 |
| Mazda | BT-50 | 2006–2026 | 407 |
| Mazda | CX-3 | 2014–2026 | 408 |
| Mazda | CX-5 | 2007–2027 | 409 |
| Mazda | CX-8 | 2017–2026 | 410 |
| Mazda | CX-9 | 2007–2026 | 411 |
| Mazda | CX-90 | 2023–2027 | 412 |
| Mazda | Demio | 1992–2022 | 413 |
| Mazda | MPV | 1990–2021 | 414 |
| Mazda | Premacy | 1999–2022 | 415 |
| Mazda | Tribute | 2000–2019 | 416 |
| Mercedes-Benz | A-Class | 1993–2026 | 417 |
| Mercedes-Benz | AMG GT | 2015–2026 | 418 |
| Mercedes-Benz | B-Class | 2003–2026 | 419 |
| Mercedes-Benz | C-Class | 1990–2026 | 420 |
| Mercedes-Benz | CLA-Class | 2012–2027 | 421 |
| Mercedes-Benz | CLS | 2005–2026 | 422 |
| Mercedes-Benz | E-Class | 1990–2027 | 423 |
| Mercedes-Benz | G 63 AMG | 2015–2027 | 424 |
| Mercedes-Benz | G-Class | 1990–2027 | 425 |
| Mercedes-Benz | GL-Class | 1997–2025 | 426 |
| Mercedes-Benz | GLA-Class | 2008–2026 | 427 |
| Mercedes-Benz | GLB-Class | 2020–2026 | 428 |
| Mercedes-Benz | GLC-Class | 2015–2027 | 429 |
| Mercedes-Benz | GLE-Class | 2015–2027 | 430 |
| Mercedes-Benz | GLK-Class | 2016–2020 | 431 |
| Mercedes-Benz | GLS | 2016–2026 | 432 |
| Mercedes-Benz | ML-Class | 1997–2016 | 433 |
| Mercedes-Benz | S-Class | 1991–2027 | 434 |
| Mercedes-Benz | Sprinter | 1992–2027 | 435 |
| Mercedes-Benz | V-Class | 1996–2026 | 436 |
| Mercedes-Benz | Vito | 1996–2026 | 437 |
| MG | 3 | 2013–2026 | 438 |
| MG | 4 | 2022–2026 | 439 |
| MG | 5 | 2020–2025 | 440 |
| MG | 6 | 2003–2019 | 441 |
| MG | Astor | 2024–2026 | 442 |
| MG | Cyberster | 2024–2026 | 443 |
| MG | Gloster | 2024 | 444 |
| MG | Hector | 2023–2026 | 445 |
| MG | HS | 2019–2026 | 446 |
| MG | Marvel R | 2022–2023 | 447 |
| MG | S5 | 2025–2026 | 448 |
| MG | ZS | 2001–2026 | 449 |
| MINI | Clubman | 2007–2026 | 450 |
| MINI | Cooper | 1990–2026 | 451 |
| MINI | Cooper Convertible | 2004–2027 | 452 |
| MINI | Cooper S | 2002–2026 | 453 |
| MINI | Cooper SE | 2019–2026 | 454 |
| MINI | Countryman | 2000–2027 | 455 |
| MINI | John Cooper Works | 2003–2026 | 456 |
| MINI | One | 1995–2026 | 457 |
| Mitsubishi | ASX | 2010–2026 | 458 |
| Mitsubishi | Canter | 1990–2025 | 459 |
| Mitsubishi | Colt | 1990–2026 | 460 |
| Mitsubishi | Delica | 1990–2026 | 461 |
| Mitsubishi | Eclipse Cross | 2017–2026 | 462 |
| Mitsubishi | Galant | 1990–2025 | 463 |
| Mitsubishi | L200 | 1990–2023 | 464 |
| Mitsubishi | Lancer | 1990–2026 | 465 |
| Mitsubishi | Lancer Evolution | 1996–2015 | 466 |
| Mitsubishi | Mirage | 1990–2026 | 467 |
| Mitsubishi | Outlander | 2002–2027 | 468 |
| Mitsubishi | Outlander Sport | 2011–2027 | 469 |
| Mitsubishi | Pajero | 1990–2026 | 470 |
| Mitsubishi | Pajero Sport | 1998–2024 | 471 |
| Mitsubishi | Space Star | 1995–2025 | 472 |
| Mitsubishi | Xpander | 2020–2026 | 473 |
| Nissan | Altima | 1993–2027 | 474 |
| Nissan | Armada | 2002–2027 | 475 |
| Nissan | Frontier | 1998–2027 | 476 |
| Nissan | Juke | 2010–2026 | 477 |
| Nissan | Kicks | 2016–2026 | 478 |
| Nissan | March | 1991–2026 | 479 |
| Nissan | Maxima | 1990–2023 | 480 |
| Nissan | Micra | 1990–2026 | 481 |
| Nissan | Murano | 2002–2027 | 482 |
| Nissan | Navara | 1990–2026 | 483 |
| Nissan | Note | 2001–2025 | 484 |
| Nissan | NP300 | 2008–2017 | 485 |
| Nissan | NV200 | 2009–2026 | 486 |
| Nissan | Pathfinder | 1990–2027 | 487 |
| Nissan | Patrol | 1990–2026 | 488 |
| Nissan | Qashqai | 1996–2026 | 489 |
| Nissan | Rogue | 2008–2027 | 490 |
| Nissan | Sentra | 1990–2027 | 491 |
| Nissan | Serena | 1991–2026 | 492 |
| Nissan | Tiida | 2004–2017 | 493 |
| Nissan | Vanette | 1990–2026 | 494 |
| Nissan | Versa | 2007–2026 | 495 |
| Nissan | X-Trail | 1995–2026 | 496 |
| Omoda | C5 | 2024–2026 | 497 |
| Omoda | E5 | 2024–2026 | 498 |
| Omoda | Omoda 5 | 2024–2025 | 499 |
| Omoda | Omoda 7 | 2025 | 500 |
| Omoda | Omoda 9 | 2025–2026 | 501 |
| Opel | Astra | 1993–2026 | 502 |
| Opel | Combo | 1999–2026 | 503 |
| Opel | Corsa | 1990–2026 | 504 |
| Opel | Frontera | 1997–2026 | 505 |
| Opel | Grandland | 2018–2026 | 506 |
| Opel | Insignia | 2008–2009, 2016–2023 | 507 |
| Opel | Meriva | 2003–2018 | 508 |
| Opel | Mokka | 2012–2026 | 509 |
| Opel | Mokka X | 2016–2020 | 510 |
| Opel | Vectra | 1992–2014 | 511 |
| Opel | Vivaro | 2001–2026 | 512 |
| Opel | Zafira | 1999–2025 | 513 |
| Peugeot | 205 | 1990–2024 | 515 |
| Peugeot | 206 | 1993–2021 | 516 |
| Peugeot | 207 | 1996–2018 | 517 |
| Peugeot | 208 | 2012–2026 | 518 |
| Peugeot | 301 | 2012–2022 | 520 |
| Peugeot | 307 | 2000–2023 | 521 |
| Peugeot | 308 | 2001–2026 | 522 |
| Peugeot | 408 | 2010–2026 | 523 |
| Peugeot | 508 | 2010–2025 | 525 |
| Peugeot | 2008 | 2004–2026 | 514 |
| Peugeot | 3008 | 2008–2026 | 519 |
| Peugeot | 5008 | 2009–2026 | 524 |
| Peugeot | Bipper | 2008–2019 | 526 |
| Peugeot | Boxer | 1992–2026 | 527 |
| Peugeot | Expert | 1993–2026 | 528 |
| Peugeot | Partner | 1996–2026 | 529 |
| Peugeot | Rifter | 2010–2025 | 530 |
| Peugeot | Traveller | 2016–2026 | 531 |
| Porsche | 911 | 1990–2027 | 532 |
| Porsche | Boxster | 1993–2024 | 533 |
| Porsche | Cayenne | 2002–2027 | 534 |
| Porsche | Macan | 2014–2027 | 535 |
| Porsche | Panamera | 2009–2027 | 536 |
| Porsche | Taycan | 2020–2027 | 537 |
| Renault | Arkana | 2021–2025 | 538 |
| Renault | Austral | 2022–2026 | 539 |
| Renault | Captur | 2013–2026 | 540 |
| Renault | Clio | 1990–2026 | 541 |
| Renault | Duster | 2011–2026 | 542 |
| Renault | Espace | 1990–2026 | 543 |
| Renault | Kangoo | 1997–2026 | 544 |
| Renault | Kwid | 2017–2026 | 545 |
| Renault | Laguna | 1994–2022 | 546 |
| Renault | Master | 1990–2026 | 547 |
| Renault | Megane | 1991–2026 | 548 |
| Renault | Sandero | 2007–2024 | 549 |
| Renault | Scenic | 1998–2025 | 550 |
| Renault | Talisman | 2015–2024 | 551 |
| Renault | Trafic | 1990–2026 | 552 |
| Renault | Twingo | 1993–2025 | 553 |
| SEAT | Alhambra | 1996–2023 | 554 |
| SEAT | Altea | 2004–2016 | 555 |
| SEAT | Arona | 2017–2026 | 556 |
| SEAT | Ateca | 2016–2026 | 557 |
| SEAT | Ibiza | 1990–2026 | 558 |
| SEAT | Leon | 2000–2026 | 559 |
| SEAT | Tarraco | 2018–2025 | 560 |
| SEAT | Toledo | 1991–2020 | 561 |
| Skoda | Citigo | 2011–2022 | 562 |
| Skoda | Enyaq | 2021–2025 | 563 |
| Skoda | Fabia | 2000–2026 | 564 |
| Skoda | Kamiq | 2019–2026 | 565 |
| Skoda | Karoq | 2017–2026 | 566 |
| Skoda | Kodiaq | 2016–2026 | 567 |
| Skoda | Octavia | 1997–2026 | 568 |
| SsangYong | Actyon | 2006–2025 | 569 |
| SsangYong | Actyon Sport | 2006–2019 | 570 |
| SsangYong | G4 Rexton | 2017–2025 | 571 |
| SsangYong | Korando | 1997–2025 | 572 |
| SsangYong | Musso | 1995–2025 | 573 |
| SsangYong | Tivoli | 2015–2025 | 574 |
| Subaru | Ascent | 2019–2027 | 575 |
| Subaru | B9 Tribeca | 2006–2014 | 576 |
| Subaru | BRZ | 2012–2027 | 577 |
| Subaru | Crosstrek | 2016–2027 | 578 |
| Subaru | Forester | 1994–2027 | 579 |
| Subaru | Impreza | 1990–2027 | 580 |
| Subaru | Legacy | 1990–2026 | 581 |
| Subaru | Outback | 1992–2027 | 582 |
| Subaru | WRX | 1993–2027 | 583 |
| Subaru | XV | 2010–2026 | 584 |
| Suzuki | Alto | 1990–2026 | 585 |
| Suzuki | Baleno | 1995–2023 | 586 |
| Suzuki | Carry | 1990–2026 | 587 |
| Suzuki | Celerio | 2014–2022 | 588 |
| Suzuki | Grand Vitara | 1998–2026 | 589 |
| Suzuki | Ignis | 2000–2026 | 590 |
| Suzuki | Jimny | 1990–2026 | 591 |
| Suzuki | S-Cross | 2015–2026 | 592 |
| Suzuki | Swift | 1990–2026 | 593 |
| Suzuki | SX4 | 1997–2026 | 594 |
| Suzuki | Vitara | 1990–2026 | 595 |
| Suzuki | Wagon R | 1995–2022 | 596 |
| Suzuki | XL7 | 2003–2026 | 597 |
| Tesla | Model 3 | 2017–2027 | 598 |
| Tesla | Model S | 2012–2026 | 599 |
| Tesla | Model X | 2016–2026 | 600 |
| Tesla | Model Y | 2020–2027 | 601 |
| Toyota | 4Runner | 1990–2027 | 602 |
| Toyota | Allion | 2001–2023 | 603 |
| Toyota | Alphard | 2002–2026 | 604 |
| Toyota | Aqua | 2007–2025 | 605 |
| Toyota | Auris | 1998–2014, 2016–2020 | 606 |
| Toyota | Avalon | 1995–2022 | 607 |
| Toyota | Avanza | 2015–2024 | 608 |
| Toyota | Avensis | 1991–2011, 2013–2014, 2016–2022 | 609 |
| Toyota | C-HR | 2012–2027 | 610 |
| Toyota | Camry | 1990–2004, 2006–2009, 2011, 2013–2014, 2016–2017, 2019, 2021–2027 | 611 |
| Toyota | Coaster | 1990–2025 | 612 |
| Toyota | Corolla | 1990–2003, 2005–2007, 2009, 2011, 2013–2014, 2016–2017, 2019, 2021–2027 | 613 |
| Toyota | Corolla Altis | 2015–2026 | 614 |
| Toyota | Corolla Cross | 2021–2027 | 615 |
| Toyota | Corolla Hatchback | 1990–2027 | 616 |
| Toyota | Crown | 1990–2027 | 617 |
| Toyota | Dyna | 1990–2026 | 618 |
| Toyota | Estima | 1990–2026 | 619 |
| Toyota | FJ Cruiser | 2006–2024 | 620 |
| Toyota | Fortuner | 2009–2026 | 621 |
| Toyota | Harrier | 1995–2026 | 622 |
| Toyota | Hiace | 1990–2019, 2021–2026 | 623 |
| Toyota | Highlander | 2000–2007, 2009–2011, 2013–2014, 2016–2019, 2021–2027 | 624 |
| Toyota | Hilux | 1990–2014, 2016–2019, 2021, 2023–2026 | 625 |
| Toyota | Hilux SW4 | 1992–2026 | 626 |
| Toyota | Innova | 2015–2026 | 627 |
| Toyota | Kluger | 2000–2025 | 628 |
| Toyota | Land Cruiser | 1990–2007, 2009–2014, 2016–2027 | 629 |
| Toyota | Land Cruiser (120 Series) | 2003–2009 | 630 |
| Toyota | Land Cruiser (150 Series) | 2010–2025 | 631 |
| Toyota | Land Cruiser (200 Series) | 2008–2017 | 632 |
| Toyota | Land Cruiser Prado | 2015–2026 | 633 |
| Toyota | Mark X | 2011–2025 | 634 |
| Toyota | Noah | 1996–2026 | 635 |
| Toyota | Passo | 2004–2022 | 636 |
| Toyota | Premio | 1996–2016 | 637 |
| Toyota | Previa | 1990–2025 | 638 |
| Toyota | Prius | 1995–2027 | 639 |
| Toyota | Probox | 2002–2023 | 640 |
| Toyota | Raize | 2019–2024 | 641 |
| Toyota | RAV4 | 1993–2001, 2003, 2005–2007, 2009, 2011, 2013–2014, 2016–2017, 2019, 2021–2027 | 642 |
| Toyota | Rush | 2005–2024 | 643 |
| Toyota | Sienna | 1995–2027 | 644 |
| Toyota | Tacoma | 1995–2027 | 645 |
| Toyota | TownAce | 1990–2025 | 646 |
| Toyota | Tundra | 1995–2027 | 647 |
| Toyota | Vellfire | 2007–2026 | 648 |
| Toyota | Venza | 2009–2026 | 649 |
| Toyota | Vios | 2015–2026 | 650 |
| Toyota | Vitz | 1995–2026 | 651 |
| Toyota | Voxy | 2001–2026 | 652 |
| Toyota | Wish | 2001–2026 | 653 |
| Toyota | Yaris | 1993–2005, 2007, 2009, 2011, 2014, 2016–2017, 2019–2026 | 654 |
| Volkswagen | Amarok | 2010–2026 | 655 |
| Volkswagen | Beetle | 1990–2026 | 656 |
| Volkswagen | Caddy | 1990–2026 | 657 |
| Volkswagen | Caravelle | 1990–2026 | 658 |
| Volkswagen | Golf | 1990–2026 | 659 |
| Volkswagen | Multivan | 1990–2026 | 660 |
| Volkswagen | Passat | 1990–2026 | 661 |
| Volkswagen | Polo | 1990–2026 | 662 |
| Volkswagen | Sharan | 1995–2023 | 663 |
| Volkswagen | T-Roc | 2003–2026 | 664 |
| Volkswagen | Tiguan | 2007–2027 | 665 |
| Volkswagen | Touareg | 2002–2026 | 666 |
| Volkswagen | Touran | 1991–2026 | 667 |
| Volkswagen | Transporter | 1990–2026 | 668 |
| Volvo | EX30 | 2023–2027 | 669 |
| Volvo | S60 | 2000–2026 | 670 |
| Volvo | S90 | 1997–2027 | 671 |
| Volvo | V40 | 1990–2024 | 672 |
| Volvo | V60 | 2001–2026 | 673 |
| Volvo | V70 | 1995–2023 | 674 |
| Volvo | V90 | 1997–2026 | 675 |
| Volvo | XC40 | 2005–2027 | 676 |
| Volvo | XC60 | 2008–2027 | 677 |
| Volvo | XC90 | 2002–2027 | 678 |
