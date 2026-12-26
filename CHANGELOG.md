# Changelog

Player-facing release notes for Tiny Town. How things behave is in `docs/game-design.md`; budgets and measurements are in `docs/release.md`.

## Unreleased

## v0.10.0 — 2026-12-26

### Added
- A new look for the whole town: buildings, trees, cars and streets at true scale, with real materials, textured grass, tarmac pavements and lights at night. Ponds and pools ripple, fountains run, drakes and hens have feathers of their own, and every kind of bird in the sky has its own shape. Every town opens in it, and yours stays as you built it. To get the old look back, pick Menu → Graphics → Style → Classic; the game reloads to switch.
- Drive a robot round your town. The robot button in the top bar drops it somewhere free: on grass, a path, pavement or a road. Drive with WASD or the arrows, jump with Space, boost with Shift for as long as you like, drag to look round and scroll to zoom. Houses, walls and lamp posts stop it, but it can hop onto a bench or over a low wall, and it drives straight through bushes, hedges and flowers, also the ones round houses, the pool and car parks. Run into a tree and it shakes and drops a few leaves; drive through a swing and its seats fly right over the bar. Behind the cinema a wide staircase ends in mid-air: drive up it and jump. It leaves tracks in the grass, and cars stop for it. Keep one waiting and it honks, then loses its temper, and so does the queue behind it. If it falls in a pond it comes back to the bank. Esc or the round house button takes you back to where you were. The robot never changes your town.
- Pavement comes in two styles, tarmac and stone slabs. Pick one from the strip above the tray, or press V. Slabs lie level with everything round them, and you can drag either style over the other.

### Changed
- In the new look, the shops, the burger bar, the cinema, the church and the bus stop no longer bring paving of their own: they stand on whatever ground you give them. Pave it yourself with either style of pavement. The stadium's surround is tarmac, like the pavement.
- In the new look an empty plot is packed earth instead of a second shade of grass, so the lawns you lay stand out. Road ends, bends, paths and pond banks take on the lawn or the earth round them.
- In the new look, the garden walls, fences and hedges of houses stand right on the edge of their plot, without a strip of grass outside them.
- Bushes and tulips can grow under an oak, one in each of its four cells.
- Street lamps light what stands round them. Grass, tarmac and paving keep their texture in the light, and benches, walls and cars catch it too.

### Fixed
- Hedges and fences on a paved roundabout corner no longer disappear after a reload when you paint the corner back to grass or road. The ones that would stand on the road go at once, and undo brings them back.
- A town that can't be opened is never lost without a word: the title says why, lets you download it, and keeps it when you start a new town.

## v0.9.4 — 2026-11-19

### Changed
- Cars drive on the left. They go round roundabouts clockwise, and turn into and out of car parks from the left-hand lane.

## v0.9.3 — 2026-11-19

### Changed
- Roads and pavement go in a straight line, like fences: a drag follows the row or column you start it along, so a wobbly hand no longer paints a tile or two off to the side. Draw a corner as two drags.
- The cinema and the burger bar no longer bring a paved floor: they stand on whatever ground you build them on, like the houses. The cinema keeps its carpet and the burger bar its path to the door.
- The corner shop, donut shop, cinema and burger bar have pale-blue glass like the houses' windows, lighter at the top. The shops still stay dark at night.

## v0.9.2 — 2026-11-19

### Added
- A burger bar, under Town: a cream diner with a mint and white striped awning, a BURGERS sign, a big burger on the roof and a patio with parasols out front. It is 4 × 4 cells, the size of a house, and brings its own paving. In Town it takes key 8; Bus stop moves to 9 and Postbox has no key.

## v0.9.1 — 2026-10-16

### Changed
- Rain ripples on ponds, the pool and the fountains: thin rings spread across the water instead of splashes floating above it. Splashes now land on the roads, the pool's terrace and the stadium's pitch too.

## v0.9.0 — 2026-10-15

### Added
- Rain. Now and then clouds gather and it rains for a minute or two: light rain, rain or a storm. The sky turns grey, trees sway harder and rain patters on the ground; in a storm the street lamps, windows and headlights come on by day, and lightning flashes with thunder after it.
- A Rain button in the top bar and a Rain setting in Menu → Town: Auto (showers now and then), On (steady rain) or Off. It is remembered.
- New towns come in two sizes: pick Small or Large next to the town's name when you start one. A Large town has about three quarters more room. The size stays with the town, in its save and in its town file.

## v0.8.0 — 2026-10-06

### Added
- Ponds, under Nature: paint water a cell at a time and neighbouring cells join into one pond with a rounded, uneven shore.
- Lily pads, reeds, cattails and a floating bird house, for ponds only.
- Ducks paddle about on ponds of six cells or more; bigger ponds get more of them, and they rest at night. Zoom in close and you may hear one quack.
- Arrows at the ends of the item tray scroll it when the cards don't fit; a mouse wheel over the tray scrolls it too.

