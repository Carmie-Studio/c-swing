# Helping out

Thank you. You do not have to write code to make C-swing better.

## The app got a swing wrong

Open an issue with "Wrong reading". Tell us what it said, what you see, the camera angle and the club, and copy the numbers from "Details". A picture or a clip helps a lot, but only share videos of yourself, or of someone who said yes.

## Coaching and exercises

Faults and drills are in `src/coach/faults.js`, the reasons behind them in `src/coach/causes.js`, exercises and body advice in `src/coach/body.js`, players in `src/coach/pros.js`. They are plain lists you can read without knowing JavaScript. Good additions:

* use words a weekend golfer uses
* have one short cue about something outside the body
* can be done alone, with things a golfer has
* say when the golfer is done
* list the sore spots that rule them out (`avoid`)
* come with a source, or say that they are your own experience

A new reason needs three plain steps: what goes wrong first, what that forces, what you then see. Add a test the golfer can do alone, and its source in `docs/causes-sources.json`.

A new fault needs a number one phone camera can really measure. Grip, club face and club path cannot be added until the club is tracked.

A new coach needs only a list of colors, each with its shade and its edge: see `COACHES` in `src/sim/goose.js`. It appears in Settings by itself.

New players: public facts only, with links in `docs/pros.md`. No photos, no weights, no angles that nobody published. Videos only as links to a tour, a magazine, a club maker or the player (`src/coach/watch.js`).

## Code

* No build step and no packages. Plain ES modules that run in the browser.
* `src/engine`, `src/coach` and `src/sim` must run in plain Node, so they can be tested.
* Before you open a pull request run `npm run update`, then `npm test`. The first writes `docs/ranges.md` and `docs/causes.md` and stamps `sw.js`, so people who have the app installed get your change.
* Added a file in `src`? Add it to the list in `sw.js`, or the app breaks offline. A test reminds you.
* Do not raise MediaPipe above 0.10.35 without checking that it sends no usage data.
* Do not use weights or numbers from GolfDB. Its license is non commercial.

## Words

Everything people read is short, plain and calm. Sentence case. No dashes as punctuation. Say what to do, never blame. Say how sure we are. Use "they" for a person unless you know better.

## Being decent

Be kind and assume good intent. Reports about people being treated badly go to the owner of this repository.
