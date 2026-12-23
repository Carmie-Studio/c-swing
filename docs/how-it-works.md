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
| Front | hip slide, lean, weight shift, stance | rhythm in normal speed clips, head, elbow bend | shoulder and hip turn, posture, swing path |
| Side (behind the hands, toward the target) | forward bend, knee bend, hips toward the ball, posture kept | rhythm in normal speed clips, head height, hand path, elbow bend, shoulder and hip turn | hip slide, weight shift |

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

We also drew 27 swings as videos and sent them through the whole app, body model included. The hip shift at impact came out 0.9 cm off on average and 3.6 cm at worst. The hip slide going back read about 2.5 cm too small, because the body model plays big moves down. The ranges are made for these readings, not for true centimeters.

## 3. Where the ranges come from

Nobody publishes cutoffs for a single phone camera, so these are our own estimates. We started from published averages (listed in [research.md](research.md)), then moved each range to fit this ruler, because every system places the joints a little differently. The check: skilled golfers must come out clean, and club golfers must show what a coach can see on their video.

The ten clips, about eight golfers: two swings from the [motionlab](https://github.com/VVarrior1/motionlab) samples (CC BY, TheHolstenthor), one of an LPGA player on Wikimedia Commons, three of players in a golf match (DVIDS 110248270) and four of golfers at a public event (DVIDS 108299324, both filmed for the US military, public domain). The six swings that look sound to us come out clean, although three of them were filmed more than 20° off. The other four show what we can see on the video. Ten clips are still few. If the app gets your swing wrong, [open an issue](../../../issues/new/choose) with the numbers it showed.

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

## 5. Fitting the fix to your body

* Training habits and the self checks give a level: easy, medium or strong. Every fault has a drill for it.
* A sore back, knee, hip or shoulder rules out drills and exercises that load it, and changes the advice.
* A missed self check that belongs to the fault makes the drill one step easier. The hardest drills have to be earned with two passed checks, and are never given with something sore.
* A stiff golfer gets a smaller target for the turn. A sore one is never told to turn more, and never told to swing at full speed.
* One exercise trains the body part that the fix needs.

The checks help to pick an exercise. They do not diagnose anything and do not predict injury.

## 6. The tour player

Height first, then build, then the way you move: see [pros.md](pros.md) for the players, the weights and the sources.

## 7. Progress

Only swings from the same angle with the same kind of club are compared. We compare the middle one of up to three swings from before your first practice session with the middle one of your last three. A change counts when it is bigger than the normal wobble of that number. Three swings in a row inside the range mean "fixed". Below the chart you see how close your latest swings are to each other, because steady beats perfect.

## What is stored

In your browser: the numbers, the body points of the key moments, five small pictures per swing and your settings. Never the video. "Save a copy" writes all of it to one file, "Load a copy" reads it back.
