/*
 * looks_desc.js  -  appearance from JODIO's "who looks like what" list (v29).
 * One line per player:  name | height cm | skin | hair colour | hair style | beard | build
 *   skin   P pale, F fair, L light, T tan, O olive, M brown, D dark brown, X very dark
 *   hair   K black, N dark brown, B brown, L light brown, D dark blond, G blond, P platinum, R reddish-blond, S sandy, Y graying
 *   style  short fade curly buzz long bun dreads slick bald   (- keeps the style already drawn for him)
 *   beard  0 clean, 1 stubble / short beard, 2 full beard, - keep what is there
 *   build  s slight, n normal, w broad / heavy
 * Merged over RUT.REAL (skin, hair, style, beard, build) when pixelart.lookFor draws him, and the height goes onto his card.
 */
window.RUT = window.RUT || {};
(function () {
  const SKIN = { P: '#f2d1bd', F: '#ebbd9c', L: '#dfae88', T: '#c98f63', O: '#b98255', M: '#94613e', D: '#6c432a', X: '#48291b' };
  const HAIR = { K: '#14100e', N: '#2b1e16', B: '#4b3424', L: '#7b5b3d', D: '#a98b56', G: '#d4b66c', P: '#e8dcae', R: '#b07b4b', S: '#bb9d66', Y: '#767069' };
  const BUILD = { s: 0.9, n: 1, w: 1.1 };
  const T = `
Erling Haaland|195|P|P|short|0|w
Kylian Mbappé|178|M|K|fade|0|s
Harry Kane|188|F|B|short|1|w
Lamine Yamal|180|O|K|curly|0|s
Mohamed Salah|175|O|K|curly|2|w
Ousmane Dembélé|178|D|K|fade|0|s
Rodri|191|O|B|short|1|w
Vinícius Jr.|176|D|K|-|0|s
Achraf Hakimi|181|M|K|fade|1|n
Alisson|191|L|N|short|-|w
Bukayo Saka|178|M|K|curly|1|n
Florian Wirtz|176|P|D|short|0|s
Gianluigi Donnarumma|196|O|N|slick|-|w
Jude Bellingham|186|L|K|fade|-|w
Lautaro Martínez|174|T|N|short|1|w
Pedri|174|O|N|short|0|s
Raphinha|176|T|N|fade|2|s
Thibaut Courtois|199|F|L|short|-|s
Virgil van Dijk|193|T|K|bun|-|w
Vitinha|172|F|B|short|0|s
Alexander Isak|192|L|N|short|1|s
Cole Palmer|189|P|N|short|0|s
Declan Rice|185|F|N|fade|0|w
Federico Valverde|182|T|N|short|1|w
Jamal Musiala|184|T|K|curly|0|s
Joshua Kimmich|177|F|D|short|0|n
Julián Álvarez|170|T|N|short|0|n
Khvicha Kvaratskhelia|183|O|N|curly|-|n
Martin Ødegaard|178|F|D|slick|0|s
Michael Olise|183|T|K|curly|0|s
William Saliba|192|D|K|buzz|0|s
Alessandro Bastoni|190|F|N|short|1|n
Alexis Mac Allister|176|L|N|short|1|n
Bruno Fernandes|178|F|N|short|1|s
Gabriel Magalhães|190|T|K|short|-|w
Gregor Kobel|194|F|B|short|0|n
Jan Oblak|188|F|N|short|0|w
Kevin De Bruyne|181|P|R|short|1|n
Marquinhos|183|M|K|short|1|n
Mike Maignan|191|D|K|fade|0|n
Moisés Caicedo|178|D|K|curly|0|w
Nicolò Barella|172|F|L|short|1|s
Nuno Mendes|183|D|K|fade|0|s
Robert Lewandowski|185|F|D|short|1|s
Lionel Messi|170|F|N|short|2|s
Cristiano Ronaldo|187|T|K|slick|0|w
Rúben Dias|187|T|N|short|1|w
Antonio Rüdiger|190|M|K|short|-|w
Bruno Guimarães|180|T|N|short|1|n
Désiré Doué|181|M|K|curly|0|n
Emiliano Martínez|195|T|N|short|1|w
Frenkie de Jong|180|F|L|short|0|s
Hakan Çalhanoğlu|178|F|K|slick|1|s
Josko Gvardiol|185|F|N|short|1|w
Jules Koundé|178|M|K|short|1|w
Luis Díaz|178|M|K|curly|0|s
Manuel Neuer|193|F|S|short|0|w
Nico Williams|181|D|K|short|0|n
Rafael Leão|188|M|K|-|0|s
Ryan Gravenberch|190|M|K|short|0|s
Scott McTominay|193|F|B|short|1|w
Viktor Gyökeres|189|F|G|short|0|w
Antoine Griezmann|176|P|B|short|1|s
Aurélien Tchouaméni|185|M|K|fade|0|n
Dani Olmo|179|F|B|short|1|s
Dayot Upamecano|186|D|K|short|0|w
Éder Militão|185|M|K|fade|0|n
Enzo Fernández|178|T|N|short|1|n
Fabián Ruiz|189|F|B|short|0|s
Federico Dimarco|177|F|N|short|1|s
Gleison Bremer|188|D|K|short|1|w
Joan García|187|F|B|short|0|n
Jonathan Tah|195|M|K|short|0|w
Lucas Chevalier|187|F|L|short|0|n
Luka Modrić|172|F|D|-|0|s
Marcus Thuram|192|M|G|short|2|w
Nico Schlotterbeck|191|F|B|short|1|n
Omar Marmoush|183|T|K|short|1|s
Sandro Tonali|181|F|N|slick|1|s
Tijjani Reijnders|183|F|D|short|0|s
Willian Pacho|184|M|K|short|0|n
Adrien Rabiot|188|F|N|short|1|s
Aleix García|178|F|N|short|1|s
Alessandro Buongiorno|190|F|N|short|0|n
Alex Baena|178|T|N|short|0|s
Alphonso Davies|183|M|K|short|0|n
Charles De Ketelaere|191|F|L|short|0|s
Dušan Vlahović|190|F|D|short|1|n
João Pedro|183|L|K|short|1|n
Mason Greenwood|181|F|N|short|0|s
Unai Simón|180|F|N|short|0|w
Xavi Simons|173|T|K|short|0|s
Exequiel Palacios|171|F|N|short|1|s
Geronimo Rulli|187|F|G|short|0|n
Julian Brandt|188|P|B|short|0|s
Koke|178|F|N|short|2|w
Brice Samba|186|D|K|short|0|w
Christoph Baumgartner|180|F|B|short|0|s
Aleksandr Golovin|178|F|G|short|0|s
James Maddison|178|F|L|short|1|s
Kingsley Coman|181|D|K|short|0|s
Lucas Paquetá|180|L|N|short|2|n
Nico Paz|179|F|N|short|0|s
Oliver Baumann|188|F|B|short|0|w
Thomas Partey|185|D|K|short|0|w
Wladimiro Falcone|191|F|N|short|0|n
Bryan Mbeumo|175|M|K|short|0|n
Douglas Luiz|178|L|K|short|1|n
Eric García|182|F|B|short|0|s
Gabriel Martinelli|180|L|N|short|0|n
Ibrahima Konaté|190|D|K|short|0|w
Jeremie Frimpong|171|D|G|short|0|s
Manuel Akanji|187|M|K|short|0|n
Marcos Llorente|184|F|D|short|0|w
Matthias Ginter|190|F|G|short|0|w
Nahuel Molina|179|T|N|short|1|s
Nicolas Jackson|178|D|K|short|0|s
Takefusa Kubo|173|F|K|short|0|s
Álex Remiro|189|F|B|short|0|n
Dominic Solanke|190|M|K|short|0|s
Harvey Elliott|172|F|L|curly|0|s
Hirving Lozano|175|T|N|short|0|n
Jean-Clair Todibo|190|D|K|short|0|n
Kieran Trippier|173|F|D|short|1|n
Morgan Gibbs-White|178|F|N|short|0|n
Naby Keïta|168|D|K|short|0|s
Oihan Sancet|188|F|N|short|0|n
Pau Torres|191|F|N|short|0|s
Pierre-Emerick Aubameyang|187|D|K|-|0|s
Ricardo Horta|173|F|B|short|1|s
Robin Le Normand|186|F|B|short|1|n
Samuel Chukwueze|172|D|K|short|0|s
Serhou Guirassy|189|D|K|short|1|w
Stefan de Vrij|189|F|B|short|0|n
Teun Koopmeiners|185|F|L|short|0|n
Yassine Bounou|192|T|N|short|1|n
Youri Tielemans|176|F|D|short|0|n
Alex Iwobi|185|D|K|short|0|s
Andreas Pereira|177|L|G|short|1|s
Arthur Theate|184|F|B|short|0|n
Conor Bradley|178|F|B|short|0|s
Éderson|179|T|K|short|0|n
Emile Smith Rowe|180|P|L|short|0|s
Evan Ndicka|191|D|K|short|0|w
Galeno|180|L|K|short|0|n
Harvey Barnes|180|F|D|short|0|n
Ismaël Koné|186|D|K|short|0|n
Jacob Murphy|178|F|B|short|0|n
João Neves|174|F|B|short|0|s
Josip Stanišić|186|F|N|short|0|s
Kobbie Mainoo|175|M|K|curly|0|n
Lucas Beraldo|185|L|N|short|0|n
Oscar Bobb|170|F|B|short|0|s
Pedro Neto|173|T|N|short|1|s
Riccardo Calafiori|186|F|N|short|1|n
Rico Lewis|171|M|K|short|0|s
Rodrigo Muniz|185|L|N|short|0|n
Rui Silva|187|F|B|short|0|n
Samu Omorodion|193|T|N|short|0|w
Sean Longstaff|180|F|B|short|0|w
Vitaliy Mykolenko|180|F|B|short|0|w
Adam Wharton|178|F|G|short|0|s
Amad Diallo|173|D|K|curly|0|s
Brahim Díaz|168|T|N|short|0|s
Fermín López|174|F|N|short|0|s
Fran García|167|F|N|short|0|s
Jarell Quansah|193|M|K|short|0|w
Jean-Philippe Mateta|192|D|K|short|0|w
Levi Colwill|187|F|B|short|0|n
Malo Gusto|181|M|G|short|0|s
Manuel Ugarte|182|T|N|short|0|n
Marc Casadó|173|F|N|short|0|s
Marc Guéhi|183|M|K|short|0|n
Noni Madueke|182|M|K|short|0|n
Noussair Mazraoui|180|T|N|short|1|s
Roméo Lavia|181|M|K|short|0|n
Tyrick Mitchell|178|M|K|short|0|w
Brian Brobbey|185|D|K|short|0|w
Jamie Gittens|178|M|G|short|0|s
Johan Bakayoko|185|M|K|short|0|n
Karim Adeyemi|180|M|K|short|0|s
Kenan Yıldız|185|F|N|short|0|n
Matías Soulé|182|F|N|short|0|s
Maximilian Beier|183|F|B|short|0|n
Santiago Giménez|178|T|N|short|1|n
Yan Couto|174|L|K|short|0|s
Archie Gray|188|F|D|short|0|n
Jorrel Hato|182|M|K|short|0|n
Lucas Bergvall|187|F|G|short|0|n
Wilson Odobert|180|D|K|short|0|s
Jhon Durán|185|M|K|short|0|w
Liam Delap|186|F|B|short|0|w
Morgan Rogers|187|M|K|short|0|w
Omari Hutchinson|175|M|G|short|0|s
Ethan Nwaneri|178|M|K|short|0|s
Myles Lewis-Skelly|179|M|K|curly|0|n
Paulo Dybala||F|D|short|0|n
Jack Grealish||P|B|slick|0|n
Phil Foden||P|L|short|0|s
Gavi||F|B|curly|0|s
Bernardo Silva||L|N|short|1|s
Casemiro||T|K|fade|0|w
Romelu Lukaku|191|D|K|short|0|w
Wilfried Zaha||D|K|short|0|s
Luis Suárez||T|Y|short|-|w
Kaoru Mitoma||F|K|short|0|s
Ivan Perišić||F|S|short|0|n
Mateo Kovačić||F|N|short|0|n
Stanislav Lobotka|170|F|N|bun|0|s
Trent Alexander-Arnold||T|N|curly|0|n
Reece James|182|M|K|short|0|w
Alejandro Grimaldo|171|L|N|short|1|s
Yann Sommer|183|F|G|short|0|n
David Raya||F|N|short|1|s
Péter Gulácsi||F|N|short|0|n
Édouard Mendy||D|K|short|0|n
Mile Svilar||F|N|short|0|s
Yan Diomandé|180|X|K|dreads|0|s
Rayan Cherki|177|O|K|curly|0|s
Ferran Torres|184|F|N|short|1|n
Sadio Mané|175|X|K|short|1|s
Julián Quiñones|177|O|K|short|1|n
Dominik Szoboszlai|186|F|N|short|0|n
Marc Cucurella|172|L|N|curly|2|n
Jérémy Doku|171|D|K|short|0|s
Alejandro Balde|175|D|K|short|0|s
Rodrygo|174|M|K|short|0|s
Eduardo Camavinga|182|D|K|fade|0|n
Federico Chiesa|175|F|N|short|1|n
Rúben Neves|180|F|N|short|1|n
Sergej Milinković-Savić|191|F|N|short|1|w
Kalidou Koulibaly|187|X|K|fade|1|w
Cody Gakpo|189|M|K|fade|1|n
Kai Havertz|193|F|B|short|0|s
Leandro Trossard|172|F|L|short|1|s
Jurriën Timber|179|T|N|fade|0|n
Eberechi Eze|178|D|K|fade|0|n
Mohammed Kudus|177|D|K|short|0|n
Dejan Kulusevski|186|F|L|short|0|n
Cristian Romero|185|T|N|short|1|w
Khéphren Thuram|192|M|K|fade|0|w
Gianluca Scamacca|195|F|N|short|1|w
Mateo Retegui|186|F|N|short|1|w
Matteo Politano|171|F|N|short|1|n
Alex Meret|190|F|N|short|0|n
Pierre Kalulu|184|D|K|fade|0|n
Hiroki Ito|188|L|K|short|0|n
Waldemar Anton|189|F|B|short|1|w
Emre Can|186|F|N|short|2|w
Benjamin Šeško|195|F|B|short|0|w
Matheus Cunha|184|T|N|short|1|n
Senne Lammens|197|F|L|short|0|n
Nick Woltemade|197|F|D|short|0|n
Lewis Hall|182|L|N|short|0|n
Yankuba Minteh|175|D|K|short|0|s
Ezri Konsa|183|M|K|short|1|n
Amadou Onana|195|D|K|fade|0|w
Ismaïla Sarr|185|D|K|short|1|n
Igor Thiago|192|M|K|short|1|w
Amine Gouiri|181|O|K|short|1|n
Folarin Balogun|183|M|K|fade|0|n
Georges Mikautadze|184|F|N|short|1|n
Warren Zaïre-Emery|178|M|K|short|0|s
Matvey Safonov|190|F|L|short|0|n
Ronald Araújo|188|M|K|short|0|w
Wojciech Szczęsny|195|F|B|short|2|w
Álvaro Carreras|178|F|N|short|0|n
Giuliano Simeone|175|T|N|short|1|n
Piotr Zieliński|180|F|L|short|0|n
Francesco Pio Esposito|188|F|N|short|0|w
`;
  RUT.REAL = RUT.REAL || {}; RUT.HEIGHTS = RUT.HEIGHTS || {};
  T.trim().split('\n').forEach(line => {
    const f = line.split('|'); if (f.length < 7) return;
    const name = f[0].trim(), x = RUT.REAL[name] = Object.assign({}, RUT.REAL[name]);
    if (+f[1]) RUT.HEIGHTS[name] = +f[1];
    if (SKIN[f[2]]) x.skin = SKIN[f[2]];
    if (HAIR[f[3]]) x.hair = HAIR[f[3]];
    if (f[4] !== '-') { x.style = f[4]; if (f[4] === 'bald') x.bald = true; }
    if (f[5] === '0') { x.beard = false; x.full = false; } else if (f[5] === '1') { x.beard = true; x.full = false; } else if (f[5] === '2') { x.beard = true; x.full = true; }
    if (BUILD[f[6]]) x.bw = BUILD[f[6]];
  });
  Object.assign(RUT.REAL['Lamine Yamal'], { style: 'curlfade', hair: '#191310', hairTop: '#d3b36b', beard: false, full: false });
  Object.assign(RUT.REAL['Jude Bellingham'], { style: 'fade', hairVolume: 1, beard: false, full: false });
  Object.assign(RUT.REAL['Raphinha'], { style: 'dreads', locProfile: 'raphinha', hair: '#21170f' });
  // Explicit likeness corrections override the older generic appearance table.
  Object.assign(RUT.REAL['Michael Olise'], { style: 'dreads', hair: '#17120f', locProfile: 'olise', beard: false, full: false });
  Object.assign(RUT.REAL['Yan Diomandé'], { style: 'dreads', hair: '#17120e', locProfile: 'diomande', band: '#17171b', beard: false, full: false });
  RUT.REAL['Pau Cubarsí'] = Object.assign({}, RUT.REAL['Pau Cubarsí'], { style: 'short', hair: '#493126', beard: false, full: false });
  // heights go onto the database cards (card pages, the pixel figure's size and the 3D model all read details.height)
  Object.assign(RUT.HEIGHTS, {"Robin Risser": 193, "Samson Baidoo": 189, "Ismaëlo Ganiou": 191, "Malang Sarr": 182, "Ruben Aguilar": 170, "Saud Abdulhamid": 171, "Matthieu Udol": 177, "Mamadou Sangaré": 178, "Adrien Thomasson": 176, "Florian Thauvin": 179, "Wesley Saïd": 171, "Odsonne Édouard": 187, "Rayan Fofana": 183, "Allan Saint-Maximin": 173, "Uğurcan Çakır": 191, "Wilfried Singo": 190, "Roland Sallai": 182, "Davinson Sánchez": 187, "Abdülkerim Bardakcı": 185, "Eren Elmalı": 180, "Lucas Torreira": 168, "Gabriel Sara": 177, "İlkay Gündoğan": 180, "Yunus Akgün": 173, "Barış Alper Yılmaz": 186, "Leroy Sané": 183, "Victor Osimhen": 186, "Mauro Icardi": 181, "Esteban Lepaul": 177});      // v452
  if (RUT.DB && RUT.DB.all) RUT.DB.all.forEach(c => { const h = RUT.HEIGHTS[c.name]; if (h && c.details) c.details.height = h; });
})();

