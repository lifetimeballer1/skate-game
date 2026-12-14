# Loot and loot tables: draft 1

Status: design only. Nothing in `web/game.js` reads this yet. It is written to
be implementable without new map records: every node comes from a record that
already exists in `data/world/businesses.json`, so a shop's board and its loot
always agree.

Companion: `docs/LORE.md` (Quiet Week, the Charter, the runners). The loot is
the runner's job made into points.

## 1. What loot is for

1. **Give the town a reason to be ridden, not just tricked.** Today the score
   is tricks only, so the map is a backdrop. Loot makes a place worth going to.
2. **Make the combo a route choice, not a reflex.** A pickup refreshes the
   combo timer, so the chain survives the ride between rails.
3. **Make the bag a risk.** Carrying weight costs speed; a bail spills it. The
   last 30 seconds become a decision: fill the bag or get home light.
4. **Stay honest.** No real brand, no real person's goods, no invented fact
   about the real town; only what the real place's *kind* plausibly holds,
   invented.

**The 30% rule.** A made session (2,500) should be about 70% tricks and about
30% loot. Loot must never let a rider buy a score without skating: the bag is
small, each node pays once, and every pickup still needs a trick or a line to
reach.

## 2. The loop in a 2:00 run

```
spawn -> nearest node (arrow) -> pickup (points x combo, bag +1, combo timer
refreshed) -> trick between nodes -> next node -> ... -> bell rings
  -> bag delivered: value x 1.5 inside the Town Hall ring, x 1.0 elsewhere
```

- **Pickup.** Ride within 2.5 m of a node with a free slot and it is taken.
  No button: the pickup is part of the line, so it never breaks a combo.
- **Points.** `value × comboMult()` on pickup, plus `comboTimer = 4.0 s`, the
  same refresh a trick gives. The existing `award()` does both already.
- **Bag full.** The arrow switches to the Town Hall and reads "bag full — home".
  Trick points keep coming; pickups do not until a slot frees.
- **Bail.** As now: combo lost, −25. Plus one item spills (the newest) and can
  be picked up again if the rider turns around. That is the cost of weight.
- **Bell.** The bag is delivered automatically. No return trip is forced; a
  rider near the Town Hall just gets the 1.5.

## 3. Rides and the bag

| Ride | Slots | Note |
|---|---|---|
| Skate | 4 | the score-chaser's ride: fast, quiet, tiny bag |
| Bike | 6 | the courier's ride: one more item, no hop needed for speed |
| Sedan | 10 | loud. Phase 2: draws the Stillness |
| SUV | 12 | loud, stable on the hills |
| Pickup | 14 | the delivery run: fill it and finish at the Town Hall |

**Mass.** Each item carries `mass` in rough kilos. Effects, kept simple enough
for the current physics: acceleration × `1/(1 + bagMass/20)`, top speed
−0.4 m/s per kg, and the DEM's grade already does the rest (a loaded climb is
where the pickup feels heavy). Nothing else about the ride changes.

## 4. Tiers and values

| Tier | Points | Mass (kg) | Where it sits |
|---|---|---|---|
| Common | 20–40 | 0.5–1.5 | storefront racks, bins, benches: on the line |
| Uncommon | 50–80 | 1.0–2.5 | behind the storefronts, forecourts, yards |
| Rare | 120–180 | 2.0–3.5 | storage units, the vault, the cemetery edge, uphill |
| Unique | 400 | 3.0–5.0 | the three keys, once per town, forever |

**Difficulty is real terrain, not a modifier.** The DEM already makes a loaded
climb slow and a loaded descent fast, so placement is the difficulty: a node
over the crest on Turner Lindsey costs more than a node on the flat strip.
Nothing new has to be simulated to make that true.

## 5. The tables

Every table is drawn from records that exist. `draws` is how many items a
building of that kind yields per run; each entry has `weight` out of 100.

### Commerce and fuel

