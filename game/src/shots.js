// ASHLINE screenshot scenes (?shot=cover|sorties|hangar|debrief): each one
// stages a real course from the sortie book, poses the aeroplane in a real
// flight state and freezes the clock, so the four screenshots are honest
// frames of the game as played — cover flight, sortie board, hangar and
// the graded debrief.

function fixtureSave(app) {
  app.save = {
    credits: 2480,
    owned: ['eng-1', 'eng-2', 'wing-1', 'wing-2', 'flt-1', 'flt-3', 'fuel-1', 'ins-1', 'ins-2'],
    stars: {
      '1-0': 3, '1-1': 3, '2-0': 3, '2-1': 2, '3-0': 2, '3-1': 3,
      '4-0': 2, '4-1': 2, '5-0': 3, '5-1': 2, '6-0': 2, '6-1': 3,
    },
    completed: [1, 2, 3, 4, 5, 6],
    legsDone: ['1-0', '1-1', '2-0', '2-1', '3-0', '3-1', '4-0', '4-1', '5-0', '5-1', '6-0', '6-1'],
    feats: ['first-flight', 'greased', 'ring-runner', 'night-owl', 'clean-sheet', 'butter'],
    stats: {
      legsFlown: 12, ringsTotal: 84, sLandings: 2, nightLandings: 1,
      ashEscapes: 0, fumesLandings: 0, crosswindLandings: 1,
      butterLandings: 1, centrelineLandings: 1, cleanWingLandings: 0,
      phoenixLegs: 0, earlyFinishes: 2,
    },
  };
}

export const SHOT_PRESETS = {
  // Cover: final ring ahead, Perryville strip beyond it, ash front behind,
  // instruments lit, ALT/SPD/HDG on the tapes.
  cover: {
    time: 132.4,
    apply(app, helpers) {
      fixtureSave(app);
      app.mods = helpers.aggregateMods(app.save.owned);
      helpers.stageBackdrop(7, 0);
      const course = app.course;
      const lastRing = course.rings[course.rings.length - 1];
      course.rings.forEach((ring, i) => { ring.passed = i < course.rings.length - 1; });
      const plane = app.plane;
      plane.x = lastRing.x - 118;
      plane.z = lastRing.z - 345;
      plane.alt = lastRing.alt - 30;
      plane.heading = Math.atan2(lastRing.x - plane.x, lastRing.z - plane.z);
      plane.speed = 56;
      plane.throttle = 0.8;
      plane.pitch = 0.045;
      plane.roll = -0.21;
      plane.vs = 2.4;
      plane.fuel = plane.fuelCap * 0.62;
      plane.onSurface = false;
      plane.airborneTime = 310;
      app.timeLeft = 214;
      app.ashFrontZ = plane.z - 2100;
      app.cameraMode = 'chase';
      app.screen = 'flight';
      app.popups = [{ text: 'RING 8/9  +150', born: 131.6 }];
    },
  },
  sorties: {
    time: 40,
    apply(app, helpers) {
      fixtureSave(app);
      app.mods = helpers.aggregateMods(app.save.owned);
      helpers.stageBackdrop(7, 0);
      app.screen = 'sorties';
    },
  },
  hangar: {
    time: 40,
    apply(app, helpers) {
      fixtureSave(app);
      app.mods = helpers.aggregateMods(app.save.owned);
      helpers.stageBackdrop(7, 0);
      app.screen = 'hangar';
      app.hangarReturn = 'title';
    },
  },
  debrief: {
    time: 40,
    apply(app, helpers) {
      fixtureSave(app);
      app.mods = helpers.aggregateMods(app.save.owned);
      helpers.stageBackdrop(7, 0);
      app.screen = 'debrief';
      app.result = {
        grade: 'S',
        verdict: 'Silk. The passengers applaud before the spray settles.',
        stars: 3,
        totalScore: 2612,
        credits: 540,
        hasNextLeg: true,
        newFeats: [{ id: 'ash-dodger', name: 'Ash Dodger', desc: 'Beat an ash storm front to the lane' }],
        lines: [
          { label: 'Guide rings 9/9', value: '150 each', points: 1350 },
          { label: 'Touchdown sink', value: '0.4 m/s', points: 0 },
          { label: 'Touchdown speed', value: '56 kt', points: 0 },
          { label: 'Centreline', value: '2 m off', points: 0 },
          { label: 'Heading alignment', value: '3° off lane', points: 0 },
          { label: 'Wings level', value: '2° bank', points: 0 },
          { label: 'Landing grade S', value: 'of 1000', points: 1000 },
          { label: 'Beat the ash clock', value: '48 s spare', points: 192 },
          { label: 'Fuel remaining', value: '23%', points: 70 },
        ],
      };
    },
  },
};
