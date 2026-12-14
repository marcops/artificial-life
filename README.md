# Artificial Life

[Run the simulation](https://marcops.github.io/artificial-life/)

The habitat starts with 100 organisms. Each has a small neural network that decides where to turn, how fast to move and when to eat. If you follow one long enough, you might see it lose half its energy in a single step. Look nearby for its offspring.

![The habitat at step 1,975 with the Records panel open. Nine families remain and organism #078 has 61 descendants.](images/habitat.webp)

## Watching a generation

Click an organism and choose *Follow organism* to follow it. Its size changes with its energy. Offspring usually share their parent's color, with a slight shift at birth.

*Generation record* shows the first organism to reach the highest generation and the step when it was born. Choose *Follow* beside the record to find it while it's alive. The record stays after it dies. Older saves show *Known peak* when only surviving organisms and chart samples are available.

Open **?** beside *Evolution* to see what offspring inherit. Generation counts births along a family line. Even a record holder can starve.

At 1×, the simulation runs at five steps per second. Try 10× to see the first births in a few seconds. An organism needs more than 90 energy units and must be older than 150 steps to reproduce. The chart samples the highest and average generation among living organisms every 50 steps. The highest generation can fall if its last member dies.

Use Space to pause while the habitat has focus. The left and right arrows change the selection. Scroll to zoom and drag to pan. Open *Settings* to adjust mutation strength, toggle individual learning or set the starting population for the next reset.

## Records and timeline

Open *Records* under the population count to see the oldest organism, most offspring, most food collected and most descendants. In the screenshot, #078 had seven children. Counting their children and every generation after them brings the family total to 61. The founder died, but the family kept growing.

Food is measured in plants. Two organisms sharing one plant each get half a point. The first organism to set a record keeps it until another beats it. Choose *Follow* to find a living record holder. The two population counts show the highest and lowest numbers seen at the end of a step, including the starting population.

*Timeline* keeps the latest 32 milestones, including new generations, birth totals and the disappearance of families that had offspring. Select the same panel again to close it.

Both panels survive a reload or a file transfer. When you open a save made before these counters existed, each living organism starts a separate family. The panel shows when tracking began.

## Saving a world

The browser saves the current world in IndexedDB every five seconds and when you pause. Reopen the page in the same browser profile to continue. Clearing site data removes that save.

If two tabs are open, the first one to save keeps control of the autosave. The other tab shows a warning when it tries to save. Download its world before reloading if you want to keep both. If the browser can't read a previous save, autosave stays off until you load a valid file or confirm a reset.

To move a world to another device, open *Save* and choose *Download world*. On the other device, choose *Save* then *Load world* and select the JSON file. Loading replaces the current save and opens the world paused. The file includes the neural networks, learning history, plants, rocks and random generator state.

## How organisms learn

Plants are the only food. They grow mostly in five patches with different seasons. Organisms that eat the same plant at the same time share its energy. Moving and trying to eat cost energy. Organisms bump each other aside without injury. Starvation and collisions with rocks cost health.

Organisms die when their health runs out or they reach 2,500 steps. A family can die out completely. If fewer than ten organisms survive, the simulation adds random newcomers to bring the population back to ten.

Each network has 115 parameters. Ten inputs describe the nearest plant, organism and obstacle, plus the organism's own energy. Eight hidden units feed three outputs. Gaussian noise lets the organism try different actions.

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
