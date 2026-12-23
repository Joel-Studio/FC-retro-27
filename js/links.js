/* v446 (JODIO): TEAM CONNECTIONS. A play that only this club's Team of the Year cards know. Two of the named players in the side wake it up, three make it complete.
   kind: tri   the ball goes to a team-mate who plays it first time into the run of a third man (with two players: a one-two)
         air   the same, but the first ball is high to the big man, who heads it down
         over  the full-back flies past the winger, gets it and whips it onto the head of the man in the box
         swi   one long diagonal onto the toe of the runner on the far side
         cor   corners are aimed at him, and he meets them
         press the ball is lost: they hunt it down together for four seconds
         gate  the other side is through: they shut the door, block and save
         drop  the striker comes short, turns and sends a runner into the space he left
         cut   to the goal line, then low and back to the man arriving
         cnt   the ball is won: the next pass is already in behind
         trap  the line steps up together: whoever stays is offside
   men: the players, the finisher last. The engine runs it (engine.js lkTick). */
window.RUT = window.RUT || {};
(function () {
  'use strict';
  const L = (k, promo, name, kind, men, d) => ({ k, promo, name, kind, men, d });
  const LIST = [
    L('a1', 'tafc', "Captain's Key", 'tri', ['Martin Ødegaard', 'Eberechi Eze', 'Viktor Gyökeres'], 'Ødegaard finds Eze, Eze plays it first time, Gyökeres is already behind them.'),
    L('a2', 'tafc', 'Right-Side Triangle', 'tri', ['Jurriën Timber', 'Martin Ødegaard', 'Bukayo Saka'], 'Three touches down the right and Saka is in.'),
    L('a3', 'tafc', 'Corner Kings', 'cor', ['Declan Rice', 'Bukayo Saka', 'Gabriel Magalhães'], 'Corners are bent onto the head of Gabriel.'),
    L('a4', 'tafc', 'The Vault', 'gate', ['David Raya', 'William Saliba', 'Gabriel Magalhães'], 'When they come through, the door shuts: blocks, cover and a bigger Raya.'),
    L('a5', 'tafc', 'Engine Room', 'tri', ['Martín Zubimendi', 'Bruno Guimarães', 'Declan Rice'], 'A quick one-two and Rice drives through the middle.'),
    L('a6', 'tafc', 'Left Overload', 'over', ['Eberechi Eze', 'Kai Havertz', 'Riccardo Calafiori'], 'Calafiori flies outside Eze and crosses for Havertz.'),
    L('a7', 'tafc', 'Twin Towers', 'air', ['Mikel Merino', 'Kai Havertz', 'Viktor Gyökeres'], 'High to Havertz, headed down, Gyökeres hits it.'),
    L('a8', 'tafc', 'The Rail', 'over', ['Bukayo Saka', 'Mikel Merino', 'Ben White'], 'White overlaps Saka again and again, Merino attacks the cross.'),
    L('a9', 'tafc', 'Academy Boys', 'tri', ['Myles Lewis-Skelly', 'Ethan Nwaneri', 'Bukayo Saka'], 'They have played this since they were kids.'),
    L('a10', 'tafc', 'Hound Pack', 'press', ['Gabriel Jesus', 'Leandro Trossard', 'Declan Rice'], 'Lose it and they hunt it back in four seconds.'),
    L('a11', 'tafc', 'Long Left', 'swi', ['Piero Hincapié', 'William Saliba', 'Leandro Trossard'], 'One diagonal and Trossard is alone.'),
    L('p1', 'tpsg', 'Paris Triangle', 'tri', ['Vitinha', 'Khvicha Kvaratskhelia', 'Ousmane Dembélé'], 'Vitinha to Kvaratskhelia, one touch, and Dembélé is gone.'),
    L('p2', 'tpsg', 'Night Flight', 'swi', ['Vitinha', 'Nuno Mendes', 'Achraf Hakimi'], 'One long diagonal and Hakimi flies onto it.'),
    L('p3', 'tpsg', 'Left Lightning', 'over', ['Khvicha Kvaratskhelia', 'Ousmane Dembélé', 'Nuno Mendes'], 'Mendes goes past Kvaratskhelia at full speed and finds Dembélé in the box.'),
    L('p4', 'tpsg', 'Right Lightning', 'over', ['Désiré Doué', 'João Neves', 'Achraf Hakimi'], 'Hakimi overlaps, Neves arrives and heads it.'),
    L('p5', 'tpsg', 'Five-Second Rule', 'press', ['Vitinha', 'João Neves', 'Fabián Ruiz'], 'They lose it, they swarm, they have it back.'),
    L('p6', 'tpsg', 'Locked Gate', 'gate', ['Lucas Chevalier', 'Marquinhos', 'Willian Pacho'], 'Nobody gets through the middle.'),
    L('p7', 'tpsg', 'New Wave', 'tri', ['Warren Zaïre-Emery', 'João Neves', 'Désiré Doué'], 'Quick feet, quick minds, Doué through on goal.'),
    L('p8', 'tpsg', 'Quarterback', 'swi', ['Lucas Beraldo', 'Fabián Ruiz', 'Khvicha Kvaratskhelia'], 'Beraldo drops it over everybody onto Kvaratskhelia.'),
    L('p9', 'tpsg', 'Second Wall', 'gate', ['Matvey Safonov', 'Lucas Beraldo', 'Warren Zaïre-Emery'], 'The other half of the squad defends just as hard.'),
    // v452 (JODIO): Team of the League. How these six clubs really attack and defend in 2025/26
    L('m1', 'lmci', 'Doku and the Underlap', 'over', ['Jérémy Doku', 'Erling Haaland', "Nico O'Reilly"], "Doku holds two men, O'Reilly runs past him and finds Haaland."),
    L('m2', 'lmci', 'Cutback Machine', 'cut', ['Matheus Nunes', 'Phil Foden', 'Erling Haaland'], 'To the goal line, then low and back into the middle.'),
    L('m3', 'lmci', 'Reverse Pass', 'tri', ['Rodri', 'Rayan Cherki', 'Erling Haaland'], 'Rodri into Cherki, Cherki looks one way and plays it the other.'),
    L('m4', 'lmci', 'Regain and Go', 'cnt', ['Bernardo Silva', 'Jérémy Doku', 'Omar Marmoush'], 'They win it in the middle and the next pass is already forward.'),
    L('m5', 'lmci', 'Big Switch', 'swi', ['Matheus Nunes', 'Rodri', 'Jérémy Doku'], 'All of them on one side, then one ball to Doku on the other.'),
    L('m6', 'lmci', 'Narrow Block', 'gate', ['Gianluigi Donnarumma', 'Rúben Dias', 'Josko Gvardiol'], 'No way through the middle.'),
    L('b1', 'lfcb', 'The High Line', 'trap', ['Pau Cubarsí', 'Eric García', 'Jules Koundé'], 'They step up together and the striker is offside.'),
    L('b2', 'lfcb', 'Yamal Finds Raphinha', 'swi', ['Lamine Yamal', 'Frenkie de Jong', 'Raphinha'], 'From one wing over everybody onto the other.'),
    L('b3', 'lfcb', 'Pedri Between the Lines', 'tri', ['Pedri', 'Fermín López', 'Robert Lewandowski'], 'Two touches through the lines and Lewandowski is alone.'),
    L('b4', 'lfcb', 'Hunt in Packs', 'press', ['Raphinha', 'Pedri', 'Gavi'], 'Lost? Four seconds later they have it again.'),
    L('b5', 'lfcb', 'Left Rail', 'over', ['Raphinha', 'Robert Lewandowski', 'Alejandro Balde'], 'Raphinha goes inside, Balde flies outside and crosses.'),
    L('b6', 'lfcb', 'Yamal to the Line', 'cut', ['Lamine Yamal', 'Dani Olmo', 'Ferran Torres'], 'He beats his man and pulls it back.'),
    L('b7', 'lfcb', 'Sweeper and Rock', 'gate', ['Joan García', 'Ronald Araújo', 'Pau Cubarsí'], 'Whoever gets behind the line meets these three.'),
    L('i1', 'lint', 'Wing-back to Wing-back', 'swi', ['Federico Dimarco', 'Hakan Çalhanoğlu', 'Denzel Dumfries'], 'Dimarco from the left, Dumfries at the back post.'),
    L('i2', 'lint', 'The Two Up Front', 'air', ['Alessandro Bastoni', 'Marcus Thuram', 'Lautaro Martínez'], 'Long to Thuram, headed on, Lautaro finishes.'),
    L('i3', 'lint', 'Barella Beyond', 'tri', ['Hakan Çalhanoğlu', 'Lautaro Martínez', 'Nicolò Barella'], 'Into Lautaro, and Barella is already past him.'),
    L('i4', 'lint', 'Dimarco Dead Ball', 'cor', ['Federico Dimarco', 'Hakan Çalhanoğlu', 'Marcus Thuram'], 'Corners with pace, straight at the head of Thuram.'),
    L('i5', 'lint', 'Bastoni Steps Out', 'over', ['Alessandro Bastoni', 'Marcus Thuram', 'Federico Dimarco'], 'A centre-back brings it out, Dimarco goes past and crosses.'),
    L('i6', 'lint', 'Five at the Back', 'gate', ['Yann Sommer', 'Alessandro Bastoni', 'Stefan de Vrij'], 'Deep, close together and patient.'),
    L('y1', 'lbay', 'Kane Comes Short', 'drop', ['Joshua Kimmich', 'Harry Kane', 'Luis Díaz'], 'Kane drops, turns, and Díaz runs into the hole he left.'),
    L('y2', 'lbay', 'The Second Door', 'drop', ['Jamal Musiala', 'Harry Kane', 'Michael Olise'], 'The same trick, but this time Olise goes.'),
    L('y3', 'lbay', 'Counter-press', 'press', ['Konrad Laimer', 'Joshua Kimmich', 'Jamal Musiala'], 'They win it back before you look up.'),
    L('y4', 'lbay', 'Step Up', 'trap', ['Dayot Upamecano', 'Jonathan Tah', 'Alphonso Davies'], 'The line jumps forward and the flag goes up.'),
    L('y5', 'lbay', 'Olise Pulls It Back', 'cut', ['Michael Olise', 'Serge Gnabry', 'Harry Kane'], 'From the line onto the foot of Kane.'),
    L('y6', 'lbay', 'Kimmich Diagonal', 'swi', ['Joshua Kimmich', 'Jonathan Tah', 'Michael Olise'], 'Sixty metres, first touch, one against one.'),
    L('l1', 'llen', 'Man to Man', 'press', ['Mamadou Sangaré', 'Adrien Thomasson', 'Wesley Saïd'], 'Every man takes a man. The ball comes back.'),
    L('l2', 'llen', 'Fastest Break in France', 'cnt', ['Florian Thauvin', 'Mamadou Sangaré', 'Odsonne Édouard'], 'Won, one pass, goal.'),
    L('l3', 'llen', 'Udol Cross', 'over', ['Wesley Saïd', 'Odsonne Édouard', 'Matthieu Udol'], 'The left wing-back arrives and whips it in.'),
    L('l4', 'llen', 'Straight Through', 'tri', ['Malang Sarr', 'Florian Thauvin', 'Odsonne Édouard'], 'From the centre-back into Thauvin, and through.'),
    L('l5', 'llen', 'Far Post', 'cor', ['Florian Thauvin', 'Adrien Thomasson', 'Samson Baidoo'], 'Corners go to the back, where Baidoo jumps.'),
    L('l6', 'llen', 'Right Rail', 'over', ['Florian Thauvin', 'Odsonne Édouard', 'Ruben Aguilar'], 'Thauvin cuts in, Aguilar runs outside him.'),
    L('l7', 'llen', 'Back Five', 'gate', ['Robin Risser', 'Samson Baidoo', 'Malang Sarr'], 'Two bodies in front of every shot.'),
    L('g1', 'lgal', 'High for Osimhen', 'over', ['Leroy Sané', 'Victor Osimhen', 'Wilfried Singo'], 'Singo overlaps, and Osimhen jumps higher than all of them.'),
    L('g2', 'lgal', 'Over the Top', 'swi', ['Gabriel Sara', 'Lucas Torreira', 'Victor Osimhen'], 'Sara lifts it over the defence, Osimhen is faster.'),
    L('g3', 'lgal', 'Sara Corner', 'cor', ['Gabriel Sara', 'Davinson Sánchez', 'Victor Osimhen'], 'Every corner is aimed at the same head.'),
    L('g4', 'lgal', 'Steal and Sprint', 'cnt', ['Lucas Torreira', 'Leroy Sané', 'Barış Alper Yılmaz'], 'Torreira steals it and Yılmaz is already running.'),
    L('g5', 'lgal', 'Knock-down', 'air', ['İlkay Gündoğan', 'Victor Osimhen', 'Barış Alper Yılmaz'], 'Osimhen wins the header, Yılmaz takes it.'),
    L('g6', 'lgal', 'Pressing Trap', 'press', ['Lucas Torreira', 'Yunus Akgün', 'Barış Alper Yılmaz'], 'They let you play it wide, then they jump.'),
    L('g7', 'lgal', 'Lion Gate', 'gate', ['Uğurcan Çakır', 'Davinson Sánchez', 'Abdülkerim Bardakcı'], 'Nobody gets past these three.'),
  ];
  const KIND = { tri: 'One-touch run', air: 'Target man', over: 'Overlap and cross', swi: 'Long diagonal', cor: 'Corners', press: 'Counter-press', gate: 'Last line', drop: 'Striker drops', cut: 'Cutback', cnt: 'Counter-attack', trap: 'Offside trap' };
  const TP = RUT.TEAM_PROMO || {}, real = c => { if (!c) return null; if (TP[c.promo]) return c; const d = RUT.DB && RUT.DB.get(c.id); return d && TP[d.promo] ? d : null; };
  /** Does card d play for the club of this connection? A Player of the League card knows the plays of his own club too. */
  const fits = (d, l) => d.promo === l.promo || d.promo === 'potl' && (TP[l.promo] || {}).club === d.club;
  /** The connections a card belongs to. */
  const of = c => { const d = real(c); return d ? LIST.filter(l => fits(d, l) && l.men.includes(d.name)) : []; };
  /** The connections that are awake in a side: [{l, at: [index in cards of each man, -1 = missing], n}] */
  const active = cards => { const R = (cards || []).map(real); return LIST.map(l => { const at = l.men.map(n => R.findIndex(d => d && fits(d, l) && d.name === n)); return { l, at, n: at.filter(i => i >= 0).length }; }).filter(x => x.n >= 2); };
  RUT.Links = { LIST, KIND, of, active, real, fits };
})();

