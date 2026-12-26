# How it works

Everything runs in the browser. There is no server and no AI text: the coaching is a fixed set of rules you can read in `src/coach`.

## 1. Finding the swing

1. The clip is looked at about 15 times a second. [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) (the "full" model) finds 33 body points in every picture.
2. Only the hands are used to find the swing: they go high, drop to hip level in a flash and go high again. Practice swings, waggles and walking around do not do that. When a clip holds several swings, the fastest one counts, or the later one when two are close. You can pick another.
3. The part around that swing is looked at again, picture by picture, up to about 170 pictures.
4. Four moments are worked out between the pictures: start, top, impact and finish. If one is wrong, you can move it, and every number is worked out again. A clip that starts when the club is already well on its way is sent back, because there is no address to compare with. So is a clip that gives a number no body can do, such as hips that slide 40 cm: then we misread it, and a wrong tip is worse than none.
5. The camera angle and the playing hand are read from the body, not asked for. You can correct both.

MediaPipe smooths live video, which makes fast hands lag behind. We switch that off and smooth afterwards in both directions, so nothing arrives late.

## 2. Measuring

Your height is the ruler. Leg plus trunk length is close to 77.9 percent of body height, so centimeters come from your own picture, not from a guess about the distance to the phone.

A hand held phone drifts, so every move is measured against your planted feet. Now and then the body model takes one leg for the other in a few pictures. From the front the app sees that and puts it right, and from every angle it leaves out a picture in which a planted foot seems to jump. From the side the trail leg hides the lead foot, so at impact the trail foot counts, and only its toe for the height, because the heel is already on the way up.

One phone is good at some things and bad at others. That is why every number carries a "how sure" value, which drops when the phone is off its spot, when there are few pictures in the downswing, or when a joint is hidden.

| Filmed from | Good at | Rough | Not measured at all |
| --- | --- | --- | --- |
| Front | hip slide, lean, weight shift, stance, knees | rhythm in normal speed clips, head, elbow bend, whether hips or hands start down first, chest at the finish | shoulder and hip turn, posture, swing path |
| Side (behind the hands, toward the target) | forward bend, knee bend, hips toward the ball, posture kept, how far the trail hip moves back | rhythm in normal speed clips, head height, hand path, elbow bend, trail heel, balance over the foot, shoulder and hip turn | hip slide, weight shift |

Slow motion from an iPhone can begin at normal speed and slow down on the way, maybe in the middle of the backswing. The clip does not say so. That is why rhythm counts less in slow motion, and is never called rushed there.

Never judged from any angle: grip, club face, club path, early release and ball flight, because the club is not tracked. Hip and chest opening at impact are left out too: we tried, and one camera could not tell good from bad.

Nobody puts the phone on the exact spot, and that matters more than it seems. A golfer who bends forward 30° and is filmed 15° off the front line looks as if they lean about 8° to the side. Without care that becomes a false fault. So:

* lean at the top is measured as the change since address. A phone that is tilted or a bit off adds the same error to both, and the difference cancels it. The same golfer filmed by two cameras 34° apart came out within 2°,
* the direction you face is read from your body, and sideways moves are put back into your own directions,
* from the side, the hip shift toward the target is taken out of "hips toward the ball",
* when the phone stood on the target side, the way your shoulders turn tells us your playing hand.

Every number and its range is listed in [ranges.md](ranges.md).

### How exact is it?

On 360 simulated swings with known values, filmed at 30, 60 and 120 pictures a second, with the phone up to 15° off its spot and 4 pixels and 1.5 cm of random error on every body point:

| What | Average error | 9 out of 10 are within |
| --- | --- | --- |
| Swing found, camera angle, playing hand | 360 of 360 right | |
| Moment of impact | 10 ms | 21 ms |
| Moment of the top | 16 ms | 26 ms |
| Hip slide going back | 0.7 cm | 1.3 cm |
| Hip shift at impact | 0.9 cm | 1.8 cm |
| Hips toward the ball | 1.0 cm | 2.2 cm |
| Lean from address to the top | 0.8° | 1.6° |
| Forward bend at address | 0.7° | 1.6° |
| Knee bend at address | 0.8° | 1.9° |
| Rhythm (true value near 3) | 0.3 | 0.5 |

