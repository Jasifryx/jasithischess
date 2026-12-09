/* Training content. Moves are SAN; {braces} are coach notes shown after that move. */
window.TRAINER_DATA = {

OPENINGS: [
 { id:'london', name:'London System', side:'w', tag:'Your White system',
   blurb:'Same setup against almost anything: d4, Bf4, e3, Nf3, c3, Nbd2, Bd3. The bishop goes out to f4 before e3 locks it in.',
   lines:[
    { id:'l-classic', name:'vs …d5 & …e6 (main setup)', moves:'1.d4 {Claim the centre with the d-pawn.} d5 2.Bf4 {The London move: get the dark-squared bishop out before e3 shuts it in.} Nf6 3.e3 {Now the f1-bishop can come out too.} e6 4.Nf3 c5 5.c3 {The pyramid d4-c3-e3: rock solid, and the bishop has c2 to retreat to.} Nc6 6.Nbd2 Bd6 7.Bg3 {Don\'t trade on d6 to help Black develop — keep the bishop with Bg3.} O-O 8.Bd3 {Bishop aims at h7. Next: castle, then Ne5 and Qe2 or a kingside push.}' },
    { id:'l-qb6', name:'vs …c5 and …Qb6 (b2 attack)', moves:'1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 {Black hits b2, which your bishop left behind.} 5.Qb3 {Simplest answer: offer the queen trade. If Black takes, your a-pawn recaptures towards the centre.} c4 6.Qc2 Bf5 {Attacking your queen.} 7.Qc1 {The queen still guards b2. Next Nd2, Ngf3 and e4 at the right moment.} e6 8.Nd2' },
    { id:'l-kid', name:'vs King\'s Indian setup (…g6)', moves:'1.d4 Nf6 2.Bf4 g6 3.e3 Bg7 4.Nf3 O-O 5.Be2 {Against …g6 the bishop is better on e2: the long diagonal is closed anyway.} d6 6.h3 {Gives the f4-bishop a home on h2 so …Nh5 can never trap or trade it.} Nbd7 7.O-O {Then c4 and Nc3 to fight for e4.}' },
    { id:'l-bf5', name:'vs the mirror (…Bf5)', moves:'1.d4 d5 2.Bf4 Bf5 {Black copies you.} 3.e3 e6 4.c4 {When Black\'s bishop leaves c8, b7 gets weak: c4 and Qb3 hit it.} Nf6 5.Nc3 Bb4 6.Qb3 {Pressure on b7 and the pinned knight.}' }
   ]},
 { id:'caro', name:'Caro-Kann', side:'b', tag:'Your answer to 1.e4',
   blurb:'1…c6 and 2…d5. The same idea as your London: get the light-squared bishop out to f5 before …e6 locks it in.',
   lines:[
    { id:'c-adv', name:'Advance (3.e5)', moves:'1.e4 c6 {Prepare …d5 with the c-pawn backing it up.} 2.d4 d5 3.e5 {White grabs space.} Bf5 {The key Caro move: bishop out BEFORE …e6.} 4.Nf3 e6 5.Be2 c5 {Strike at the base of White\'s chain on d4.} 6.Be3 cxd4 7.Nxd4 Ne7 {Heading for c6 or g6, hitting e5.} 8.O-O Nbc6' },
    { id:'c-class', name:'Classical (3.Nc3 dxe4)', moves:'1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 {Develop with tempo on the knight.} 5.Ng3 Bg6 6.h4 {White tries to trap or weaken the bishop.} h6 {Make a hole for the bishop on h7.} 7.Nf3 Nd7 8.h5 Bh7 9.Bd3 Bxd3 {Trade off White\'s best attacking piece.} 10.Qxd3 e6 {Solid. Next …Ngf6, …Be7 or …Qc7, and castle.}' },
    { id:'c-exch', name:'Exchange (3.exd5)', moves:'1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Bd3 Nc6 5.c3 Nf6 6.Bf4 {White plays a London with an extra tempo — still fine for you.} Bg4 {Bishop out again, pinning nothing yet but eyeing d1.} 7.Qb3 {Hitting b7.} Qd7 {Simple defence. You\'ll follow with …e6 and …Bd6.}' },
    { id:'c-panov', name:'Panov (4.c4)', moves:'1.e4 c6 2.d4 d5 3.exd5 cxd5 4.c4 {White goes for an isolated d-pawn.} Nf6 5.Nc3 e6 6.Nf3 Be7 {Calm development. Blockade d5 and aim at the isolated pawn later.}' }
   ]},
 { id:'slav', name:'Slav Defence', side:'b', tag:'Your answer to 1.d4',
   blurb:'1…d5 and 2…c6. Same pawn shape as the Caro-Kann, same plan: bishop to f5, then …e6.',
   lines:[
    { id:'s-main', name:'Main line (4.Nc3 dxc4)', moves:'1.d4 d5 2.c4 c6 {Defend d5 with a pawn and keep the c8-bishop\'s diagonal open.} 3.Nf3 Nf6 4.Nc3 dxc4 {Take the pawn: White has to spend time getting it back.} 5.a4 {Stops …b5 holding the pawn.} Bf5 {Bishop out before …e6, as always.} 6.e3 e6 7.Bxc4 Bb4 8.O-O O-O' },
    { id:'s-exch', name:'Exchange Slav', moves:'1.d4 d5 2.c4 c6 3.cxd5 cxd5 {Symmetrical. Develop and copy sensibly.} 4.Nc3 Nf6 5.Bf4 Nc6 6.e3 Bf5' },
    { id:'s-london', name:'Against the London', moves:'1.d4 d5 2.Bf4 Nf6 3.e3 c6 {Slav shape against the London.} 4.Nf3 Bf5 {Mirror White: your bishop gets out too.} 5.c4 e6 6.Nc3 Nbd7 {Solid. …Be7 or …Bb4 and castle next.}' }
   ]},
 { id:'italian', name:'Italian Game', side:'w', tag:'Know it',
   blurb:'The most common 1.e4 e5 opening at club level. Useful to recognise from both sides.',
   lines:[
    { id:'i-giuoco', name:'Giuoco Pianissimo', moves:'1.e4 e5 2.Nf3 {Attack e5.} Nc6 {Defend it.} 3.Bc4 {Bishop aims at f7, Black\'s weakest square.} Bc5 4.c3 {Preparing d4 one day.} Nf6 5.d3 d6 6.O-O O-O 7.Re1 a6 {A slow manoeuvring game.}' }
   ]},
 { id:'ruy', name:'Ruy Lopez', side:'w', tag:'Know it',
   blurb:'3.Bb5 — pressure on the knight that defends e5. One of the oldest and deepest openings.',
   lines:[
    { id:'r-closed', name:'Closed Ruy Lopez', moves:'1.e4 e5 2.Nf3 Nc6 3.Bb5 {The Ruy Lopez: hit the defender of e5.} a6 {Ask the bishop.} 4.Ba4 Nf6 5.O-O Be7 6.Re1 b5 7.Bb3 d6 8.c3 O-O {Main line: White prepares d4, Black keeps e5.}' }
   ]},
 { id:'qgd', name:'Queen\'s Gambit Declined', side:'w', tag:'Know it',
   blurb:'2.c4 offers a pawn to pull Black\'s d-pawn away from the centre; 2…e6 keeps it.',
   lines:[
    { id:'q-ortho', name:'Orthodox', moves:'1.d4 d5 2.c4 {Not a real gambit: Black can\'t keep the pawn.} e6 {Declined: hold d5.} 3.Nc3 Nf6 4.Bg5 Be7 5.e3 O-O 6.Nf3 h6 7.Bh4 b6 {Tartakower: …Bb7 next.}' }
   ]},
 { id:'sicilian', name:'Sicilian Najdorf', side:'b', tag:'Know it',
   blurb:'The sharpest answer to 1.e4. Recognise the shape: …c5, …d6, …a6.',
   lines:[
    { id:'n-main', name:'Open Sicilian to …a6', moves:'1.e4 c5 {Fight for d4 from the side.} 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6 {The Najdorf: control b5, keep options of …e5 or …e6.}' }
   ]},
 { id:'traps', name:'Traps to know', side:'w', tag:'Don\'t fall for these',
   blurb:'Short lines that win games at club level — learn them so they never happen to you.',
   lines:[
    { id:'t-scholar', name:'Stopping Scholar\'s Mate', side:'b', moves:'1.e4 e5 2.Bc4 Nc6 3.Qh5 {Threat: Qxf7 mate.} g6 {Block the queen\'s line to f7… and attack her.} 4.Qf3 {Threat again on f7.} Nf6 {Knight covers the threat and develops. White\'s queen will be kicked around.}' },
    { id:'t-fried', name:'Fried Liver Attack', side:'w', moves:'1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.Ng5 {Double attack on f7.} d5 5.exd5 Nxd5 {A mistake — 5…Na5 is correct.} 6.Nxf7 {Sacrifice!} Kxf7 7.Qf3+ {Fork-like pressure on f-file and d5.} Ke6 8.Nc3 {Black\'s king is stuck in the centre.}' },
    { id:'t-fools', name:'Fool\'s Mate (don\'t weaken f2/g2)', side:'b', moves:'1.f3 {Weakens the e1-h4 diagonal.} e5 2.g4 Qh4# {The fastest checkmate possible.}' }
   ]}
],

ENDGAMES: [
 { id:'kqk', name:'Queen mates the king', goal:'mate', limit:25, fen:'8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
   lesson:'Use the queen to fence the king in like a box, a knight\'s move away from it. Shrink the box each move. When the king is on the edge, STOP shrinking — bring your own king up, then mate. Every move, check: does the black king have a legal move? If not and it isn\'t in check, that\'s stalemate (a draw).' },
 { id:'krk', name:'Rook mates the king', goal:'mate', limit:40, fen:'8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
   lesson:'1) Cut the king off with the rook along a rank or file. 2) Walk your king up until the kings face each other (opposition). 3) Then give a rook check — the king must step back. If the kings aren\'t facing each other, make a waiting move with the rook along its line. Repeat until the king is on the edge, then mate with the kings in opposition.' },
 { id:'ladder', name:'Two-rook ladder mate', goal:'mate', limit:15, fen:'8/8/3k4/8/8/8/8/RR4K1 w - - 0 1',
   lesson:'Rooks take turns: one holds a rank, the other checks on the next rank, pushing the king one row back each time. If the king gets near a rook, move that rook to the far side of the board and keep laddering.' },
 { id:'kpk-win', name:'King + pawn: take the opposition', goal:'promote', limit:20, fen:'8/8/4k3/8/8/4K3/4P3/8 w - - 0 1',
   lesson:'Your king leads, the pawn follows. Take the opposition: put your king directly in front of the enemy king with one square between, when it\'s THEIR move. Then they must step aside and your king goes forward. Get your king to the 6th rank in front of the pawn and it always wins.' },
 { id:'kpk-draw', name:'King + pawn: hold the draw', goal:'draw', limit:25, fen:'8/4k3/8/8/4P3/4K3/8/8 b - - 0 1',
   lesson:'You\'re Black. Stay in front of the pawn. When the white king comes up, meet it face-to-face (take the opposition). When the pawn reaches your 7th rank with check, step to the back rank DIRECTLY in front of it — then White must stalemate you or give up the pawn.' },
 { id:'square', name:'Rule of the square', goal:'draw', limit:10, fen:'7k/8/8/8/p7/8/8/3K4 w - - 0 1',
   lesson:'Draw a square from the pawn to its queening square. If your king can step inside that square, it catches the pawn. Here the pawn on a4 makes the square a4-d4-d1-a1, and your king is already inside: go and take it.' },
 { id:'kbb', name:'Two bishops mate', goal:'mate', limit:25, fen:'8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1',
   lesson:'Place the bishops side by side so their diagonals form a wall the king can’t cross. Use your king to take squares, push the enemy king to a corner, and mate with the bishops while your king guards the escape squares. Watch out for stalemate.' },
 { id:'kbn', name:'Bishop + knight mate', goal:'mate', limit:40, fen:'8/8/8/4k3/8/8/8/1N2KB2 w - - 0 1',
   lesson:'The hardest basic mate. You can only mate in a corner of the SAME colour as your bishop. 1) Drive the king to the edge with king, knight and bishop together. 2) If it runs to the wrong corner, chase it along the edge with the "W" knight manoeuvre (knight goes in a W shape: f7–e5–d7–c5…) while the bishop seals squares. Take your time — 33 moves is enough from any position.' },
 { id:'lucena', name:'Lucena: build a bridge', goal:'promote', limit:25, fen:'1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
   lesson:'The most important rook ending. 1) Check the king away one more file (Rd1+). 2) Lift your rook to the 4th rank (Rd4!). 3) Walk your king out; when the checks start, block with the rook on the 4th rank — the "bridge" — and the pawn promotes.' },
 { id:'philidor', name:'Philidor: third-rank defence', goal:'draw', limit:25, fen:'3k4/8/7r/3PK3/8/8/8/R7 b - - 0 1',
   lesson:'You\'re Black. Keep your rook on your 3rd rank (here the 6th) so the white king can\'t come forward. The moment White pushes the pawn to that rank, swing your rook to the back and check the king from behind — it has nowhere to hide.' }
],

/* Starter puzzles (work offline). Solutions are full UCI lines; you play the even plies. */
PUZZLES: [
 {id:'s01',fen:'6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',moves:'d1d8',themes:['mateIn1','backRankMate'],rating:500},
 {id:'s02',fen:'6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',moves:'g5f7',themes:['mateIn1','smotheredMate'],rating:700},
 {id:'s03',fen:'3r2k1/8/8/8/8/8/5PPP/6K1 b - - 0 1',moves:'d8d1',themes:['mateIn1','backRankMate'],rating:500},
 {id:'s04',fen:'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',moves:'h5f7',themes:['mateIn1','opening'],rating:600},
 {id:'s05',fen:'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2',moves:'d8h4',themes:['mateIn1','opening'],rating:500},
 {id:'s06',fen:'q3k3/8/8/1N6/8/8/8/4K3 w - - 0 1',moves:'b5c7 e8d7 c7a8',themes:['fork'],rating:700},
 {id:'s07',fen:'4k3/8/2n1b3/8/3PP3/8/8/4K3 w - - 0 1',moves:'d4d5 c6a5 d5e6',themes:['fork'],rating:800},
 {id:'s08',fen:'1r2k3/8/8/8/8/8/8/Q3K3 w - - 0 1',moves:'a1h8 e8f7 h8b8',themes:['fork'],rating:900},
 {id:'s09',fen:'4k3/5ppp/8/8/1n6/8/5PPP/R3K3 b - - 0 1',moves:'b4c2 e1d2 c2a1',themes:['fork'],rating:700},
 {id:'s10',fen:'4k3/3q4/8/8/P7/8/8/5BK1 w - - 0 1',moves:'f1b5 d7b5 a4b5',themes:['pin'],rating:900},
 {id:'s11',fen:'2q5/8/4k3/8/8/8/8/4KB2 w - - 0 1',moves:'f1h3 e6d6 h3c8',themes:['skewer'],rating:900},
 {id:'s12',fen:'4k3/8/8/8/8/2q5/4N3/4R1K1 w - - 0 1',moves:'e2c3',themes:['discoveredAttack'],rating:1000,n:1},
 {id:'s13',fen:'r3k3/8/8/3n4/8/8/8/3QK3 w - - 0 1',moves:'d1d5',themes:['hangingPiece'],rating:500,n:1,first:'d1d5'},
 {id:'s14',fen:'r6k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1',moves:'b3g8 a8g8 h6f7',themes:['mateIn2','smotheredMate'],rating:1300},
 {id:'s15',fen:'k7/8/1K6/8/8/8/8/6Q1 w - - 0 1',moves:'g1g8',themes:['mateIn1','endgame'],rating:500}
],


/* Opening ideas: the plans behind the moves */
IDEAS: {
 london: [
  'Same setup every game: d4, Bf4, e3, Nf3, c3, Nbd2, Bd3, castle. You don’t need to memorise much — learn the plans.',
  'The pawn pyramid d4–c3–e3 makes your centre almost impossible to break. Your pieces sit behind it safely.',
  'Plan A (kingside attack): Ne5, then f4 or Qf3/Qh5 and Rf3–h3. Your Bd3 and Bf4 both aim at Black’s king.',
  'Plan B (central break): e3–e4 once your pieces are out, opening the position for your bishops.',
  'Keep your dark-squared bishop: if Black plays …Bd6, answer Bg3 (not Bxd6) so the bishop survives.',
  'Watch b2: when your bishop leaves c1, …Qb6 hits b2. Qb3 or Qc2/Qc1 are the usual answers.'
 ],
 caro: [
  'Black’s idea: a rock-solid centre with …c6 and …d5, then the light-squared bishop comes out to f5 or g4 BEFORE …e6.',
  'Your pawn structure (c6/d5/e6) means very few weaknesses — the Caro-Kann is famous for good endgames.',
  'Main pawn break: …c5 against White’s d4 (especially in the Advance), and sometimes …e5 in quieter lines.',
  'Typical setup after the opening: …Nd7, …Ngf6, …e6, …Be7 or …Bd6, castle short, …Qc7.',
  'Against the Advance (3.e5): hit the chain with …c5 and pressure d4 with …Nc6, …Qb6 and …Ne7–f5.'
 ],
 slav: [
  'The Slav is the Caro-Kann against 1.d4: protect d5 with …c6 and keep the c8-bishop free to come to f5.',
  'If White plays c4, you can take on c4 (…dxc4) and make White spend time getting the pawn back.',
  'Typical setup: …Nf6, …Bf5, …e6, …Nbd7, …Be7 or …Bd6, castle — very similar to your Caro-Kann positions.',
  'Main breaks: …c5 or …e5 once you’re fully developed. Don’t rush them.',
  'Against the London, mirror White: your bishop comes out to f5 too, then …e6 and …Nbd7.'
 ],
 italian: [
  'White aims the bishop at f7, the weakest point in Black’s camp (only the king defends it).',
  'Slow plan: c3 and d3, then d4 later, often with Re1 and Nbd2–f1–g3 manoeuvres.',
  'Both sides usually castle short; the fight is about the d4/d5 breaks and kingside pressure.'
 ],
 ruy: [
  'The bishop on b5 pressures the c6-knight, the main defender of e5 — an indirect attack on Black’s centre.',
  '…a6 and …b5 kick the bishop to b3, where it still aims at f7.',
  'White’s plan: c3 and d4 to build a big centre; Black holds e5 and plays on the queenside.'
 ],
 qgd: [
  'White offers the c-pawn to pull Black’s d-pawn off the centre; Black declines with …e6 and holds d5.',
  'Black’s problem piece is the c8-bishop (blocked by e6). Plans like …b6 and …Bb7 solve that.',
  'White often pins the f6-knight with Bg5 and plays for pressure on the c-file (minority attack: b4–b5).'
 ],
 sicilian: [
  'Black fights for d4 from the side with …c5, creating an unbalanced game where both sides can win.',
  'White gets faster development and attacking chances; Black gets the half-open c-file and a central pawn majority.',
  '…a6 (Najdorf) controls b5 and prepares …e5 or …e6 and …b5 queenside expansion.'
 ],
 traps: [
  'Most early traps punish one of three things: a weak f7/f2 square, an undefended piece, or the queen coming out too early.',
  'Before every move in the opening ask: what is my opponent threatening? Checks and captures first.',
  'Develop knights before bishops, castle early, and don’t move the same piece twice without a reason.'
 ]
},
PLANS: {
 'l-classic': 'Castle, then choose: Ne5 + f4 for a kingside attack, or Qe2 and e4 to open the centre. If Black trades on d4, recapture with the e-pawn.',
 'l-qb6': 'Your queen covers b2. Finish development with Nd2, Ngf3, Be2 or Bd3, then castle. Watch for …Nh5 hitting your f4-bishop — h3 gives it a home on h2.',
 'l-kid': 'Black wants …e5. Answer with c4 and Nc3 to fight for e4, and keep the bishop on f4/h2 so …e5 never comes for free.',
 'l-bf5': 'Keep pressure on b7 with Qb3. If Black defends with …Qc8 or …Qb6, develop and castle — you have the easier position.',
 'c-adv': 'Keep hitting d4 with …Nc6, …Qb6 and …Nf5. White will push on the kingside with g4 sometimes — be ready with …h5 or …Bg6.',
 'c-class': 'Castle (usually queenside after …Qc7 and …O-O-O, or kingside), play …Ngf6 and …Be7, and break with …c5 later. Solid and safe.',
 'c-exch': 'Finish with …e6, …Bd6 and …O-O. Minority attack with …b5–b4 is a typical plan against White’s c3 pawn.',
 'c-panov': 'White has an isolated d-pawn. Blockade it on d5 with a knight, trade pieces, and the pawn becomes a weakness in the endgame.',
 's-main': 'Black castles and plays …Nbd7, …Qe7 and …e5 to free the position. Your bishop on f5 is already the good piece.',
 's-exch': 'Symmetrical structure: develop, castle, and fight for the open c-file with …Rc8. Copying is fine as long as you watch for tactics.',
 's-london': 'Finish with …Be7 or …Bd6 and castle. Later …c5 or …Ne4 give you active play.',
 'i-giuoco': 'Both sides manoeuvre: White with Nbd2–f1–g3 and h3, Black with …Ba7 and …Ne7–g6. The d4 break decides the game.',
 'r-closed': 'White plays h3 and d4; Black answers …Na5 and …c5 or …Bb7. A long, strategic fight.',
 'q-ortho': 'Black develops with …Bb7 and …Nbd7, then breaks with …c5. White aims for a minority attack or central e4.',
 'n-main': 'Choose your setup: …e5 (gain space) or …e6 (solid), then …b5 and …Bb7. Keep your king safe — White will often attack it.',
 't-scholar': 'White’s queen is out too early. Keep developing with …Bg7, …O-O and …d6 — you’ll gain time chasing the queen.',
 't-fried': 'White is attacking but down a piece. As Black, remember 5…Na5! instead of 5…Nxd5 avoids all of this.',
 't-fools': 'Never weaken the e1–h4 diagonal (f3 + g4) in the opening. As Black, if White plays like this, look for …Qh4#.'
},

/* Middlegame tactics course */
TACTICS: [
 { id: 'fork', name: 'Forks', angle: 'fork', what: 'One piece attacks two (or more) enemy pieces at once. The opponent can only save one. Knights are the best forkers because they jump and their attack is hard to see.',
   spot: ['Look for squares where your knight would hit the king and another piece.', 'Pieces on the same colour square as a knight’s jump are fork targets.', 'A fork with check is the strongest: the king must move first.'],
   ex: { fen: 'q3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', moves: 'b5c7 e8d7 c7a8', say: ['Nc7+ forks the king and queen.', 'The king has to move…', '…and the queen falls.'] } },
 { id: 'pin', name: 'Pins', angle: 'pin', what: 'A piece can’t move because a more valuable piece (often the king) is behind it on the same line. Pinned pieces are frozen — attack them again to win them.',
   spot: ['Look for enemy pieces lined up with their king or queen on a file, rank or diagonal.', 'Once something is pinned, pile up on it: attack it with pawns or more pieces.', 'A piece pinned to the king can’t legally move at all.'],
   ex: { fen: '4k3/3q4/8/8/P7/8/8/5BK1 w - - 0 1', moves: 'f1b5 d7b5 a4b5', say: ['Bb5 pins the queen to the king — and the bishop is protected.', 'The queen has to take…', '…and you win the queen for a bishop.'] } },
 { id: 'skewer', name: 'Skewers', angle: 'skewer', what: 'The reverse of a pin: you attack a valuable piece, it moves out of the way, and you take the piece behind it.',
   spot: ['Look for the king or queen in front of another piece on an open line.', 'Bishops, rooks and queens make skewers.', 'Checks are the best skewers — the king must step aside.'],
   ex: { fen: '2q5/8/4k3/8/8/8/8/4KB2 w - - 0 1', moves: 'f1h3 e6d6 h3c8', say: ['Bh3+ checks the king along the diagonal…', '…the king steps off the line…', '…and the queen behind it falls.'] } },
 { id: 'disc', name: 'Discovered attacks', angle: 'discoveredAttack', what: 'Move one piece out of the way to uncover an attack by the piece behind it. The moving piece can make its own threat at the same time — two threats in one move.',
   spot: ['Find your rooks, bishops and queen hiding behind your own pieces.', 'Ask: if this piece moved, what would the one behind it attack?', 'Discovered check is the most powerful version.'],
   ex: { fen: '4k3/8/8/8/8/2q5/4N3/4R1K1 w - - 0 1', moves: 'e2c3', say: ['Nxc3+ takes the queen and uncovers a check from the rook — Black can’t take back.'] } },
 { id: 'backrank', name: 'Back-rank mates', angle: 'backRankMate', what: 'A king trapped behind its own pawns on the back rank gets mated by a rook or queen. Very common at every level.',
   spot: ['Is the enemy king on the back rank with all three pawns in front of it?', 'Is the back rank only defended by one piece? Deflect or trade it.', 'Give your own king a square (h3/h6) once the position opens.'],
   ex: { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', moves: 'd1d8', say: ['Rd8# — the king is boxed in by its own pawns.'] } },
 { id: 'smother', name: 'Decoy & smothered mate', angle: 'smotheredMate', what: 'Lure (decoy) a piece onto a square where it blocks its own king, then a knight mates a king smothered by its own pieces.',
   spot: ['Kings in the corner surrounded by their own pieces are smothered-mate targets.', 'A queen sacrifice on g8 (or g1) can force a rook to block the king in.', 'Knights on f7/h6 (or f2/h3) are key.'],
   ex: { fen: 'r6k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1', moves: 'b3g8 a8g8 h6f7', say: ['Qg8+! The king can’t take (the knight guards g8)…', '…so the rook must, blocking its own king…', '…Nf7# — smothered mate.'] } },
 { id: 'defender', name: 'Removing the defender', angle: 'capturingDefender', what: 'If a piece or square is only held by one defender, capture or chase away that defender — then take what it was guarding.',
   spot: ['For each enemy piece, ask: who defends it? If only one piece, that defender is a target.', 'Trading a bishop for the knight that guards h7 is a classic attacking idea.', 'Count attackers and defenders before you capture.'] },
 { id: 'deflect', name: 'Deflection', angle: 'deflection', what: 'Force an enemy piece away from an important job (guarding a square or a piece), usually with a capture or check it must answer.',
   spot: ['Find enemy pieces doing an important job — guarding the back rank, a piece, or a mating square.', 'Can you attack them with check or offer a piece they must take?', 'Overloaded pieces (doing two jobs) are the easiest to deflect.'] },
 { id: 'attract', name: 'Attraction', angle: 'attraction', what: 'Sacrifice a piece to pull the enemy king (or another piece) onto a bad square, where you then fork it, check it or mate it.',
   spot: ['Look for checks that pull the king forward into the open.', 'A king pulled onto a knight-fork square is a common pattern.', 'Ask what happens after the king takes — is there a follow-up check?'] },
 { id: 'trapped', name: 'Trapped pieces', angle: 'trappedPiece', what: 'A piece with no safe squares can be won by simply attacking it. Bishops and knights on the edge are easy to trap.',
   spot: ['Count the escape squares of enemy pieces that went deep into your half.', 'Pawns are great at trapping: a pawn attack on a trapped piece wins it.', 'Don’t grab pawns with your queen or bishop where they can be shut in.'] },
 { id: 'zwisch', name: 'In-between moves', angle: 'intermezzo', what: 'Before making the "obvious" recapture, play a stronger in-between move first (a check or a bigger threat), then recapture.',
   spot: ['Before recapturing, check every check and every threat you have.', 'If your opponent must answer your threat, the recapture will still be there.', 'Also watch for your opponent’s in-between moves when you trade.'] },
 { id: 'double', name: 'Double check', angle: 'doubleCheck', what: 'Two pieces give check at once (usually a discovered check where the moving piece also checks). The king MUST move — no blocks, no captures.',
   spot: ['Look for a piece that can move with check while uncovering another check.', 'Double check is often followed by mate, even against a well-defended king.', 'It works even if the moving piece is "hanging".'] }
],


/* Famous games for "Guess the move". You play the winner's moves. */
MASTERS: [
 { id: 'opera', name: 'The Opera Game', players: 'Paul Morphy vs Duke Karl & Count Isouard', year: 1858, side: 'w', about: 'Morphy develops with tempo, sacrifices to open lines and finishes with a famous queen sacrifice.',
   moves: '1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8#' },
 { id: 'reti', name: 'Réti’s quick win', players: 'Richard Réti vs Savielly Tartakower', year: 1910, side: 'w', about: 'A Caro-Kann gone wrong: a queen sacrifice and a double check end it in 11 moves.',
   moves: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nf6 5.Qd3 e5 6.dxe5 Qa5+ 7.Bd2 Qxe5 8.O-O-O Nxe4 9.Qd8+ Kxd8 10.Bg5+ Kc7 11.Bd8#' },
 { id: 'legal', name: 'Légal’s mate', players: 'Kermur de Légal vs Saint Brie', year: 1750, side: 'w', about: 'The original queen sacrifice trap: the pinned knight was never really pinned.',
   moves: '1.e4 e5 2.Nf3 d6 3.Bc4 Bg4 4.Nc3 g6 5.Nxe5 Bxd1 6.Bxf7+ Ke7 7.Nd5#' },
 { id: 'immortal', name: 'The Immortal Game', players: 'Adolf Anderssen vs Lionel Kieseritzky', year: 1851, side: 'w', about: 'Anderssen gives up both rooks, a bishop and his queen — and mates with three minor pieces.',
   moves: '1.e4 e5 2.f4 exf4 3.Bc4 Qh4+ 4.Kf1 b5 5.Bxb5 Nf6 6.Nf3 Qh6 7.d3 Nh5 8.Nh4 Qg5 9.Nf5 c6 10.g4 Nf6 11.Rg1 cxb5 12.h4 Qg6 13.h5 Qg5 14.Qf3 Ng8 15.Bxf4 Qf6 16.Nc3 Bc5 17.Nd5 Qxb2 18.Bd6 Bxg1 19.e5 Qxa1+ 20.Ke2 Na6 21.Nxg7+ Kd8 22.Qf6+ Nxf6 23.Be7#' },
 { id: 'evergreen', name: 'The Evergreen Game', players: 'Adolf Anderssen vs Jean Dufresne', year: 1852, side: 'w', about: 'A gambit, an attack on the king in the centre and a brilliant finishing combination.',
   moves: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4 Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O d3 8.Qb3 Qf6 9.e5 Qg6 10.Re1 Nge7 11.Ba3 b5 12.Qxb5 Rb8 13.Qa4 Bb6 14.Nbd2 Bb7 15.Ne4 Qf5 16.Bxd3 Qh5 17.Nf6+ gxf6 18.exf6 Rg8 19.Rad1 Qxf3 20.Rxe7+ Nxe7 21.Qxd7+ Kxd7 22.Bf5+ Ke8 23.Bd7+ Kf8 24.Bxe7#' },
 { id: 'century', name: 'The Game of the Century', players: 'Donald Byrne vs Bobby Fischer (age 13)', year: 1956, side: 'b', about: 'Fischer, playing Black, sacrifices his queen on move 17 and hunts the white king with his minor pieces.',
   moves: '1.Nf3 Nf6 2.c4 g6 3.Nc3 Bg7 4.d4 O-O 5.Bf4 d5 6.Qb3 dxc4 7.Qxc4 c6 8.e4 Nbd7 9.Rd1 Nb6 10.Qc5 Bg4 11.Bg5 Na4 12.Qa3 Nxc3 13.bxc3 Nxe4 14.Bxe7 Qb6 15.Bc4 Nxc3 16.Bc5 Rfe8+ 17.Kf1 Be6 18.Bxb6 Bxc4+ 19.Kg1 Ne2+ 20.Kf1 Nxd4+ 21.Kg1 Ne2+ 22.Kf1 Nc3+ 23.Kg1 axb6 24.Qb4 Ra4 25.Qxb6 Nxd1 26.h3 Rxa2 27.Kh2 Nxf2 28.Re1 Rxe1 29.Qd8+ Bf8 30.Nxe1 Bd5 31.Nf3 Ne4 32.Qb8 b5 33.h4 h5 34.Ne5 Kg7 35.Kg1 Bc5+ 36.Kf1 Ng3+ 37.Ke1 Bb4+ 38.Kd1 Bb3+ 39.Kc1 Ne2+ 40.Kb1 Nc3+ 41.Kc1 Rc2#' }
],

/* Special positions for the notation drills */
NOTATION_SPECIAL: [
 'r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1',
 '8/4P3/8/8/8/2k5/8/4K3 w - - 0 1',
 '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
 '4k3/8/8/8/8/8/8/R4RK1 w - - 0 1',
 '4k3/8/8/8/8/2N3N1/8/4K3 w - - 0 1',
 '2kr3r/ppp2ppp/8/8/8/8/PPP2PPP/2KR3R b - - 0 1'
]
};