| Table | Building kinds | Entries (tier, weight) |
|---|---|---|
| `fuel` | fuel | diesel can (common 45), jerry can (uncommon 30), hand-pump key (rare 20), dry can, empty (common 5) |
| `pantry` | convenience, variety_store | tinned food (common 40), batteries (common 25), blankets (uncommon 20), salt bag (uncommon 10), boxed goods (common 5) |
| `kitchen` | fast_food, restaurant | coffee (common 35), flour (common 30), fryer oil (uncommon 25), recipe cards (rare 10) |
| `parts` | car_parts, tyres | bearings (common 35), wheel set (uncommon 30), socket set (uncommon 20), brake pads (common 10), a whole axle (rare 5) |
| `the_vault` | bank | coin rolls (common 50), tin box (uncommon 25), the ledger (rare 25). Coin rolls pay 5 points: money is worthless here |
| `clinic` | dentist, and the high school's front office | gauze (common 40), antibiotics (rare 30), a tooth in a jar (common 30: pays 40 points, mass 0.1, and the Charter log says nothing) |

### Civic

| Table | Building kinds | Entries |
|---|---|---|
| `services` | church, library | candles (common 40), hymn book (common 25), a map of the county (uncommon 25), a seed box (rare 10) |
| `the_log` | townhall | ration cards (uncommon 50), the Charter's seal (rare 30), the log book (rare 20) |
| `schoolyard` | school | gym mats (common 40), chalk (common 30), a whistle (common 20), a trophy with no mascot on it (rare 10) |
| `billiards` | billiards | chalk (common 45), a cue (common 35), the radio valve (unique 20) |

### Outdoors

| Table | Building kinds | Entries |
|---|---|---|
| `park_kit` | park, state_park | firewood (common 35), a lure (common 30), a hose (uncommon 25), a picnic set (rare 10) |
| `the_units` | storage | a bicycle wheel (common 30), a generator (rare 25), a locked unit (uncommon 30: needs the key), somebody's whole life (rare 15) |
| `wash` | car_wash | water can (common 55, mass 3), soap (common 30), a pressure hose (uncommon 15) |
| `the_stones` | cemetery | a trowel (common 40), cut flowers (common 40), an unaddressed letter (unique 20) |

### Houses and outbuildings

| Table | Building class | Entries |
|---|---|---|
| `household` | house, garage | garden produce (common 45), hand tools (common 30), a bicycle wheel (uncommon 20), a jar of coins (rare 5) |
| `the_barn` | barn, industrial | feed sack (common 40), rope (common 30), a hand pump (uncommon 25), a tractor battery (rare 5) |
| `shopfloor` | retail (unnamed shops) | boxed goods (common 60), a coat (common 30), a cash box (uncommon 10) |

### The three keys (unique, one per town, stay got)

| Item | Where | What it does |
|---|---|---|
| Hand-pump key | `fuel` table, one of the stations | starts Bluebird Fuel's pump: the fiction's fuel line opens, and the node keeps paying a steady diesel can |
| The radio valve | `billiards` table | Corner Pocket's radio plays for good. A story flag, plus the best single payout in the town |
| Cypress Mini key | `the_units` table | one locked unit, and the only place a generator sits |

They persist in `localStorage` beside the best score, so they are found once
and never roll again. That is the only progression outside the run.

## 6. Nodes in the world

- **Where.** One node per business record, anchored on the road-facing facade
  of that building: the same `street` face `game.js` already finds for the
  fascia board, set at `base + 1.2 m` and 1.4 m out from the wall. No new
  placement rules and no risk of a node inside a wall.
- **Yard caches.** The review section's measured lots (`1214`…`1295`) take one
  yard cache each from `household`, at the driveway head, clear of the road
  centreline and the building footprint by the existing guards.
- **How many.** About 30 business nodes plus about 8 yard caches: enough that a
  2:00 route meets 6–9 of them without trying, not so many that the map is
  paved with pickups.
- **One roll per run, fixed per record.** Each record's entry is rolled once,
  seeded from its id, and stays the same every run. The town does not reshuffle,
  so a score is reproducible and a rider can learn "the outlet always has boxed
  goods". No live random tables.
- **The visual.** A small, drawn crate or can or box, in the same flat style as
  the props, in the **extras** mesh with the rails and ledges. Loot is fiction,
  so it obeys the same switch: AGENTS.md says gameplay additions are flagged,
  not passed off as real objects.

## 7. Data and build path

Two new files, one authored and one generated:

