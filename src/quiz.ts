// The whole quiz. Every page in the book is one of these nodes.
// A question lists its answers; an answer either turns to another question or ends in a verdict.
// `orthodox: true` marks the answer that stays on the Nicene road (it is what the score counts).

/** Each seal is struck in its own wax (linear RGB for the shader). */
export const WAX: Record<string, [number, number, number]> = {
  anathema: [0.42, 0.025, 0.022], // vermilion
  extra: [0.2, 0.095, 0.042], // brown sealing wax, plain and unglamorous
  schism: [0.17, 0.035, 0.26], // violet
  jest: [0.05, 0.2, 0.07], // green, for motley
  unum: [0.035, 0.09, 0.33], // blue
  nihil: [0.5, 0.3, 0.05], // gold
};

export type Seal =
  | 'anathema' // a Christian heresy, condemned by name
  | 'extra' // outside the walls: another faith, or none
  | 'schism' // not heresy, just a thousand-year argument
  | 'jest' // you were being clever
  | 'unum' // you tried to reconcile everyone
  | 'nihil'; // nothing stands in the way

/** `said` is the answer as a full sentence, for the facing page's record of the road. */
/** `settled` is the story of how the right answer came to be the right answer; the next page tells it. */
export type Option = { label: string; to: string; orthodox?: boolean; said?: string; settled?: string };
/** `glossLink` turns one phrase of the gloss into a quiet link. */
export type Question = { kind: 'q'; prompt: string; options: Option[]; gloss?: string; glossLink?: { text: string; href: string; label: string } };
/** `cont` lets a reader carry on past this verdict; `alt` swaps the blurb when the road passed through `after`. */
export type Verdict = {
  kind: 'r'; title: string; blurb: string; seal: Seal; when?: string;
  cont?: { label: string; to: string };
  /** A different blurb when the road passed through `after`; with `direct`, only when it was the page just before. */
  alt?: { after: string; blurb: string; direct?: boolean };
};
export type Node = Question | Verdict;

export const ROOT = 'creed';

export const SEALS: Record<Seal, { text: string; gloss: string }> = {
  anathema: { text: 'ANATHEMA SIT', gloss: 'Let him be anathema.' },
  extra: { text: 'EXTRA MUROS', gloss: 'Outside the walls.' },
  schism: { text: 'SCHISMA', gloss: 'Not heresy. Schism.' },
  jest: { text: 'NON SEQUITUR', gloss: 'It does not follow.' },
  unum: { text: 'UT UNUM SINT', gloss: 'That they may be one.' },
  nihil: { text: 'NIHIL OBSTAT', gloss: 'Nothing stands in the way.' },
};

