// Real golfers, measured by this app from real videos: 41 swings of 12 skilled golfers (tour and teaching
// professionals, championship players) and 25 hobby golfers. Only numbers, one value per golfer, no names and no
// video. Where the videos come from: docs/how-it-works.md. Few golfers, so this is a hint and not a norm.
//   number: { skilled: [lowest, middle, highest, golfers], hobby: the same }
// All filmed from the side. From the front we have too few skilled golfers to say anything.

export const MEASURED = {
  tempo: { skilled: [1.9, 2.6, 2.77, 8], hobby: [1.83, 2.58, 4.36, 21] },
  leadArmTop: { skilled: [-9.3, 11.5, 44.9, 6], hobby: [-12.6, 16.1, 27.6, 15] },
  hipTurn: { skilled: [31.2, 35.3, 52.1, 6], hobby: [38.4, 46.6, 72.8, 6] },
  bend: { skilled: [21.9, 30.6, 39.7, 10], hobby: [16.5, 35, 40.1, 13] },
  knee: { skilled: [7.7, 25.1, 31, 10], hobby: [11.3, 30.3, 40.2, 13] },
  armHang: { skilled: [-10.3, 4.8, 18.6, 10], hobby: [-2, 5.5, 15, 13] },
  headLift: { skilled: [-5.5, -0.8, 1.8, 11], hobby: [-10.9, 2.2, 8, 14] },
  thrust: { skilled: [-7.3, 1.9, 7.8, 10], hobby: [-4.9, 3.8, 12.6, 11] },
  bendLoss: { skilled: [-0.9, 3.9, 12.3, 10], hobby: [1.8, 10.9, 22.3, 12] },
  headRise: { skilled: [-10.5, -3.6, 0.6, 11], hobby: [-11.2, -1.1, 13.2, 15] },
  handsOut: { skilled: [-0.5, 7.1, 12.6, 8], hobby: [-14, 14.9, 22.8, 11] },
  hipDepth: { skilled: [1.5, 5.4, 10.8, 6], hobby: [-3.7, 1.9, 5.6, 9] },
  thrustTop: { skilled: [-1.5, 1.1, 6.4, 6], hobby: [-1.7, 5.8, 14.3, 10] },
  bendTop: { skilled: [-4.2, 3.8, 7.8, 10], hobby: [-6.2, 4.7, 10.8, 13] },
  trailKneeTop: { skilled: [-8, 5, 12.6, 6], hobby: [-11.2, 3.7, 29.6, 10] },
  heelUp: { skilled: [0.2, 1.3, 3.6, 11], hobby: [-0.3, 1.7, 13.7, 14] },
  balance: { skilled: [0.42, 0.55, 0.63, 6], hobby: [0.51, 0.67, 0.91, 7] },
  handsIn: { skilled: [-16.6, -0.5, 6.1, 6], hobby: [-13.5, 0.2, 26.5, 9] },
  elbowFly: { skilled: [26, 47.1, 83.7, 8], hobby: [22, 63.8, 104.2, 11] },
};
