/* v446 (JODIO): TEAM CONNECTIONS. A play that only this club's Team of the Year cards know. Two of the named players in the side wake it up, three make it complete.
   kind: tri   the ball goes to a team-mate who plays it first time into the run of a third man (with two players: a one-two)
         air   the same, but the first ball is high to the big man, who heads it down
         over  the full-back flies past the winger, gets it and whips it onto the head of the man in the box
         swi   one long diagonal onto the toe of the runner on the far side
         cor   corners are aimed at him, and he meets them
         press the ball is lost: they hunt it down together for four seconds
         gate  the other side is through: they shut the door, block and save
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
  ];
  const KIND = { tri: 'One-touch run', air: 'Target man', over: 'Overlap and cross', swi: 'Long diagonal', cor: 'Corners', press: 'Counter-press', gate: 'Last line' };
  const real = c => { if (!c) return null; if (c.promo === 'tafc' || c.promo === 'tpsg') return c; const d = RUT.DB && RUT.DB.get(c.id); return d && (d.promo === 'tafc' || d.promo === 'tpsg') ? d : null; };
  /** The connections a card belongs to. */
  const of = c => { const d = real(c); return d ? LIST.filter(l => l.promo === d.promo && l.men.includes(d.name)) : []; };
  /** The connections that are awake in a side: [{l, at: [index in cards of each man, -1 = missing], n}] */
  const active = cards => { const R = (cards || []).map(real); return LIST.map(l => { const at = l.men.map(n => R.findIndex(d => d && d.promo === l.promo && d.name === n)); return { l, at, n: at.filter(i => i >= 0).length }; }).filter(x => x.n >= 2); };
  RUT.Links = { LIST, KIND, of, active, real };
})();
