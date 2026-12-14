# Artificial Life

[Run the simulation](https://marcops.github.io/artificial-life/)

The habitat starts with 100 organisms. Each has a small neural network that decides where to turn, how fast to move and when to eat. If you follow one long enough, you might see it lose half its energy in a single step. Look nearby for its offspring.

![A drought at step 626. The habitat has 72 grazers, 13 omnivores and 15 predators. Organism #145 reached generation 3 at step 453.](images/habitat.webp)

## Watching a generation

Click an organism and choose *Follow organism*. Select a diet count under *Population* to follow a member of that group. Select the same count again to cycle through the group.

| Diet | Marking | Food |
| --- | --- | --- |
| Grazer | None | Plants |
| Omnivore | Gold diamond | Plants and grazers. Omnivores hunt when no plants are in sight or energy drops below 40% of capacity. |
| Predator | Coral chevron | Grazers and omnivores |

*Generation record* shows the first organism to reach the highest generation and the step when it was born. Choose *Follow* beside the record to find it while it's alive. The record stays after it dies. Older saves show *Known peak* when only surviving organisms and chart samples are available.

Open **?** beside *Evolution* to see what offspring inherit. Generation counts births along a family line. Even a record holder can starve.

At 1×, the simulation runs at five steps per second. Try 10× to see the first births in a few seconds. At 40×, the target is 200 steps per second. The simulation slows down when your device is busy. Hiding the tab, opening either tree or exploring history stops the clock. Close the view to return to your previous playback state.

An organism needs more than 90 energy units and must be past its maturation age to reproduce. The earliest birth is at step 151. The chart samples the highest and average generation among living organisms every 50 steps. The highest generation can fall if its last member dies.

Use Space to pause while the habitat has focus. The left and right arrows change the selection. Scroll to zoom and drag to pan. Open *Settings* to adjust mutation strength, toggle individual learning or set the starting population for the next reset.

## Exploring evolution history

Click the chart or choose *Explore history*. Switch between generations, population, living species and genetic diversity. Point or tap to inspect the nearest sample. The five values below the chart all refer to that step.

![Living species at 4× zoom. The population had five species at step 99,950, shortly after Nerera died out.](images/history.webp)

Use the wheel to zoom around the pointer or press **+** and **−** to zoom around the selected sample. Drag the chart or use the slider to move through time. The arrows move one sample at a time. *Fit all* restores the full range.

Gold ticks mark events from the timeline. Select an event to see the closest sample. The event lists its exact step, which can fall between samples.

The chart keeps the latest 400 samples at 50-step intervals and includes the current step when you open it. As the older samples fill a second set of 400, the simulation keeps every other point. This preserves the start of the run and limits the space used by long simulations.

## Species and biodiversity

Open *Species* under *Population* to see how many species are alive, how many have died out and which has the most members. Turn on *Color organisms by species* to spot groups in the habitat. Colors can repeat. Select an organism to check its species name.

Choose *Species tree* or click a species name. Select a parent above the highlighted species or a branch below it. Compare the first member's traits with the living members' averages, then choose *Follow* to find one in the habitat.

![Velius first appeared at step 69,460. At step 100,000 it has 87 members across all three diets. Two of its nine branches still have living members.](images/species.webp)

The simulation groups organisms by six physical traits, diet and four summaries of inherited network weights. Each of these eleven values falls between 0 and 1. Learned changes stay with the individual and never enter the comparison.

At birth, the simulation compares the newborn with the first member of its parent's species. A root mean square difference of 0.28 or less keeps it in the same species. Beyond that limit, it joins the closest living species within range or starts a new branch. Founders and newcomers use the same search without a parent. These labels help track evolution and have no effect on survival or reproduction.

*Genetic diversity* measures the spread of those eleven values across all living organisms. It equals twice the square root of their mean variance, expressed as a percentage. Identical values give 0%. Two equal groups at opposite extremes on every measure would give 100%.

A species goes extinct when its last member dies. The tree keeps all living species and the latest 256 extinctions. The extinction count covers the entire tracking period.

## Genetic traits and family trees

Select an organism and open *Genetic traits* to compare it with the living population. Each percentage uses 100% as the baseline.

| Trait | How it affects survival |
| --- | --- |
| Size | Larger bodies store more energy and cost more to maintain. A large predator takes stronger bites. |
| Speed | Faster movement costs more energy. |
| Vision | A wider range reveals food and obstacles sooner and costs energy. |
| Armor | More armor reduces damage from rocks and bites and slows movement. |
| Metabolism | A slower metabolism conserves energy and delays reproduction. |
| Resistance | Higher resistance makes illness less likely, shorter and less costly. |

Offspring inherit these traits and their parent's diet. Changing *Mutation strength* affects how much they can differ. At zero, physical traits and diet pass on unchanged.

Open *Family tree* to compare the selected organism with its parent. Choose a parent or child to move through a branch. Choose *Follow organism* to return to a living relative in the habitat. The clock stops while the tree is open. The tree keeps all living organisms and the most recent 2,048 deaths.

## Weather, illness and extinction

The simulation uses a 4,000-step cycle. Water is normally 22 °C. Watch the countdown in the habitat to see how long the current event will last.

| Start | Event | Duration | Effect |
| ---: | --- | ---: | --- |
| 600 | Drought | 350 steps | Plant growth slows by 85%. |
| 1,100 | Cold snap | 250 steps | At 8 °C, organisms move 32% slower and plant growth slows by 40%. |
| 1,700 | Bloom | 400 steps | Plant growth increases by 90%. |
| 2,350 | Heat wave | 300 steps | At 38 °C, organisms spend 45% more energy and plant growth slows by 45%. |
| 3,000 | Food shortage | 200 steps | Existing plants remain edible, but no new plants grow. |

A purple ring marks an ill organism. Select *Ill* in the sidebar to follow one and see the remaining time. Illness can spread when organisms touch. Offspring start healthy and inherit their parent's resistance with possible mutations.

By default, newcomers bring the population back to ten when it falls below that number. Turn on *Settings → Allow extinction* to stop new arrivals. If the last organism dies, the simulation stops and saves the final world. You can still browse the tree, review records and download a copy before resetting.

## Records and timeline

Open *Records* under the population count to see the oldest organism, most offspring, most plant food collected and most descendants. Offspring counts direct children. Descendants include every generation in a founder's family, even after the founder dies.

Food is measured in plants. Two organisms sharing one plant each get half a point. The first organism to set a record keeps it until another beats it. Choose *Follow* to find a living record holder. The two population counts show the highest and lowest numbers seen at the end of a step, including the starting population.

*Timeline* keeps the latest 32 milestones, including new generations, species splits, extinctions, birth totals and the disappearance of families that had offspring. Select the same panel again to close it.

The table in *Records* tracks how many consecutive steps each diet has been present. If the last omnivore dies, its group's current count returns to zero. The longest run stays on record even if a later mutation brings omnivores back.

Both panels survive a reload or a file transfer. When you open a save made before these counters existed, each living organism starts a separate family. The panel shows when tracking began.

## Saving a world

The browser saves the current world in IndexedDB every five seconds and when you pause. Reopen the page in the same browser profile to continue. Clearing site data removes that save.

If two tabs are open, the first one to save keeps control of the autosave. The other tab shows a warning when it tries to save. Download its world before reloading if you want to keep both. If the browser can't read a previous save, autosave stays off until you load a valid file or confirm a reset.

To move a world to another device, open *Save* and choose *Download world*. On the other device, choose *Save* then *Load world* and select the JSON file. Loading replaces the current save and opens the world paused. The file includes the neural networks, learned adjustments, traits, family history, plants, rocks and random generator state.

Older saves retain their recorded generations. If the save predates species tracking, the simulation groups the surviving organisms at the saved step. A dash in the history view means the save had no measurement for that step. Saves from before genetic traits start with baseline traits and a grazer diet. Saves from before illness start with 100% resistance.

## How organisms learn

Plants grow mostly in five patches with different seasons. Organisms that eat the same plant at the same time share its energy. Hunters can bite once every 24 steps and receive 75% of the energy they take. An omnivore cannot bite and eat a plant on the same step. Starvation, illness, bites and collisions with rocks cost health.

Organisms die when their health runs out or they reach 2,500 steps. A family can die out completely.

Each network has 115 parameters. Ten inputs describe nearby food, organisms and obstacles, plus the organism's own energy. Eight hidden units feed three outputs. Gaussian noise lets the organism try different actions. Hungry predators also steer toward the nearest grazer within sight.

During its lifetime, an organism adjusts its network using the change in energy after each action as a reward. The update uses REINFORCE with eligibility traces. A newborn inherits a mutated copy of its parent's genome and starts with zero learned adjustments. Turn off *Individual learning* to see how the population changes through inheritance and selection alone.

## Running locally

Use Node.js 22.13 or later. Run `npm start` and open [the local preview](http://127.0.0.1:8765/). The preview serves only `src/`. The app and its tests have no runtime dependencies.

Run `npm test` for the test suite. For development, run `npm ci` once to install ESLint and Prettier. Then run `npm run check` to lint, check formatting and run the tests. The 30-line limit includes comments and blank lines inside functions.

## Code layout

- [Simulation](src/simulation/world.js) advances the world one step at a time. Every organism decides what to do before any of them move. This code runs without the DOM or a clock.
- [Neighborhood searches](src/simulation/neighborhood.js) use a spatial grid at 150 organisms and above. Candidates stay in population order so ties and collisions resolve the same way as in a full scan.
- [The worker](src/worker.js) schedules steps and sends frames to the page. It pauses in hidden tabs and limits work per frame. *Actual speed* shows when it falls behind.
- [Storage](src/storage/) validates both imported files and IndexedDB saves. Preserve the random generator state and the order of random draws when changing simulation rules.
- [Rendering](src/render/) draws plants and organisms in one WebGL 2 batch, with Canvas 2D as a fallback. [Interface controls](src/ui/) send commands to the worker through [main.js](src/main.js).

## Publishing

GitHub Pages serves the root of the `gh-pages` branch. After committing and pushing changes to `main`, run `npm run deploy` from a clean checkout. It runs the checks and uses Git subtree to publish the committed contents of `src/`. Pushing `main` alone leaves the live site unchanged.
