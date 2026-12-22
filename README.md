# C-swing

**See your swing. Fix one thing.**

C-swing (say "see swing") is a golf coach that lives in your browser and works like a phone app. Pick a video of your swing. You get one problem, drawn on your own picture, and one drill that suits your body. That is all you see until you ask for more.

Free, no account, and the video never leaves your device.

![Five phone screens: the first page, one swing with its one problem, practice, progress, and practice at night](docs/screens.jpg)

*The pictures show the drawn sample golfer that comes with the app. With your video you see yourself.*

## Simple is the feature

Most swing apps try to do everything. C-swing does one thing at a time.

* **Three tabs, one green button.** Swing is now, Practice is next, Progress is over time. Every page has one main button, and it is always the next step.
* **One problem first.** Problems are ranked P0 (fix first), P1 (fix next) and P2 (polish). You see the first one: the line on your picture, the number, and why it costs you. The others wait behind one row.
* **One thought and one drill.** A drawn golfer shows the right move. The drill, the speed and the exercise change with your training, your sore spots and two short self checks. Stiff golfers are not told to turn like a tour player.
* **A pro like you, one tap away.** The most similar of 46 well known players by height, build and the way you move, what to borrow from that swing and what to leave alone.
* **A plan that fits on one screen.** Three short sessions a week, only the next one shown, one step open at a time. Film again, and the app tells you if the change is real or just a different swing.

Works with any clip from your phone, normal or slow motion, from the front or from the side, right or left handed, in centimeters or inches. Add it to your home screen and it opens like an app. After the first swing it works without a signal.

## Why another swing app

We read 632 recent reviews of 14 phone swing apps. The complaints were mostly the same: crashes, swings that are not found without saying why, paywalls, logins, scores nobody believes, and too many numbers. So C-swing has no score, no login and nothing to buy, it always says why something did not work, and it starts with one fix. The whole list is in [docs/research.md](docs/research.md).

## What is real and what is not

| | |
| --- | --- |
| **Measured on your video** | Body position in every picture, the key moments, about a dozen numbers per swing. Each one says how sure it is, and the ranges are our own estimates |
| **Rules, not AI text** | The ranking, the drills and the advice are fixed rules in `src/coach`, based on common teaching practice and published numbers. Same swing, same answer |
| **Public facts and our words** | The tour players. No photos, no made up angles, sources in [docs/pros.md](docs/pros.md) |
| **Not judged** | Grip, club face, club path and ball flight, because the club is not tracked |
| **Tested on few people** | The ranges were checked against ten real clips of about eight golfers and hundreds of simulated swings. More clips will make them better |
| **Not medical advice** | The body checks help to pick an exercise. They do not diagnose anything |

## Run it

It is a plain web page: no build, no packages to install. You need [Node.js](https://nodejs.org) 20 or newer, only to serve the files.

```
git clone https://github.com/Carmie-Studio/c-swing.git
cd c-swing
npm start
```

Open http://localhost:8080. To put it online, copy the folder to any web host with HTTPS, for example GitHub Pages. On an iPhone, open that address in Safari, tap Share, then Add to Home Screen.

The first analysis fetches the body model (9 MB) from Google's public model server. To avoid even that, download [pose_landmarker_full.task](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task) into `vendor/mediapipe/`, and nothing leaves your site at all.

Tested in Chrome on a computer. It uses only standard web features and has special care for iPhones, but nobody has tried it on a real iPhone yet. If something does not work, please open an issue. Videos from newer iPhones (HEVC) open on the iPhone itself and in Safari. On other computers it depends on the browser.

## Privacy

There is no server, no analytics and no cookie. A security policy in `index.html` lets the page talk to one address only: the folder with the body model. Numbers and five small pictures per swing stay in your browser until you delete them.

## Tests

```
npm test
```

The tests film a simulated golfer with one known fault at a time, right and left handed, and check that the app finds it, puts it first, and leaves good swings alone.

## How it is built

| Folder | What is in it |
| --- | --- |
| `src/engine` | Body points in, golf numbers out. No browser needed |
| `src/coach` | Ranges, faults, drills, body advice, players, ranking, plan, progress |
| `src/sim` | The simulated golfer, for tests, the sample swing and the drawings |
| `src/ui` | The pages |
| `vendor/mediapipe` | Google's body tracking library, unchanged |

More: [how it works](docs/how-it-works.md), [every number and fault](docs/ranges.md), [what we read](docs/research.md), [the players](docs/pros.md).

## Help out

Coaches, physios and golfers are as welcome as programmers. The most useful thing you can send is a swing the app got wrong. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

C-swing is made by Carmie Inc. and open source under the [MIT license](LICENSE). Parts by others are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