/* v447 (JODIO): hair, colour, beard and headband of every real player, checked against his official 2026/27 squad picture. [style, cut, colour, beard 0-5, headband, tips, skin] */
(function () { const R = RUT.REAL, T = {"Robin Risser":["short","crop","#2a1c14",1,0,"","#ebbd9c"],"Samson Baidoo":["curlfade","twists","#15110f",1,0,"","#48291b"],"Ismaëlo Ganiou":["dreads","cornrows","#15110f",0,0,"","#94613e"],"Malang Sarr":["buzz","buzz","#15110f",1,0,"","#48291b"],"Ruben Aguilar":["short","crop","#66432a",2,0,"","#dfae88"],"Saud Abdulhamid":["buzz","buzz","#15110f",1,0,"","#6c432a"],"Matthieu Udol":["buzz","buzz","#15110f",3,0,"","#b98255"],"Mamadou Sangaré":["curlfade","twists","#15110f",0,0,"","#48291b"],"Adrien Thomasson":["short","crop","#2a1c14",3,0,"","#dfae88"],"Florian Thauvin":["slick","slickback","#43291a",2,0,"","#dfae88"],"Wesley Saïd":["buzz","buzz","#15110f",2,0,"","#94613e"],"Odsonne Édouard":["curlfade","curlfade","#15110f",3,0,"","#48291b"],"Rayan Fofana":["curlfade","curlfade","#15110f",0,0,"","#48291b"],"Allan Saint-Maximin":["dreads","locs","#15110f",2,1,"#c9a15a","#6c432a"],"Uğurcan Çakır":["short","crop","#15110f",2,0,"","#dfae88"],"Wilfried Singo":["curlfade","twists","#15110f",1,0,"","#48291b"],"Roland Sallai":["fade","quiff","#43291a",0,0,"","#ebbd9c"],"Davinson Sánchez":["curlfade","curlfade","#15110f",1,0,"","#48291b"],"Abdülkerim Bardakcı":["short","crop","#15110f",3,0,"","#dfae88"],"Eren Elmalı":["curly","curly","#15110f",2,0,"","#dfae88"],"Lucas Torreira":["short","crop","#b18a55",2,0,"","#dfae88"],"Gabriel Sara":["curlfade","curlfringe","#15110f",1,0,"","#94613e"],"İlkay Gündoğan":["short","crop","#15110f",3,0,"","#dfae88"],"Yunus Akgün":["fade","quiff","#2a1c14",2,0,"","#dfae88"],"Barış Alper Yılmaz":["short","crop","#d6b577",2,0,"","#ebbd9c"],"Leroy Sané":["bun","tied","#15110f",1,0,"","#b98255"],"Victor Osimhen":["curlfade","curlfade","#d6b577",1,0,"","#48291b"],"Mauro Icardi":["fade","quiff","#d6b577",3,0,"","#dfae88"],"Esteban Lepaul":["short","mop","#2a1c14",0,0,"","#f2d1bd"],"Aaron Wan-Bissaka":["buzz","buzz","#15110f",2,0],"Abdukodir Khusanov":["short","mop","#2a1c14",0,0],"Achraf Hakimi":["curlfade","curlfringe","#15110f",1,0],"Adam Wharton":["short","crop","#66432a",1,0],"Ademola Lookman":["dreads","locs","#15110f",2,0],"Adrien Rabiot":["long","long","#43291a",2,0],"Adrien Truffert":["short","crop","#b18a55",1,0],"Alejandro Balde":["curly","curly","#15110f",0,0],"Alejandro Garnacho":["short","sidepart","#b18a55",1,0],"Alejandro Grimaldo":["fade","crop","#2a1c14",1,0],"Aleksandr Golovin":["fade","quiff","#8c6239",0,0],"Alessandro Bastoni":["curly","curly","#2a1c14",1,0],"Alessandro Buongiorno":["short","crop","#2a1c14",1,0],"Alex Baena":["short","crop","#2a1c14",3,0],"Alex Iwobi":["dreads","locs","#2a1c14",2,0,"#8c6239"],"Alex Meret":["fade","quiff","#2a1c14",2,0],"Alex Scott":["short","sidepart","#2a1c14",1,0],"Alexander Isak":["curlfade","curlfade","#15110f",1,0],"Alexander Sørloth":["slick","slickback","#b18a55",1,0],"Alexis Mac Allister":["short","crop","#8a4423",2,0],"Alisson":["long","long","#43291a",3,0],"Alphonse Areola":["buzz","buzz","#15110f",2,0],"Alphonso Davies":["curlfade","curlfade","#15110f",2,0],"Amad Diallo":["curlfade","twists","#15110f",1,0],"Amadou Onana":["buzz","buzz","#15110f",2,0],"Amine Gouiri":["fade","crop","#2a1c14",2,0],"Amir Rrahmani":["short","crop","#43291a",1,0],"Andreas Pereira":["fade","crop","#2a1c14",1,0],"Andrey Santos":["curlfade","twists","#15110f",0,0],"Andy Robertson":["short","crop","#66432a",2,0],"Angelo Stiller":["short","sidepart","#43291a",0,0],"Anthony Elanga":["curlfade","twists","#15110f",0,0],"Anthony Gordon":["short","sidepart","#8c6239",0,0],"Antoine Griezmann":["fade","quiff","#43291a",2,0],"Anton Stach":["fade","quiff","#43291a",2,0],"Antonee Robinson":["curlfade","curlfringe","#b18a55",1,0],"Antonio Rüdiger":["buzz","buzz","#15110f",3,0],"Archie Gray":["short","mop","#43291a",0,0],"Arda Güler":["fade","quiff","#43291a",0,0],"Arthur Theate":["curlfade","curlfringe","#2a1c14",2,0,0,"#cf9c76"],"Aurélien Tchouaméni":["curlfade","curlfade","#15110f",1,0],"Ayden Heaven":["curlfade","curlfade","#15110f",0,0],"Bart Verbruggen":["slick","slickback","#b18a55",1,0],"Ben White":["slick","slickback","#66432a",2,0],"Benjamin Pavard":["short","crop","#43291a",1,0],"Benjamin Šeško":["slick","slickback","#43291a",1,0],"Benoît Badiashile":["curlfade","curlfade","#15110f",1,0],"Bernardo Silva":["short","crop","#2a1c14",2,0],"Bernd Leno":["short","crop","#b18a55",1,0],"Boubacar Kamara":["curlfade","twists","#15110f",1,0],"Bradley Barcola":["dreads","cornrows","#15110f",4,0],"Brahim Díaz":["fade","crop","#2a1c14",1,0],"Brenden Aaronson":["short","sidepart","#43291a",0,0],"Brennan Johnson":["fade","crop","#15110f",0,0],"Brian Brobbey":["buzz","buzz","#15110f",2,0],"Brice Samba":["curlfade","twists","#15110f",3,0],"Bruno Fernandes":["fade","quiff","#2a1c14",2,0],"Bruno Guimarães":["fade","crop","#2a1c14",2,0],"Bryan Mbeumo":["buzz","buzz","#15110f",3,0],"Bukayo Saka":["curlfade","curlfade","#15110f",1,0],"Callum Hudson-Odoi":["curlfade","twists","#15110f",1,0],"Callum Wilson":["buzz","buzz","#15110f",3,0],"Caoimhín Kelleher":["slick","slickback","#b18a55",2,0],"Carlos Baleba":["buzz","buzz","#15110f",0,0],"Casemiro":["buzz","buzz","#15110f",1,0],"Charles De Ketelaere":["short","crop","#43291a",0,0],"Chris Richards":["afro","afro","#15110f",2,0],"Chris Wood":["short","crop","#43291a",1,0],"Christian Eriksen":["fade","quiff","#b18a55",1,0],"Christian Nørgaard":["short","crop","#2a1c14",1,0],"Christian Pulisic":["short","crop","#2a1c14",3,0],"Christoph Baumgartner":["short","crop","#8c6239",0,0],"Christos Tzolis":["short","sidepart","#2a1c14",0,0],"Cody Gakpo":["curlfade","curlfade","#15110f",2,0],"Cole Palmer":["short","crop","#b18a55",0,0],"Conor Bradley":["short","crop","#66432a",1,0],"Conor Gallagher":["short","sidepart","#43291a",1,0],"Corentin Tolisso":["fade","crop","#2a1c14",2,0],"Cristian Romero":["fade","crop","#2a1c14",1,0],"Cristiano Ronaldo":["fade","quiff","#2a1c14",0,0],"Crysencio Summerville":["buzz","buzz","#15110f",1,0],"Daichi Kamada":["short","mop","#15110f",0,0],"Dan Burn":["short","crop","#b18a55",1,0],"Dango Ouattara":["curlfade","twists","#15110f",1,0],"Dani Olmo":["short","crop","#77706a",1,0],"Daniel Muñoz":["fade","crop","#15110f",2,0],"Danny Welbeck":["buzz","buzz","#15110f",1,0],"David Raum":["fade","quiff","#66432a",2,0],"David Raya":["bun","tied","#2a1c14",3,0],"Dayot Upamecano":["buzz","buzz","#15110f",3,0],"Dean Henderson":["short","crop","#2a1c14",1,0],"Dean Huijsen":["short","crop","#8c6239",0,0],"Declan Rice":["short","crop","#43291a",1,0],"Dejan Kulusevski":["slick","slickback","#8c6239",1,0],"Deniz Undav":["short","crop","#15110f",3,0],"Denzel Dumfries":["curlfade","curlfade","#15110f",2,0],"Destiny Udogie":["dreads","locs","#15110f",1,0],"Diogo Dalot":["fade","crop","#2a1c14",1,0],"Djed Spence":["dreads","locs","#66432a",1,0],"Djordje Petrović":["short","crop","#2a1c14",2,0],"Dominic Calvert-Lewin":["slick","slickback","#2a1c14",3,0],"Dominic Solanke":["fade","crop","#15110f",3,0],"Dominik Szoboszlai":["slick","slickback","#2a1c14",2,0],"Donyell Malen":["buzz","buzz","#e6d8b0",2,0],"Douglas Luiz":["fade","crop","#15110f",3,0],"Dušan Vlahović":["long","long","#2a1c14",2,0],"Dwight McNeil":["short","crop","#43291a",0,0],"Désiré Doué":["curlfade","curlfringe","#15110f",0,0],"Eberechi Eze":["dreads","locs","#15110f",2,0],"Eduardo Camavinga":["curlfade","twists","#15110f",0,0],"Elliot Anderson":["short","crop","#b18a55",0,0],"Emile Smith Rowe":["short","crop","#66432a",0,0],"Emiliano Martínez":["fade","crop","#2a1c14",1,0],"Emmanuel Agbadou":["curlfade","twists","#15110f",3,0],"Emre Can":["fade","quiff","#2a1c14",2,0],"Endrick":["buzz","buzz","#15110f",0,0],"Enzo Fernández":["fade","crop","#15110f",0,0,0,"#cf9c76"],"Enzo Le Fée":["short","crop","#2a1c14",3,0],"Eric García":["fade","quiff","#2a1c14",2,0],"Erling Haaland":["bun","tied","#d6b577",1,0],"Estêvão":["curlfade","twists","#15110f",0,0],"Ethan Ampadu":["curlfade","curlfringe","#2a1c14",1,0],"Ethan Nwaneri":["curlfade","curlfade","#15110f",1,0],"Evan Ndicka":["curlfade","twists","#15110f",2,0],"Evanilson":["fade","crop","#15110f",1,0],"Evann Guessand":["dreads","locs","#15110f",2,0],"Ezri Konsa":["buzz","buzz","#15110f",3,0],"Fabian Schär":["slick","slickback","#43291a",2,0],"Fabián Ruiz":["fade","quiff","#2a1c14",2,0],"Federico Chiesa":["short","sidepart","#66432a",1,0],"Federico Dimarco":["bald",0,"#b18a55",3,0],"Federico Valverde":["fade","crop","#43291a",1,0],"Felix Nmecha":["curlfade","curlfade","#15110f",2,0],"Fermín López":["short","sidepart","#b18a55",0,0],"Ferran Torres":["short","sidepart","#2a1c14",3,0],"Florian Wirtz":["fade","quiff","#43291a",1,0],"Folarin Balogun":["buzz","buzz","#15110f",0,0],"Francesco Pio Esposito":["short","sidepart","#43291a",0,0],"Frenkie de Jong":["slick","slickback","#8c6239",1,0],"Gabriel Jesus":["buzz","buzz","#15110f",1,0],"Gabriel Magalhães":["buzz","buzz","#15110f",1,0],"Gabriel Martinelli":["short","crop","#15110f",1,0],"Galeno":["buzz","buzz","#15110f",2,0],"Gavi":["short","sidepart","#e0559f",0,0],"Georges Mikautadze":["short","crop","#2a1c14",2,0],"Georginio Rutter":["curlfade","twists","#15110f",1,0,"#d8b46a"],"Geronimo Rulli":["short","crop","#2a1c14",1,0],"Gianluca Mancini":["short","crop","#2a1c14",2,0],"Gianluca Scamacca":["fade","crop","#2a1c14",1,0],"Gianluigi Donnarumma":["slick","slickback","#2a1c14",3,0],"Giorgi Mamardashvili":["fade","crop","#2a1c14",3,0],"Giuliano Simeone":["long","long","#2a1c14",0,0],"Gleison Bremer":["curlfade","curlfade","#15110f",3,0],"Gonçalo Ramos":["short","crop","#2a1c14",2,0],"Granit Xhaka":["short","crop","#2a1c14",2,0],"Gregor Kobel":["short","sidepart","#43291a",2,0],"Guglielmo Vicario":["slick","slickback","#2a1c14",3,0],"Habib Diarra":["curlfade","twists","#15110f",1,0],"Hakan Çalhanoğlu":["short","crop","#2a1c14",2,0],"Harry Kane":["slick","slickback","#66432a",3,0],"Harry Maguire":["short","crop","#2a1c14",1,0],"Harvey Elliott":["curly","curly","#b18a55",0,0],"Hee-chan Hwang":["short","sidepart","#15110f",0,0],"Hiroki Ito":["long","long","#15110f",1,0],"Hirving Lozano":["fade","crop","#15110f",0,0],"Hugo Ekitiké":["curlfade","curlfringe","#b18a55",0,0],"Ian Maatsen":["curlfade","curlfringe","#15110f",2,0],"Ibrahim Sangaré":["curlfade","twists","#15110f",2,0],"Ibrahima Konaté":["buzz","buzz","#15110f",2,0],"Idrissa Gueye":["buzz","buzz","#15110f",1,0],"Igor Thiago":["buzz","buzz","#15110f",3,0],"Iliman Ndiaye":["buzz","buzz","#15110f",2,0],"Illia Zabarnyi":["short","crop","#b18a55",0,0],"Isco":["slick","slickback","#2a1c14",3,0],"Ismaïla Sarr":["curlfade","curlfade","#15110f",0,0],"Ivan Perišić":["short","crop","#2a1c14",1,0],"Ivan Toney":["buzz","buzz","#15110f",2,0],"Jack Grealish":["slick","slickback","#43291a",1,0],"Jack Hinshelwood":["short","crop","#43291a",1,0],"Jacob Murphy":["curlfade","curlfringe","#2a1c14",2,0,0,"#ab7552"],"Jacob Ramsey":["fade","crop","#15110f",1,0],"Jaidon Anthony":["curlfade","curlfade","#15110f",1,0],"Jake O'Brien":["short","crop","#8a4423",0,0],"Jamal Musiala":["fade","crop","#2a1c14",0,0],"James Maddison":["slick","slickback","#66432a",2,0],"James Tarkowski":["fade","quiff","#43291a",2,0],"James Trafford":["long","long","#2a1c14",2,0],"Jamie Gittens":["dreads","locs","#15110f",0,0],"Jan Oblak":["slick","slickback","#8c6239",3,0],"Jarell Quansah":["buzz","buzz","#15110f",2,0],"Jarrad Branthwaite":["short","sidepart","#b18a55",0,0],"Jarrod Bowen":["short","crop","#66432a",2,0],"Jean-Clair Todibo":["curlfade","twists","#15110f",0,0],"Jean-Philippe Mateta":["buzz","buzz","#15110f",2,0],"Jefferson Lerma":["curlfade","curlfade","#15110f",3,0],"Jeremie Frimpong":["curlfade","twists","#15110f",0,0],"Jhon Durán":["curlfade","curlfade","#15110f",0,0],"Joachim Andersen":["slick","slickback","#b18a55",1,0],"Joan García":["short","crop","#2a1c14",2,0],"Joe Gomez":["curlfade","curlfade","#15110f",3,0],"Joe Rodon":["short","crop","#43291a",2,0],"Joe Willock":["buzz","buzz","#15110f",1,0],"Joelinton":["curlfade","curlfade","#15110f",3,0],"John McGinn":["short","crop","#43291a",3,0],"John Stones":["short","sidepart","#66432a",1,0],"Jonathan David":["curlfade","curlfade","#15110f",0,0],"Jonathan Tah":["buzz","buzz","#15110f",2,0],"Jordan Pickford":["short","crop","#b18a55",0,0],"Jorrel Hato":["curlfade","twists","#15110f",0,0],"Joshua Kimmich":["short","crop","#8c6239",0,0],"Joshua Zirkzee":["afro","afro","#15110f",2,0],"Josip Stanišić":["short","crop","#66432a",1,0],"Josko Gvardiol":["curlfade","curlfringe","#2a1c14",3,0],"José Sá":["fade","quiff","#8a4423",3,0],"João Gomes":["fade","crop","#15110f",2,0],"João Neves":["curly","curly","#2a1c14",0,0],"João Palhinha":["short","crop","#2a1c14",1,0],"João Pedro":["buzz","buzz","#15110f",2,0],"Jude Bellingham":["buzz","buzz","#15110f",1,0],"Jules Koundé":["dreads","locs","#15110f",2,0],"Julian Brandt":["short","sidepart","#d6b577",0,0],"Julián Quiñones":["buzz","buzz","#15110f",1,0],"Julián Álvarez":["curlfade","curlfringe","#2a1c14",1,0],"Jurriën Timber":["curlfade","twists","#15110f",2,0],"Justin Kluivert":["curlfade","curlfade","#15110f",2,0],"Jérémy Doku":["dreads","locs","#15110f",2,0],"Kai Havertz":["fade","quiff","#43291a",2,0],"Kalidou Koulibaly":["buzz","buzz","#15110f",3,0],"Kaoru Mitoma":["short","mop","#15110f",0,0],"Karim Adeyemi":["afro","afro","#15110f",1,0],"Keane Lewis-Potter":["short","crop","#8a4423",1,0],"Kenan Yıldız":["long","long","#15110f",0,0],"Kenny Tete":["buzz","buzz","#15110f",1,0],"Kepa Arrizabalaga":["short","crop","#2a1c14",1,0],"Kevin Danso":["buzz","buzz","#15110f",2,0],"Kevin De Bruyne":["slick","slickback","#8a4423",2,0],"Kevin Schade":["curlfade","twists","#15110f",1,0],"Khvicha Kvaratskhelia":["fade","quiff","#43291a",3,0],"Kieran Trippier":["fade","quiff","#43291a",2,0],"Kiernan Dewsbury-Hall":["fade","quiff","#43291a",2,0],"Kingsley Coman":["buzz","buzz","#15110f",0,0],"Kobbie Mainoo":["curly","curly","#15110f",0,0],"Koke":["short","crop","#2a1c14",2,0],"Konrad Laimer":["buzz","buzz","#b18a55",3,0],"Kostas Tsimikas":["bun","tied","#2a1c14",2,0],"Kylian Mbappé":["buzz","buzz","#15110f",0,0],"Lamine Yamal":["curly","curly","#15110f",0,0],"Lautaro Martínez":["fade","crop","#15110f",1,0],"Leandro Trossard":["short","crop","#43291a",1,0],"Leny Yoro":["curly","curly","#15110f",0,0],"Leon Bailey":["curly","curly","#15110f",1,0],"Leonardo Balerdi":["short","crop","#2a1c14",1,0],"Levi Colwill":["curlfade","curlfade","#15110f",2,0],"Lewis Dunk":["short","crop","#2a1c14",2,0],"Lewis Hall":["short","sidepart","#b18a55",0,0],"Liam Delap":["short","crop","#8c6239",0,0],"Lionel Messi":["short","sidepart","#66432a",3,0],"Lisandro Martínez":["slick","slickback","#15110f",0,0],"Lucas Beraldo":["fade","crop","#2a1c14",2,0],"Lucas Bergvall":["short","sidepart","#d6b577",0,0],"Lucas Chevalier":["buzz","buzz","#2a1c14",2,0],"Lucas Digne":["slick","slickback","#66432a",2,0],"Lucas Paquetá":["curlfade","curlfringe","#15110f",2,0,0,"#bd8662"],"Lucas Perri":["fade","quiff","#2a1c14",1,0],"Luis Díaz":["curlfade","curlfringe","#cfcbc2",0,0],"Luka Modrić":["long","long","#66432a",1,1],"Luke Shaw":["short","crop","#43291a",2,0],"Malick Thiaw":["curlfade","curlfade","#15110f",1,0],"Malo Gusto":["curly","curly","#15110f",1,0],"Manuel Akanji":["buzz","buzz","#15110f",0,0],"Manuel Locatelli":["fade","quiff","#43291a",2,0],"Manuel Neuer":["short","crop","#b18a55",0,0],"Manuel Ugarte":["short","sidepart","#43291a",1,0],"Marc Casadó":["fade","crop","#2a1c14",0,0],"Marc Cucurella":["afro","afro","#2a1c14",3,0],"Marc Guéhi":["buzz","buzz","#15110f",2,0],"Marcos Llorente":["slick","slickback","#66432a",1,0],"Marcus Rashford":["curlfade","curlfade","#15110f",1,0],"Marcus Tavernier":["curlfade","curlfade","#15110f",1,0],"Marcus Thuram":["curly","curly","#15110f",2,0],"Mario Lemina":["curlfade","curlfade","#15110f",1,0],"Marquinhos":["curlfade","curlfringe","#2a1c14",2,0],"Martin Dúbravka":["short","crop","#2a1c14",2,0],"Martin Ødegaard":["fade","quiff","#b18a55",1,0],"Martín Zubimendi":["short","crop","#2a1c14",0,0],"Mason Greenwood":["fade","crop","#15110f",1,0],"Mason Mount":["short","crop","#2a1c14",1,0],"Mateo Kovačić":["short","crop","#43291a",2,0],"Mateo Retegui":["fade","quiff","#43291a",2,0],"Mateus Fernandes":["short","crop","#2a1c14",1,0],"Matheus Cunha":["curlfade","curlfringe","#15110f",3,0,0,"#bd8662"],"Matheus Nunes":["curlfade","curlfade","#15110f",1,0],"Mathys Tel":["curlfade","curlfade","#15110f",0,0],"Matt O'Riley":["fade","quiff","#2a1c14",1,0],"Matteo Politano":["fade","crop","#2a1c14",2,0],"Matthias Ginter":["short","crop","#b18a55",0,0],"Matthijs de Ligt":["short","crop","#b18a55",2,0],"Mattia Zaccagni":["slick","slickback","#2a1c14",2,0],"Matty Cash":["short","crop","#2a1c14",2,0],"Matvey Safonov":["slick","slickback","#8c6239",1,0],"Matz Sels":["short","crop","#b18a55",0,0],"Matías Soulé":["short","sidepart","#2a1c14",0,0],"Max Dowman":["curlfade","curlfringe","#66432a",0,0],"Max Kilman":["short","crop","#43291a",2,0],"Maxence Lacroix":["curlfade","curlfade","#15110f",0,0],"Maximilian Beier":["short","crop","#d6b577",0,0],"Michael Olise":["dreads","locs","#15110f",1,0],"Micky van de Ven":["short","sidepart","#b18a55",0,0],"Mike Maignan":["curlfade","twists","#15110f",3,0],"Mikel Merino":["short","crop","#2a1c14",2,0],"Mikel Oyarzabal":["short","crop","#2a1c14",1,0],"Mikkel Damsgaard":["slick","slickback","#8a4423",1,0],"Mile Svilar":["short","sidepart","#2a1c14",5,0],"Milos Kerkez":["slick","slickback","#66432a",1,0],"Mohamed Salah":["curlfade","curlfringe","#15110f",3,0],"Mohammed Kudus":["curly","curly","#15110f",1,0],"Moisés Caicedo":["curlfade","curlfade","#15110f",1,0,"#c9a15a"],"Morgan Gibbs-White":["curlfade","curlfringe","#15110f",2,0,0,"#ab7552"],"Morgan Rogers":["buzz","buzz","#15110f",1,0],"Murillo":["curlfade","twists","#15110f",1,0],"Myles Lewis-Skelly":["curlfade","twists","#15110f",0,0],"Naby Keïta":["buzz","buzz","#15110f",2,0],"Nahuel Molina":["fade","quiff","#2a1c14",1,0],"Nathan Collins":["short","crop","#43291a",2,0],"Nick Pope":["short","crop","#2a1c14",1,0],"Nick Woltemade":["long","long","#b18a55",2,0],"Niclas Füllkrug":["short","crop","#2a1c14",1,0],"Nico González":["short","sidepart","#2a1c14",2,0],"Nico O'Reilly":["curlfade","curlfringe","#2a1c14",0,0,"#d0aa62"],"Nico Paz":["short","sidepart","#43291a",0,0],"Nico Schlotterbeck":["short","crop","#66432a",1,0],"Nico Williams":["dreads","cornrows","#15110f",0,0,"#d6b577"],"Nicolas Jackson":["buzz","buzz","#15110f",0,0],"Nicolas Pépé":["curlfade","curlfade","#15110f",2,0],"Nicolò Barella":["slick","slickback","#43291a",1,0],"Nikola Milenković":["short","crop","#66432a",1,0],"Noah Okafor":["fade","crop","#15110f",2,0],"Noah Sadiki":["buzz","buzz","#15110f",0,0],"Noni Madueke":["curlfade","curlfade","#15110f",0,0],"Nordi Mukiele":["buzz","buzz","#15110f",0,0],"Noussair Mazraoui":["fade","crop","#2a1c14",3,0],"Nuno Mendes":["curlfade","curlfade","#15110f",0,0],"Oihan Sancet":["short","crop","#2a1c14",1,0],"Ola Aina":["curlfade","curlfade","#15110f",3,0],"Oliver Baumann":["short","sidepart","#66432a",2,0],"Ollie Watkins":["curlfade","curlfade","#15110f",1,0],"Omar Marmoush":["curlfade","curlfringe","#15110f",3,0],"Omari Hutchinson":["curlfade","twists","#15110f",0,0,"#d6b577"],"Oscar Bobb":["afro","afro","#15110f",0,0],"Ousmane Dembélé":["buzz","buzz","#15110f",1,0],"Patrick Dorgu":["dreads","locs","#15110f",0,0],"Patrik Schick":["fade","quiff","#43291a",1,0],"Pau Cubarsí":["fade","quiff","#43291a",0,0],"Pau Torres":["short","sidepart","#2a1c14",1,0],"Paulo Dybala":["slick","slickback","#2a1c14",0,0],"Pedri":["fade","quiff","#cfcbc2",1,0],"Pedro Neto":["fade","quiff","#15110f",2,0],"Pedro Porro":["fade","quiff","#2a1c14",1,0],"Pervis Estupiñán":["buzz","buzz","#15110f",1,0],"Phil Foden":["fade","crop","#2a1c14",0,0],"Piero Hincapié":["short","crop","#15110f",1,0],"Pierre Kalulu":["curlfade","twists","#15110f",2,0],"Pierre-Emile Højbjerg":["slick","slickback","#43291a",2,0],"Piotr Zieliński":["short","sidepart","#43291a",1,0],"Péter Gulácsi":["short","crop","#66432a",1,0],"Raphinha":["dreads","cornrows","#15110f",1,0],"Rasmus Højlund":["slick","slickback","#b18a55",1,0],"Rayan Cherki":["curlfade","curlfringe","#2a1c14",3,0],"Raúl Jiménez":["slick","slickback","#15110f",1,0],"Reece James":["curlfade","curlfringe","#15110f",3,0],"Reinildo":["curlfade","curlfade","#15110f",0,0],"Remo Freuler":["fade","crop","#2a1c14",1,0],"Riccardo Calafiori":["long","long","#43291a",1,1],"Richarlison":["buzz","buzz","#d6b577",2,0],"Rico Lewis":["buzz","buzz","#e6d8b0",1,0],"Rio Ngumoha":["curlfade","twists","#15110f",0,0],"Robert Lewandowski":["short","crop","#2a1c14",1,0],"Robert Sánchez":["buzz","buzz","#15110f",3,0],"Robin Le Normand":["short","mop","#2a1c14",0,0],"Robin Roefs":["short","sidepart","#b18a55",1,0],"Rodri":["fade","quiff","#2a1c14",1,0],"Rodrigo Bentancur":["short","crop","#2a1c14",3,0],"Rodrigo Muniz":["curlfade","curlfringe","#15110f",1,0],"Rodrygo":["curlfade","curlfade","#15110f",1,0],"Romelu Lukaku":["bald",0,"#15110f",3,0],"Roméo Lavia":["dreads","locs","#15110f",0,0],"Ronald Araújo":["curlfade","curlfade","#b18a55",2,0],"Ross Barkley":["short","crop","#66432a",2,0],"Rui Silva":["short","crop","#2a1c14",1,0],"Ryan Christie":["fade","quiff","#43291a",2,0],"Ryan Gravenberch":["curlfade","curlfade","#15110f",1,0],"Rúben Dias":["fade","quiff","#2a1c14",3,0],"Sadio Mané":["curlfade","curlfade","#15110f",1,0],"Samuel Chukwueze":["dreads","locs","#15110f",0,0],"Sander Berge":["fade","quiff","#66432a",1,0],"Sandro Tonali":["long","long","#2a1c14",0,0],"Santiago Giménez":["short","crop","#43291a",2,0],"Savinho":["fade","crop","#15110f",1,0],"Scott McTominay":["long","long","#66432a",0,0],"Sean Longstaff":["short","crop","#8a4423",0,0],"Senne Lammens":["short","mop","#2a1c14",1,0],"Serge Gnabry":["dreads","locs","#2a1c14",2,0],"Sergej Milinković-Savić":["short","crop","#43291a",2,0],"Serhou Guirassy":["buzz","buzz","#15110f",2,0],"Stanislav Lobotka":["short","crop","#43291a",2,0],"Stefan de Vrij":["buzz","buzz","#43291a",2,0],"Sven Botman":["short","crop","#66432a",1,0],"Takefusa Kubo":["short","sidepart","#15110f",0,0],"Teun Koopmeiners":["short","crop","#b18a55",1,0],"Thibaut Courtois":["short","sidepart","#2a1c14",3,0],"Thomas Partey":["curlfade","curlfade","#15110f",2,0],"Tijjani Reijnders":["short","sidepart","#15110f",1,0],"Tino Livramento":["curlfade","curlfringe","#15110f",0,0],"Tomás Soucek":["short","crop","#b18a55",2,0],"Tosin Adarabioyo":["buzz","buzz","#15110f",1,0],"Trent Alexander-Arnold":["buzz","buzz","#15110f",0,0],"Trevoh Chalobah":["buzz","buzz","#15110f",1,0],"Tyrick Mitchell":["buzz","buzz","#15110f",1,0],"Unai Simón":["fade","quiff","#2a1c14",2,0],"Victor Lindelöf":["short","sidepart","#43291a",1,0],"Viktor Gyökeres":["slick","slickback","#b18a55",1,0],"Vinícius Jr.":["curlfade","twists","#15110f",2,0],"Virgil van Dijk":["bun","tied","#2a1c14",2,0],"Vitaliy Mykolenko":["short","crop","#8c6239",0,0],"Vitinha":["curly","curly","#15110f",4,1],"Waldemar Anton":["short","crop","#66432a",2,0],"Warren Zaïre-Emery":["buzz","buzz","#15110f",1,0],"Wataru Endo":["short","crop","#15110f",1,0],"Wesley Fofana":["curlfade","twists","#15110f",2,0],"Wilfried Zaha":["dreads","locs","#15110f",1,0],"William Osula":["curlfade","curlfringe","#15110f",0,0],"William Saliba":["curlfade","twists","#15110f",2,0],"Willian Pacho":["buzz","buzz","#15110f",1,0],"Wilson Odobert":["curlfade","twists","#15110f",1,0],"Wojciech Szczęsny":["short","crop","#2a1c14",1,0],"Xavi Simons":["dreads","cornrows","#15110f",1,0,"#c8a35c"],"Yan Diomandé":["dreads","locs","#15110f",0,0],"Yankuba Minteh":["curlfade","twists","#15110f",0,0],"Yann Sommer":["short","crop","#43291a",1,0],"Yassine Bounou":["short","crop","#15110f",1,0],"Yeremy Pino":["curly","curly","#2a1c14",1,0],"Yoane Wissa":["bald",0,"#15110f",3,0],"Youri Tielemans":["fade","crop","#2a1c14",1,0,0,"#bd8662"],"Zian Flemming":["short","mop","#d6b577",0,0],"Álex Remiro":["fade","quiff","#cfcbc2",1,0],"Álvaro Carreras":["short","sidepart","#43291a",0,0],"Éder Militão":["curlfade","twists","#15110f",2,0],"Édouard Mendy":["curlfade","curlfade","#15110f",2,0]};
  for (const n in T) { const q = T[n]; R[n] = Object.assign({}, R[n], { style: q[0], cut: q[1] || null, hair: q[2], beard: q[3] > 0, full: q[3] === 3, band: q[4] ? '#f2f2f2' : null, tips: q[5] || null, hairTop: null }); if (q[6]) { R[n].skin = q[6]; if (RUT.SKIN) RUT.SKIN[n] = q[6]; } } })();

