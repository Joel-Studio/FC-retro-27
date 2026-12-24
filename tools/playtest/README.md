# Playtests

Plays the game's engine in Node, without a browser. Run from this folder; every test plays for S seconds.

    S=60 node moments.js            moments a person starts: goal about 90 to 95 of 100
    S=60 node structure.js          7v7 shape (RU=1 = 5v5): defenders past halfway under 5%, 4 round the ball under 0.3%
    S=60 node corners.js            corners: "straight to the keeper" should stay rare
    node online.js 60 30 0.03 60 1 0 120    "desync" must be [false,false] (also with RU=1)

Version 483 (24 Dec 2026): defenders never go past halfway without the ball, strikers, wingers and CAMs stay in the other half. Version 482, measured 23 Dec 2026: moments shots 89, passes 94, dribbles 91, defending 84 of 100;
defenders past halfway 3.5% (7v7) and 0.5% (5v5); three or more round the ball 1.5% and 0%.

## Rules for every change
- The match may only use this.rng() and this.gauss(), never Math.random() or the clock: online games and replays depend on it.
- New behaviour in the match goes behind `this.hx >= N`; raise the number in js/main.js (hx) and PHYSICS_VERSION in js/net.js. Every release raises RUT_VERSION in js/version.js and adds a line on top of UPDATES in js/main.js.
- 5v5 and 7v7 do not count the keeper. A moment starts 30 times in 100 double taps, with 3 seconds between tries.
- Nobody can take the ball from a keeper who holds it. The round-by-round boost of the computer is only in the Champions League. The Player of the Year card design does not change. No real badges, no photos.
- No `//` comments in the middle of a line.

Version 484: `node autoaim.js`: on frame 88 to 100 of 100, at the keeper 1 to 7; long shots go in about 10 to 15 of 100.
