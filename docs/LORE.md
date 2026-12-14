# Lore and story: draft 1

Status: planning only. The game's **Story** panel (`web/lore.js`) shows this
file as it is, and nothing else in the game uses it. It is a working bible: it
changes as the user and the local decide things. Every real place named here
keeps the game name from `data/world/businesses.json`, and every person is
invented.

## 1. The premise, from five angles

The user offered two starting points: a post-World-War-3 world, or a virus
outbreak. Here is how each one reads from each seat at the table.

**The player (a skater on a 2:00 run).** The run needs a reason to be two
minutes long and to end. A run that ends at dusk, a supply route with a
deadline, or a window when the streets are safe works. A world with no deadline
gives free skate, which already exists and needs no story.

**The game design (what the controls already say).** Ollies, grinds on rails,
speed, a combo that breaks on a bail, and a board or bike as the fastest thing
on the street. A world where a board is the fastest, quietest way across town
fits the controls better than any war does. Sound matters: the game already
synthesises a roll that follows speed. If the roll can attract trouble, the
sound becomes a choice.

**The real town and its people.** Rogersville is a real place with a real
Town Hall, a real high school, real churches and a real cemetery. The README
says the project is a reconstruction for a local, who scores it. A story where
the town dies, or where a real building becomes a zombie hub, will land badly
with a neighbour who knows the place. The safer and more interesting choice is
a town that survives, changed, and where the losses are off-stage and
unnamed. The cemetery is the one place where the dead are shown, and only as
stones with no names read aloud.

**The copyright and scope rules.** A war has real states and real targets, and
this repository allows no real brand, mural or mascot. Naming real cities that
were hit, or real weapons, adds nothing to a skate game and adds risk. Keep the
war as a rumour on a dead radio, with no place names and no real actors. The
outbreak is fiction, so it is free to invent.

**Production (what exists now, and what each option costs).** The map, the
businesses, the signs and the roads already exist as data. A story that reuses
them costs almost nothing: the Pinewood Outlet becomes a looted shell, the
Bluebird Fuel pump becomes the only one still running. A story that needs new
buildings, new vehicles or new faces costs real work in the Blender and data
pipeline. Prefer the story that uses what is there.

## 2. Options compared

| Option | For | Against |
|---|---|---|
| A. Post-WW3 only | Huge stakes, a clear reason the world is empty | Heavy and bleak; needs a war to be shown or named; the copyright and scope risk is high |
| B. Outbreak only | Empty streets fit skating; a familiar, readable threat | Zombie-genre tropes; "chase the sound" can feel cheap if it is not designed well |
| C. Mix: an outbreak in the week the world went quiet (recommended) | The war supplies the cause nobody can confirm; the outbreak supplies the threat; both stay in the background | Two causes can blur; the story must say early which one the player lives with (the outbreak) |

## 3. Recommendation: option C, with a light touch

**Working title for the setting:** Quiet Week. (Alternatives: Long Road,
Turner Lindsey, Dead Air. The title is open.)

**Tone:** a hopeful, slightly eerie small-town survival story, not a horror
game. The player is a runner, not a soldier. The mood is the quiet of a
summer evening, with danger at its edges.

**Core idea:** During one week, the radio went silent, the power went down,
and a sickness began in the county. Nobody in Rogersville knows whether the
war and the sickness are linked. The town keeps going by moving people, food
and fuel along the roads, and the runners (skaters and riders, because cars
need fuel and noise) do that work.

**The rule that makes skating the right answer:** the Stillness, as the
infected are called, turns slow and pale, then goes quiet and walks toward
loud, rolling sound. A board or bike is quiet enough to slip past, and fast
enough to outrun them. A car is loud, so it draws them. A bail is the
dangerous moment: a fall that makes noise near them.

## 4. The event, in order

- **Day 0, "the Week".** The county radio goes dead on a Tuesday. Phones show
  no signal. The grid fails in the afternoon. The last broadcast is a loop of
  an emergency tone with no voice.
- **Days 1 to 4.** Clinic visits rise: people sleep too much, then not at all,
  then stop answering. The first graves are dug in the cemetery's back corner.
- **Day 9, the line.** The county closes US-72 with a barrier and a sign: the
  county's sign, not a brand's. Traffic is turned back at the Bluebird Fuel
  forecourt. The line is still there.
- **Year One.** The Town Hall forms a council and writes the Charter, a short
  set of rules: no one is turned away at the gate, no one walks alone at dusk,
  and every run is logged. The first runners are children and retirees with
  bicycles.
- **Year Two, now.** The player is one of the runners. The town has a
  routine, and the routine is cracking.

## 5. Places (with the game names)

Each place keeps its real name in the data. The game shows its name; the
story uses the game name, so the lore and the boards match.

