/* v446 (JODIO): TEAM OF THE YEAR club promos: Arsenal ('tafc') and PSG ('tpsg'). [name, overall, position, form tilt, why]. Arsenal's first eleven are 96, the other nine 94-95. PSG are 95-96, their three best 97.
   Every card has 3 PlayStyles+, 2 Gametraits+ and its TEAM CONNECTIONS: plays that wake up when 2 or 3 of the named players are in the same side (js/links.js, engine.js lkTick). */
window.RUT = window.RUT || {};
RUT.TEAM_PROMO = {
  tafc: { club: 'Arsenal', label: 'Team of the Year · Arsenal', short: 'ARSENAL', col: ['#ff3b41', '#8e0510', '#ffd36a'], picks: [
    ['David Raya', 96, 'GK', { dri: 2 }, 'Calm feet, long arms, clean sheets'], ['Jurriën Timber', 96, 'RB', { def: 2, dri: 1 }, 'Wins every duel and joins the attack'], ['William Saliba', 96, 'CB', { def: 2, pac: 1 }, 'Never rushed, never beaten'], ['Gabriel Magalhães', 96, 'CB', { def: 2, phy: 2, sho: 6 }, 'The king of the corner'], ['Riccardo Calafiori', 96, 'LB', { pas: 2, phy: 1 }, 'A left-back who turns up everywhere'],
    ['Declan Rice', 96, 'CM', { pas: 2, phy: 2 }, 'Engine, tackler, free-kick man'], ['Martín Zubimendi', 96, 'CDM', { pas: 2, def: 1 }, 'Sets the tempo from deep'], ['Martin Ødegaard', 96, 'CAM', { pas: 3, dri: 2 }, 'The captain sees it first'], ['Bukayo Saka', 96, 'RW', { sho: 2, dri: 2 }, 'Cuts inside and it is in'], ['Eberechi Eze', 96, 'LW', { dri: 3, sho: 1 }, 'Glides past people'], ['Viktor Gyökeres', 96, 'ST', { sho: 3, phy: 3 }, 'Runs through the whole defence'],
    ['Bruno Guimarães', 95, 'CM', { pas: 2, phy: 1 }, 'Bite and rhythm'], ['Kai Havertz', 95, 'ST', { phy: 1, sho: 2 }, 'Arrives late, heads it in'], ['Mikel Merino', 95, 'CM', { phy: 2, sho: 2 }, 'The midfielder who scores like a nine'], ['Leandro Trossard', 95, 'LW', { sho: 2, dri: 1 }, 'Two feet, cold finish'], ['Ben White', 94, 'RB', { def: 1, pas: 2 }, 'The overlap that never stops'], ['Piero Hincapié', 94, 'LB', { def: 2, pac: 1 }, 'Fast, hard, left-footed'], ['Gabriel Jesus', 94, 'ST', { dri: 3 }, 'Presses, turns, plays'], ['Myles Lewis-Skelly', 94, 'LB', { dri: 2, pas: 2 }, 'Fearless from the academy'], ['Ethan Nwaneri', 94, 'CAM', { dri: 2, sho: 2 }, 'Academy left foot'],
  ] },
  tpsg: { club: 'PSG', label: 'Team of the Year · PSG', short: 'PARIS', col: ['#3f63c8', '#020a24', '#ffd36a'], picks: [
    ['Ousmane Dembélé', 97, 'RW', { sho: 4, dri: 2, pac: 1 }, 'Two feet and nobody knows which'], ['Vitinha', 97, 'CM', { pas: 3, dri: 2 }, 'Every attack starts with him'], ['Khvicha Kvaratskhelia', 97, 'LW', { dri: 3, sho: 2 }, 'Socks down, defenders down'],
    ['Lucas Chevalier', 96, 'GK', { dri: 1 }, 'Quick off his line'], ['Achraf Hakimi', 96, 'RB', { pac: 2, sho: 3 }, 'A winger who defends'], ['Marquinhos', 96, 'CB', { def: 2 }, 'The captain'], ['Willian Pacho', 96, 'CB', { def: 2, pac: 1 }, 'Eats up the space behind'], ['Nuno Mendes', 96, 'LB', { pac: 2, def: 1 }, 'The fastest left side in Europe'], ['João Neves', 96, 'CM', { def: 2, phy: 1 }, 'Small man, big engine'], ['Fabián Ruiz', 96, 'CM', { pas: 2 }, 'Left foot like a ruler'], ['Désiré Doué', 96, 'RW', { dri: 3, sho: 1 }, 'The big-night kid'],
    ['Warren Zaïre-Emery', 95, 'CM', { phy: 2 }, 'Covers every blade of grass'], ['Lucas Beraldo', 95, 'CB', { pas: 3 }, 'A passer at centre-back'], ['Matvey Safonov', 95, 'GK', { pac: 1 }, 'Always ready'],
  ] },
  /* v452 (JODIO): TEAM OF THE LEAGUE. The best side of each big league (Arsenal and PSG already have their own Team of the Year, so Manchester City and Lens, who finished right behind them, take their place), and Galatasaray as a bonus. 93 to 95. */
  lmci: { club: 'Man City', league: 1, lg: 'Premier League', label: 'Team of the League · Man City', short: 'MAN CITY', col: ['#7cc8ff', '#123f73', '#ffd36a'], picks: [
    ['Gianluigi Donnarumma', 94, 'GK', { dri: 2 }, 'Throws the first pass of the attack himself'], ['Matheus Nunes', 93, 'RB', { pac: 2, dri: 1 }, 'A midfielder who became a flying right-back'], ['Rúben Dias', 94, 'CB', { def: 2 }, 'The voice of the back line'], ['Josko Gvardiol', 94, 'CB', { def: 1, pas: 1 }, 'Strong, fast and calm on the ball'], ["Nico O'Reilly", 94, 'LB', { phy: 2, sho: 5 }, 'Arrives in the box when nobody watches him'],
    ['Rodri', 95, 'CDM', { pas: 3, def: 1 }, 'The clock of the team'], ['Bernardo Silva', 94, 'CM', { dri: 2, pas: 1 }, 'Never stops, never loses it'], ['Rayan Cherki', 94, 'CAM', { pas: 3, dri: 2 }, 'Passes nobody else sees'], ['Phil Foden', 94, 'RW', { sho: 2, dri: 1 }, 'Left foot from the edge of the box'], ['Jérémy Doku', 94, 'LW', { dri: 4, pac: 2 }, 'One against one, he is gone'], ['Erling Haaland', 95, 'ST', { sho: 3, phy: 2 }, 'Golden Boot again'],
    ['Omar Marmoush', 93, 'ST', { pac: 2, sho: 1 }, 'Runs in behind all day'], ['Nico González', 93, 'CDM', { def: 1 }, 'Breaks up the counter'], ['John Stones', 93, 'CB', { pas: 2 }, 'A defender who plays midfield'],
  ] },
  lfcb: { club: 'Barcelona', league: 1, lg: 'LALIGA', label: 'Team of the League · Barcelona', short: 'BARCELONA', col: ['#ff3f7d', '#0b2f7a', '#ffd36a'], picks: [
    ['Joan García', 94, 'GK', { pac: 1, dri: 2 }, 'Sweeps up behind the high line'], ['Jules Koundé', 94, 'RB', { def: 2 }, 'Defends like a centre-back, runs like a winger'], ['Pau Cubarsí', 94, 'CB', { pas: 4 }, 'Steps up at the right second'], ['Eric García', 93, 'CB', { pas: 2 }, 'Reads the offside line'], ['Alejandro Balde', 93, 'LB', { pac: 2 }, 'Carries it the whole left side'],
    ['Frenkie de Jong', 94, 'CM', { dri: 2 }, 'Turns out of any press'], ['Pedri', 95, 'CM', { pas: 3, dri: 2 }, 'One pass and a line is gone'], ['Fermín López', 94, 'CAM', { sho: 3, phy: 1 }, 'Always arrives in the box'], ['Lamine Yamal', 95, 'RW', { dri: 3, pas: 2 }, 'The one everybody double-marks'], ['Raphinha', 95, 'LW', { sho: 2, pac: 1 }, 'Runs in behind, again and again'], ['Robert Lewandowski', 94, 'ST', { sho: 3 }, 'One chance is enough'],
    ['Dani Olmo', 93, 'CAM', { sho: 1, dri: 1 }, 'Lives between the lines'], ['Ferran Torres', 93, 'ST', { pac: 2, sho: 1 }, 'Quick feet in the box'], ['Gavi', 93, 'CM', { phy: 2 }, 'First to every ball'], ['Ronald Araújo', 93, 'CB', { phy: 2, pac: 1 }, 'Wins every race back'],
  ] },
  lint: { club: 'Inter', league: 1, lg: 'Serie A', label: 'Team of the League · Inter', short: 'INTER', col: ['#3f9bff', '#04163a', '#ffd36a'], picks: [
    ['Yann Sommer', 93, 'GK', { pac: 1 }, 'Reflexes of a cat'], ['Denzel Dumfries', 94, 'RB', { phy: 2, sho: 4 }, 'A wing-back who scores like a striker'], ['Stefan de Vrij', 93, 'CB', { def: 2 }, 'Quiet, clean, always there'], ['Alessandro Bastoni', 94, 'CB', { pas: 4 }, 'Walks out of defence with the ball'], ['Federico Dimarco', 95, 'LB', { pas: 4, sho: 6 }, 'The best left foot in Italy'],
    ['Hakan Çalhanoğlu', 94, 'CDM', { pas: 3, sho: 2 }, 'Drops deep and drops it on your toe'], ['Nicolò Barella', 94, 'CM', { phy: 2, pas: 1 }, 'Runs beyond the strikers'], ['Piotr Zieliński', 93, 'CM', { pas: 2, dri: 1 }, 'Two good feet'], ['Marcus Thuram', 94, 'ST', { phy: 2, pac: 1 }, 'Wins it in the air, runs on the ground'], ['Lautaro Martínez', 95, 'ST', { sho: 3, phy: 2 }, 'Captain and finisher'], ['Benjamin Pavard', 93, 'CB', { def: 1, pas: 1 }, 'A defender with a volley in him'],
    ['Francesco Pio Esposito', 93, 'ST', { phy: 3 }, 'A young giant in the box'],
  ] },
  lbay: { club: 'Bayern', league: 1, lg: 'Bundesliga', label: 'Team of the League · Bayern', short: 'BAYERN', col: ['#ff4056', '#6d0212', '#ffd36a'], picks: [
    ['Manuel Neuer', 93, 'GK', { dri: 3 }, 'Still the eleventh outfield player'], ['Konrad Laimer', 93, 'RB', { phy: 2, pac: 1 }, 'Runs further than anybody'], ['Dayot Upamecano', 94, 'CB', { pac: 2, def: 1 }, 'Wins the race to every long ball'], ['Jonathan Tah', 94, 'CB', { def: 2, phy: 1 }, 'The wall behind the press'], ['Alphonso Davies', 93, 'LB', { pac: 3 }, 'Nobody runs away from him'],
    ['Joshua Kimmich', 94, 'CDM', { pas: 4 }, 'Decides how fast the game goes'], ['Jamal Musiala', 94, 'CAM', { dri: 3 }, 'Dances through a phone box'], ['Michael Olise', 95, 'RW', { pas: 3, dri: 2, sho: 1 }, 'Cuts in and decides it'], ['Luis Díaz', 94, 'LW', { pac: 1, dri: 2 }, 'Runs into the space Kane leaves'], ['Serge Gnabry', 93, 'RM', { sho: 2 }, 'Shoots early and hard'], ['Harry Kane', 95, 'ST', { sho: 4, pas: 5 }, 'A nine and a ten in one man'],
    ['João Palhinha', 93, 'CDM', { def: 2, phy: 2 }, 'Tackles everything'], ['Josip Stanišić', 93, 'RB', { def: 1 }, 'Plays anywhere at the back'],
  ] },
  llen: { club: 'Lens', league: 1, lg: 'Ligue 1', label: 'Team of the League · Lens', short: 'LENS', col: ['#ffd21f', '#a3101c', '#fff0b8'], picks: [
    ['Robin Risser', 94, 'GK', { pac: 2 }, 'The young keeper who carried the title race'], ['Ruben Aguilar', 93, 'RB', { pas: 1 }, 'Crosses until it works'], ['Samson Baidoo', 93, 'CB', { phy: 1, sho: 6 }, 'Attacks the far post'], ['Malang Sarr', 94, 'CB', { def: 2, pas: 3 }, 'Straight passes through the middle'], ['Matthieu Udol', 94, 'LB', { pas: 4, pac: 1 }, 'More big chances than anybody in the team'],
    ['Mamadou Sangaré', 95, 'CM', { def: 3, phy: 2 }, 'Wins it, keeps it, plays it'], ['Adrien Thomasson', 94, 'CM', { pas: 2, phy: 1 }, 'The heart of the press'], ['Florian Thauvin', 95, 'CAM', { sho: 3, pas: 2 }, 'Back in France and better than ever'], ['Wesley Saïd', 93, 'LW', { sho: 2 }, 'Turns in tiny spaces'], ['Odsonne Édouard', 94, 'ST', { sho: 3 }, 'Finds the one free spot in the box'], ['Ismaëlo Ganiou', 93, 'CB', { phy: 2 }, 'Home-grown and fearless'],
    ['Saud Abdulhamid', 93, 'RB', { pac: 2 }, 'Fast up, fast back'], ['Allan Saint-Maximin', 93, 'LW', { dri: 3, pac: 2 }, 'Nobody knows what he does next'], ['Rayan Fofana', 93, 'ST', { pac: 3 }, 'All pace, no fear'],
  ] },
  lgal: { club: 'Galatasaray', league: 1, lg: 'Süper Lig', label: 'Team of the League · Galatasaray', short: 'GALATASARAY', col: ['#ffb02a', '#7a0a22', '#ffe08a'], picks: [
    ['Uğurcan Çakır', 94, 'GK', { pac: 1 }, 'Saves that win a title'], ['Wilfried Singo', 93, 'RB', { phy: 2, pac: 1 }, 'Too big and too fast for a winger'], ['Davinson Sánchez', 94, 'CB', { pac: 2, sho: 6 }, 'Fast at the back, dangerous on corners'], ['Abdülkerim Bardakcı', 93, 'CB', { def: 1, pas: 3 }, 'A left foot from the back'], ['Eren Elmalı', 93, 'LB', { pac: 1 }, 'Up and down for ninety minutes'],
    ['Lucas Torreira', 94, 'CDM', { def: 3, phy: 2 }, 'Small, everywhere, impossible to pass'], ['Gabriel Sara', 94, 'CM', { pas: 3, sho: 2 }, 'Every corner is a chance'], ['Leroy Sané', 94, 'RW', { pac: 2, sho: 1 }, 'Left foot from the right'], ['İlkay Gündoğan', 93, 'CM', { pas: 2, dri: 1 }, 'Never plays a wrong pass'], ['Barış Alper Yılmaz', 94, 'LW', { pac: 2, phy: 2 }, 'Runs straight through people'], ['Victor Osimhen', 95, 'ST', { phy: 3, sho: 3 }, 'Higher, faster, hungrier'],
    ['Yunus Akgün', 93, 'RW', { sho: 2 }, 'Scores the important ones'], ['Roland Sallai', 93, 'RB', { pac: 1 }, 'Winger, wing-back, runner'], ['Mauro Icardi', 93, 'ST', { sho: 3 }, 'The penalty box is his house'],
  ] },
  /* PLAYER OF THE LEAGUE: the best man of each league in 2025/26, all 96. st = what he did in the league. Dembélé got the official award in France; on numbers it was Lepaul: 21 goals and 26 goals + assists, the most of all. */
  potl: { club: '', league: 1, lg: 'Player of the League', label: 'Player of the League 2025/26', short: 'THE LEAGUE', col: ['#c9f4ff', '#0b0b14', '#ffffff'], picks: [
    ['Erling Haaland', 96, 'ST', { sho: 4, phy: 3 }, '27 goals and his third Golden Boot', { club: 'Man City', lg: 'PREMIER LEAGUE', st: [27, 8, 35], col: ['#a77bff', '#22083f'] }],
    ['Kylian Mbappé', 96, 'ST', { sho: 4, pac: 2 }, 'Top scorer of Spain two years in a row', { club: 'Real Madrid', lg: 'LALIGA', st: [25, 5, 31], col: ['#ff8a4a', '#3d1002'] }],
    ['Michael Olise', 96, 'RW', { dri: 3, pas: 4 }, 'Player of the season in Germany', { club: 'Bayern', lg: 'BUNDESLIGA', st: [15, 19, 0], col: ['#ff4a62', '#3d0310'] }],
    ['Federico Dimarco', 96, 'LB', { pas: 5, sho: 8 }, 'A left-back who was the best player of Italy', { club: 'Inter', lg: 'SERIE A', st: [6, 18, 0], col: ['#3fc6ff', '#04243f'] }],
    ['Esteban Lepaul', 96, 'ST', { sho: 4, dri: 2 }, 'Top scorer of France', { club: 'Rennes', lg: 'LIGUE 1', st: [21, 5, 34], col: ['#c6ff4a', '#1b2f04'] }],
    ['Victor Osimhen', 96, 'ST', { phy: 4, sho: 4 }, 'Champion again, and nobody could mark him', { club: 'Galatasaray', lg: 'SÜPER LIG', st: [15, 5, 22], col: ['#ffb52e', '#3d1a02'] }],
  ] },
};
Object.values(RUT.TEAM_PROMO).forEach(t => { t.picks = t.picks.map(p => Object.assign({ name: p[0], rating: p[1], pos: p[2], form: p[3], why: p[4] }, p[5])); });

