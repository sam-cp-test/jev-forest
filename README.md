# JEV forest

Entries for TypeSafe AI's challenge: the most imaginative use of JEV to find the JEV logo hidden among about 1,460 pink symbols.

Instead of scanning the picture, the picture becomes a place. Every symbol is a knee-high plinth in a 3D field. A blocky Diogo walks through it, and JEV is his eyes: each step, JEV is sent one first-person picture and answers two questions.

- **Is the logo in view?** A `noul` question, answered as a probability.
- **Which way next?** A `choice` question: left, straight or right, steering towards plinths that have not been checked yet (checked plinths turn white at the sides).

When JEV says it can see the logo, a `box` question asks it to point. If the box lands on the right plinth, Diogo has found it. If not, that is counted as a false alarm and he carries on.

JEV never sees the flat image, the map or any coordinates. It only gets what Diogo would see.

## What is here

| Folder | What it is | Model | Result of the recorded run |
|---|---|---|---|
| `lab/jev-forest-h3n8` | One Diogo in the symbol forest | jev-1.14.0 | Found on step 205, 6 false alarms |
| `lab/jev-forest-two-k8d3` | Two Diogos from opposite sides, sharing what they have checked | jev-1.16.0 | Found after 105 steps each, 2 false alarms each |
| `lab/prod-not-god-w6k2` | "Where's Prod?": one Prod in a hard hat among 249 tech gods | jev-1.14.0 | Found on step 33, 5 false alarms |
| `lab/prod-two-diogos-r5t9` | The same crowd idea with two Diogos | jev-1.16.0 | Found after 18 steps each, 3 and 4 false alarms |
| `recorder` | A small local server that sends each picture to JEV, and the script that renders the video clips | | |
| `runs` | A run that failed (see below) | | |

## Is it real?

Each page has a `run.json` next to it. That file is the recording of a real run: for every step, the probabilities JEV returned, the direction it chose and any box it drew. The page replays that file and nothing else. No answer has been edited.

The questions JEV is asked are in `recorder/server.mjs`. The part of each page that turns an answer into a step is the `hunt` function in its `index.html`.

To check for yourself, run it live with your own key (below). JEV's answers may differ from run to run, so a fresh hunt may take a different route.

## Runs that did not work

Getting here took several attempts, and the set-up was changed between them. JEV's answers were never changed, only the world around it.

- **Single forest, first two runs (jev-1.14.0):** JEV got stuck at the edge of the field, then head-on against a plinth. A visible wall, white sides on checked plinths and a sidestep were added. The third run is the one recorded.
- **Two Diogos, first run (jev-1.16.0):** not found after 600 steps. Both Diogos chose "turn around" over and over and walked back and forth between the same two spots. That run is kept in `runs/`.
- **Changes before the second run:** "turn around" was removed, leaving left, straight and right. The bar for a sighting was raised from 50% to 78%, because on a handful of test views jev-1.16.0 gave 57 to 72% for views with no logo in them (jev-1.14.0 gave 5 to 16% on the same views). A stop was added if a Diogo goes back and forth.

Because the model and the rules both changed, the one-Diogo and two-Diogo results are not a like-for-like comparison. Each result is a single run.

## Run it yourself

You need Node 22 or later and a TypeSafe API key. Image input is experimental on TypeSafe's side.

```bash
cd recorder
npm install
```

Put your key, on one line, in a file called `jev-key.txt` inside `recorder`. That file is ignored by git.

```bash
node server.mjs
```

Then open:

- Replay of the recorded run: `http://127.0.0.1:8817/lab/jev-forest-two-k8d3/`
- A new live run, calling JEV every step: `http://127.0.0.1:8817/lab/jev-forest-two-k8d3/?live`

A live run overwrites that page's `run.json`. A long hunt is a few hundred to a couple of thousand calls.

`node clip.mjs out.mp4 jev-forest-two-k8d3 2,30` renders a replay to video. It expects Google Chrome on a Mac.

## Credits

The challenge image (`symbols.webp`) and the JEV logo belong to TypeSafe AI and are included only so the entry can be run. The pages use three.js. The "Where's Prod?" pages are a nod to "We build Prod, not God".