Real video is harder than that: loose clothes, blur and hidden joints add error that a simulation does not have. A test of the same model family on golf clips found about 1.6° for the lean at the top and 3.7° for knee bend ([KTH thesis](http://urn.kb.se/resolve?urn=urn:nbn:se:kth:diva-329035)). So the ranges are wide, and small misses are called "polish".

We also drew 27 swings as videos, with a plain human figure, and sent them through the whole app, body model included. The hip shift at impact came out 0.9 cm off on average and 3.6 cm at worst. The hip slide going back read about 2.5 cm too small, because the body model plays big moves down. The ranges are made for these readings, not for true centimeters.

## 3. Where the ranges come from

Nobody publishes cutoffs for a single phone camera, so these are our own estimates. We started from published averages (listed in [research.md](research.md)), then moved each range to fit this ruler, because every system places the joints a little differently. The check: skilled golfers must come out clean, and club golfers must show what a coach can see on their video.

The ten clips, about eight golfers: two swings from the [motionlab](https://github.com/VVarrior1/motionlab) samples (CC BY, TheHolstenthor), one of an LPGA player on Wikimedia Commons, three of players in a golf match (DVIDS 110248270) and four of golfers at a public event (DVIDS 108299324, both filmed for the US military, public domain). The six swings that look sound to us come out clean, although three of them were filmed more than 20° off. The other four show what we can see on the video.

In December 2026 we added swings from more public videos. With the ten above that makes 41 swings that could be read, of 12 skilled golfers (tour and teaching professionals, championship players of the US military) and 25 hobby golfers, mostly from fun tournaments. The app read them like any other video. Only numbers were kept: no names, no video. Seen from the side, the middle golfer of each group:

| Number | Skilled | Hobby |
| --- | --- | --- |
| Hips toward the ball at impact, cm | 1.9 (-7.3 to 7.8, 10 golfers) | 3.8 (-4.9 to 12.6, 11 golfers) |
| Hips toward the ball at the top, cm | 1.1 (-1.5 to 6.4, 6 golfers) | 5.8 (-1.7 to 14.3, 10 golfers) |
| Trail hip behind you at the top, cm | 5.4 (1.5 to 10.8, 6 golfers) | 1.9 (-3.7 to 5.6, 9 golfers) |
| Forward bend lost by impact, degrees | 3.9 (-0.9 to 12.3, 10 golfers) | 10.9 (1.8 to 22.3, 12 golfers) |
| Hands further out coming down, cm | 7.1 (-0.5 to 12.6, 8 golfers) | 14.9 (-14 to 22.8, 11 golfers) |
| Trail heel at impact, cm | 1.3 (0.2 to 3.6, 11 golfers) | 1.7 (-0.3 to 13.7, 14 golfers) |
| Head height at impact, cm | -3.6 (-10.5 to 0.6, 11 golfers) | -1.1 (-11.2 to 13.2, 15 golfers) |
| Knee bend at address, degrees | 25.1 (7.7 to 31, 10 golfers) | 30.3 (11.3 to 40.2, 13 golfers) |
| Forward bend at address, degrees | 30.6 (21.9 to 39.7, 10 golfers) | 35 (16.5 to 40.1, 13 golfers) |

This is the picture behind [why it happens](causes.md): the hips of hobby golfers move back less, are closer to the ball at the top, and more posture is gone at impact. Skill was judged from the event or the page, height was not known, and a dozen skilled golfers are few, so take it as a hint. From the front we have too few skilled golfers to compare.

Videos: US military, public domain, shown on DVIDS, which does not mean that the military supports this project: [615774](https://www.dvidshub.net/video/615774/watch-me-tee-service-members-take-part-2018-armed-forces-golf-championship), [417939](https://www.dvidshub.net/video/417939/armed-forces-golf-trials-and-championship), [924003](https://www.dvidshub.net/video/924003/surface-line-week-golf-tournament), [920087](https://www.dvidshub.net/video/920087/2024-virginia-gauntlet-golf-b-roll-package), [883994](https://www.dvidshub.net/video/883994/golf-scramble), [865865](https://www.dvidshub.net/video/865865/3rd-infantry-division-2022-marne-week-golf-scramble-b-roll), [970808](https://www.dvidshub.net/video/970808/diamond-brigade-golf-scramble-2025), [944350](https://www.dvidshub.net/video/944350/marne-week-2024-golf-scramble-b-roll), [844570](https://www.dvidshub.net/video/844570/week-eagles-golf-tournament-b-roll), [804349](https://www.dvidshub.net/video/804349/101st-airborne-division-legacy-golf-tournament-week-eagles-2021), [531739](https://www.dvidshub.net/video/531739/usarcent-cgs-golf-tournament), [1013432](https://www.dvidshub.net/video/1013432/b-roll-international-service-members-compete-rimpac-2026-golf-tournament), [528140](https://www.dvidshub.net/video/528140/fleet-week-invitational-golf-tournament), [612153](https://www.dvidshub.net/video/612153/rimpac-sports-day-competition), [783169](https://www.dvidshub.net/video/783169/red-white-and-blue-golf-tournament-2020), [846144](https://www.dvidshub.net/video/846144/golf-tournament), [885106](https://www.dvidshub.net/video/885106/uso-koreas-50th-golf-tournament), [791974](https://www.dvidshub.net/video/791974/2021-regional-marine-corps-trials-golf-b-roll), [741730](https://www.dvidshub.net/video/741730/2020-marine-corps-trials-golf-practice-day-3-broll), [691947](https://www.dvidshub.net/video/691947/wounded-warrior-golf-finals), [691834](https://www.dvidshub.net/video/691834/warrior-games-golfing). Golf Life films with a CC BY 2.0 mark: [archive.org 1](https://archive.org/details/GolfLifeGear-FujikuraDriverReview134), [archive.org 2](https://archive.org/details/GolfLifeGear-SeniorChampionTourFitnessVideo458), [archive.org 3](https://archive.org/details/Vidpro-FixYourSliceGolfTipVideo820), [archive.org 4](https://archive.org/details/GolfLifeGear-IncreasePowerInYourDriveGolfTipVideo229), [archive.org 5](https://archive.org/details/GolfSwingDemo20100612162101a).

If the app gets your swing wrong, [open an issue](../../../issues/new/choose) with the numbers it showed.

## 4. Choosing the first fix

For every fault the camera angle can show:

    score = how far outside the range (0 to 1)
          × how much it matters for the strike (weight)
          × how sure the camera is

Then, in this order:

* A fault that explains your usual miss counts 30 percent more.
* Setup faults count 10 percent more, because they are the quickest to change and often cause the rest.
* A cause gets credit for its symptoms, and the symptoms step back. Hips that slide going back often make the lead arm fold later, so the slide comes first.
* With a sore back, leaning toward the target at the top counts 50 percent more.
* Numbers a phone reads less surely (turn, elbow bend, rhythm, lean at address) and things good players differ in (stance, finish) can never be the first fix. Head position can only be one when a second sign points the same way.
* Hips that push toward the ball and standing up need a second sign too. Hands that move out toward the ball can only be the first fix if you told us you slice.
* The report says in how many of your latest swings the same fault showed. One swing is not a habit.
* The fix you are working on stays in front unless something else is clearly worse. Changing the plan after every clip is why people quit.

**P0, fix first** is at most one fault, and only when it is serious. **P1, fix next** is at most two. **P2, polish** is the rest. When nothing is serious there is no P0, and when nothing is outside the range the app says so.

## 5. Why it happens

A fault is mostly a rescue. Hips that push toward the ball often do so because they never turned back and made no room. So for each of the 46 faults the app knows the common reasons, and for each reason the numbers of the same swing that give it away. All of them are in [causes.md](causes.md).

* **Seen in your swing**: a number read well enough is outside its range and speaks for the reason, for example a trail hip that moved back only 1 cm. When several do, the most common reason comes first.
* **Points this way**: the number is only close to the edge of its range. The reason is shown as a maybe, and the drill stays with the fault.
* **Ruled out**: all numbers for a reason were read and speak against it. It is not shown.
* **Your body check or your own test** says so. Every reason has a short test you can do alone, and "That is me" makes it yours, until a new swing speaks against it. A test that loads a sore spot is left out.
* **Often**: we cannot tell from this angle. Then the app says that it is a guess, and the drill goes to the fault itself.

When the reason is known, the drill, the swing thought and the exercise go there. Progress is still measured on the fault, because that is what has to change. With a sore back or hip nobody is sent to turn their hips or shoulders further, whatever the reason.

These chains are teaching knowledge, not proof: see the note on top of [causes.md](causes.md).

## 6. Fitting the fix to your body

* Training habits and the self checks give a level: easy, medium or strong. Every fault has a drill for it.
* A sore back, knee, hip or shoulder rules out drills and exercises that load it, and changes the advice.
* A missed self check that belongs to the fault makes the drill one step easier. The hardest drills have to be earned with two passed checks, and are never given with something sore.
* A stiff golfer gets a smaller target for the turn. A sore one is never told to turn more, and never told to swing at full speed.
* One exercise trains the body part that the fix needs.

The checks help to pick an exercise. They do not diagnose anything and do not predict injury.

## 7. The tour player

Height first, then build, then the way you move: see [pros.md](pros.md) for the players, the weights and the sources. Videos are links to the tours, magazines, club makers and players that show them. Nothing is copied and nothing loads before you tap.

You can also import any video and see it next to your own swing. The app reads it the same way and shows both at the same moments. The difference named first is the one that is far apart and matters for the strike.

## 8. Progress

Only swings from the same angle with the same kind of club are compared. We compare the middle one of up to three swings from before your first practice session with the middle one of your last three. A change counts when it is bigger than the normal wobble of that number. Three swings in a row inside the range mean "fixed". Below the chart you see how close your latest swings are to each other, because steady beats perfect.

## What is stored

In your browser: the numbers, the body points of the key moments, a few small pictures per swing and your settings. Never the video. "Save a copy" writes all of it to one file, "Load a copy" reads it back.