/* v458 (JODIO): ICONS and HEROES, with their FC 26 / FC 27 ratings. One line each: name | country | positions | rating | kind of player (his numbers are built from this and the rating) | PlayStyles+ | looks (hair, colour, beard, skin) | height | number. */
RUT.LEGENDS = { icon: `Pelé|BRA|CAM/ST|95|f|FS,TR|kk0D|173|10
Diego Maradona|ARG|CAM/ST|95|f|TE,IP|Uk0T|165|10
Ronaldo Nazário|BRA|ST|94|p|RA,TR|zk0M|183|9
Zinedine Zidane|FRA|CAM/CM|94|a|FT,TE|bd1L|185|5
Johan Cruyff|NED|CAM/ST|93|f|TR,IP|lm0F|178|14
Mia Hamm|USA|ST/CAM/RW|93|p|RA,FS|td0F|165|9
Ronaldinho|BRA|LW/CAM|93|w|TR,DB|Lk0M|182|10
Paolo Maldini|ITA|CB/LB|93|v|JO,SL|ld0L|186|3
Garrincha|BRA|RW/RM|93|w|TR,TE|ck0M|169|7
Franz Beckenbauer|GER|CB/CDM/CM|93|v|LB,AN|wd0F|181|5
Ferenc Puskás|HUN|ST|92|t|PS,LD|sk0F|172|10
Birgit Prinz|GER|ST|92|t|PS,AF|ty0F|179|9
Andrés Iniesta|ESP|CM/CAM/LW|92|c|TE,PR|zd1P|171|8
Bobby Charlton|ENG|CAM|92|a|PS,PP|by0P|173|9
Nadine Angerer|GER|GK|92|g|C1,DF|cd0F|176|1
Gerd Müller|GER|ST|92|p|LD,FT|md0F|176|13
Zlatan Ibrahimović|SWE|ST|92|t|AC,PS|td4L|195|10
Gianluigi Buffon|ITA|GK|92|g|DF,CC|sd2L|192|1
Lev Yashin|RUS|GK|92|g|DF,FR|ck0P|189|1
Thierry Henry|FRA|ST/LW|91|p|FS,RA|zk1D|188|14
Alex Morgan|USA|ST|91|p|RA,LD|tl0F|170|13
Zico|BRA|CAM/CM|91|a|DB,IP|ws0F|172|10
Xavi|ESP|CM/CDM/CAM|91|c|TT,IP|qk0L|170|6
Roberto Baggio|ITA|CAM|91|a|DB,TE|dd2L|174|10
Eusébio|POR|ST|91|p|PS,RA|kk0D|175|13
Carlos Alberto|BRA|RB/CB|91|l|PS,JO|ck0T|182|4
Franco Baresi|ITA|CB|91|v|AN,SL|pd0L|176|6
Cafu|BRA|RB|91|l|RE,WP|ck0D|176|2
Marco van Basten|NED|ST|91|t|AC,FS|pd0F|188|9
Homare Sawa|JPN|CM/CAM|91|c|IP,IN|tk0F|165|10
Oliver Kahn|GER|GK|91|g|C1,DF|my0F|188|1
Ruud Gullit|NED|CAM/CM/ST|91|b|AF,PP|Ld5M|191|10
Christine Sinclair|CAN|ST|91|t|FS,PH|tb0P|175|12
Roberto Carlos|BRA|LB|90|l|PS,RA|bk0M|168|3
Dennis Bergkamp|NED|ST/CAM|90|f|FT,CS|sy0P|183|10
Rivaldo|BRA|LW/LM/CAM|90|w|FS,TE|zk1M|186|11
George Best|NIR|RW/CAM/LW|90|w|TR,TE|lk3P|175|7
Raúl|ESP|ST|90|p|CS,FT|wk0L|180|7
Camille Abily|FRA|CM/CAM|90|c|IP,FT|tb0F|168|10
Caroline Seger|SWE|CM/CDM|90|b|IN,PP|ty0P|173|17
Andrea Pirlo|ITA|CM/CDM|90|c|LB,DB|lb3F|177|21
Iker Casillas|ESP|GK|90|g|DF,C1|qk1L|182|1
Aya Miyama|JPN|LM/CM/LW|90|k|DB,WP|tk0F|157|8
Lothar Matthäus|GER|CM/CB/CDM|90|b|PS,RE|wd0F|174|10
Bobby Moore|ENG|CB|90|s|AN,SL|sy0P|178|6
Julie Foudy|USA|CM/CDM|90|b|PP,RE|tb0F|168|11
Lotta Schelin|SWE|ST/LM/LW|90|p|RA,FS|ty0P|179|8
Alessandro Del Piero|ITA|CAM/ST|90|f|FS,DB|wd1L|173|10
Toni Kroos|GER|CM/CDM/CAM|90|c|PP,LB|py0P|183|8
Luís Figo|POR|RW/RM/CAM|90|k|WP,TR|sk1L|180|7
Rivellino|BRA|CAM|90|a|TR,PS|wk5L|169|10
Kenny Dalglish|SCO|ST|90|f|FS,FT|ms0P|173|7
Kaká|BRA|CAM|90|a|QS,IP|wd0F|186|22
Wayne Rooney|ENG|ST|90|t|PS,LD|cd1P|176|10
Sergio Agüero|ARG|ST|90|p|FS,LD|qk1L|173|10
Raphaël Varane|FRA|CB|90|v|AN,QS|kk1D|191|19
Formiga|BRA|CDM|90|d|IN,RE|dk0D|162|8
Karl-Heinz Rummenigge|GER|ST|90|p|FT,RA|ps0P|182|11
Hege Riise|NOR|CM|90|c|PP,IP|cs0P|168|6
Tobin Heath|USA|RW|90|w|QS,TR|td0F|168|17
Peter Schmeichel|DEN|GK|89|g|C1,FR|sy0P|193|1
Francesco Totti|ITA|ST/CAM|89|f|CS,IP|ms1F|180|10
Steven Gerrard|ENG|CM/CDM|89|b|PS,LB|cd0P|183|8
Marcelo|BRA|LB|89|l|TR,TE|Uk3M|174|12
Philipp Lahm|GER|RB/LB/CDM|89|r|JO,IN|cb0F|170|21
Javier Zanetti|ARG|RB/LB/CM|89|r|RE,PR|pd0L|178|4
Alessandro Nesta|ITA|CB|89|v|SL,AN|ld1L|187|13
Hugo Sánchez|MEX|ST|89|p|AC,PH|ck0T|175|9
Hristo Stoichkov|BUL|ST/RW/LW|89|p|PS,QS|cd3L|178|8
Jairzinho|BRA|RW/RM/ST|89|w|RA,TE|ak0D|173|7
Alan Shearer|ENG|ST|89|t|PS,PH|cs0P|183|9
Gary Lineker|ENG|ST|89|p|LD,FT|cd0F|177|10
Emilio Butragueño|ESP|ST|89|p|TE,LD|us0P|170|7
Samuel Eto'o|CMR|ST|89|p|QS,FS|zk0X|180|9
Fabio Cannavaro|ITA|CB|89|v|AN,AF|zd0L|176|5
Sócrates|BRA|CAM|89|a|IP,FT|Uk3L|192|8
Carles Puyol|ESP|CB/RB|89|s|SL,AF|Ud0F|178|5
Didier Drogba|CIV|ST|89|t|PH,PS|Lk1X|189|11
Eric Cantona|FRA|ST|89|f|CS,PR|cd1F|188|7
Kelly Smith|ENG|ST|89|f|TE,FS|ts0P|168|10
Steffi Jones|GER|CB|89|v|AN,AF|ck0M|179|5
Ruud van Nistelrooy|NED|ST|89|p|PS,FT|ld1F|188|10
Lilian Thuram|FRA|RB/CB|89|r|JO,BR|bk0D|182|15
Rio Ferdinand|ENG|CB|89|v|AN,LB|zk0M|189|5
Paul Scholes|ENG|CM/CAM|89|c|PP,PS|cr0P|170|18
Gabriel Batistuta|ARG|ST|89|t|PS,PH|ls1L|185|9
Roy Keane|IRL|CM/CDM|89|d|EN,IN|zd3P|178|16
Marcel Desailly|FRA|CB/CDM|89|s|BR,AF|bk0X|183|8
Pavel Nedvěd|CZE|LM/CAM/LW|89|k|RE,PS|ly0P|177|11
Frank Lampard|ENG|CM/CAM|89|b|PS,RE|cd0F|184|8
Andriy Shevchenko|UKR|ST/RW|89|p|FS,RA|ms0P|183|7
Yūki Nagasato|JPN|CAM|89|a|IP,CS|tk0F|168|17
Pepe|POR|CB|89|s|BR,SL|bk1L|188|3
Ellen White|ENG|ST|89|p|RA,PH|tl0P|170|9
Lúcio|BRA|CB|89|v|RE,AF|cd0T|188|3
Jean-Pierre Papin|FRA|ST|89|p|AC,PS|cb0F|176|9
Cha Bum-kun|KOR|ST/RW|88|p|RA,PS|mk0F|178|11
Sissi|BRA|CAM|88|a|DB,IP|bk0T|165|10
Michael Owen|ENG|ST|88|p|QS,LD|cd0P|173|10
Petr Čech|CZE|GK|88|g|CC,DF|cl0P|196|1
Ronald Koeman|NED|CB|88|s|DB,LB|py0P|181|4
David Beckham|ENG|RM/CM/RW|88|k|DB,WP|qs2F|180|7
Bastian Schweinsteiger|GER|CM/LM|88|b|PP,PR|cs1P|183|31
Franck Ribéry|FRA|LM/LW|88|w|QS,TR|cd1F|170|7
Marinette Pichon|FRA|ST|88|p|LD,FT|cd0F|163|9
Miroslav Klose|GER|ST|88|t|PH,AF|cd0P|184|11
Gheorghe Hagi|ROU|CAM/CM/LM|88|a|DB,PS|wd0F|174|10
Patrick Vieira|FRA|CM/CDM|88|d|IN,RE|zk0X|193|4
Edwin van der Sar|NED|GK|88|g|FTW,CC|pl0P|197|1
Laurent Blanc|FRA|CB/CAM|88|s|LB,AF|cd0F|192|5
Fernando Hierro|ESP|CB|88|s|LB,PS|pk0L|187|4
Michael Laudrup|DEN|CAM/LW|88|a|IP,TE|pd0P|183|10
Juan Román Riquelme|ARG|CAM|88|a|FT,IP|ck0L|182|10
Robin van Persie|NED|ST|88|f|AC,FS|pd1L|186|20
Gareth Bale|WAL|RW/ST/LW|88|w|RA,PS|td1F|185|11
Fernando Torres|ESP|ST|88|p|RA,LD|ly0P|186|9
Robert Pirès|FRA|LM/CAM|88|k|FS,WP|ld2L|185|7
Patrick Kluivert|NED|ST|88|t|PH,FT|bk0D|188|9
Ian Wright|ENG|ST|88|p|QS,CS|ck0D|175|8
John Barnes|ENG|LW/LM/CAM|88|w|TE,WP|ck5D|180|10
Dunga|BRA|CDM|88|d|EN,LB|cs0F|177|8
Michael Essien|GHA|CDM/CM|88|b|RE,PS|zk0X|178|5
Giorgio Chiellini|ITA|CB|88|s|BR,JO|zd3L|187|3
Mario Kempes|ARG|ST|88|t|PS,RA|ld0L|184|10
Gianluca Zambrotta|ITA|RB/LB|88|l|RE,JO|qd1L|181|19
Claude Makélélé|FRA|CDM/CM/RM|88|d|IN,AN|zk0X|174|4
Geoff Hurst|ENG|ST|88|t|PH,PS|sd0P|183|10
Hernán Crespo|ARG|ST|88|p|PH,FT|ld1L|184|9
Frank Rijkaard|NED|CDM/CB/CM|88|d|IN,AF|Uk0D|190|3
Nemanja Vidić|SRB|CB|88|s|AF,BR|zd1F|190|15
Gennaro Gattuso|ITA|CDM/CM|88|d|EN,SL|cd3L|177|8
Ashley Cole|ENG|LB|88|r|SL,QS|zk0M|176|3
Emmanuel Petit|FRA|CDM/LB/CM|88|d|LB,IN|ty0P|185|17
Sol Campbell|ENG|CB|88|s|AF,BR|bk0D|188|23
Ian Rush|WAL|ST|88|p|LD,RE|cd5P|180|9
Yaya Touré|CIV|CM|88|b|PS,PR|zk0X|188|42
Maicon|BRA|RB|88|l|PS,RE|bk1D|184|13`, hero: `Jürgen Kohler|GER|CB|89|s|SL,AF|ud0F|186|4
David Ginola|FRA|LW/LM|89|w|TE,WP|ld1L|186|14
Eden Hazard|BEL|LW/CAM|89|w|TE,QS|cd2F|175|10
Rudi Völler|GER|ST|89|p|FT,RE|Us5P|180|9
Célia Šašić|GER|ST|89|t|PH,FS|td0L|174|13
Abedi Pelé|GHA|CAM/LW|89|a|TR,TE|ak0X|174|10
Gianluca Vialli|ITA|ST|89|t|AC,PS|bd1F|180|9
Javier Mascherano|ARG|CDM/CB|88|d|SL,IN|bd3L|174|14
Rafael Márquez|MEX|CB/CDM|88|s|LB,AF|sd1T|182|4
Paulo Futre|POR|LW/ST|88|w|RA,TR|ld0L|176|10
Jay-Jay Okocha|NGA|CAM|88|a|TR,PS|zk0X|173|10
Diego Forlán|URU|ST|88|f|PS,FS|ly0F|181|10
Simone Laudehr|GER|CM/LM|88|b|RE,PH|ty0F|176|6
Nadine Keßler|GER|CM|88|b|PP,PH|tb0F|176|13
Vincent Kompany|BEL|CB|88|s|AF,AN|bk0M|192|4
Diego Milito|ARG|ST|88|p|LD,CS|pd0L|183|22
Bixente Lizarazu|FRA|LB|88|r|SL,RE|ck0L|169|3
Jari Litmanen|FIN|CAM/ST|88|a|IP,FT|ld0P|182|10
Carlos Tévez|ARG|ST|88|t|RE,PS|ck1T|173|32
Iván Zamorano|CHI|ST|88|t|PH,AF|lk0T|178|9
Cesc Fàbregas|ESP|CM/CAM|88|c|IP,FT|wd1L|175|4
Wesley Sneijder|NED|CAM/CM|88|a|LB,DB|zd0F|170|10
Antonio Di Natale|ITA|ST|88|p|FS,CS|qk1L|170|10
Ricardo Carvalho|POR|CB|88|v|AN,SL|cd1L|183|6
Enzo Francescoli|URU|CAM/ST|88|f|TE,AC|wk0L|181|10
Laura Georges|FRA|CB|87|v|AF,IN|rk0X|171|4
Marek Hamšík|SVK|CM/CAM|87|b|IP,RE|Mk1P|183|17
Harry Kewell|AUS|LW/LM|87|w|FS,WP|ld0P|180|10
Hidetoshi Nakata|JPN|CAM/CM|87|a|IP,PR|cs0L|175|7
Claudio Marchisio|ITA|CM|87|b|TE,PP|sb1F|180|8
Rui Costa|POR|CAM|87|a|IP,TE|ld0L|180|10
Steve McManaman|ENG|RM/CAM|87|k|TE,RE|lb0P|183|7
Dimitar Berbatov|BUL|ST|87|f|FT,CS|sk0F|188|9
Gianfranco Zola|ITA|CAM/ST|87|f|DB,TE|wd0L|168|25
Davor Šuker|CRO|ST|87|p|FS,CS|pd0F|183|9
Louisa Nécib|FRA|CAM/LW|87|a|TE,WP|td0L|168|14
Míchel Salgado|ESP|RB|87|r|BR,RE|ld1L|174|2
Zé Roberto|BRA|LM/LB|87|k|RE,LB|ck0D|172|11
Jaap Stam|NED|CB|87|s|BR,AF|bd1P|191|6
Fernando Morientes|ESP|ST|87|t|PH,FT|pd0L|186|9
Mario Gomez|GER|ST|87|t|PH,LD|qk1L|189|33
Andrea Barzagli|ITA|CB|87|s|AN,JO|zd1L|187|15
Gilberto Silva|BRA|CDM|87|d|IN,AF|wk0M|185|19
Roy Makaay|NED|ST|87|p|LD,PS|cs0P|188|10
Joe Cole|ENG|CAM/LW|87|a|TE,TR|cd0P|175|10
Iván Córdoba|COL|CB|87|v|QS,AF|ck0M|173|2
Daniele De Rossi|ITA|CDM/CM|87|d|LB,EN|cs3P|184|16
Jorge Campos|MEX|GK|87|g|C1,FTW|uk0T|168|1
Pablo Aimar|ARG|CAM|87|a|TE,IP|wd0F|170|10
Ramires|BRA|CM/RM|86|b|RE,RA|zk0D|180|7
John Arne Riise|NOR|LB/LM|86|l|PS,RE|cr0P|188|6
Tomáš Rosický|CZE|CAM/CM|86|a|PP,TE|ld0P|178|7
Freddie Ljungberg|SWE|RM/LM|86|k|RE,QS|qk0F|175|8
Blaise Matuidi|FRA|CM/LM|86|b|RE,IN|bk1X|180|14
Nwankwo Kanu|NGA|ST|86|f|FT,TE|zk0X|197|25
Ole Gunnar Solskjær|NOR|ST|86|p|FS,LD|cs0P|178|20
Henrik Larsson|SWE|ST|86|p|PH,CS|zk0M|178|7
Juan Sebastián Verón|ARG|CM|86|c|LB,PP|bk4L|186|11
Chicharito Hernández|MEX|ST|86|p|LD,PH|qd0L|175|14
Fara Williams|ENG|CM|86|c|DB,PP|tb0P|164|4
Uli Hoeneß|GER|RW/ST|86|p|RA,CS|ly0P|181|10
Esteban Cambiasso|ARG|CDM/CM|86|d|IN,TT|bd0L|177|19
Dirk Kuyt|NED|RM/ST|86|b|RE,PS|uy0P|184|18
Joan Capdevila|ESP|LB|86|r|RE,JO|ld0L|181|11
Oliver Bierhoff|GER|ST|86|t|PH,AF|pd0F|191|20
Jamie Carragher|ENG|CB|86|s|SL,BL|cs0P|183|23
Sonia Bompastor|FRA|LB/LM|86|l|WP,LB|tb0F|162|8
Mario Mandžukić|CRO|ST|86|t|PH,BR|cd1F|190|17
Claudio Pizarro|PER|ST|86|f|FS,FT|qk1T|184|14
Sami Al-Jaber|KSA|ST|86|p|FS,RE|ck1T|176|9
Park Ji-sung|KOR|LM/CM|86|b|RE,TE|mk0F|175|13
Diogo Jota|POR|LW/ST|86|p|LD,FT|cd1L|178|20
Jerzy Dudek|POL|GK|86|g|DF,FR|cd0P|187|1
Ludovic Giuly|FRA|RW/RM|86|w|QS,LD|cb0F|164|8
Guti|ESP|CM/CAM|86|c|IP,TT|ly0P|185|14
Landon Donovan|USA|ST/LM|86|p|QS,LD|cd0F|173|10
Ledley King|ENG|CB|86|v|AN,SL|zk0D|188|26
Robbie Keane|IRL|ST|86|p|CS,TE|cd0P|175|10
Jermain Defoe|ENG|ST|86|p|PS,QS|zk0D|171|18
Kolo Touré|CIV|CB|86|v|QS,BR|zk0X|183|5
Michael Carrick|ENG|CM/CDM|86|c|PP,IN|cd0P|188|16
Rafael van der Vaart|NED|CAM|86|a|PS,IP|cd0F|176|11
Sami Hyypiä|FIN|CB|86|s|AF,PH|py0P|193|4
Samir Nasri|FRA|CAM/LW|86|a|TE,IP|ck2L|178|8
Tugay Kerimoğlu|TUR|CM/CDM|86|c|LB,PP|cb0L|171|3
Tim Howard|USA|GK|85|g|DF,C1|bk3M|191|1
Tim Cahill|AUS|CAM/ST|85|t|PH,AF|kk0T|178|17
DaMarcus Beasley|USA|LM/LB|85|k|RA,RE|zk0D|173|7
Saeed Al-Owairan|KSA|CAM/ST|85|a|TE,QS|ck1M|180|10
Alexandra Scott|ENG|RB|85|l|WP,RE|td0M|163|2
Peter Crouch|ENG|ST|85|t|PH,AC|cs0P|201|15
Ricardo Quaresma|POR|RW|85|w|TR,FS|Mk1T|175|7
Jill Scott|ENG|CM|85|b|RE,AF|tb0P|181|16
Clint Dempsey|USA|ST/CAM|85|f|PH,FS|zd1F|185|8
Daniel Sturridge|ENG|ST|85|p|FS,RA|zk1D|188|15
Leighton Baines|ENG|LB|85|l|WP,DB|mb1P|170|3
Morten Gamst Pedersen|NOR|LM/LW|85|k|WP,DB|sk0P|182|12` };
(function () {
  const why = { p: 'Give him one chance in the box', t: 'Strong, brave, deadly in the air', f: 'A striker who thinks like a ten', w: 'One against one, he always won', k: 'His crosses made other men famous', a: 'The whole team played through him', c: 'He saw the pass before anybody', b: 'From one box to the other, all night', d: 'Nothing got past him', v: 'Fast, calm, first to every ball', s: 'A wall with a heart', l: 'A defender who lived in the other half', r: 'Wingers hated to see him', g: 'The last man, and the best one' };
  const mk = (k, club, short, col, label) => { const L = RUT.LEGENDS[k].split('\n').map(l => l.split('|')); RUT.TEAM_PROMO[k] = { club, short, col, league: 1, legend: 1, label, lg: 'FC 26 / FC 27', picks: L.map(q => ({ name: q[0], rating: +q[3], pos: q[2].split('/')[0], why: why[q[4]] })) }; };
  mk('icon', 'Icons', 'ICON', ['#e9c46a', '#5a4312', '#fffaf0'], 'ICON'); mk('hero', 'Heroes', 'HERO', ['#b45cff', '#2a0b52', '#ff8a2a'], 'HERO');
})();
