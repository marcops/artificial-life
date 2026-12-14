# Artificial Life

[Run the simulation](https://marcops.github.io/artificial-life/)

The habitat starts with 100 organisms. Each has a small neural network that decides where to turn, how fast to move and when to eat. If you follow one long enough, you might see it lose half its energy in a single step. Look nearby for its offspring.

![Artificial Life showing 100 organisms, the generation chart and the age, energy and health of the selected organism](images/habitat.webp)

## Watching a generation

Click an organism and choose *Follow organism* to follow it. Its size changes with its energy. Offspring usually share their parent's color, with a slight shift at birth.

At 1×, the simulation runs at five steps per second. Try 10× to see the first births in a few seconds. An organism needs more than 90 energy units and must be older than 150 steps to reproduce. The chart samples the highest and average generation among living organisms every 50 steps. The highest generation can fall if its last member dies.

Use Space to pause while the habitat has focus. The left and right arrows change the selection. Scroll to zoom and drag to pan. Open *Settings* to adjust mutation strength, toggle individual learning or set the starting population for the next reset.

## Saving a world

The browser saves the current world in IndexedDB every five seconds and when you pause. Reopen the page in the same browser profile to continue. Clearing site data removes that save.

To move a world to another device, open *Save* and choose *Download world*. On the other device, choose *Save* then *Load world* and select the JSON file. Loading replaces the current save and opens the world paused. The file includes the neural networks, learning history, plants, rocks and random generator state.

## How organisms learn

Plants grow mostly in five patches with different seasons. Organisms that reach the same plant at the same time share its energy. Moving and trying to eat cost energy. Starvation and collisions with rocks cost health. Organisms die when their health runs out or they reach 2,500 steps. If fewer than ten survive, the simulation adds random newcomers.

Each network has 115 parameters. Ten inputs describe the nearest plant, organism and obstacle, plus the organism's own energy. Eight hidden units feed three outputs. Gaussian noise lets the organism try different actions.

During its lifetime, an organism adjusts its network using the change in energy after each action as a reward. The update uses REINFORCE with eligibility traces. A newborn inherits a mutated copy of its parent's genome and starts with zero learned adjustments. Turn off *Individual learning* to see how the population changes through inheritance and selection alone.

## Running locally

With Node.js 22 or later, run `npm start` and open [localhost](http://127.0.0.1:8765/). Run `npm test` to check inheritance and save files. Both commands use Node's built-in modules.

The browser runs [the simulation](docs/world.js) in a Web Worker. WebGL 2 draws the organisms and plants in one batch, with Canvas 2D as a fallback. The simulation pauses in hidden tabs. At high speeds, the worker limits how much time it spends per frame. *Actual speed* shows when it falls behind.

GitHub Pages serves the `docs/` folder from `main`.
