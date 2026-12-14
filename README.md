# Artificial Life

[Run the simulation](https://marcops.github.io/artificial-life/)

The habitat starts with 100 organisms. Each has a small neural network that decides where to turn, how fast to move and when to eat. If you follow one long enough, you might see it lose half its energy in a single step. Look nearby for its offspring.

![A drought at step 715. The habitat has 81 grazers and 19 predators. Organism #173 reached generation 4 at step 604.](images/habitat.webp)

## Watching a generation

Click an organism and choose *Follow organism* to follow it. A coral chevron marks each predator. Select the predator count in the sidebar to follow one. Grazers eat plants, while predators chase grazers and take energy with each bite.

*Generation record* shows the first organism to reach the highest generation and the step when it was born. Choose *Follow* beside the record to find it while it's alive. The record stays after it dies. Older saves show *Known peak* when only surviving organisms and chart samples are available.

Open **?** beside *Evolution* to see what offspring inherit. Generation counts births along a family line. Even a record holder can starve.

At 1×, the simulation runs at five steps per second. Try 10× to see the first births in a few seconds. An organism needs more than 90 energy units and must be past its maturation age to reproduce. The earliest birth is at step 151. The chart samples the highest and average generation among living organisms every 50 steps. The highest generation can fall if its last member dies.

Use Space to pause while the habitat has focus. The left and right arrows change the selection. Scroll to zoom and drag to pan. Open *Settings* to adjust mutation strength, toggle individual learning or set the starting population for the next reset.

## Genetic traits and family trees

Select an organism and open *Genetic traits* to compare it with the living population. Each percentage uses 100% as the baseline.

| Trait | How it affects survival |
| --- | --- |
| Size | Larger bodies store more energy and cost more to maintain. A large predator takes stronger bites. |
| Speed | Faster movement costs more energy. |
| Vision | A wider range reveals food and obstacles sooner and costs energy. |
| Armor | More armor reduces damage from rocks and bites and slows movement. |
| Metabolism | A slower metabolism conserves energy and delays reproduction. |

Offspring inherit these traits and their parent's diet. Changing *Mutation strength* affects how much they can differ. At zero, physical traits and diet pass on unchanged.

Open *Family tree* to compare the selected organism with its parent. Choose a parent or child to move through a branch. Choose *Follow organism* to return to a living relative in the habitat. The clock stops while the tree is open. The tree keeps all living organisms and the most recent 2,048 deaths.

## Seasons and extinction

Each 4,000-step cycle brings a drought at step 600, a plant bloom at 1,700 and a food shortage at 3,000. Drought reduces the chance of new plant growth by 85% for 350 steps. A bloom raises it by 90% for 400 steps. During a shortage, existing plants remain edible but no new plants grow for 200 steps.

By default, newcomers bring the population back to ten when it falls below that number. Turn on *Settings → Allow extinction* to stop new arrivals. If the last organism dies, the simulation stops and saves the final world. You can still browse the tree, review records and download a copy before resetting.

## Records and timeline

Open *Records* under the population count to see the oldest organism, most offspring, most plant food collected and most descendants. Offspring counts direct children. Descendants include every generation in a founder's family, even after the founder dies.

Food is measured in plants. Two organisms sharing one plant each get half a point. The first organism to set a record keeps it until another beats it. Choose *Follow* to find a living record holder. The two population counts show the highest and lowest numbers seen at the end of a step, including the starting population.

*Timeline* keeps the latest 32 milestones, including new generations, birth totals and the disappearance of families that had offspring. Select the same panel again to close it.

Both panels survive a reload or a file transfer. When you open a save made before these counters existed, each living organism starts a separate family. The panel shows when tracking began.

## Saving a world

The browser saves the current world in IndexedDB every five seconds and when you pause. Reopen the page in the same browser profile to continue. Clearing site data removes that save.

If two tabs are open, the first one to save keeps control of the autosave. The other tab shows a warning when it tries to save. Download its world before reloading if you want to keep both. If the browser can't read a previous save, autosave stays off until you load a valid file or confirm a reset.

To move a world to another device, open *Save* and choose *Download world*. On the other device, choose *Save* then *Load world* and select the JSON file. Loading replaces the current save and opens the world paused. The file includes the neural networks, learned adjustments, traits, family history, plants, rocks and random generator state.

Older saves open with baseline traits and a grazer diet. Mutations can produce predators in later generations. Earlier parent links are unavailable. Download a copy before upgrading if you want to keep the original file.

## How organisms learn

Plants grow mostly in five patches with different seasons. Grazers that eat the same plant at the same time share its energy. A predator can bite once every 24 steps and receives 75% of the energy it takes. Ordinary contact pushes organisms apart without injury. Starvation, bites and collisions with rocks cost health.

Organisms die when their health runs out or they reach 2,500 steps. A family can die out completely.

Each network has 115 parameters. Ten inputs describe nearby food, organisms and obstacles, plus the organism's own energy. Eight hidden units feed three outputs. Gaussian noise lets the organism try different actions. Hungry predators also steer toward the nearest grazer within sight.

During its lifetime, an organism adjusts its network using the change in energy after each action as a reward. The update uses REINFORCE with eligibility traces. A newborn inherits a mutated copy of its parent's genome and starts with zero learned adjustments. Turn off *Individual learning* to see how the population changes through inheritance and selection alone.

## Running locally

Use Node.js 22.13 or later. Run `npm start` and open [the local preview](http://127.0.0.1:8765/). The preview serves only `src/`. The app and its tests have no runtime dependencies.

Run `npm test` for the test suite. For development, run `npm ci` once to install ESLint and Prettier. Then run `npm run check` to lint, check formatting and run the tests. The 30-line limit includes comments and blank lines inside functions.

## Code layout

- [Simulation](src/simulation/world.js) advances the world one step at a time. Every organism decides what to do before any of them move. This code runs without the DOM or a clock.
- [The worker](src/worker.js) schedules steps and sends frames to the page. It pauses in hidden tabs and limits work per frame. *Actual speed* shows when it falls behind.
- [Storage](src/storage/) validates both imported files and IndexedDB saves. Preserve the random generator state and the order of random draws when changing simulation rules.
- [Rendering](src/render/) draws plants and organisms in one WebGL 2 batch, with Canvas 2D as a fallback. [Interface controls](src/ui/) send commands to the worker through [main.js](src/main.js).

## Publishing

GitHub Pages serves the root of the `gh-pages` branch. After committing and pushing changes to `main`, run `npm run deploy` from a clean checkout. It runs the checks and uses Git subtree to publish the committed contents of `src/`. Pushing `main` alone leaves the live site unchanged.
