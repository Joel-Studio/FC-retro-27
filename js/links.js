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
  /** v494 (JODIO): connections belong to Team of the Year and Team of the League cards only (moments also to Player of the Year and Player of the League). */
  RUT.isTeamCard = p => { const T = (RUT.TEAM_PROMO || {})[p]; return !!T && !T.legend && p !== 'potl'; };
  const TP = RUT.TEAM_PROMO || {}, real = c => { if (!c) return null; if (c.promo) return RUT.isTeamCard(c.promo) ? c : null; const d = RUT.DB && RUT.DB.get(c.id); return d && RUT.isTeamCard(d.promo) ? d : null; };
  /** Does card d play for the club of this connection? A Player of the League card knows the plays of his own club too. */
  const fits = (d, l) => d.promo === l.promo || d.promo === 'potl' && (TP[l.promo] || {}).club === d.club;
  /** The connections a card belongs to. */
  const of = c => { const d = real(c); return d ? LIST.filter(l => fits(d, l) && l.men.includes(d.name)) : []; };
  /** The connections that are awake in a side: [{l, at: [index in cards of each man, -1 = missing], n}] */
  const active = cards => { const R = (cards || []).map(real); return LIST.map(l => { const at = l.men.map(n => R.findIndex(d => d && fits(d, l) && d.name === n)); return { l, at, n: at.filter(i => i >= 0).length }; }).filter(x => x.n >= 2); };
  /* v490 (JODIO: "random players from PSG and then make a connection"): every club has seven plays of its own, for any cards of that club. Two men are enough. */
  const CP = [['t', 'tri', 'Triangle', 'Three men, two passes, one finish.'], ['w', 'wall', 'One-Two', 'Give it and get it back behind them.'], ['o', 'over', 'Overload', 'From the wing, through two team-mates, into the box.'], ['s', 'swi', 'Big Switch', 'From one side to the man on the other.'], ['d', 'drop', 'False Step', 'The forward comes short and the next one goes.'], ['c', 'cut', 'Pull Back', 'From the goal line to the man arriving.'], ['b', 'cnt', 'Lightning', 'The ball is won and three men are gone.']];
  const NO = new Set(['Icons', 'Heroes', '', undefined, null]), CC = {}, hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1679616; return h.toString(36).padStart(4, '0'); };
  const plays = c => NO.has(c) ? [] : CC[c] || (CC[c] = CP.map(q => ({ k: 'x' + hash(c) + q[0], club: c, kind: q[1], name: c + ' ' + q[2], d: q[3], men: [] })));
  const club = { plays, active: cards => { const m = new Map(); (cards || []).forEach((c, i) => { if (!c || NO.has(c.club) || !real(c)) return; if (!m.has(c.club)) m.set(c.club, []); m.get(c.club).push(i); }); return [...m].filter(e => e[1].length > 1).map(([c, at]) => ({ club: c, at, plays: plays(c) })); } };
  KIND.wall = 'One-two';
  RUT.Links = { LIST, KIND, of, active, real, fits, club };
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
  /* v469 (JODIO): Teams of the Year (6 each) and Teams of the League (5 each). Written from scouting reports of how each player really plays. A Player of the Year who is in one of these teams keeps the first of his own ten. */
  const T9 = {
    'David Raya': 'claim:High and Clean|sweep:Starts High|punt:Side-Volley to the Wing|roll:Waits for the Press|reflx:Strong Wrist|throw:Quick to the Full-Back',
    'Jurriën Timber': 'tack:Wins the Duel|carry:Steps Inside|cutb:Low Across|turn:Out of the Corner|reco:Straight Back|runb:Arrives at the Far Post',
    'Riccardo Calafiori': 'carry:Socks Down, Head Up|runb:Turns Up in the Box|wall:One-Two on the Left|far:Left Foot From Range|tack:Front Foot|cross:Whipped Early',
    'Martín Zubimendi': 'thru:Between the Lines|turn:Half-Turn Away|inter:Reads It Early|swi:Changes the Side|vol:Edge of the Box, First Time|ping:Fast and Flat',
    'Martin Ødegaard': 'thru:The Disguised Slip|turn:Sole Drag, Gone|cutf:Left Foot From the Half-Space|fakes:Shows It Twice|wall:Right-Side Triangle|hook:Scoop Over the Line',
    'Bukayo Saka': 'cutf:Stops, Cuts, Curls|outs:Down the Line|low:Low to the Near Side|cross:Inswinger to the Back Post|wall:With the Overlap|cutb:Byline Cutback',
    'Eberechi Eze': 'carry:Glides Past Two|cutf:Off the Left, Top Corner|turn:Shoulder Roll|fakes:Late Shift, Hits It|far:Twenty-Five Metres|pause:Slows You Down First',
    'Viktor Gyökeres': 'push:Shoulder and Run|run:Into the Left Channel|hold:Rolls the Defender|low:Hard and Low|far:Full Blast|rune:Near Post First',
    'Bruno Guimarães': 'turn:Rides the Tackle|thru:Slides Him In|hold:Wins the Foul Ground|tack:Bites In|wall:One Touch Around|runb:Late Into the Box',
    'Kai Havertz': 'runb:Ghosts In|head:Hangs at the Back Post|hold:Chest and Lay-Off|first:Side-Foot First Time|press:Leads the Press|low:Slides It Under',
    'Mikel Merino': 'head:Late Leap|runb:The Second Nine|tack:Wins the Duel|clear:First in the Air|first:One Touch in the Box|swi:Left Foot Across',
    'Leandro Trossard': 'cutf:Inside, Either Foot|low:Quick Feet, Quick Shot|wall:Plays Around You|first:Cool Finish|chip:Little Dink|turn:Small Space Turn',
    'Ben White': 'run:Overlap Again|crosse:From the Half-Space|cutb:Low and Back|tack:Stands You Up|swi:Diagonal|inter:Steps Across',
    'Piero Hincapié': 'reco:Left-Footed Chase|tack:Hard and Clean|slide:Full Stretch|carry:Out of Defence|inter:Jumps the Lane|cross:Left-Foot Drive',
    'Gabriel Jesus': 'press:Never Lets Go|turn:Back to Goal, Gone|fakes:Chop and Shoot|drop:Drops In|wall:Quick Give and Go|rune:Darts Across',
    'Myles Lewis-Skelly': 'turn:Spins Out of the Press|carry:Drives Through the Middle|thru:Slides It Inside|wall:Bounce and Go|tack:Strong Shoulder|hold:Will Not Be Moved',
    'Ethan Nwaneri': 'cutf:Left Foot, Far Corner|turn:Low and Quick|carry:Fearless Run|low:Early Strike|wall:One-Two at the Arc|fakes:Drops the Shoulder',
    'Lucas Chevalier': 'reflx:Quick Down|sweep:Off His Line|star:Big in the One-on-One|punt:Left-Foot Launch|roll:Plays Through It|finger:Full Stretch',
    'Marquinhos': 'inter:The Captain Reads It|reco:Covers the Channel|clear:Near-Post Header|tack:Times It|ping:Through the First Line|head:Corner Run',
    'Désiré Doué': 'turn:The Roulette|cutf:Cuts In and Curls|carry:Ball Glued to His Boot|outs:Feints Both Ways|fakes:Freezes You|low:Early and Low',
    'Warren Zaïre-Emery': 'carry:Box to Box|press:Straight on You|reco:Gets Back|runb:Follows the Attack|low:Drives It|cutb:From the Right',
    'Lucas Beraldo': 'ping:Left-Foot Laser|swi:Over to the Right|inter:Steps In|carry:Walks It Forward|tack:Clean Hook|hook:Over the Back Line',
    'Matvey Safonov': 'reflx:Penalty Reflex|finger:Long Arm|para:Pushes It Wide|star:Stays Big|claim:Comes and Takes It|throw:Flat Throw',
    'Matheus Nunes': 'push:Midfielder’s Burst|carry:Up the Right|cutb:Low From the Line|reco:Fast Recovery|cross:On the Run',
    'Josko Gvardiol': 'carry:Through the Lines|low:Right Foot, Near Post|tack:Strong Arm, Clean Ball|head:Back-Post Leap|ping:Into the Pocket',
    "Nico O'Reilly": 'runb:Hidden Run|head:Tall at the Back Post|carry:Long Strides|wall:Inside One-Two|low:Left-Foot Finish',
    'Bernardo Silva': 'turn:Never Loses It|wall:Keeps It Moving|press:Runs All Day|carry:Tight Touches|cutf:Left Foot, Soft Curl',
    'Rayan Cherki': 'fakes:Which Foot?|thru:No-Look Slip|turn:Rolls It Behind|triv:Outside of the Boot|chip:Cheeky Lift',
    'Phil Foden': 'cutf:Edge-of-the-Box Curl|low:Snap Shot, Left Foot|turn:First Touch Away|wall:Give and Go|carry:Between the Lines',
    'Jérémy Doku': 'outs:Stop, Chop, Line|cutb:Byline and Back|push:First Two Steps|pause:Stands Still, Explodes|cutl:Inside and Low',
    'Omar Marmoush': 'run:In Behind|push:Knocks It Past|cutf:From the Left, Far Post|far:Dipping Strike|low:Across Him',
    'Nico González': 'tack:Breaks the Counter|inter:Long Leg|hold:Big Frame|ping:Simple and Firm|clear:Wins It High',
    'John Stones': 'carry:Into Midfield|ping:Splits the Press|inter:Steps Up|turn:Cruyff in His Own Box|head:Set-Piece Header',
    'Joan García': 'sweep:Behind the High Line|reflx:Cat Reflex|star:One-on-One Wall|roll:Calm Feet|finger:Tips It Over',
    'Pau Cubarsí': 'thru:Line-Breaking Pass|ping:Between Two Men|inter:Steps Up in Time|hook:Over the Top|tack:Clean Standing Tackle',
    'Eric García': 'inter:Reads the Line|ping:First Pass Forward|tack:Quiet Tackle|swi:To the Far Wing|block:In the Way',
    'Alejandro Balde': 'push:Leaves Him Behind|carry:The Whole Left Side|cutb:Low Cross Back|reco:Turbo Back|outs:Outside Him',
    'Frenkie de Jong': 'turn:Lets It Run|carry:Out From the Back|thru:Threads It|wall:Through the Press|swi:Opens the Pitch',
    'Fermín López': 'runb:Second Wave|far:Hits It Early|low:First Look, Shot|press:Hungry Press|first:Meets It First',
    'Dani Olmo': 'turn:On the Half-Turn|low:Quick Trigger|thru:Slip Between the Lines|fakes:Inside Touch, Shot|first:One Touch Finish',
    'Ferran Torres': 'run:Off the Shoulder|first:Tap-In Instinct|rune:Near-Post Sprint|low:Early Shot|vol:Spectacular',
    'Gavi': 'press:Everywhere|tack:Dives In|turn:Spin and Fight|wall:Bounce Pass|hold:Will Not Let Go',
    'Ronald Araújo': 'reco:Outruns Him|tack:Pure Power|block:Everything in the Way|head:Thunder Header|slide:Last Man',
    'Yann Sommer': 'reflx:Fast Hands|finger:Bigger Than He Looks|para:Out of Danger|roll:Quality Feet|star:Spreads Himself',
    'Denzel Dumfries': 'runb:Far-Post Arrival|head:Over the Full-Back|push:Up and Down|cutb:Drills It Back|hold:Strong Shoulder',
    'Stefan de Vrij': 'inter:In the Right Place|clear:Calm Header|tack:Waits, Takes It|ping:Out From the Back|block:Gets There',
    'Alessandro Bastoni': 'crosse:A Defender’s Cross|swi:Left-Foot Diagonal|carry:Joins the Attack|tack:Long Leg|thru:Through the Middle',
    'Hakan Çalhanoğlu': 'far:Swerving Strike|swi:Sixty Metres to Feet|hook:Over the Block|thru:From Deep|slide:The Sliding Playmaker',
    'Nicolò Barella': 'runb:Runs Beyond|vol:Technique in the Air|crosse:Right-Side Delivery|press:Never Stops|wall:Quick Exchange',
    'Piotr Zieliński': 'turn:Either Foot|far:Weak Foot? No|carry:Slides Through|thru:Soft Weight|wall:One Touch',
    'Marcus Thuram': 'push:Down the Left Channel|hold:Pins Him|run:Splits the Centre-Backs|head:Towering|wall:With His Partner',
    'Benjamin Pavard': 'vol:That Volley|tack:Hard but Fair|crosse:From Deep Right|inter:Closes the Lane|block:Blocks the Cross',
    'Francesco Pio Esposito': 'hold:Back to Goal|head:Power Header|turn:Rolls His Man|rune:Attacks the Near Post|wall:Lays It Off',
    'Manuel Neuer': 'sweep:The Sweeper-Keeper|star:The Star Jump|throw:Halfway-Line Throw|finger:One Strong Hand|roll:Playmaker in Gloves',
    'Konrad Laimer': 'press:Hunts in Packs|reco:Lungs for Two|carry:Straight Ahead|tack:Snaps At It|runb:Keeps Running',
    'Dayot Upamecano': 'reco:Wins the Race|tack:Explosive|inter:Jumps Out|ping:Splits Them|carry:Power Run',
    'Jonathan Tah': 'clear:Heads Everything|tack:Too Strong|block:Big Body|head:Corner Threat|ping:Firm and Forward',
    'Luis Díaz': 'turn:Spins You Round|cutf:Off the Left|push:Runs at You|press:Tireless|vol:Flying',
    'Serge Gnabry': 'cutl:Inside and Hammer|low:Across the Keeper|wall:Fast One-Two|outs:Either Way|run:Between Them',
    'João Palhinha': 'tack:The Tackle Machine|slide:Full Commitment|inter:Cuts It Out|clear:Wins the Header|far:Now and Then, Boom',
    'Josip Stanišić': 'tack:Reliable|inter:Tucks In|crosse:Simple Delivery|run:Supports Again|reco:Always Back',
    'Robin Risser': 'reflx:Young and Quick|claim:Owns His Box|finger:Fingertips|star:Brave|punt:Long and Flat',
    'Ruben Aguilar': 'crosse:Early Delivery|run:Up the Right|tack:Gets Stuck In|cutb:From the Line|press:High Up',
    'Samson Baidoo': 'reco:Quick Over the Grass|tack:Strong Duel|inter:Front Foot|block:Throws Himself|ping:Forward Pass',
    'Malang Sarr': 'tack:Left-Foot Hook|block:In Front of It|clear:Away|swi:Left Diagonal|inter:Reads It',
    'Matthieu Udol': 'cross:Left-Foot Whip|run:Overlap|cutb:Low Ball In|press:Pushes Up|tack:Gets Tight',
    'Mamadou Sangaré': 'tack:Ball Winner|carry:Breaks Forward|press:Covers Everything|hold:Rides Contact|far:Has a Go',
    'Adrien Thomasson': 'thru:Slides It Through|runb:Into the Box|wall:Keeps It Alive|press:The Engine|low:Cool Head',
    'Florian Thauvin': 'cutf:The Old Left-Foot Curl|cross:Inswinger|thru:Slips the Runner|fakes:Drags It Left|swi:Picks Him Out',
    'Wesley Saïd': 'run:In the Gap|low:Early Shot|wall:Bounce and Go|press:First Defender|turn:Quick Turn',
    'Odsonne Édouard': 'low:Calm Finish|turn:Silky Turn|first:One Touch|hold:Brings Them In|chip:Over the Keeper',
    'Ismaëlo Ganiou': 'reco:Young Legs|tack:Clean Duel|carry:Out With It|inter:Steps Up|clear:Heads It Out',
    'Saud Abdulhamid': 'push:Down the Right|carry:Long Run|cutb:Pulls It Back|reco:Full Speed Back|run:Overlap',
    'Allan Saint-Maximin': 'outs:Dance on the Line|turn:Sole and Spin|carry:Through Three of Them|pause:Shows You the Ball|push:Burst',
    'Rayan Fofana': 'run:Off the Last Man|push:Pace|first:Quick Finish|press:Chases All|low:Low Drive',
    'Uğurcan Çakır': 'reflx:Reaction Save|finger:Long Reach|claim:Takes the Cross|star:Stays Tall|para:Strong Palms',
    'Wilfried Singo': 'push:Long Legs|head:In the Box|reco:Tracks Him Down|cutb:From the Right|tack:Reaches It',
    'Davinson Sánchez': 'reco:Sprint Duel|clear:Up and Away|tack:Power|slide:Last Second|head:At the Corner',
    'Abdülkerim Bardakcı': 'far:The Defender Who Shoots|clear:Left-Side Header|tack:Tough|swi:Left-Foot Switch|block:Gets in the Way',
    'Eren Elmalı': 'cross:Left-Side Whip|run:Overlap|carry:Takes the Space|tack:Gets Tight|cutb:Low Return',
    'Lucas Torreira': 'tack:Small and Fierce|inter:Nips In|press:Ankles|reco:Everywhere|ping:Short and Quick',
    'Gabriel Sara': 'far:Left Foot, Outside the Box|cross:Set-Piece Foot|swi:Spreads It|thru:Left-Foot Slip|runb:Box Crasher',
    'Leroy Sané': 'cutf:Right Wing, Left Foot|push:Leaves Him|low:Whipped Low|outs:Goes Outside|run:Behind the Full-Back',
    'İlkay Gündoğan': 'runb:The Late Arrival|turn:Always Facing Forward|thru:Right Weight|wall:Third Man|first:Side-Foot, Corner',
    'Barış Alper Yılmaz': 'push:Pure Power|hold:Good Luck Moving Him|run:Direct|cutb:Bulldozes to the Line|press:Physical Press',
    'Victor Osimhen': 'run:Gone|head:Hangs in the Air|vol:Scissors|hold:Fights Two|far:Hits Everything|press:First to Press',
    'Yunus Akgün': 'cutf:Left Foot From the Right|turn:Close Control|low:Quick Shot|wall:Plays It Fast|press:Works Hard',
    'Roland Sallai': 'runb:Attacks the Far Post|cutb:Simple and Low|press:Honest Runner|first:Meets the Cross|reco:Tracks Back',
    'Mauro Icardi': 'first:Penalty-Box Fox|head:Loses His Man|rune:Near-Post Flick|chip:Ice-Cold Lift|low:One Chance, Goal',
  };
  const TEAM = k => { const T = (window.RUT.TEAM_PROMO || {})[k]; return !!T && !T.legend && k !== 'potl'; };
  const read = s => s.split('|').map((q, i) => { const j = q.indexOf(':'), m = /^(.*?)(?:\[(.+)\])?$/.exec(q.slice(j + 1)), k = q.slice(0, j); return { i, k, n: m[1], ps: m[2] || null, on: KIND[k][1], w: KIND[k][0], d: KIND[k][2] }; }), C = {};
  /** The moments of a card, or null. */
  const of = c => { if (!c || !c.promo) return null; if (TEAM(c.promo)) { const s = T9[c.name] || P[c.name], key = c.promo + c.name, n = (window.RUT.TEAM_PROMO[c.promo] || {}).league ? 5 : 6; return s ? C[key] || (C[key] = read(s).slice(0, n)) : null; } if (c.promo !== 'pfty' && c.promo !== 'potl') return null; const T = c.promo === 'pfty' ? P : L, key = c.promo + c.name; return T[c.name] ? C[key] || (C[key] = read(T[c.name])) : null; };
  RUT.SM = { KIND, P, L, T9, of };
})();

