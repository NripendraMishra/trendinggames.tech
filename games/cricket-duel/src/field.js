// The sizes of a cricket field, in metres. World axes: the bowler's end is +z, the leg side of a right-handed batter +x,
// up +y; z = 0 is the batter's popping crease.
export const CREASE_TO_STUMPS = 1.22;
export const PITCH = 20.12; // stumps to stumps
export const NEAR_STUMPS = -CREASE_TO_STUMPS;
export const FAR_STUMPS = PITCH - CREASE_TO_STUMPS;
export const FAR_CREASE = FAR_STUMPS - CREASE_TO_STUMPS;
export const MIDDLE = (NEAR_STUMPS + FAR_STUMPS) / 2; // the middle of the pitch is the middle of the ground
export const PITCH_WIDTH = 3.05;
export const STUMP_HEIGHT = 0.711;
export const WICKET_WIDTH = 0.2286;
export const CIRCLE = 27.4; // the 30-yard circle, from the middle stump of each end
export const BOUNDARY = 66;
export const BOARDS = 71;
export const STANDS = 76;
export const BALL_RADIUS = 0.036;