export const QUIZ: Record<string, Node> = {
  // ─── the road ────────────────────────────────────────────────────────────
  creed: {
    kind: 'q',
    prompt:
      'By reading further, you hereby consent to be treated as if you believe in (at least) one God, the Father Almighty, maker of heaven and earth, of all things visible and invisible.',
    gloss: 'The first article of the Creed of Nicaea, AD 325.',
    options: [
      { label: 'I accept, and turn the page', to: 'word', orthodox: true, said: 'I believe in one God, the Father Almighty',
        settled:
          'The first line is older than Nicaea. It was aimed at Marcion and the Gnostics, who gave the making of the world to some lesser god. One God, and he made all of it.' },
      { label: 'No. God is dead.', to: 'atheist', said: 'God is dead' },
    ],
  },
  word: {
    kind: 'q',
    prompt:
      'In the beginning was the Word, and the Word was with God, and the Word was God. To whom does “the Word” refer?',
    gloss: 'John 1:1',
    options: [
      { label: 'God the Father', to: 'jewish', said: 'The Word is God the Father' },
      { label: 'Jesus Christ', to: 'son', orthodox: true, said: 'The Word is Jesus Christ',
        settled:
          'John borrowed logos from the philosophers, for whom it was the reason that orders the world, and said it became flesh. Justin Martyr spent his life explaining this to philosophers. Rome beheaded him around 165.' },
      { label: 'The Holy Spirit', to: 'essene', said: 'The Word is the Holy Spirit' },
      { label: 'Melchizedek', to: 'melchizedek', said: 'The Word is Melchizedek' },
    ],
  },
  melchizedek: {
    kind: 'q',
    prompt: 'Wait. Who?',
    gloss: 'Priest-king of Salem, Genesis 14. Brought out bread and wine, then left the story.',
    options: [
      { label: 'A theophany of the Holy Spirit', to: 'hieracite', said: 'Melchizedek is a manifestation of the Holy Spirit' },
      { label: 'Jesus, doing a cameo', to: 'sethian', said: 'Melchizedek is Jesus Christ, in an earlier appearance' },
      { label: 'A heavenly priest for ever, per Hebrews 7', to: 'melchizedekian', said: 'Melchizedek is a heavenly priest for ever' },
    ],
  },
  son: {
    kind: 'q',
    prompt: 'Was Jesus Christ the Son of God?',
    options: [
      { label: 'Yes', to: 'kids', orthodox: true, said: 'Yes, Jesus is the Son of God',
        settled:
          'Peter said it first, at Caesarea Philippi: “Thou art the Christ, the Son of the living God.” He was told at once that he had not worked it out for himself.' },
      { label: 'No', to: 'messiah', said: 'No, Jesus is not the Son of God' },
      { label: 'Didn\'t even exist', to: 'otherfaith', said: 'Jesus did not even exist' },
    ],
  },
  messiah: {
    kind: 'q',
    prompt: 'Was Jesus the Messiah?',
    options: [
      { label: 'Yes, the anointed of Israel, and no more than that', to: 'ebionite', said: 'Yes, Jesus was the Messiah' },
      { label: 'Yes, al-Masih, peace be upon him', to: 'abrahamic', said: 'Yes, Jesus was the Messiah, al-Masih, peace be upon him' },
      { label: 'No, he was a very naughty boy', to: 'prophet', said: 'No, he was not the Messiah, he was a very naughty boy' },
    ],
  },
  prophet: {
    kind: 'q',
    prompt: 'Was Jesus a prophet?',
    options: [
      { label: 'Yes, peace be upon him', to: 'abrahamic', said: 'Yes, Jesus was a prophet' },
      { label: 'No, just a nice man with some good ideas', to: 'existed', said: 'Jesus was not a prophet, just a nice man with some good ideas' },
      { label: 'A false messiah. John the Baptist was the real prophet', to: 'mandaean', said: 'Jesus was a false messiah; John the Baptist was the real prophet' },
    ],
  },
  existed: {
    kind: 'q',
    prompt: 'Did Jesus exist historically?',
    options: [
      { label: 'Yes, as a matter of historical fact', to: 'unitarian', said: 'Yes, Jesus existed historically' },
      { label: 'Irrelevant, and frankly a bit rude to ask', to: 'uu', said: 'Whether Jesus existed is irrelevant' },
      { label: 'No. Myth, all the way down.', to: 'mythicist', said: 'No, Jesus never existed' },
    ],
  },
  kids: {
    kind: 'q',
    prompt: 'Does God have any other kids?',
    options: [
      { label: 'Yes, Jesus has a Chinese brother', to: 'taiping', said: 'Yes, Jesus has a Chinese brother' },
      { label: 'The peacemakers (was it cheesemakers?)', to: 'smartass', said: 'God’s other children are the peacemakers (or was it the cheesemakers?)' },
      { label: 'We are all his children', to: 'lds', said: 'We are all God’s children' },
      { label: 'Yes, by adoption', to: 'became', orthodox: true, said: 'Yes, God has other children, by adoption',
        settled:
          'Paul’s distinction, in Romans 8 and Galatians 4: Christ is Son by nature, and the rest of us by adoption. The Creed’s word for the difference is “only-begotten”.' },
    ],
  },
  became: {
    kind: 'q',
    prompt: 'When did Jesus become the Son of God?',
    options: [
      { label: 'Before time began', to: 'arian', said: 'He became the Son before time began' },
      { label: 'Always was', to: 'born', orthodox: true, said: 'He has always been the Son of God, without beginning',
        settled:
          'Arius’s slogan was “there was when he was not”, and Nicaea anathematised it in 325. Athanasius of Alexandria defended the council’s answer for the rest of his life, and was exiled five times for it.' },
      { label: 'At his conception', to: 'socinian', said: 'He became the Son of God at his conception' },
      { label: 'At his baptism', to: 'adoptionist', said: 'He became the Son of God at his baptism' },
    ],
  },
  born: {
    kind: 'q',
    prompt: 'The Son’s nativity is twofold: once of the Father, and once of the Virgin Mary. When was the first?',
    gloss: 'Duplex nativitas, the theologians call it.',
    options: [
      { label: 'Before all ages', to: 'incarnate', orthodox: true, said: 'His first birth was before all ages, of the Father',
        settled:
          'Origen, a century before Nicaea, called it eternal generation: there was never a moment when the Father was without his Son. The Creed’s version is “begotten, not made”.' },
      { label: 'The year 0', to: 'confused', said: 'His first birth was in the year 0' },
      { label: 'Between 6 and 4 BC', to: 'scholar', said: 'His first birth was somewhere between 6 and 4 BC' },
    ],
  },
  incarnate: {
    kind: 'q',
    prompt: 'By whom was Jesus made incarnate of the Virgin Mary?',
    options: [
      { label: 'God the Father', to: 'hellenist', said: 'He was made incarnate by God the Father' },
      { label: 'God the Son', to: 'heinlein', said: 'He made himself incarnate' },
      { label: 'The Holy Spirit', to: 'theotokos', orthodox: true, said: 'He was made incarnate by the Holy Spirit',
        settled:
          'Gabriel’s answer to Mary, in Luke 1:35. The Creed of 325 said only that he “was incarnate”. The council of 381 added by whom, and of whom.' },
    ],
  },
  theotokos: {
    kind: 'q',
    prompt: 'Then is Mary the Mother of God?',
    gloss: 'Settled at Ephesus, AD 431, after a riot.',
    options: [
      { label: 'Yes: if Jesus is God, his mother is the Mother of God', to: 'natures', orthodox: true, said: 'Yes, Mary is the Mother of God, the Theotokos',
        settled:
          'Nestorius, bishop of Constantinople, would allow “Mother of Christ” and no more. Cyril of Alexandria opened the Council of Ephesus in 431 before Nestorius’s allies had arrived, and deposed him in a day. The city lit torches.' },
      { label: 'No: she bore his humanity, and God has no mother', to: 'nestorian', said: 'Mary bore his humanity, but is not the Mother of God' },
      { label: 'She was the channel; the Word passed through her', to: 'valentinian', said: 'Mary was a channel, and the Word passed through her' },
    ],
  },
  natures: {
    kind: 'q',
    prompt: 'How is Christ both God and man?',
    gloss: 'Chalcedon, AD 451.',
    options: [
      { label: 'Two natures in one person, without mixture or division', to: 'wills', orthodox: true, said: 'Christ is two natures in one person, without mixture or division',
        settled:
          'Chalcedon, 451. Pope Leo’s letter was read out, and the bishops shouted, “Peter has spoken through Leo.” Their definition has four negatives: without confusion, without change, without division, without separation.' },
      { label: 'One nature of God the Word incarnate, per St. Cyril', to: 'miaphysite', said: 'Christ is one nature of God the Word incarnate, per St. Cyril' },
      { label: 'A human body, with the Word of God for a mind', to: 'apollinarian', said: 'Christ is a human body with the Word of God for a mind' },
      { label: 'His humanity dissolved in the divine, like honey in the sea', to: 'eutychian' },
    ],
  },
  wills: {
    kind: 'q',
    prompt: 'And how many wills had he?',
    gloss: 'Third Council of Constantinople, AD 680–81.',
    options: [
      { label: 'Two. “Not my will, but thine.”', to: 'cross', orthodox: true, said: 'He had two wills: “not my will, but thine”',
        settled:
          'Maximus the Confessor argued it from Gethsemane: a Christ with no human will did not really pray there. The emperor had his tongue and right hand cut off. The council of 680 took his side, eighteen years after his death, and condemned a dead pope for good measure.' },
      { label: 'One. “I and the Father are one.”', to: 'monothelite', said: 'He had one will: “I and the Father are one”' },
    ],
  },
  cross: {
    kind: 'q',
    prompt: 'Who suffered on the cross?',
    options: [
      { label: 'God the Son', to: 'analogy', orthodox: true, said: 'God the Son suffered on the cross',
        settled:
          '“One of the Trinity suffered in the flesh.” Scythian monks pressed the formula on Rome in 519, and the Second Council of Constantinople adopted it in 553. He suffered in his humanity, and the one who suffered was God.' },
      { label: 'God the Father, actually', to: 'patripassian', said: 'God the Father suffered on the cross' },
      { label: 'Nobody. God cannot suffer.', to: 'docetist', said: 'Nobody suffered: God cannot suffer' },
      { label: 'They accidentally crucified someone else', to: 'basilidean', said: 'They accidentally crucified someone else' },
    ],
  },
  analogy: {
    kind: 'q',
    prompt: 'A child asks you to explain the Trinity. You say it is like…',
    gloss: 'With apologies to St. Patrick.',
    glossLink: { text: 'St. Patrick', href: 'https://youtu.be/KQLfgaUoQCw', label: 'St. Patrick’s Bad Analogies, a video by Lutheran Satire (opens in a new tab)' },
    options: [
      { label: '…a shamrock: three leaves, one plant', to: 'partialist', said: 'The Trinity is like a shamrock: three leaves, one plant' },
      { label: '…water: ice, liquid and steam', to: 'modalist', said: 'The Trinity is like water: ice, liquid and steam' },
      { label: '…the sun, its light, and its heat', to: 'arian', said: 'The Trinity is like the sun, its light, and its heat' },
      { label: '…three friends on one committee', to: 'tritheist', said: 'The Trinity is like three friends on one committee' },
      { label: '…nothing. Please do not make me do this.', to: 'divine', orthodox: true, said: 'The Trinity is like nothing. Please do not make me do this.',
        settled:
          'Gregory of Nazianzus tried the spring and its stream, then the sun and its ray, found a heresy in each, and advised letting the images go. Only St. Spyridon is said to have got away with one: at Nicaea he squeezed a brick, and fire rose, water ran down, and clay stayed in his hand. He had a miracle.' },
    ],
  },
  divine: {
    kind: 'q',
    prompt: 'Is the Holy Spirit God?',
    gloss: 'First Council of Constantinople, AD 381.',
    options: [
      { label: 'Yes. Stop leaving him off the guest list.', to: 'spirit', orthodox: true, said: 'Yes, the Holy Spirit is God',
        settled:
          'The Creed of 325 said of the Spirit only: “And in the Holy Spirit.” Basil of Caesarea wrote a book to fill the gap, and the council of 381 added the rest: the Lord, the giver of life, worshipped and glorified with the Father and the Son.' },
      { label: 'No: the highest of the ministering spirits', to: 'pneumatomachian', said: 'No, the Spirit is the highest of the ministering spirits' },
    ],
  },
  spirit: {
    kind: 'q',
    prompt: 'And the Holy Spirit proceeds from…',
    gloss: 'One Latin word: filioque. A thousand years and counting.',
    options: [
      { label: '…the Father alone', to: 'eastern', said: 'The Spirit proceeds from the Father' },
      { label: '…the Father and the Son', to: 'mystery', orthodox: true, said: 'The Spirit proceeds from the Father and the Son',
        settled:
          'Filioque entered the Creed in Spain, by tradition at the Council of Toledo in 589, to make a point against the Arian Visigoths. Pope Leo III agreed with the doctrine and still had the Creed engraved on silver shields without the word. Rome began singing it in 1014.' },
      { label: '…the Father, through the Son', to: 'florence', said: 'The Spirit proceeds from the Father, through the Son' },
    ],
  },
  mystery: {
    kind: 'q',
    prompt: 'Do you feel like you understand the Trinity now?',
    options: [
      { label: 'Yes! I can feel it in my bones.', to: 'messalian', said: 'Yes, I understand the Trinity! I can feel it in my bones.' },
      { label: 'No. It is an ineffable mystery.', to: 'grace', orthodox: true, said: 'No, I do not understand the Trinity. It is an ineffable mystery.',
        settled:
          'The Fourth Lateran Council, 1215: between Creator and creature no likeness can be noted without a greater unlikeness. Augustine is said to have learned it from a child on a beach, who was pouring the sea into a hole in the sand.' },
    ],
  },

  // ─── an appendix: not Trinitarian, but while we have you here ────────────
  grace: {
    kind: 'q',
    prompt: 'Can you, by your own free will and without the help of grace, choose the good and keep the commandments?',
    gloss: 'An appendix. Not strictly Trinitarian, but while we have you here.',
    options: [
      { label: 'Absolutely not. Have you met me?', to: 'ministers', orthodox: true, said: 'No, I cannot choose the good without grace',
        settled:
          'Pelagius, a British monk, was scandalised by a prayer of Augustine’s: “Give what you command, and command what you will.” The Council of Carthage took Augustine’s side in 418, and the Council of Orange again in 529.' },
      { label: 'Yes: ought implies can', to: 'pelagian', said: 'Yes, what I ought to do, I can do without grace' },
    ],
  },
  ministers: {
    kind: 'q',
    prompt: 'The priest who baptised you turns out to have been a scoundrel. Was your baptism valid?',
    options: [
      { label: 'Yes. The sacrament is Christ’s, not the priest’s.', to: 'icons', orthodox: true, said: 'Yes, my baptism was valid: the sacrament is Christ’s, not the priest’s',
        settled:
          'After Diocletian’s persecution, the Donatists of North Africa refused sacraments from clergy who had handed over the Scriptures. Arles ruled against them in 314. Augustine gave the reason: Peter may baptise, or Judas, and either way it is Christ who baptises.' },
      { label: 'No. Do it again, properly this time.', to: 'donatist', said: 'No, my baptism was not valid. Do it again.' },
    ],
  },
  icons: {
    kind: 'q',
    prompt: 'May one paint a picture of Christ and venerate it?',
    gloss: 'Second Council of Nicaea, AD 787.',
    options: [
      { label: 'Yes. The honour passes to the one depicted.', to: 'faith', orthodox: true, said: 'Yes, one may venerate a picture of Christ: the honour passes to the one depicted',
        settled:
          'The emperor Leo III began pulling down images around 726. John of Damascus answered from the Caliph’s territory, out of reach: God took a face, so a face may be painted. The empress Irene’s council of 787 agreed. Your answer is its wording, borrowed from St. Basil.' },
      { label: 'No. Thou shalt not make unto thee any graven image.', to: 'iconoclast', said: 'No, one may not: thou shalt not make unto thee any graven image' },
    ],
  },

  // ─── outside the walls ──────────────────────────────────────────────────
  atheist: {
    kind: 'r',
    seal: 'extra',
    title: 'Atheist',
    blurb:
      'Nietzsche meant it as a diagnosis, not a boast. (Come on, pick a more interesting path.)',
  },
  jewish: {
    kind: 'r',
    seal: 'extra',
    title: 'A Normal Jew',
    blurb:
      'You don’t put up with any of this resurrection stuff. Judaism, the faith from which Christianity grew, holds to one God and still awaits the Messiah, but does not recognise Jesus as that Messiah or as divine.',
  },
  essene: {
    kind: 'r',
    seal: 'extra',
    title: 'Pre-Christian Judeo-Millennialist',
    blurb:
      'Like the sects of Jesus’ own time, such as the Essenes who kept the Dead Sea Scrolls, you expect a heavenly deliverer and the end of the age, but you do not think it was him.',
  },
  otherfaith: {
    kind: 'r',
    seal: 'extra',
    title: 'Member of Some Other Religion',
    blurb:
      'If Jesus never existed, you are outside the realm of Christian heresy altogether, and into the realm of other religions and philosophies. Honestly, it is quieter out there.',
  },
  mandaean: {
    kind: 'r',
    seal: 'extra',
    title: 'Mandaean',
    when: 'Southern Mesopotamia, to this day',
    blurb:
      'The last Gnostics still standing, and still baptising, always in running water, which they call yardna, after the Jordan. They hold John the Baptist the greatest and last of the prophets, and Jesus a false messiah. When the Portuguese found them at the head of the Gulf, they said they were Christians converted by St. John; it was 1609 before anyone thought to ask which John. Since the Iraq war most have left the rivers, and there are some sixty or seventy thousand in the world.',
  },

  abrahamic: {
    kind: 'r',
    seal: 'extra',
    title: 'Abrahamic Monotheist',
    blurb:
      'You’re a person of the Book, mashallah! Islam and the Bahá’í Faith both honour Jesus as a prophet and a great teacher, and the Qur’an calls him the Messiah, but not God, and not the Son of God.',
  },
  uu: {
    kind: 'r',
    seal: 'extra',
    title: 'Unitarian Universalist',
    blurb:
      'Unitarian Universalism is a liberal religion with no creed to sign. It draws on many traditions and asks its members for a free and responsible search for truth and meaning. You were never going to answer this quiz the expected way.',
  },
  mythicist: {
    kind: 'r',
    seal: 'extra',
    title: 'Christ Myth Theorist',
    blurb:
      'You hold that Jesus was a story and never a man. This is a minority view even among secular historians, nearly all of whom think there was a Jewish preacher from Galilee who was crucified under Pontius Pilate. They just disagree about everything else.',
  },
  scholar: {
    kind: 'r',
    seal: 'extra',
    title: 'Historical-Critical Scholar',
    blurb:
      'You read the Gospels as ancient documents and noticed that Herod the Great, who was alive at the Nativity, died around 4 BC. You’re missing the point, but the footnotes are very good.',
  },

  // ─── Melchizedek, and other deep cuts ────────────────────────────────────
  hieracite: {
    kind: 'r',
    seal: 'anathema',
    title: 'Hieracite',
    when: 'Egypt, c. AD 300',
    blurb:
      'Hieracas of Leontopolis taught that Melchizedek was the Holy Spirit. He was also a celibate, a calligrapher, and reportedly knew the whole Bible by heart. Epiphanius filed him under heresies anyway.',
  },
  sethian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Sethian',
    when: 'Second century AD',
    blurb:
      'The Sethians were a Gnostic school who traced a hidden, spiritual race back to Seth, third son of Adam. One of their texts, found at Nag Hammadi in 1945, identifies Melchizedek with Jesus Christ.',
  },
  melchizedekian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Melchizedekian',
    when: 'Rome, c. AD 200',
    blurb:
      'A small sect around Theodotus the Banker held that Melchizedek was a heavenly power, and greater than Christ, who was merely made in his image. Hebrews 7 says he has “neither beginning of days, nor end of life”, and they took it very seriously.',
  },
  ebionite: {
    kind: 'r',
    seal: 'anathema',
    title: 'Ebionite',
    when: 'First to fourth centuries AD',
    blurb:
      'The Ebionites were early Jewish Christians who kept the Law of Moses. They held Jesus to be the Messiah, but a man, chosen for his righteousness, not God. Only the true Messiah denies his divinity.',
  },
  unitarian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Christian Unitarian',
    when: 'Sixteenth century onward',
    blurb:
      'God is one person, not three. Christian Unitarians follow Jesus as a teacher, a moral example, and perhaps more than a man, but not as God incarnate. Michael Servetus was burned for it in Geneva in 1553, by Protestants.',
  },
  taiping: {
    kind: 'r',
    seal: 'anathema',
    title: 'Taiping Rebel',
    when: 'Guangxi, 1851',
    blurb:
      'Hong Xiuquan failed the imperial examinations a third time, fell into a fever, and dreamed of a heavenly father and an elder brother. Years later a missionary tract told him who they were: God, and Jesus, which made Hong the younger son. His Taiping Heavenly Kingdom held Nanjing for eleven years, and the war to put it down killed some twenty million people.',
  },
  smartass: {
    kind: 'r',
    seal: 'jest',
    title: 'Smartass',
    blurb:
      'Not a formal theological position, but you do know your scripture. “Blessed are the peacemakers, for they shall be called the children of God.” Matthew 5:9. Fine. Fine.',
  },
  lds: {
    kind: 'r',
    seal: 'anathema',
    title: 'Latter-day Saint',
    when: 'New York, 1830',
    blurb:
      'The Church of Jesus Christ of Latter-day Saints teaches that every human is a spirit child of Heavenly Father, that Jesus is the firstborn of those spirits, and that the Father, Son and Holy Ghost are three distinct beings united in purpose.',
  },
  arian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Arian',
    when: 'Alexandria, AD 318',
    blurb:
      'Arius taught that the Son was the first and greatest of God’s creations, divine but not eternal: “there was when he was not.” The Council of Nicaea condemned it in 325, and the rest of the fourth century was spent fighting about it anyway.',    alt: {
      after: 'became',
      direct: true,
      blurb:
        'To become the Son, he must first have been something else. Arius taught that the Son was the first and greatest of God’s creations, divine but not eternal: “there was when he was not.” The Council of Nicaea condemned it in 325, and the rest of the fourth century was spent fighting about it anyway.',
    },
  },
  socinian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Socinian',
    when: 'Poland, 1600s',
    blurb:
      'Faustus Socinus taught that Christ did not exist before his conception: a man, miraculously born, raised and exalted by God to be the saviour of mankind. Not eternal, not God, and not, in the end, welcome in Kraków.',
  },
  adoptionist: {
    kind: 'r',
    seal: 'anathema',
    title: 'Adoptionist',
    when: 'Rome, c. AD 190',
    blurb:
      'Jesus was born a mere man and became the Son of God when the Spirit descended on him at the Jordan. Theodotus the Cobbler brought the idea to Rome around 190 and Pope Victor excommunicated him for it.',
  },
  confused: {
    kind: 'r',
    seal: 'jest',
    title: 'Merely Confused',
    blurb:
      'That was his second birth, of the Virgin Mary. The first came before all ages: the Son is begotten of the Father, and there was never a when he was not. Also, there was no year 0. The calendar goes straight from 1 BC to AD 1.',
  },
  hellenist: {
    kind: 'r',
    seal: 'jest',
    title: 'Hellenist',
    blurb:
      'You are thinking of Zeus, who was forever turning up as a swan or a shower of gold to father demigods. Christian theology has never been that kind of story.',
  },
  heinlein: {
    kind: 'r',
    seal: 'jest',
    title: 'Heinleinist',
    blurb:
      '“I know where I came from, but where did all you zombies come from?” So asks the narrator of Robert Heinlein’s “—All You Zombies—”, who is his own father. And mother.',
  },

  // ─── the Christological councils ─────────────────────────────────────────
  nestorian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Nestorian',
    when: 'Constantinople, AD 428',
    blurb:
      'Nestorius, Archbishop of Constantinople, would call Mary Christotokos, mother of Christ, but not Theotokos, mother of God. The Council of Ephesus took this to mean two persons in Christ and deposed him. His followers took the faith along the Silk Road to China.',
  },
  valentinian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Valentinian',
    when: 'Rome, c. AD 140',
    blurb:
      'Valentinus nearly became bishop of Rome. According to Irenaeus, his school taught that Christ passed through Mary “as water through a pipe”, taking nothing from her. A pipe is not a mother, said everyone else.',
  },
  apollinarian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Apollinarian',
    when: 'Laodicea, AD 360s',
    blurb:
      'Apollinaris taught that Christ had a human body and soul, but that the divine Word took the place of the human mind. Gregory of Nazianzus answered: “What has not been assumed has not been healed.” If he had no human mind, ours is not saved.',
  },
  miaphysite: {
    kind: 'r',
    seal: 'schism',
    title: 'Miaphysite',
    when: 'Chalcedon, AD 451',
    cont: { label: 'Read on regardless', to: 'wills' },
    blurb:
      'Not a Eutychian, whatever Chalcedon supposed. The Coptic, Armenian, Ethiopian and Syriac churches kept St. Cyril’s own formula: one nature, fully divine and fully human, with nothing dissolved. They never accepted the council. Since the 1970s Rome has agreed that the quarrel was mostly over vocabulary. It took fifteen centuries.',
  },

  eutychian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Eutychian',
    when: 'Constantinople, AD 448',
    blurb:
      'The monk Eutyches taught that after the union Christ had a single nature, the humanity absorbed into the divinity like a drop of honey into the sea. Chalcedon condemned it in 451, though much of Egypt and Syria never accepted the wording, and their churches still do not.',
  },

  monothelite: {
    kind: 'r',
    seal: 'anathema',
    title: 'Monothelite',
    when: 'Constantinople, AD 638',
    blurb:
      'Two natures, but one will: a compromise the Emperor Heraclius promoted to win back the churches that had rejected Chalcedon. Maximus the Confessor had his tongue and right hand cut off for opposing it. The council of 680–81 sided with Maximus, and anathematised a dead pope, Honorius, for good measure.',
  },

  // ─── the cross ───────────────────────────────────────────────────────────
  patripassian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Patripassian',
    when: 'Rome, c. AD 200',
    blurb:
      'If the Father, Son and Spirit are one person, the Father suffered on the cross. Tertullian accused Praxeas of having crucified the Father and driven out the Holy Spirit.',
  },
  docetist: {
    kind: 'r',
    seal: 'anathema',
    title: 'Docetist',
    when: 'First century onward',
    blurb:
      'From the Greek dokein, “to seem”. Christ only seemed to have a body, seemed to suffer, seemed to die. Ignatius of Antioch, on his way to be eaten by lions, pointed out that it was a strange thing to die for if nothing really happened.',
  },
  basilidean: {
    kind: 'r',
    seal: 'anathema',
    title: 'Basilidean',
    when: 'Alexandria, c. AD 130',
    blurb:
      'According to Irenaeus, the followers of Basilides taught that Simon of Cyrene was crucified in Jesus’ place, while Jesus stood by and laughed. The most elaborate alibi in the history of religion. Also, broadly, the plot of Life of Brian.',
  },
  partialist: {
    kind: 'r',
    seal: 'anathema',
    title: 'Partialist',
    blurb:
      'A shamrock leaf is a third of a shamrock. The Father is not a third of God; each person is fully God. St. Patrick, it is said, used the shamrock anyway, and Ireland turned out fine.',
  },
  modalist: {
    kind: 'r',
    seal: 'anathema',
    title: 'Modalist',
    when: 'Rome, c. AD 215',
    blurb:
      'Also called Sabellianism: one God showing up in three modes, like water as ice, liquid and steam, or one actor in three masks. But the Son prays to the Father, and it is hard to pray to yourself in a different hat.',
  },
  tritheist: {
    kind: 'r',
    seal: 'anathema',
    title: 'Tritheist',
    when: 'Alexandria, sixth century',
    blurb:
      'Three persons, three natures, three gods: a committee. John Philoponus, a brilliant physicist who anticipated the theory of impetus, followed his logic to three divinities and was condemned for it after his death.',
  },

  pneumatomachian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Pneumatomachian',
    when: 'Asia Minor, AD 360s',
    blurb:
      'The Pneumatomachi, “fighters against the Spirit”, accepted that the Son was God but held the Holy Spirit to be a creature. The Council of Constantinople answered them in 381 by lengthening the Creed: the Spirit is “the Lord, the giver of life”, worshipped and glorified with the Father and the Son.',
  },

  // ─── the last fork ───────────────────────────────────────────────────────
  eastern: {
    kind: 'r',
    seal: 'schism',
    title: 'Eastern Orthodox',
    cont: { label: 'Read on regardless', to: 'mystery' },
    when: 'Constantinople, 1054',
    blurb:
      'Not a heretic at all, at least not in your own Church’s eyes. The original Creed says the Spirit proceeds “from the Father”. The West added filioque, “and the Son”, and Rome and Constantinople have been divided over it since 1054. Follow the gourd.',
  },
  florence: {
    kind: 'r',
    seal: 'unum',
    title: 'Ecumenist',
    when: 'Florence, 1439',
    blurb:
      'From the Father, through the Son: the formula the Council of Florence used to reunite East and West in 1439. Every bishop signed but one, Mark of Ephesus. Then the delegates went home, and their congregations sided with Mark. Rome still counts the formula sound.',
    cont: { label: 'Read on regardless', to: 'mystery' },
  },
  messalian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Messalian',
    when: 'Mesopotamia, fourth century',
    blurb:
      'The Messalians, “those who pray”, held that the Trinity could be perceived with the senses and that it united itself with the souls of the perfect. If you can feel the Trinity in your bones, the councils would like a word.',
  },
  pelagian: {
    kind: 'r',
    seal: 'anathema',
    title: 'Pelagian',
    when: 'Rome, c. AD 400',
    blurb:
      'Pelagius, a British monk appalled by Roman morals, taught that Adam’s sin harmed only Adam, and that anyone can choose not to sin if they try hard enough. Augustine spent his last twenty years arguing otherwise. Condemned at Carthage in 418, and it remains the most popular heresy among people with good habits.',
  },
  donatist: {
    kind: 'r',
    seal: 'anathema',
    title: 'Donatist',
    when: 'Carthage, AD 311',
    blurb:
      'After Diocletian’s persecution, the Donatists of North Africa refused the sacraments of any clergy who had handed over the scriptures to be burned, or who had been ordained by one who did. The rest of the Church held that a sacrament does not depend on the holiness of the man performing it, which is just as well.',
  },
  iconoclast: {
    kind: 'r',
    seal: 'anathema',
    title: 'Iconoclast',
    when: 'Constantinople, AD 726',
    blurb:
      'The Emperor Leo III had the image of Christ taken down from the palace gate, and for most of the next century Byzantium broke its icons. The Second Council of Nicaea restored them in 787: the honour paid to an image passes to the one it shows. This book, you will have noticed, is illustrated.',
  },
  faith: {
    kind: 'r',
    seal: 'nihil',
    title: 'Of the True Faith',
    alt: {
      after: 'eastern',
      blurb:
        'Deo gratias! You have navigated every major Christological heresy, and an appendix besides, holding to the Creed as Constantinople recites it: from the Father, and no filioque. Rome would call that a schism; Constantinople would call it the original. You do not understand the Trinity, and that is precisely the right answer.',
    },
    blurb:
      'Deo gratias! Congratulations: you have successfully navigated every major Christological heresy, and an appendix besides, in line with the Nicene Creed as the Catholic Church recites it, filioque and all. You do not understand the Trinity, and that is precisely the right answer.',
  },
};