/* v457 (JODIO: not everybody has the same hairline or jawline): how each head is built. Name, then hairline (S straight, D rounded, R receding at the temples, H high, L low), jaw (s square, r round, p pointed, n narrow, w wide) and face (L long, O oval, R round), as read from descriptions of the players. Everybody else gets a head of his own from his name. */
(function () { const S = RUT.SHAPE = {}; ("Erling Haaland SsO|Kylian Mbappé DrO|Mohamed Salah RpO|Rodri SsO|Vinícius Jr. SsO|Lamine Yamal SrO|Jude Bellingham SnL|Thibaut Courtois RnL|Pedri LpO|Harry Kane RsL|Michael Olise SrO|Ousmane Dembélé SnL|Vitinha SpO|Gianluigi Donnarumma SsL|Gabriel Magalhães SsO|Bruno Fernandes RnL|Khvicha Kvaratskhelia LsO|Nuno Mendes SrO|Willian Pacho SwR|Lionel Messi DrO|Virgil van Dijk SsO|Declan Rice SsO|William Saliba SsO|Cole Palmer SnL|Raphinha SsO|Jan Oblak SsO|Joshua Kimmich RpO|Luis Díaz LpO|Achraf Hakimi LpO|João Neves LpO|Victor Osimhen HpL|Alisson SsO|Bukayo Saka SrO|Alexis Mac Allister RsO|Rúben Dias SsO|Federico Valverde LsO|Robert Lewandowski RsO|Lautaro Martínez SsO|Kevin De Bruyne RwR|Nicolò Barella RpO|Mike Maignan SwO|Jamal Musiala DnL|Gregor Kobel RsO|Dayot Upamecano SwO|Jonathan Tah SsO|Nico Schlotterbeck HnL|Marquinhos LpO|Cristiano Ronaldo SsL|Florian Wirtz DnL|Martin Ødegaard HpO|Alexander Isak HnL|Moisés Caicedo LrR|Ryan Gravenberch SnL|Josko Gvardiol SsO|Viktor Gyökeres RsO|Bruno Guimarães SsO|Emiliano Martínez RsL|Enzo Fernández LsO|Julián Álvarez LpO|Frenkie de Jong HpL|Antonio Rüdiger SsL|Jules Koundé SpO|Nico Williams LpO|Pau Cubarsí LnO|Joan García DsO|Alessandro Bastoni RsL|Hakan Çalhanoğlu SsO|Rafael Leão SnL|Scott McTominay SsO|Federico Dimarco RsO|Gleison Bremer SsO|Manuel Neuer RsO|Désiré Doué SrO|Fabián Ruiz RpL|Tijjani Reijnders SpO|Omar Marmoush SsO|Sandro Tonali LpO|Aurélien Tchouaméni SsO|Éder Militão SsO|Dani Olmo RpO|Antoine Griezmann RpO|Marcus Thuram SsO|Luka Modrić RpO|Lucas Chevalier SsO|Dominik Szoboszlai SsL|Cristian Romero SsO|Uğurcan Çakır SsO|Phil Foden SpO|Martín Zubimendi SpO|Micky van de Ven RsL|João Pedro SpO|Xavi Simons SrR|Hugo Ekitiké SpL|Granit Xhaka LsO|Trent Alexander-Arnold SsO|Gavi LpO|Alex Baena SpO|Mikel Oyarzabal RpL|Isco LsO|Unai Simón SsO|Yann Sommer SsO|Alessandro Buongiorno SsL|Dušan Vlahović SsO|Charles De Ketelaere SpL|Paulo Dybala SpO|Mile Svilar DsO|Adrien Rabiot DsL|Nico Paz SpO|Manuel Locatelli SsO|Alphonso Davies SsO|Serge Gnabry DrO|Mason Greenwood SpO|Bernardo Silva RpO|Kingsley Coman RsO|Jack Grealish SsO|Lucas Paquetá SpO|Thomas Partey SwO|James Maddison RpO|Reece James SsR|Yan Diomandé SsO|Rodrygo SpO|Eduardo Camavinga SpO|Cody Gakpo SpL|Jurriën Timber SsO|Eberechi Eze SpO|Matheus Cunha SsO|Ronald Araújo SsL|Leroy Sané RpO|David Raya RpO|Ollie Watkins SsO|Bryan Mbeumo RrO|Dean Huijsen DpL|Marcus Rashford SpL|Christian Pulisic RpO|Alejandro Grimaldo SpO|Romelu Lukaku HwR|Julian Brandt RsO|Konrad Laimer RpL|Denzel Dumfries HwO|Eric García SpO|John Stones RsO|Rayan Cherki LrR|Jérémy Doku SsO|Kai Havertz HpL|Esteban Lepaul SnO|Anthony Gordon RnL|Rasmus Højlund RsO|João Palhinha SsO|Marc Cucurella LrO|Alejandro Balde SpO|Warren Zaïre-Emery SsO|Ben White SsO|Mikel Merino SsL|Estêvão LnO|Nico O'Reilly SnL|Matheus Nunes SpO|İlkay Gündoğan RsO|Kobbie Mainoo LsR|Josip Stanišić SsO|Riccardo Calafiori LsO|Samu Omorodion SsO|Rico Lewis LrR|Ferran Torres SpO|Mauro Icardi SsO|Arda Güler SnO|Fermín López SpO|Endrick LsR|Leandro Trossard RpO|Gabriel Jesus HpO|Kenan Yıldız SsO").split('|').forEach(q => { const i = q.lastIndexOf(' '); S[q.slice(0, i)] = q.slice(i + 1); });
  const R = RUT.REAL, up = (n, o) => { R[n] = Object.assign({}, R[n], o); };
['Erling Haaland', 'Erling Braut Haaland'].forEach(n => up(n, { style: 'buzz', cut: 'buzz', hair: '#ad9160', beard: false, full: false, band: null }));      // v459 (JODIO): a blond buzz cut
  up('Jude Bellingham', { style: 'curlfade', cut: 'curltop', hair: '#1a120d', beard: false, full: false, skin: '#bd8558', eye: '#4a2c18' }); if (RUT.SKIN) RUT.SKIN['Jude Bellingham'] = '#bd8558';      // v459: more hair on top, lighter and longer in the face than Mbappé
  // v457 (JODIO: go and look at their faces): Messi, Mbappé and Dembélé, from this season's pictures
  up('Lionel Messi', { style: 'fade', cut: 'swept', hair: '#1f1712', beard: true, full: true, beardC: '#3b2519', skin: '#e2ae88', eye: '#5b3d22' }); up('Kylian Mbappé', { style: 'curlfade', cut: 'coil', hair: '#15110f', beard: false, full: false, skin: '#9a6743', eye: '#3a2416' }); up('Ousmane Dembélé', { style: 'curlfade', cut: 'coil', hair: '#120e0c', beard: 'goatee', full: false, skin: '#6a432b', eye: '#2c1a10' });
  if (RUT.SKIN) { RUT.SKIN['Lionel Messi'] = '#e2ae88'; RUT.SKIN['Kylian Mbappé'] = '#9a6743'; RUT.SKIN['Ousmane Dembélé'] = '#6a432b'; }
  RUT.FACE = { 'Erling Haaland': { hw: 0, hh: -1.1 }, 'Jude Bellingham': { ex: 0.33, ew: 0.15, eh: 0.08, by: 0.28, bw: 0.034, bt: -0.02, nw: 0.066, mw: 0.22, lu: 0.05, ll: 0.065 }, 'Lionel Messi': { ex: 0.33, ew: 0.155, eh: 0.082, by: 0.27, bw: 0.034, bt: -0.05, nw: 0.055, mw: 0.2, lu: 0.035, ll: 0.045 }, 'Kylian Mbappé': { ex: 0.36, ew: 0.16, eh: 0.086, by: 0.29, bw: 0.026, bt: -0.07, nw: 0.09, nrx: 1.45, mw: 0.25, lu: 0.06, ll: 0.085, my: -0.5 }, 'Ousmane Dembélé': { ex: 0.37, ew: 0.165, eh: 0.09, by: 0.31, bw: 0.026, bt: -0.03, nw: 0.08, nrx: 1.3, mw: 0.23, lu: 0.065, ll: 0.09, my: -0.5 } };
  up('Marc Cucurella', { style: 'long', cut: 'bigcurl' }); up('Anthony Gordon', { cut: 'mop' }); })();