| In the game | Real data name | Story role |
|---|---|---|
| Rogersville Town Hall | Rogersville Town Hall | Seat of the council and the Charter. The main objective. |
| Cypress Savings Bank | Bank Independent | The vault is the supply store. Money is worthless; the vault holds fuel cans and salt. |
| Bluebird Fuel | Shell (Bluebird Fuel) | The last pump that runs, by hand, on a generator. Fuel is the town's currency. |
| Hearthstone Pizza, Casa Rosita | Pizza Hut, Fiesta Mexicana | The kitchens feed the council runners at dusk. |
| Shoals Tire & Wheel | Rogersville Tire | Tyres and wheel parts are traded here. A skate-wheel shop is a fine side story. |
| Ridgeline Auto Parts, Cypress Auto Supply | Advance Auto Parts, O'Reilly's | Repair benches for the few working vehicles. |
| Sunshine Car Wash | Tiger Wash | Its tanks hold filtered water. The town's water depends on it. |
| Corner Pocket Billiards | The Breakroom Billiards | The radio room. An old man keeps a set tuned for the one station that still talks. |
| First Community Church | First Baptist Church | The bell rings at dusk: the all-clear, or the warning. |
| Lauderdale County High School | Lauderdale County High School | A shelter for children. No mascot, no school logo. |
| City Cemetery | Liberty Cemetery | Where the dead rest. Handled with care: stones only, no gore, no names read aloud. |
| Lakeview Self Storage, Cypress Mini Storage | North Lake Storage, Rogersville Mini Storage | Caches for runners. Locked units hold the things players collect. |
| Rogersville Sports Complex | Rogersville Recreation Park | Landing field for the last supply drops; the bleachers are a lookout. |
| Joe Wheeler State Park | Joe Wheeler State Park | The lake edge. A rumoured safe zone that nobody has reached. |
| Turner Lindsey Road | Turner Lindsey Road | The long road: the main runner route, the one the game is built on. |
| Coleman Drive | Coleman Drive | A narrow, unmarked track that only runners know. A shortcut with risk. |

## 6. Characters (all invented)

- **The runner (player).** Unnamed in the game, or named on the Charter's log.
  Young, fast, carries a message bag and a whistle. Their reason to run is a
  family member on the far side of the line, which keeps each run personal.
- **Ola Pruitt.** Retired postmistress who runs the radio at Corner Pocket. She
  knows every route by heart and gives the runner the day's safe lines.
- **Cal Dunning.** Mechanic at Ridgeline. Keeps two trucks alive on scrap. He
  does not trust the council and says so.
- **Sam Tillman.** Council runner, the same age as the player. The friend who
  asks for one more run.
- **The Charter council.** Three people in the Town Hall. Decent, tired,
  divided on whether to open the line.

## 7. Factions

- **The Charter (council).** Keep the gates, log the runs, share the food.
  Fair, but slow.
- **The Line Keepers.** The county men on US-72 who enforce the barrier. Not
  villains; they fear the other side of it.
- **The Bank Men.** A small group that took the vault and wants to sell the
  fuel outside the Charter. The main antagonists, and human.
- **The Quiet (the infected).** Never explained in full. They are the threat
  and the weather.

## 8. How the lore reads in play

- **Run (2:00).** A supply run. The clock is the dusk bell: the run ends when
  the bell rings. A session target is a quota the council sets.
- **Free skate.** Patrol the town with no bell, no quota. Good for learning
  the map.
- **Grinds on rails and ledges.** Scavenging: the rails are the bike racks and
  the storefront ledges where the runners hop to pick up cargo.
- **Ollies and spin.** Clearing debris, a fallen sign, a stalled car.
- **Bail.** A fall that makes noise. Combo lost, and a risk that nearby
  Stillness turn toward you.
- **Combo multiplier.** The number of drops made without a bail, shown as the
  "runs on the board" count.
- **Cars and bikes.** Loud or quiet rides. A car draws the Stillness; a bike
  does not, but it carries less cargo.
- **Compare (photo spots).** An in-world "look at what it was": a photo of the
  town as it was, shown at each numbered station. Good for the local's photos
  later.
- **Extras (rails and ledges toggle).** A diagnostic in the fiction; the
  rails are the runners' ladders. Keep the on/off switch, as AGENTS.md
  requires; the story just explains it as the runners' marks.

## 9. Tone rules

- No real places are attacked, destroyed or named as the source of the war.
- The town is not a joke. Its people are competent, tired and kind.
- The dead are never shown as gore. The cemetery is quiet, not grim.
- The war stays offstage: a broadcast fragment, a rumour, a map with the
  colours wrong.
- The Stillness are not named after any real group, culture or illness.
- Every fiction element is invented; nothing is traced from a real person's
  story without permission.

## 10. Open questions

These need the user, and for the town, the local.

1. Tone: is the user happy with a hopeful survival story, or do they want it
   darker?
2. Setting name: Quiet Week, or another title?
3. The local: should the lore be shown to the local before the Town Hall or
   the school is used in a story where the town is in danger? (Recommended:
   yes, before any build work starts on the story.)
4. The player: a teenager, an adult, or unnamed? It changes the content and
   the rating.
5. Does the photo run (`docs/PHOTO_LIST.md`) support the story? The photos
   show the town as it is now; the lore needs no photos but benefits from
   them.
6. Is the Stillness a virus, a fungus, a poison, or never explained? The
   recommendation is never explained, only described.

## 11. What this doc does not do

- It does not change any game code, data, record or build.
- It does not add a character, vehicle or building to the map.
- It does not commit or push anything.

If the user agrees with option C, the next step is a short intro card and a
set of in-game signs and boards for the Charter, drawn from the existing data,
with no new map records.
