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