/* v454 (JODIO): SPECIAL MOMENTS. The things a player really does, again and again. A Player of the Year has 10, a Player of the League has 5.
   When the situation is right, one time in four the moment is offered: E on a keyboard, the DRIBBLE button on a phone, the right stick on a pad. The stick picks the side or the man.
   Team-mates, opponents and runs without the ball play theirs by themselves. The engine does them (engine.js smTick, smGo, smStep).
   Every list comes from scouting reports of the player (December 2026). Line: kind:Name, next one after a bar. For the Player of the League the word in brackets is the PlayStyle that is turned up while he does it. */
window.RUT = window.RUT || {};
(function () {
  'use strict';
  // kind: [button word, on (o = with the ball, r = the ball is on its way to him, a = by himself without the ball, d = defending, k = keeper without the ball, g = keeper with the ball), what happens]
  const KIND = {
    push: ['PUSH IT', 'o', 'A man presses him: he knocks the ball past him, runs, and knocks it on again.'],
    carry: ['DRIVE', 'o', 'He carries the ball at full speed and rides the tackles.'],
    turn: ['TURN', 'o', 'He rolls away from the man on his back and is gone.'],
    pause: ['STOP & GO', 'o', 'He stands still for a moment, the defender stops too, then he explodes.'],
    hold: ['SHIELD', 'o', 'Body in, arms out: nobody gets to the ball for two seconds.'],
    cutf: ['CUT & CURL', 'o', 'He cuts inside and curls it into the far corner.'],
    cutl: ['CUT & DRIVE', 'o', 'He cuts inside and hits it low and hard.'],
    outs: ['GO OUTSIDE', 'o', 'He fakes to go in, goes down the outside and shoots.'],
    fakes: ['FAKE SHOT', 'o', 'He shapes to shoot, moves the ball past the block and hits it.'],
    far: ['STRIKE', 'o', 'A full strike from outside the box.'],
    knuck: ['KNUCKLE', 'o', 'A strike without spin: it moves in the air.'],
    low: ['LOW SHOT', 'o', 'Low, early and across the keeper.'],
    near: ['NEAR POST', 'o', 'A quick shot inside the near post, before the keeper is set.'],
    chip: ['CHIP', 'o', 'The keeper comes out and the ball goes over him.'],
    thru: ['KILLER PASS', 'o', 'A pass between two men into the run of a team-mate.'],
    hook: ['OVER THE TOP', 'o', 'He lifts it over the last line, and the runner takes it in his stride.'],
    swi: ['SWITCH', 'o', 'A long diagonal that lands in the run of the free man.'],
    ping: ['FIRE IT IN', 'o', 'A hard, flat pass through the lines.'],
    triv: ['TRIVELA', 'o', 'A pass with the outside of the boot that bends round the defender.'],
    cross: ['WHIP IT', 'o', 'A fast cross that bends onto the head of a team-mate.'],
    crosse: ['EARLY CROSS', 'o', 'A cross from deep, before the defence is ready.'],
    cutb: ['CUTBACK', 'o', 'To the goal line, then low and back.'],
    wall: ['ONE-TWO', 'o', 'He gives it, runs, and gets it back behind the defender.'],
    first: ['FIRST TIME', 'r', 'He hits the pass first time, into the corner.'],
    head: ['HEADER', 'r', 'He climbs over his marker and heads it at goal.'],
    vol: ['VOLLEY', 'r', 'He takes it out of the air.'],
    run: ['', 'a', 'By himself: he runs in behind the last man.'],
    runb: ['', 'a', 'By himself: he arrives late in the box.'],
    rune: ['', 'a', 'By himself: he is first at the near post.'],
    drop: ['', 'a', 'By himself: he comes short to help his team.'],
    tack: ['TACKLE', 'd', 'A clean tackle at the right moment.'],
    slide: ['SLIDE', 'd', 'A slide that takes the ball and nothing else.'],
    reco: ['CHASE BACK', 'd', 'He runs the attacker down and takes the ball.'],
    inter: ['READ IT', 'd', 'He knows where the pass goes and gets there first.'],
    block: ['BLOCK', 'd', 'He throws himself in front of the shot.'],
    press: ['HUNT', 'd', 'He jumps on the man with the ball at full speed.'],
    clear: ['WIN IT', 'd', 'He wins the ball in the air and clears it.'],
    star: ['SPREAD', 'k', 'One against one he makes himself as big as the goal.'],
    finger: ['FULL STRETCH', 'k', 'Fingertips to a shot that was going in.'],
    reflx: ['REFLEX', 'k', 'A save from close range that nobody expects.'],
    para: ['STRONG HANDS', 'k', 'He pushes the shot far away from danger.'],
    claim: ['CLAIM IT', 'k', 'He comes out and takes the cross.'],
    sweep: ['SWEEP', 'k', 'He leaves his goal and is first at the long ball.'],
    smoth: ['DIVE AT IT', 'k', 'He dives at the feet and takes the loose ball.'],
    roll: ['CALM PASS', 'g', 'A quiet pass to a free team-mate.'],
    throw: ['QUICK THROW', 'g', 'A quick throw starts the counter-attack.'],
    punt: ['LAUNCH', 'g', 'A flat kick into the run of the striker.'],
  };
  const P = {      // Players of the Year: 10 each
    'Kylian Mbappé': 'push:Push, Push, Gone|cutf:Far Post From the Left|pause:Stand Still, Then Gone|outs:Stepover to the Line|carry:Sixty-Metre Sprint|low:Across the Keeper|near:Near-Post Snap|wall:Give, Go, Goal|run:Behind the Last Man|rune:First to the Cutback',
    'Harry Kane': 'far:The Kane Drive|swi:Diagonal From Deep|low:Through the Defender’s Legs|turn:Roll the Marker|thru:Half-Turn and Release|hook:Over the Line|first:One Touch, Corner|fakes:Show It, Shift It, Hit It|drop:The Nine Who Comes Short|head:Steps Back, Heads In',
    'Michael Olise': 'cutf:The Olise Curler|cross:Inswinger, No Backlift|turn:Drag Back and Leave|fakes:Fake, Left Foot, Far Post|thru:Disguised Reverse|carry:Diagonal Drive|outs:Down the Outside|swi:Cross-Field Left Foot|cutb:Low to the Spot|pause:Stands Him Up',
    'Jude Bellingham': 'carry:Straight Through the Middle|turn:Roll and Spin|runb:Late Into the Box|fakes:Freeze the Block|wall:One-Two Into the Box|head:Six-Yard Leap|hold:Wide Stance|reco:The Long Way Back|far:From the Edge|vol:Meets It in the Air',
    'Vitinha': 'turn:Half-Turn Escape|far:Second-Ball Curler|thru:The Line Breaker|ping:Punched Into Feet|carry:Into the Pocket|wall:Triangle Exit|triv:Outside-Boot Split|swi:Moves the Block|press:Straight Back On You|pause:Lets You Come Close',
    'Fabián Ruiz': 'swi:Left-Foot Diagonal|ping:Through Their Midfield|far:Left Foot From the Edge|turn:First-Touch Escape|hook:Behind the Full-Back|runb:Late at the Box|thru:Opens His Body|wall:Left Half-Space One-Two|hold:Long Legs, Safe Ball|inter:Reads the Pass',
    'Gianluigi Donnarumma': 'star:Two Metres Wide|finger:Down to the Corner|reflx:Close-Range Hand|para:Parried Away|claim:Mine, in the Six-Yard Box|smoth:At His Feet|sweep:Long Ball Cleared|throw:The Counter Throw|punt:Clear and Far|roll:Calm to the Centre-Back',
    'Willian Pacho': 'inter:Steps Into Midfield|reco:Covers the Left|tack:Stays on His Feet|block:Body on the Line|clear:First in the Air|slide:Last-Ditch|press:Out of the Line|ping:Simple and Hard|carry:Strides Out|hold:Too Strong',
    'Gabriel Magalhães': 'head:King of the Corner|tack:Stops the Counter|slide:All In|block:Brave Block|clear:First Contact|swi:Diagonal to the Right|ping:Left Foot Into the Pocket|reco:Long Strides Back|press:Sticks to the Striker|inter:In Front of His Man',
    'Nuno Mendes': 'push:Pure Speed|carry:Box to Box on the Left|cutb:Low Across the Six|cross:Beats Him and Whips It|outs:Outside, Then Shoot|reco:Catches Everybody|tack:Snaps In|run:Underlap|wall:Left-Side One-Two|press:High Trap',
    'Achraf Hakimi': 'run:The Underlap|cutb:First-Time Cutback|reco:Recovery Sprint|wall:Give and Go|push:Past Him on the Line|inter:Steps Up on the Wing|crosse:Early and Whipped|runb:Back-Post Arrival|low:Right-Foot Drive|carry:Overlap Drive',
    'Cristiano Ronaldo': 'outs:Step-Over and Shoot|head:The Leap|rune:Near-Post Dart|knuck:Knuckleball|first:First Time, Low|cutl:Chop Inside|far:Full Power|hold:Chest and Lay-Off|vol:The Volley|run:Through the Middle',
    'Lionel Messi': 'cutf:From the Right, Far Corner|chip:Over the Keeper|thru:Reverse Pass Nobody Sees|wall:Wall Pass at the Arc|hook:The Dink|turn:Shoulder Drop|carry:Ball on a String|fakes:Body Feint and Finish|pause:Walks, Looks, Goes|near:Quiet Near Post',
    'Thibaut Courtois': 'finger:Top-Corner Fingertips|star:The Starfish|claim:Highest Point|punt:Low Side-Volley|sweep:Edge of the Box|reflx:One Hand From Close|roll:Waits, Then Plays|smoth:Low Collapse|para:Punches It Clear|throw:Flat Throw',
    'Jan Oblak': 'reflx:The Hop Before the Shot|para:Wide, Not Back|finger:No False Step|star:Waits on the Line|smoth:Smothers It|claim:High Catch|sweep:Out in Time|roll:Restart Calmly|throw:Safe Throw|punt:Long and True',
    'Alisson': 'star:Late Arms|sweep:Behind the High Line|punt:Low Side-Volley Out|claim:Through Traffic|roll:Chip to the Full-Back|reflx:Drops Low|throw:Underarm Bowl|para:Blocks With the Legs|smoth:Dives at the Feet|finger:Long Arm',
    'Virgil van Dijk': 'swi:The Diagonal|head:Back-Post Tower|clear:Past the Halfway Line|block:Chest Out|reco:Matches the Sprint|carry:Walks Into Midfield|ping:Breaks the Line|tack:Makes Him Wait|hold:Shields It Out|inter:Steps Up',
    'William Saliba': 'reco:Clean From the Side|turn:Feints Past the Striker|tack:Pokes It Away|ping:Hidden Vertical Pass|clear:Either Foot|inter:Intercept and Launch|hold:Under Pressure, No Problem|slide:Across the Goal|block:Shin in the Way|carry:Dribbles Out',
    'Rúben Dias': 'block:Throws His Body|press:Past the Halfway Line|clear:Drops and Clears|tack:Low on His Toes|slide:To the Touchline|head:Near-Post Flick|ping:Flat Into the Pivot|inter:Reads the Striker|reco:Never Gives Up|swi:Calm Switch',
    'Federico Dimarco': 'cross:First-Time Curl|crosse:Early From the Left|vol:Volley From the Edge|swi:To the Other Wing-Back|thru:Reverse Pass Inside|wall:One Touch Out of Pressure|far:Left-Foot Missile|run:Underlaps|press:Jumps the Full-Back|cutb:Low Ball Across',
    'Alphonso Davies': 'reco:Fastest Man Back|pause:Baits, Then Leaves|cutb:Byline and Drill|push:Nobody Catches Him|carry:Through the Crowd|outs:Shoulder Drop Outside|tack:Pokes It at Full Speed|inter:Steps Into Midfield|run:Inside Run|cross:On the Run',
    'Alejandro Grimaldo': 'far:Waits Outside the Box|crosse:Curled From Deep|cross:Left-Foot Whip|wall:One-Two at the Box|thru:Splits the Centre-Backs|runb:Far-Post Back Door|press:Jumps the Full-Back|swi:Inside Then Across|run:Into the Channel|cutf:Bends It In',
    'Jules Koundé': 'tack:Shows Him Outside|clear:Back-Post Header|slide:Sliding Block|reco:Sweeps Behind|ping:Diagonal Through the Lines|cutb:From the Goal Line|run:Inside the Winger|inter:Tucks In|cross:Overlap and Cross|block:In the Way',
    'Trent Alexander-Arnold': 'swi:Sixty-Metre Switch|crosse:Behind the Back Line|triv:Trivela Down the Line|thru:Down the Channel|ping:First-Time Clip|hook:Over Everybody|far:Low Half-Volley|cross:The Bend|inter:Cuts the Square Ball|pause:Slow, Slow, Fast',
    'Reece James': 'cross:Hard and Flat|hold:You Cannot Move Him|tack:Shuts You Down|crosse:Driven From Deep|carry:Through the Contact|cutl:Inside on the Left Foot|clear:Back-Post Clearance|ping:Inside and Safe|block:On the Line|swi:Across the Pitch',
    'Rodri': 'turn:Sole Roll Out|thru:Hidden Vertical Ball|swi:Driven Diagonal|far:Edge-of-the-Box Side Foot|inter:Shuts the Lane|tack:Wins It Standing|ping:One Touch, New Tempo|clear:Wins the Long Ball|hold:Never in a Hurry|runb:Arrives for the Cutback',
    'Joshua Kimmich': 'hook:Chip Over the Press|crosse:From the Half-Space|swi:Side to Side|ping:Punched Through|turn:Drop-Shoulder Exit|thru:Third-Man Ball|press:Steps On You|far:Outside the Box|reco:Tracks the Runner|cross:Right-Side Whip',
    'Moisés Caicedo': 'reco:Back in the Channel|slide:Clean Lunge|hold:Low and Strong|press:Second Ball, His Ball|carry:Through the Gap|ping:Into the Striker|inter:Covers the Full-Back|tack:Out of the Pivot|wall:One-Touch Exit|far:Hits It Clean',
    'Pedri': 'turn:La Croqueta|pause:The Pause|thru:Reverse Pass|wall:Quick Wall|carry:Glides Past the Press|swi:Floats It Wide|fakes:No-Touch Feint|press:Snaps Straight Back|hook:Soft Over the Top|ping:Between Two Men',
    'Declan Rice': 'carry:Twenty Metres of Grass|inter:Intercept and Go|swi:Low Switch to the Right|runb:Late for the Shot|tack:Shoulder to Shoulder|press:Steps Up|reco:Tracks the Winger|turn:Long-Stride Turn|far:Hits Through It|cross:Whipped With Pace',
    'João Neves': 'press:From the Blind Side|turn:Hips Open|hold:Low Centre|ping:Crisp and Vertical|reco:First Man Back|wall:Out of the Triangle|head:Early Leap|vol:Rebound Volley|inter:Fills the Gap|runb:Box Edge, Late',
    'Bruno Fernandes': 'swi:First-Time Diagonal|triv:Outside-Boot Chip|crosse:Bends It to the Back Post|fakes:Fake Shot, Then Hit It|thru:Slips Him In|far:From Anywhere|hook:Blind Release|press:Leads the Press|slide:Tracks Back and Slides|knuck:The Dipper',
    'Cole Palmer': 'pause:Ice Cold|cutf:Inside Onto the Left|low:Bottom Corner|thru:Disguised Reverse|turn:Shoulder Drop|hold:Long Frame|fakes:Waits for You to Dive|near:Calm Near Post|hook:Lifted Through|carry:Slows, Then Glides',
    'Jamal Musiala': 'turn:Sole Over the Ball|carry:Forty Metres in Traffic|wall:Around the Arc|fakes:Fake, Fake, Shoot|pause:Changes His Mind|run:Between Full-Back and Centre-Back|outs:Hips Left, Goes Right|press:Curved Press|low:Tight-Angle Finish|cutl:Slalom Inside',
    'Vinícius Jr.': 'pause:Waits, Then Explodes|outs:Stepovers to the Outside|run:Diagonal Behind|cutf:Right Foot, Far Corner|cutb:Outside-Foot Cutback|wall:One-Two on the Left|push:Wins the Footrace|rune:Back-Post Tap-In|carry:Counter at Full Speed|low:Across the Keeper',
    'Khvicha Kvaratskhelia': 'pause:Hesitates and Bursts|turn:Drags It Back|cutf:Half-Space Curler|outs:Chop to the Weak Foot|thru:Reverse to the Runner|carry:Centre-Circle Carry|fakes:Two Touches, Tight Angle|swi:Two Men on Him, Switch|tack:Nicks It From You|cutl:Hard and Low Inside',
    'Raphinha': 'cross:Inswinger to the Far Post|run:Behind the High Line|low:Left-Foot Drive|press:Blocks the Keeper’s Lane|hook:Chip Over the Line|cutb:Driven Cutback|cutf:Cuts and Bends It|reco:Runs All the Way Back|crosse:Early Square Ball|rune:Into the Striker’s Space',
    'Mohamed Salah': 'turn:Pins and Spins|cutf:Top Corner, Left Foot|near:Right Channel, Near Post|triv:Outside-Boot Clip|outs:Feint In, Go Out|wall:Wall and Dart|runb:Back-Post Tap-In|hold:Holds the Strong Man|press:Traps the Full-Back|run:Into the Right Channel',
    'Lamine Yamal': 'cutf:Cuts In, Then Shoots|triv:The Trivela|pause:Freeze and Go|turn:Sole Roll Out of Two|cross:Floated to the Back Post|outs:Fake and Poke Past|thru:Reverse Pass|carry:Diagonal Inside|swi:To the Other Wing|inter:Steps Into the Lane',
    'Ousmane Dembélé': 'outs:Left, Then Right|turn:Chop Between the Feet|cutb:Byline Drill|carry:Full Speed, Either Foot|pause:From Zero|cutl:Nobody Knows Which Foot|wall:Release and Return|press:Closes the Centre-Back|low:Quick Step, Quick Shot|swi:Draws Two, Frees One',
    'Erling Haaland': 'run:Off the Blind Side|first:One-Touch Finish|head:Down and In|hold:Chest and Lay Off|carry:Shrugs Them Off|vol:Acrobatic|low:Left Foot Across|far:Left-Foot Cannon|rune:Ahead of His Man|push:Too Big, Too Fast',
    'Robert Lewandowski': 'wall:Bounce Pass|turn:Spin Off the Marker|fakes:Fake, Right Foot|head:Hip, Jump, Goal|first:Penalty-Spot Finish|vol:Chest and Volley|hold:Back to Goal|low:Side-Foot, Corner|rune:Loses His Marker|far:Clean Strike',
    'Lautaro Martínez': 'press:Angry Press|drop:Turns and Drives|rune:Across the Marker|low:Early and Low|hold:Wins the Foul Ground|slide:Fifty-Fifty|wall:With His Partner|head:Explosive Leap|thru:Diagonal Slip|far:Early Half-Volley',
  };
  const L = {      // Players of the League: 5 each, [PlayStyle]
    'Erling Haaland': 'far:Thunder Left[Power Shot]|head:Above Everybody[Precision Header]|push:Runaway Train[Rapid]|low:Grass Burner[Low Driven Shot]|vol:Airborne[Acrobatic]',
    'Kylian Mbappé': 'push:Afterburner[Rapid]|cutf:The Golden Curl[Finesse Shot]|pause:From Zero to Gone[Quick Step]|low:Skimmer[Low Driven Shot]|outs:Eight Stepovers[Trickster]',
    'Michael Olise': 'cutf:Brushstroke[Finesse Shot]|cross:Scythe Cross[Whipped Pass]|thru:X-Ray Pass[Incisive Pass]|carry:Glue[Technical]|swi:Feather Long Ball[Long Ball Pass]',
    'Federico Dimarco': 'cross:Left-Foot Whip[Whipped Pass]|swi:Sixty-Metre Laser[Long Ball Pass]|far:San Siro Rocket[Power Shot]|thru:Needle[Incisive Pass]|wall:One Touch, Gone[Tiki Taka]',
    'Esteban Lepaul': 'far:Top-Bins Curl[Finesse Shot]|first:Instinct[First Touch]|chip:Feather Over Him[Chip Shot]|vol:Out of Nothing[Acrobatic]|rune:The Poacher[Quick Step]',
    'Victor Osimhen': 'head:Hang Time[Precision Header]|run:Out of Sight[Rapid]|far:Hammer[Power Shot]|hold:Bounce Off Me[Enforcer]|vol:Scissors[Acrobatic]',
  };
  const read = s => s.split('|').map((q, i) => { const j = q.indexOf(':'), m = /^(.*?)(?:\[(.+)\])?$/.exec(q.slice(j + 1)), k = q.slice(0, j); return { i, k, n: m[1], ps: m[2] || null, on: KIND[k][1], w: KIND[k][0], d: KIND[k][2] }; }), C = {};
  /** The moments of a card, or null. */
  const of = c => { if (!c || c.promo !== 'pfty' && c.promo !== 'potl') return null; const T = c.promo === 'pfty' ? P : L, key = c.promo + c.name; return T[c.name] ? C[key] || (C[key] = read(T[c.name])) : null; };
  RUT.SM = { KIND, P, L, of };
})();
