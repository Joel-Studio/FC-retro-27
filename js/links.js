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
