// Everything the app says when something is not as hoped: what happened, and what to do.
// `film: true` shows the two pictures of how to film below it.

export const TROUBLE = {
  unreadable: {
    title: 'This browser cannot open that video',
    text: 'Newer iPhones save video in a format some computers cannot play.',
    steps: ['Open this page on the phone that filmed it.', 'Or try Chrome or Edge on this computer.', 'Or film again after switching the iPhone camera format to Most Compatible, in Settings under Camera.'],
  },
  not_video: { title: 'That file is not a video', text: 'Pick a video of your swing. MP4, MOV and WebM all work.', steps: [] },
  too_short: { title: 'That clip is too short', text: 'Start filming two seconds before you swing and stop after you have held your finish.', steps: [] },
  no_golfer: { title: 'We could not see a golfer', text: 'The body has to be in view from head to feet for most of the clip.', film: true, steps: ['Good light helps. So does a plain background without other people.'] },
  no_swing: { title: 'We could not find a full swing', text: 'We look for hands that go up, come down fast and go up again. Chips and putts do not count.', film: true, steps: ['Is the clip longer than a minute? Cut it down to one swing first.'] },
  bad_order: { title: 'Those moments are out of order', text: 'Address comes first, then the top, then impact.', steps: [] },
  model_download: { title: 'The first swing needs the internet', text: 'The app fetches the part that finds your body once, about 20 MB. After that it works without a signal.', steps: ['Going to the range? Read one swing at home first.'] },
  starts_late: { title: 'The clip starts after your swing began', text: 'Without your address position there is nothing to compare with, so we would only be guessing.', steps: ['Start filming two seconds before you move.'] },
  not_clean: { title: 'We are not sure we read this swing right', text: 'What we found does not look like a golf swing. Guessing would only send you the wrong way.', film: true, steps: [] },
  misread: { title: 'We could not follow your body well enough', text: 'Some numbers came out impossible, so we will not guess.', film: true, steps: ['Good light, clothes that stand out from the background and nobody behind you help.'] },
  bad_angle: { title: 'The phone was not in the right spot', text: 'From this angle sideways moves look bigger or smaller than they are.', film: true, steps: [] },
  unknown: { title: 'Something went wrong while reading the video', text: 'Your video is fine and never left this device.', steps: ['If it keeps happening, reload the page or try another browser.'] },
};

export const NOTES = {
  starts_late: 'The clip starts a little late, so the numbers that compare with your address are less sure.',
  ends_early: 'The clip stops before your finish, so we did not check it.',
  half_swing: 'This looks like a short swing. The ranges are made for full swings.',
  off_angle: 'The phone stood a bit off its spot, so sideways numbers are less sure.',
  tilted: 'The phone was not level. Keep it straight, so your swings can be compared.',
  from_target: 'The phone stood on the target side. The other side is safer, and easier to compare.',
  too_small: 'You are small in the picture. Move the phone closer next time.',
  few_frames: 'This clip has few pictures per second, so the timing is rough. Slow motion gives a surer read. On an iPhone, save the clip to Files and pick it from there, because the photo picker can drop pictures.',
};

export const VIEWS = { face_on: 'the front', down_the_line: 'the side' };
export const CLUBS = { iron: 'Iron or wedge', driver: 'Driver or wood' };
export const HANDS = { right: 'Right handed', left: 'Left handed' };

export const SURE = { clear: 'Clear on video', likely: 'Likely', maybe: 'Maybe. Check it on a second clip' };