/* v471 (JODIO): what every moment and connection does, in detail, with a drawn picture of it.
   T[kind] = [when it comes up, what happens step by step, tip, picture]. Picture: pitch 160 x 90, the goal you attack on the right (a leading ! = your own goal on the left).
   M me, A B team-mates, O opponent, K keeper (x,y); d dribble, r run without the ball, b ball on the grass (x,y>x,y); c curved ball, h high ball (x,y>bend x,y>x,y). The arrows are numbered in order. */
(function () {
  'use strict';
  const S = window.RUT.SM; if (!S) return;
  const T = {
    push: ['A defender is right in front of you and there is open grass behind him.', 'He knocks the ball past the man, sprints after it, touches it on again and is gone. The defender is caught flat-footed for a moment.', 'Best near the touchline or on a counter-attack. Do not use it close to the goal line: the ball runs out.', 'M40,55 O62,52 d42,55>58,62 r48,64>96,58 d98,57>132,50'],
    carry: ['He has the ball in your half or in midfield and nobody stands in his way.', 'He runs with the ball at top speed for about two seconds. Tackles from the side slide off him.', 'Steer into the gap, then pass or shoot as soon as it ends.', 'M22,60 O58,34 O66,72 d26,60>112,50'],
    turn: ['A man is tight on his back or side.', 'He rolls the ball away with the sole, spins off the man and bursts into the free side. The defender stands still for about half a second.', 'Hold the stick towards the side where you want to come out.', 'M66,48 O78,48 O50,30 d66,50>72,68 r74,68>112,60'],
    pause: ['A defender waits one to five metres in front of him.', 'He stops dead. The defender stops as well. Then he explodes past him before the man can start again.', 'Works best on the wing, one against one. After it, cross or cut inside.', 'M58,66 O78,64 d44,68>58,66 d62,62>112,54'],
    hold: ['A man pushes him from close by.', 'He puts his body between the man and the ball for two seconds. Nobody gets it.', 'Use the time: wait until a team-mate runs free, then pass.', 'M78,48 O90,48 A112,26 r98,30>124,24 b80,46>122,26'],
    cutf: ['He is on the wing or in the half-space, up to about 34 metres from goal, with a defender near.', 'Body feint to the outside, he drags the ball inside onto his good foot and curls it around the keeper into the far corner.', 'Start it when only one man is near. The keeper dives, the ball bends around him.', 'M92,76 O106,72 K148,42 d92,76>108,56 c110,54>138,20>156,37'],
    cutl: ['He is on the side of the box with a defender near.', 'He fakes the outside, cuts in and hits it low and hard along the grass before anybody can block it.', 'Good against a tall keeper: he is slow to the ground.', 'M100,72 O114,68 K148,46 d100,72>114,54 b116,53>156,39'],
    outs: ['A man covers the inside and the outside is open.', 'He shapes to cut in, pushes the ball down the outside and shoots across the keeper from the tighter angle.', 'Use it when the defender has learned that he always cuts in.', 'M98,64 O110,56 K148,48 d98,64>126,68 b128,67>156,40'],
    fakes: ['He is in or near the box and a defender stands in the shooting line.', 'He pulls his leg back as if to shoot. The defender throws himself in the way, he moves the ball past him and then really shoots.', 'The stick decides on which side he goes past.', 'M108,46 O122,46 K148,46 d108,46>122,60 b124,59>156,38'],
    far: ['He is 18 to 32 metres out and nobody blocks the way to goal.', 'One touch, full swing, and the ball flies at the corner with all his power.', 'The one chance to score from outside the box when normal long shots are saved more often.', 'M84,48 K148,47 b86,48>156,38'],
    knuck: ['He is 19 to 33 metres out with a clear view of the goal.', 'He hits the ball without spin. It moves left and right in the air and drops late, so the keeper reads it badly.', 'Aim for the middle of the goal: the ball finds its own way.', 'M82,50 K148,45 c84,50>112,32>132,48 c132,48>144,56>156,42'],
    low: ['He is 6 to 20 metres out with a free way to goal.', 'No backswing: he slides the ball low across the keeper into the far corner.', 'The safest finish when you are through on goal.', 'M116,62 K147,50 b118,61>156,37'],
    near: ['He comes at goal from the side, close in.', 'A quick shot between the keeper and the near post, before the keeper has set his feet.', 'Use it when the keeper moves early to cover the cross.', 'M130,68 K148,44 b132,67>156,52'],
    chip: ['The keeper has come off his line and nobody is on you.', 'He lifts the ball softly over the keeper and it drops under the bar.', 'Do not wait: once the keeper is on top of you it is too late.', 'M112,50 K134,48 h114,50>134,14>156,44'],
    thru: ['A team-mate can run behind the last defender and there is a gap between two men.', 'He plays the ball through the gap, exactly in front of the runner.', 'The runner nearest to your stick gets it. Then finish first time.', 'M66,50 A92,30 O100,42 O100,62 r94,30>132,42 b68,50>134,46'],
    hook: ['A team-mate runs in behind and the grass route is closed.', 'He lifts the ball over the whole back line. It lands in front of the runner, who does not have to slow down.', 'Very good against a team that defends high up the pitch.', 'M54,54 A86,34 O98,30 O98,54 r88,34>132,40 h56,54>94,4>134,42'],
    swi: ['Opponents crowd your side and a team-mate is free on the far side.', 'A long diagonal ball over everybody, right into the run of the free man.', 'Attack at once: the defence needs seconds to come across.', 'M48,76 A104,14 O56,64 O64,76 O60,50 h50,76>78,20>116,14'],
    ping: ['A team-mate is free between the lines, 11 to 34 metres ahead.', 'A hard, flat pass goes through the midfield before it can close.', 'Turn with the first touch: you are already past four men.', 'M44,50 A100,46 O66,36 O66,62 b46,50>97,46'],
    triv: ['A man blocks the straight pass.', 'He plays it with the outside of the boot. The ball starts wide and bends around the defender to your man.', 'Safe under pressure: nobody expects the angle.', 'M58,58 A108,46 O80,54 c60,58>84,84>106,48'],
    cross: ['He is wide in the last third and a team-mate is in the box.', 'A fast, curling cross that bends away from the keeper onto the head of the runner, who attacks it.', 'With a good header in the box this is nearly a shot.', 'M108,82 A120,34 K150,45 r120,34>140,38 h110,80>146,72>142,40'],
    crosse: ['He is wide and still 21 to 50 metres from goal, the defence is running back.', 'He crosses early, between the keeper and the last line. The striker runs onto it.', 'Use it on the counter, before the box is full of defenders.', 'M74,82 A104,42 O112,54 r104,42>138,46 h76,80>122,78>140,48'],
    cutb: ['He is wide, close to the goal line, and a team-mate follows into the box.', 'He bursts to the line and pulls the ball low and back to the penalty spot.', 'Shoot first time: the keeper is still at the near post.', 'M112,76 A106,40 K150,54 d112,76>146,70 r106,40>128,44 b146,68>130,46'],
    wall: ['A team-mate stands 5 to 18 metres away and a man is in front of you.', 'Short pass, he runs past his man, and the ball comes straight back into his path.', 'Keep running: the return pass goes behind the defender.', 'M60,58 A84,38 O76,60 b62,57>82,40 r62,60>112,58 b86,40>112,56'],
    first: ['A low pass is on its way to him near the goal.', 'He does not stop the ball. He hits it first time into the corner.', 'Press the clicks before the ball arrives.', 'A84,72 M122,50 K148,46 b86,71>120,51 b124,49>156,38'],
    head: ['A high ball comes to him within about 15 metres of goal.', 'He jumps over his marker and heads it down at goal.', 'Pair it with a team-mate who has WHIP IT or a corner connection.', 'A98,82 M136,42 O132,48 K150,46 h100,80>132,60>136,44 b138,42>156,51'],
    vol: ['A ball in the air comes to him in or around the box.', 'He takes it out of the air with one swing, before it touches the grass.', 'The hardest shot of all. Good for clearances that fall to him.', 'A90,78 M118,46 K148,46 h92,77>112,34>118,46 b120,45>156,38'],
    run: ['A team-mate has the ball in front of the defence.', 'By himself he times his run behind the last man and stays onside.', 'No clicks needed. Look for him with a through ball (C).', 'A60,56 M92,38 O100,40 r94,37>134,42 b62,56>134,46'],
    runb: ['Your team attacks and the ball is near the box.', 'By himself he arrives late from midfield, when nobody marks him any more.', 'No clicks needed. Pass back to the edge of the box.', 'A128,74 M80,48 O124,42 O130,52 r82,48>116,48 b126,73>118,50'],
    rune: ['The ball is wide near the goal line.', 'By himself he sprints to the near post, in front of his marker.', 'No clicks needed. Play it low and hard to the near post.', 'A124,80 M118,44 O126,46 K150,46 r118,44>146,56 b126,79>146,58'],
    drop: ['Your team has the ball and the strikers are marked.', 'By himself he comes back to the ball and offers a short pass. His marker follows and leaves a hole behind.', 'No clicks needed. Pass to him, then play the ball into the hole.', 'A46,56 M100,46 O106,46 r98,46>70,50 b48,56>68,51'],
    tack: ['The man with the ball is within about four metres.', 'He steps in at the right moment and takes the ball without a foul.', 'Stay between the man and your goal, then click.', '!M62,46 O86,46 r64,46>82,46 b86,46>74,56'],
    slide: ['The man with the ball is 2 to 5 metres away, outside your box.', 'A long slide that takes the ball and leaves the man standing.', 'It reaches further than a normal tackle, so you can start later.', '!M58,58 O90,48 r60,58>86,49 b88,48>104,62'],
    reco: ['A man has run past you and is on his way to goal.', 'He turns, sprints back faster than normal and takes the ball from behind.', 'The rescue on a counter-attack.', '!O76,46 M112,52 r110,52>82,47 d76,46>52,46'],
    inter: ['The opponent has just played a pass.', 'He reads where the ball goes, gets there first and has it at his feet.', 'Play it forward at once: they are all out of position.', '!O110,34 O92,70 M66,56 b108,35>94,66 r68,56>92,58'],
    block: ['An opponent is close to your goal and wants to shoot.', 'He throws himself in front of the shot. The ball bounces away.', 'After it, look for the loose ball.', '!O62,46 M36,46 K12,46 r36,46>46,46 b60,46>49,46'],
    press: ['An opponent has the ball far from your goal.', 'He sprints at him and takes the ball before the man can look up.', 'Take somebody with you, so the first pass is closed too.', '!O112,40 M74,54 r76,53>108,42'],
    clear: ['A high ball comes down near him.', 'He wins the header and sends the ball far away from your goal.', 'Your forwards can run onto it.', '!O104,26 M48,48 O56,52 h102,27>74,4>50,46 h48,46>84,20>118,58'],
    star: ['A man comes alone at your keeper.', 'The keeper runs at him and makes himself as wide as possible. Most of the goal disappears.', 'Click when the attacker enters the box, not later.', '!O56,46 K12,46 r15,46>38,46 b54,46>41,47'],
    finger: ['A shot is likely from 13 to 31 metres.', 'He dives at full length and gets his fingertips to a ball that was going into the corner.', 'Click before the shot.', '!O84,52 K10,46 r11,46>9,34 b82,52>12,33 b11,32>4,14'],
    reflx: ['A man has the ball inside your box.', 'A save by reflex from very close: the hand is there before you see the shot.', 'Leave the shot to him and cover the pass with your defender.', '!O34,58 K10,48 b32,57>12,50 b12,49>30,30'],
    para: ['A shot is likely from up to 24 metres.', 'He pushes the ball hard to the side, so no attacker gets the rebound.', 'Then clear it.', '!O66,44 K10,46 b64,44>13,45 b13,47>32,84'],
    claim: ['A high ball drops into your box.', 'He leaves his line, jumps above everybody and catches it.', 'Throw it out at once: many opponents are still in your box.', '!O70,82 K10,46 O32,42 r12,46>30,48 h68,80>40,72>32,49'],
    sweep: ['A long ball is played behind your defence and he can be there first.', 'He sprints out of his goal and takes it before the striker.', 'Good if your team defends high up the pitch.', '!O100,50 O62,40 K10,46 b98,50>42,46 r13,46>40,46'],
    smoth: ['A loose ball lies near him.', 'He dives at the feet of the attackers and holds the ball.', 'Use it after a rebound.', '!O44,50 K12,46 r14,46>32,49 b48,58>34,50'],
    roll: ['Your keeper has the ball and a team-mate is free.', 'A calm pass along the grass to the best free man.', 'The safe way to start an attack.', '!K12,46 A48,24 O70,46 b14,45>46,25'],
    throw: ['Your keeper has the ball and the opponents are still high up.', 'A long, quick throw to a man who already runs forward.', 'Start it right after a save.', '!K12,46 A54,72 r56,72>92,68 h14,46>50,40>90,66'],
    punt: ['Your keeper has the ball and the striker can run behind the defence.', 'A flat, long kick right into the run of the striker.', 'One pass and you are in front of goal.', '!K12,46 A92,40 O100,48 r94,40>136,44 h14,46>76,2>136,42'],
  };
  /* connections: A, B and C are the three players in the order of their names on the card */
  const L = {
    tri: ['{A} has the ball and {B} is close. {C} starts to run.', '{A} passes to {B}. {B} plays it on with one touch. {C} takes it at full speed behind the defence.', 'Shoot with the first or second touch.', 'A54,62 B80,42 C84,72 O104,54 b56,61>78,44 r86,72>130,54 b82,43>130,51'],
    air: ['{A} has the ball and {B} is in front, ready to jump.', '{A} plays it high to {B}. {B} wins the header and drops the ball. {C} runs onto it.', 'Strong against a team that presses high.', 'A40,58 B94,40 C84,66 O100,38 h42,57>68,4>93,37 r86,66>120,54 b96,42>120,51'],
    over: ['The ball is on the wing with {A} or {B}, and {C} is behind them.', '{A} gives it to {B}. {C} runs past on the outside, gets the ball and crosses into the box.', 'Have a header waiting in the box.', 'A60,52 B88,64 C66,80 O104,66 b62,53>86,63 r68,80>124,80 b90,65>122,78 h124,77>146,70>142,46'],
    swi: ['Your team is crowded on one side and {C} is free on the other.', '{A} looks up and hits a long diagonal over everybody. {C} takes it in his run. {B} moves into the box.', 'Attack the full-back at once, he is alone.', 'A44,74 B84,48 C98,16 O56,62 O62,78 h46,73>74,14>116,16 r86,48>132,44'],
    cor: ['You have a corner and at least two of them are in the team.', '{A} or {B} takes it and bends it straight onto the head of {C}, who attacks the ball.', 'It works by itself: aim normally, or let the computer take it.', 'A152,86 C124,34 O134,44 K150,45 r124,34>142,42 h150,84>156,62>143,44 b143,41>156,48'],
    press: ['You have just lost the ball and two of them are near it.', 'They sprint at the man with the ball together and close his passes. You usually have the ball back in seconds.', 'It works by itself. Stay close with your own player.', 'O84,46 A62,34 B66,66 C104,58 r64,35>80,43 r68,65>81,50 r102,57>88,49'],
    gate: ['The opponent is close to your goal.', 'They stand close together in front of goal, block shots and cover each other.', 'It works by itself. Do not pull them out of position.', '!O64,46 A28,34 B28,48 C30,62 K10,46 b62,46>34,47'],
    drop: ['{B} is marked up front and {A} has the ball.', '{B} comes short and takes the pass. His marker follows. {C} runs into the hole behind him.', 'Play the last pass early.', 'A46,56 B98,44 C78,74 O104,44 r96,44>72,50 b48,56>70,51 r80,74>126,54 b74,49>126,51'],
    cut: ['The ball is wide and {C} can reach the middle of the box.', '{A} sends {B} to the goal line. {B} pulls it back low, and {C} shoots.', 'The keeper is at the near post, so hit the far side.', 'A78,68 B98,80 C92,44 K150,54 r100,80>140,74 b80,69>138,75 b140,72>126,48 r94,44>124,46'],
    cnt: ['You win the ball and the opponents are far up the pitch.', '{A} passes forward at once. {B} and {C} sprint, one on each side.', 'Two or three passes, then shoot. Do not wait.', 'A30,52 B52,28 C52,72 O64,50 r54,28>112,32 r54,72>112,66 b32,52>110,64'],
    trap: ['An opponent waits next to your last line for a long ball.', 'They step up together at the same moment. The runner is offside.', 'It works by itself. Keep your line high.', '!O44,58 O96,46 A40,30 B40,46 C40,72 r42,30>58,30 r42,46>58,46 r42,72>58,72'],
  };
  const num = s => s.split(',').map(Number);
  /** The picture: an SVG of the pitch with the players and the numbered arrows. names = { A, B, C, M }. */
  function pic(code, names, label) {
    names = names || {}; const own = code[0] === '!'; if (own) code = code.slice(1); let men = '', ar = '', n = 0, o = '';
    for (let i = 0; i < 8; i++) o += `<rect x="${i * 20}" width="20" height="90" fill="${i % 2 ? '#2f8a3e' : '#35994a'}"/>`;
    const gx = own ? 0 : 160, d = own ? 1 : -1, X = v => gx + d * v; o += `<g fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".8"><path d="M${X(4)} 0V90M${X(4)} 16H${X(38)}V76H${X(4)}M${X(4)} 32H${X(16)}V60H${X(4)}"/><path d="M${X(38)} 36Q${X(48)} 46 ${X(38)} 56"/></g><rect x="${own ? 0 : 156}" y="35" width="4" height="22" fill="#fff" fill-opacity=".5" stroke="#fff" stroke-width=".9"/>`;
    const person = (x, y, c, t, me) => `<ellipse cx="${x}" cy="${y + 5.6}" rx="4" ry="1.5" fill="#000" fill-opacity=".3"/>${me ? `<ellipse cx="${x}" cy="${y + 5.4}" rx="5.6" ry="2.3" fill="none" stroke="#ffd36a" stroke-width="1"/>` : ''}<path d="M${x - 1.7} ${y + 2}v3.4M${x + 1.7} ${y + 2}v3.4" stroke="#f3c9a0" stroke-width="1.5"/><rect x="${x - 2.9}" y="${y - 2.4}" width="5.8" height="5" rx="1" fill="${c}"/><circle cx="${x}" cy="${y - 4.4}" r="2.1" fill="#e8b88c"/><path d="M${x - 2.1} ${y - 4.8}a2.1 2.1 0 0 1 4.2 0z" fill="#2a1c14"/>${t ? `<text x="${x}" y="${y - 8}" text-anchor="middle" font-size="5.4" font-weight="800" fill="#fff" stroke="#0a1024" stroke-width="1.6" paint-order="stroke">${t}</text>` : ''}`;
    code.split(' ').forEach(q => { const k = q[0], P = q.slice(1).split('>').map(num);
      if (P.length === 1) { const [x, y] = P[0]; men += person(x, y, k === 'O' ? '#e0303a' : k === 'K' ? '#f4c81e' : '#2f6bff', k === 'O' ? '' : k === 'K' ? '' : k === 'M' ? names.M || '' : names[k] || '', k === 'M'); return; }
      n++; const a = P[0], e = P[P.length - 1], m = P.length > 2 ? P[1] : null, last = m || a, an = Math.atan2(e[1] - last[1], e[0] - last[0]), col = k === 'r' ? '#ffffff' : k === 'd' ? '#ffd36a' : '#7ff0ff', tx = e[0] - Math.cos(an) * 3, ty = e[1] - Math.sin(an) * 3, wing = s => `${(e[0] - Math.cos(an + s) * 5.4).toFixed(1)} ${(e[1] - Math.sin(an + s) * 5.4).toFixed(1)}`;
      ar += `<path d="M${a}${m ? 'Q' + m + ' ' : 'L'}${tx.toFixed(1)},${ty.toFixed(1)}" fill="none" stroke="#071022" stroke-opacity=".55" stroke-width="3.2"/><path d="M${a}${m ? 'Q' + m + ' ' : 'L'}${tx.toFixed(1)},${ty.toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.7"${k === 'r' ? ' stroke-dasharray="3.4 2.2"' : k === 'h' ? ' stroke-dasharray="1 2" stroke-linecap="round"' : ''}/><path d="M${e}L${wing(0.42)}L${wing(-0.42)}Z" fill="${col}"/>`;
      const bx = m ? 0.25 * a[0] + 0.5 * m[0] + 0.25 * e[0] : (a[0] + e[0]) / 2, by = m ? 0.25 * a[1] + 0.5 * m[1] + 0.25 * e[1] : (a[1] + e[1]) / 2; ar += `<circle cx="${bx}" cy="${Math.max(5, by)}" r="4.1" fill="#0a1024" stroke="${col}" stroke-width=".9"/><text x="${bx}" y="${Math.max(5, by) + 2}" text-anchor="middle" font-size="5.6" font-weight="800" fill="#fff">${n}</text>`; });
    return `<svg viewBox="0 0 160 90" role="img" aria-label="${label || 'How it works'}" class="mv-pic" font-family="Barlow, system-ui, sans-serif">${o}${ar}${men}</svg>`;
  }
  const last = n => String(n || '').split(' ').slice(-1)[0], esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), fill = (s, m) => s.replace(/\{([ABC])\}/g, (_, k) => m[k]), body = (q, m) => `<dl class="mv-dl"><dt>When</dt><dd>${esc(fill(q[0], m))}</dd><dt>What happens</dt><dd>${esc(fill(q[1], m))}</dd><dt>Tip</dt><dd>${esc(fill(q[2], m))}</dd></dl>`;
  S.T = T; S.LT = L; S.pic = pic;
  /** Picture and text of a moment. */
  S.info = (k, name) => { const q = T[k]; return q ? pic(q[3], { M: esc(last(name)) }, 'Picture: ' + esc(q[1])) + body(q, {}) : ''; };
  /** Picture and text of a connection, with the names of its players. */
  S.linkInfo = l => { const q = L[l.kind], m = { A: last(l.men[0]), B: last(l.men[1]), C: last(l.men[2]) }; return q ? pic(q[3], { A: esc(m.A), B: esc(m.B), C: esc(m.C) }, 'Picture: ' + esc(fill(q[1], m))) + body(q, m) : ''; };
})();
