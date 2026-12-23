// Read off the moves in player.glb (measure in bowler.js and batter.js); to be written anew when art/moves.py or art/shots.py change. dev.js compares
// them with the figures. HANDS: where the ball leaves the hand; BATS: the point between the hands and the way down the blade, at contact. [x, y, z].
export const HANDS = {
  Bowl: [-0.3643, 2.1167, 17.6834],
  BowlSpin: [-0.3629, 2.1243, 17.6699],
};
export const BATS = {
  FrontDefence: { hands: [-0.0922, 0.8285, 0.8434], down: [0.0, -0.9652, -0.2614] },
  BackDefence: { hands: [-0.0922, 0.9335, -0.0466], down: [0.0, -0.9652, -0.2614] },
  FrontDriveOff: { hands: [-0.1871, 0.8058, 0.8042], down: [0.0, -0.9949, -0.1005] },
  BackDriveOff: { hands: [-0.1871, 0.9108, -0.0858], down: [0.0, -0.9949, -0.1005] },
  FrontCut: { hands: [-0.3638, 0.9194, 0.688], down: [-0.8304, -0.2622, -0.4917] },
  BackCut: { hands: [-0.3638, 1.0244, -0.202], down: [-0.8304, -0.2622, -0.4917] },
  FrontLoftOff: { hands: [-0.1793, 0.8429, 0.804], down: [0.0, -0.9982, 0.0605] },
  BackLoftOff: { hands: [-0.1793, 0.9479, -0.086], down: [0.0, -0.9982, 0.0605] },
  FrontDriveLeg: { hands: [-0.0148, 0.806, 0.8121], down: [-0.0, -0.9949, -0.1005] },
  BackDriveLeg: { hands: [-0.0148, 0.911, -0.0779], down: [-0.0, -0.9949, -0.1005] },
  FrontPull: { hands: [0.0286, 1.0913, 0.9014], down: [-0.5033, -0.1208, 0.8556] },
  BackPull: { hands: [0.0086, 1.1513, 0.1014], down: [-0.5033, -0.1208, 0.8556] },
  FrontSweep: { hands: [0.0395, 0.6766, 0.9413], down: [-0.4608, -0.4208, 0.7814] },
  BackSweep: { hands: [0.0395, 0.7966, 0.1813], down: [-0.4608, -0.4208, 0.7814] },
  FrontLoftLeg: { hands: [-0.0212, 0.8409, 0.8009], down: [-0.1003, -0.9931, 0.0602] },
  BackLoftLeg: { hands: [-0.0212, 0.9459, -0.0891], down: [-0.1003, -0.9931, 0.0602] },
};