- `data/world/loot_tables.json` — **authored fiction**, not measured data. It
  carries no `src`/`conf`, because it claims nothing about the real world; each
  entry carries the real `kind` it derives from, so the honesty chain is kept by
  construction. This is the one exception to "overrides.json is the only
  hand-edited file", and it needs the user's OK before it lands.
- `web/loot.js` — generated by `scripts/export_web_town.py` from the table file
  plus `businesses.json`, in the same shape as `web/businesses.js`, so the
  browser holds numbers and never a table it has to interpret.

```json
{
  "schema": 1,
  "note": "Fiction. Derived from the real kind of each business, invented contents.",
  "rides":   { "skate": {"slots": 4}, "bike": {"slots": 6}, "car": {"slots": 10},
               "pickup": {"slots": 14}, "suv": {"slots": 12} },
  "delivery": { "ring_m": 30, "mult": 1.5 },
  "tables": {
    "fuel": { "draws": 2, "entries": [
      {"id": "diesel_can", "tier": "common",  "points": 40, "mass": 2.0, "weight": 45},
      {"id": "jerry_can",  "tier": "uncommon","points": 65, "mass": 2.5, "weight": 30},
      {"id": "pump_key",   "tier": "rare",    "points": 160,"mass": 0.3, "weight": 20,
       "unique": "pump_key"},
      {"id": "dry_can",    "tier": "common",  "points": 20, "mass": 2.0, "weight": 5}
    ]}
  },
  "by_kind":  { "fuel": "fuel", "billiards": "billiards", "storage": "the_units" },
  "by_class": { "house": "household", "barn": "the_barn", "retail": "shopfloor" }
}
```

**Verification.** `tests/test_loot_tables.py`, in the style of
`tests/test_world_data.py`: every business kind and every building class has a
table; every table's weights sum to 100; every tier fits its points and mass
band; every `by_kind` key exists in `businesses.json`; no entry string matches a
real brand name; each unique appears exactly once across all tables.

## 8. What the rider sees

- A **bag strip** under the score: one small mark per slot, filled and empty.
- The existing arrow (`#spot-hint`) points at the nearest node with a free slot,
  and switches to the Town Hall, reading "bag full — home", when there is none.
  One target picker replaces the rail-only one that is there now.
- A pickup toast: `Diesel can  +120  x3`.
- At the bell, the end screen gains one line: `Delivered: 4 items, +390`, and
  the bag strip empties in front of the rider.

## 9. Balance check

- Pickup: value 20–80 × combo 1–8. A route of 8 pickups averaging 50 at an
  average x2.5 pays 1,000; a careful route with the combo held at x6 pays more,
  a sloppy one less. Delivery at ×1.5 on a last three of ~120 adds ~180.
- Tricks in the same run, at the current `30 + air×70 + spin×0.45`: ten clean
  landings pay roughly 1,500–1,800.
- So loot lands at 800–1,200 of the 2,500 target: the 30% band. It is reached by
  riding more ground, not by grinding one shop.
- Against the clock: 2:00 covers about 1.2 km at a skate's brisk pace. That is
  the strip and downtown; the far yard caches are a pickup run, not a board run.

## 10. What this deliberately does not do

- No enemies, no combat, no Stillness chasing a bag. If the noise idea is ever
  built, it is a separate system and it is phase 2.
- No shop economics, no prices, no ration arithmetic. The Charter is lore, not a
  simulation.
- No new buildings, no new map records, no vehicle or prop added to the world.
- No real brand, real person or real event inside any entry.

## 11. Open decisions

1. **The hand-edited file.** May `data/world/loot_tables.json` be the second
   hand-edited file in the world data, with the reason written into
   `data/world/README.md`? (Alternative: author the tables inside
   `scripts/build_world_data.py`, which keeps the rule and makes the tables
   harder to read.)
2. **Fixed or rerolled per run.** This draft says fixed, for reproducible scores.
   Say if you want the town to reshuffle.
3. **The bag.** Is a small inventory wanted at all, or should loot pay on pickup
   with no bag, no mass and no spill? That is simpler and loses the last-30-
   seconds decision.
4. **The three keys.** Keep them, or is a one-off payout across runs too much
   progression for a skate game?
5. **Names.** The tier names (common, uncommon, rare, unique) are mechanical. If
   the town should name them, it would say `everyday`, `good`, `rare`, `the
   good stuff`.