/* v458 (JODIO): how the Icons and Heroes look, from the looks part of RUT.LEGENDS: hair, colour, beard (0 none, 1 stubble, 2 short, 3 full, 4 goatee, 5 moustache), skin. */
(function () { const R = RUT.REAL, S = { P: '#f2d1bd', F: '#ebbd9c', L: '#dfae88', T: '#c98f63', M: '#94613e', D: '#6c432a', X: '#4a2b1b' }, H = { k: '#15110f', d: '#2a1c14', b: '#43291a', m: '#66432a', l: '#8c6239', s: '#b18a55', y: '#d6b577', r: '#8a4423', g: '#77706a' };
  const C = { z: ['buzz', 'buzz'], b: ['bald', null], k: ['curlfade', 'coil'], u: ['curly', 'curly'], l: ['long', 'long'], t: ['bun', 'tied'], L: ['dreads', 'locs'], c: ['short', 'crop'], w: ['short', 'mop'], s: ['short', 'sidepart'], m: ['short', 'mop'], q: ['fade', 'quiff'], d: ['bun', 'tied'], p: ['short', 'sidepart'], a: ['afro', 'afro'], r: ['dreads', 'cornrows'], U: ['long', 'bigcurl'], M: ['fade', 'mohawk'] };
  for (const k in RUT.LEGENDS || {}) RUT.LEGENDS[k].split('\n').forEach(l => { const q = l.split('|'), w = q[6], c = C[w[0]], b = +w[2]; R[q[0]] = { style: c[0], cut: c[1], bald: c[0] === 'bald', hair: H[w[1]], skin: S[w[3]], beard: b === 5 ? 'tache' : b === 4 ? 'goatee' : b > 1, full: b === 3 }; (RUT.SKIN = RUT.SKIN || {})[q[0]] = S[w[3]]; if (RUT.HEIGHTS) RUT.HEIGHTS[q[0]] = +q[7]; }); })();

/* v482 (JODIO): Olise: twisted rows combed back with a low fade, the locs tied high at the back, a small goatee. */
(function () { const R = RUT.REAL; R['Michael Olise'] = Object.assign({}, R['Michael Olise'], { style: 'fade', cut: 'loctail', locProfile: null, hair: '#1a1310', skin: '#a8714c', beard: 'goatee', full: false }); if (RUT.SKIN) RUT.SKIN['Michael Olise'] = '#a8714c'; })();