### Changed
- The ground is flat: lawns, pavement, roads and ponds lie flush with the field instead of standing on it like plates, and a pond's water sits just below its bank.
- The loading screen says what it is doing in a few plain steps instead of naming every model, and shows from the moment the page opens.

## v0.7.1 — 2026-10-05

### Added
- Menu → Graphics → Show FPS puts a frame-rate counter in the top-left corner; off by default and remembered.

### Changed
- The pool has a paved terrace under its parasols and fills its whole plot.

### Fixed
- No strip of field shows round the stadium or the cinema.
- Ground painted under the stadium, the cinema or the pool no longer flickers through them.
- The tiered fountain and the pool keep their water on pavement and grass.
- Postboxes and traffic lights sit cleanly on pavement.

## v0.7 — 2026-10-04

### Added
- Car parks in three sizes, under Streets. Cars pull in, park for a while and drive off.
- A stadium, with floodlit match nights and a crowd you can hear every other night.
- A cinema.
- Pavement on the corners of a roundabout.
- Postboxes carry a royal cypher, picked at random when placed.

### Changed
- Lighter models for the donut shop, the roundabout and the cars, so busy towns draw faster.
- Phones and other touch screens are no longer tested; new features are checked on desktop only.

### Fixed
- Cars keep to the outer lane on a roundabout.

## v0.6 — 2026-10-02
The first public release: https://tiny-town-threejs-game.nazariy-taran.workers.dev/

### Added
- Styles: seven items come in more than one style, picked from a row above the card or with `V` / `Shift+V`.
- A Move tool (`M`) that picks up a building, tree or piece of furniture and puts it down elsewhere.
- The version number, on the title screen and under Menu → Help.
- A favicon.
- Credits grouped by kind, with links to every source and licence, and to the author.

### Changed
- Bus stop, postbox and lamppost are under Town; the mailbox is under Homes.
- Homes can be built on pavement. Trees and bushes need open ground.
- In Auto, a day lasts 5 minutes and a night 2, with a minute each of dawn and dusk.
- The Rotate button only shows on touch screens; `R` / `Shift+R` work everywhere else.
- The Bulldoze highlight and the placement previews match the real size and shape of each item.
- Wildflowers grow on the lawn colour, and a lamppost's light comes from its lamp.
- A new title tagline: "Build your own cosy dream town".

### Removed
- Fountain and Garden path are no longer in the dock. Towns that have them keep them.
- The Reset view button. `F` / `Home` still reset the camera; touch screens have no reset.

## v0.5 — 2026-09-30

### Added
- Name your town, and rename it at any time. The name shows on the town photo and in the file name.
- Town files: download your town and open it again in any browser.
- Birds: a flock flies over the town now and then, by day only.
- Seven new items: mailbox, tiered fountain, donut shop, tulips, long bench, garden table and slide.
- Graphics presets under Menu → Graphics: Low, Medium (the default) and High.
- A tabbed menu: Town · Graphics · Sound · Help.

### Changed
- Lighter on the GPU: 60 fps while you build, 30 fps when idle.
- Phones get the same look as desktops.
- The swimming pool is under Garden.
- Car shadows no longer trail behind moving cars.

### Removed
- The garage. Towns saved with garages open without them.

### Known issues
- A completely full town is slightly over the triangle budget on phones.
- Not tested on real iOS or Android devices.

## v0.4 — 2026-09-28

### Added
- A Zebra crossing tool.
- Town photo: the camera button or `P` saves the current view as a Polaroid-style picture.
- Right-click puts the tool away.

### Changed
- A bigger plot: 64 × 64 cells.
- Bigger homes and town buildings, taller pines, a big 2 × 2 oak and a smaller swing.
- Only homes light up at night.
- Centre lines join up at junctions, and the grid is tinted at night.
- The music picks up where it left off.
- Towns saved in v0.3 or earlier no longer open.

## v0.3 — 2026-09-27

### Added
- A day and night cycle with Auto, Day and Night modes (`T`): lit windows, street lamps, headlights and fireflies.
- Many new items, including roundabouts and traffic lights.

### Changed
- Five dock categories: Streets, Homes, Town, Nature and Garden (`Shift+1`–`5`).
- Towns saved in v0.2 or earlier no longer open.

### Fixed
- Cars face the way they drive.

## v0.2 — 2026-09-27

### Added
- Background music, with its own settings.

### Changed
- A finer grid of half-size cells: roads are two cells wide and houses span several.
- The stats pill is gone, leaving a one-row top bar.

## v0.1 — 2026-09-26
- The first complete build: paint roads, place homes, trees and props, undo and redo, autosave, cars, sound effects and touch controls.
