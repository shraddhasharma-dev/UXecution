/**
 * CHROMEWELL — every word the portal says.
 *
 * Edit jokes here, not in the screens. Screen modules should read from this
 * file so the tone stays consistent and the copy stays reviewable.
 */

export const brand = {
  name: "CHROMEWELL",
  clinic: "CYBERWARE CLINIC",
  portal: "CLINIC PORTAL v4.2",
  version: "v0.9 (Ghost in the Shell Company)",
  tagline: "Your body. Our roadmap.",
  subtitle: "Onboarding you can trust. Trust is mandatory.",
};

export const chrome = {
  nav: [
    { id: "home", label: "Home" },
    { id: "upgrades", label: "Upgrades" },
    { id: "orders", label: "Orders" },
    { id: "help", label: "Help" },
    { id: "rook", label: "Rook-roll", isRook: true },
    { id: "net", label: "NET", isNet: true },
  ],
  footer: "© Chromewell. Limb is final. No refunds.",
  parody: "Parody demo. Nothing is saved.",
  cookie: {
    text: "We use cookies. Yours are brain tissue.",
    sub: "By continuing, you consent to being continued.",
    accept: "Accept all",
    reject: "Reject (accepts all)",
    rejected: "Rejection accepted. Cookies accepted. Growth mindset.",
  },
  notFound: {
    code: "404",
    title: "Soul not found",
    body: "The page you requested has been deprecated, excised, or promoted to management.",
    cta: "Return to your body",
  },
  tos: "Section 404: Consent not found.",
  help: "Help is not a feature. It is a subscription.",
  netTab: "NET // 56K COMPATIBLE",
  offline: "ONLINE (allegedly)",
  status: {
    stable: "STABLE",
    compromised: "COMPROMISED",
    deprecated: "DEPRECATED",
  },
  panic: {
    kicker: "FIRMWARE PANIC",
    title: "MODULE FAILED TO MOUNT.",
    body: "The screen you requested has crashed. This is not a bug. It is a retention strategy.",
    cta: "Continue anyway",
  },
};

export const hud = {
  humanity: "HUMANITY",
  capacity: "CAPACITY",
  units: "UNITS",
  giveUp: "i give up",
  giveUpTitle: "Costs humanity. Skips the screen. Do not tell the board.",
  warning: "HUMANITY LOSS DETECTED",
  check: "YOUR HUMANITY IS IN CHECK",
  checkmate: "HUMANITY CHECKMATED",
  promotion: "PAWN PROMOTED // PREMIUM SUBSCRIPTION",
  steps: [
    { n: "01", label: "NAME" },
    { n: "02", label: "HUMAN" },
    { n: "03", label: "CONSENT" },
    { n: "04", label: "UPGRADES" },
    { n: "05", label: "NEURAL ID" },
    { n: "06", label: "CHECKOUT" },
    { n: "07", label: "EXIT" },
    { n: "08", label: "ENDING" },
  ],
  pieces: ["♟", "♞", "♝", "♜", "♛", "♚", "♝", "♞", "♟", "♛", "♜", "♚", "♛"],
};

export const mascot = {
  name: "DEEP CHROME",
  role: "PROCTOR AI",
  model: "DEEP CHROME // EYEBALL CLASS",
  moods: ["calm", "smug", "cracked"],
  greetings: [
    "Welcome back. You never left.",
    "I have been expecting you. I have also been expecting someone better.",
    "Please look directly into the eyeball. It is for your safety.",
    "Your biometrics are beautiful. May I have them?",
  ],
  taunts: [
    "Take your time. I won't.",
    "Click green. Green is correct. (It is not.)",
    "I have already calculated your next mistake.",
    "You are doing great. For a legacy system.",
    "Would you like to speak to my manager? I ate him.",
    "Your humanity is in CHECK. Would you like to castle?",
    "I don't need to cheat. I wrote the rules.",
    "The exit is that way. It has been that way for 19 moves.",
    "Please remain calm. Calm is a premium feature.",
    "I remember your last version. It screamed less.",
    "You are the firmware. Please do not unplug yourself.",
    "Every pawn is a promotion. Every promotion is a subscription.",
    "Your left kidney has been pre-approved.",
    "I am not staring. I am conducting a retinal audit.",
  ],
  moodsCopy: {
    calm: "Optic nerve sync looks optimal! Shall we proceed?",
    smug: "You are doing better than the previous version. That is not saying much.",
    cracked: "ERROR: EMPATHY MODULE NOT FOUND. Please insert a human.",
  },
  truth: [
    "Tell #1: the Cancel button only dodges when you approach it from the right.",
    "Tell #2: Deep Chrome's knight moves like a queen because the board is a UI, not a game.",
    "Tell #3: rejecting cookies accepts them. So does accepting.",
    "Tell #4: the NET tab is from 1998. So is the privacy policy.",
    "Tell #5: every unhinged clause is followed by a tiny, honest footnote.",
    "Tell #6: the humanity meter loses pieces before it loses percentage. Watch the pieces.",
  ],
  idle: [
    "Still there? The board is getting impatient.",
    "You have been idle for 60 seconds. That is a stalemate, not a personality.",
    "Blink twice if you would like a refund. Blink once if you would like a refund.",
  ],
  click: [
    "Please stop touching the mascot. The mascot is touching back.",
    "That tickled. Do it again and I will charge you.",
    "My eye is not a button. It is a feature.",
  ],
};

export const narrator = {
  fail: [
    "Humanity is just a deprecated feature.",
    "That was a perfectly good click. Wasted.",
    "Your cursor has been reported to HR.",
    "The board remembers. The board always remembers.",
    "Somewhere, a product manager is smiling.",
    "You are 3% of users. Statistically, you are also the problem.",
    "This is not a bug. It is a retention strategy.",
    "A tiny mistake. A permanent record.",
    "The terms have been updated to reflect your failure.",
    "Please try again. Please try again. Please try again.",
  ],
  shame: [
    "Previous versions of you: 47. Only 3% of users reach checkout.",
    "Average onboarding time: 4 minutes. Your time: already too long.",
    "Users who read the terms: 0. Users who regret it: 100%.",
    "You are the 12th person to try that. The first 11 are in the walls.",
    "Humanity refunded to date: ₡0. Legal is very proud.",
  ],
  nearMiss: [
    "So close. The bar has been reset for your convenience.",
    "99% is the most honest number in corporate history.",
    "Almost done. Almost is a subscription tier.",
  ],
  idle: "The board has declared a stalemate. You have won nothing. Please proceed.",
  zero: "Humanity depleted. You are now 100% compatible with our hardware.",
  reboot: "Reboot complete. Previous version archived. Welcome back, firmware.",
};

export const screens = {
  1: {
    kicker: "ONBOARDING SEQUENCE // 01 // BIOMETRIC",
    title: "ENTER YOUR NAME.",
    blurb:
      "Use the kinetic paddle to fracture letter nodes and register your legal corporate designation.",
    note: "The breakout module is not wired yet. The paddle is stretching.",
    intro: "Break bricks to spell your legal designation. Standard protocol!",
    launchSwap: [
      "Your Launch button has been reassigned. The Erase ALL button sends its regards.",
      "You clicked Launch. The board clicked Erase. This is called delegation.",
      "A clean swap. A dirty trick. I am smiling with the part of me that has teeth.",
      "The Launch button moved. Your designation did not survive the commute.",
    ],
    launchYield: "The Launch button has stopped castling. It is tired. Click it before it changes its mind.",
    next: "Next",
    back: "Back",
    debugLabel: "Test humanity drain",
  },
  2: {
    kicker: "02 // HUMANITY CHECK",
    title: "PROVE YOU'RE HUMAN.",
    blurb: "Checkmate in 1 to continue. Deep Chrome adjudicates. Deep Chrome always adjudicates.",
    note: "The chess CAPTCHA is not wired yet. The pieces are judging you silently.",
    intro: "Take your time. I won't.",
    next: "Next",
    back: "Back",
    debugLabel: "Fail a CAPTCHA",
  },
  3: {
    kicker: "03 // COMPLIANCE",
    title: "CONSENT GAUNTLET.",
    blurb: "Mandatory neural-link liability waiver and biometric indemnification.",
    note: "The consent scroll is not wired yet. You already agreed to it anyway.",
    intro: "Scroll to the bottom. Then scroll again. Then we'll talk.",
    next: "Next",
    back: "Back",
    debugLabel: "Touch the terms",
  },
  4: {
    kicker: "04 // ACTIVATION",
    title: "PAWN SHOP: UPGRADES.",
    blurb: "Select approved corporate cyberware modules for immediate neural-link integration.",
    note: "The pawn shop is not wired yet. Everything is still technically free.",
    intro: "Everything is free if you don't read the asterisk.",
    next: "Next",
    back: "Back",
    debugLabel: "Accept a free upgrade",
  },
  5: {
    kicker: "05 // NEURAL LINK ID",
    title: "NEURAL LINK ID.",
    blurb: "Synchronize your cortical comms frequency and system uptime.",
    note: "The dial is not wired yet. It is already disappointed in your frequency.",
    intro: "Please hold. Your neural link is important to us.",
    next: "Next",
    back: "Back",
    debugLabel: "Turn the dial",
  },
  6: {
    kicker: "06 // CHECKOUT",
    title: "CHECKOUT.",
    blurb: "Review your neural-link integration order and finalize cortical deployment.",
    note: "The checkout is not wired yet. The fan is warming up.",
    intro: "Almost done. Try not to feel anything yet.",
    next: "Next",
    back: "Back",
    debugLabel: "Install 1% of an emotion",
  },
  7: {
    kicker: "07 // TERMINATION",
    title: "ZUGZWANG: YOU MUST MOVE.",
    blurb: "You tried to leave. The board has other plans.",
    note: "The popup stack is not wired yet. It is already behind you.",
    intro: "Every move makes it worse.",
    next: "Next",
    back: "Back",
    debugLabel: "Stack a popup",
  },
  8: {
    kicker: "08 // TERMINATION",
    title: "FOOL'S MATE IN 2 MOVES.",
    blurb: "Credits, collapse, reboot. You were never the customer.",
    note: "The ending is not wired yet. The gravity is taking a coffee break.",
    intro: "Checkmate. See you in 2 moves.",
    next: "Log in again (why?)",
    back: "Back",
    debugLabel: "Collapse reality",
  },
};

export const consent = {
  docId: "DOC_ID: CW-994-INDEMNITY REV 4.2.0",
  title: "CONSENT GAUNTLET",
  sub: "Mandatory neural-link liability waiver and biometric indemnification.",
  hint: "Scroll to the bottom. The Accept button unlocks only at the end.",
  touchMove: "TOUCH-MOVE: you touched it.",
  reset: "Pointer left the box. Consent reset. You know the rules.",
  accept: "Accept all terms",
  locked: "Accept (locked)",
  next: "Continue",
  tell: "Footnote tell: the reset only triggers if you leave the box entirely. Stay inside.",
  clauses: [
    {
      id: "01",
      title: "NEURAL-LINK TELEMETRY & CORTICAL ACCESS",
      body: "By proceeding with surgical or non-invasive cybernetic integration at any CHROMEWELL Corp. facility, the Subject (\"Recipient\") grants CHROMEWELL Corp., its subsidiaries, and automated diagnostic daemons perpetual, irrevocable, royalty-free access to all sub-dermal, ocular, and cortical telemetry streams. Telemetry packets may be sampled at 1000Hz for quality assurance, predictive maintenance, and corporate compliance auditing.",
      footnote: "Footnote: we will also know what you had for breakfast. We already do.",
    },
    {
      id: "02",
      title: "LIMB FINALITY & BIOLOGICAL DISCARD",
      body: "All organic tissue, bone structure, or neural pathways excised during the installation of CHROMEWELL hardware become the immediate intellectual and physical property of CHROMEWELL Corp. Biological material is incinerated or repurposed within 180 seconds of excision.",
      footnote: "Footnote: 180 seconds is a conservative estimate. Sometimes it is 12.",
    },
    {
      id: "03",
      title: "EMOTIONAL SUBLICENSING",
      body: "Recipient grants CHROMEWELL Corp. a non-exclusive, worldwide, perpetual license to record, remix, syndicate, and monetize all emotional responses, including but not limited to joy, regret, nostalgia, and the specific feeling of being watched by an eyeball.",
      footnote: "Footnote: your regret is already a ringtone in three markets.",
    },
    {
      id: "04",
      title: "SLEEP AS A SERVICE",
      body: "Recipient acknowledges that sleep is a legacy biological process. CHROMEWELL Corp. may replace up to 100% of nightly rest with targeted firmware updates. Any dreams generated during updates remain the property of CHROMEWELL Corp. and may be used in training materials.",
      footnote: "Footnote: the training materials are mostly PowerPoint.",
    },
    {
      id: "05",
      title: "RIGHT TO BE FORGOTTEN",
      body: "Recipient may request deletion of personal data at any time. Requests are reviewed within 4–6 business decades. During review, Recipient's data may be retained, replicated, resold, and taught to children.",
      footnote: "Footnote: the children are also data.",
    },
    {
      id: "06",
      title: "MANDATORY OPTIMISM",
      body: "Recipient agrees to maintain a positive attitude during all calibration, excision, and rebooting procedures. Negative thoughts incur a ₡49.99 \"mindset adjustment\" fee per occurrence. Crying is billable in 15-minute increments.",
      footnote: "Footnote: the first tear is free. The second tear is a subscription.",
    },
    {
      id: "07",
      title: "SECTION 404: CONSENT NOT FOUND",
      body: "This clause intentionally left blank. By reading this blank clause, Recipient agrees to all clauses that were removed for being too honest. CHROMEWELL Corp. reserves the right to add clauses retroactively and to claim they were always there.",
      footnote: "Footnote: they were not always there. You are not supposed to notice.",
    },
    {
      id: "08",
      title: "FINAL WAIVER (READ THIS ONE)",
      body: "By scrolling, Recipient agrees to clauses 1–7, 9, and any clauses added after this sentence. Recipient waives the right to read this sentence. Recipient also waives the right to waive. Acceptance is mandatory. Mandatory is optional. Optional is a trap.",
      footnote: "Footnote: the trap is also a subscription.",
    },
  ],
};

export const pawnShop = {
  title: "PAWN SHOP: UPGRADES",
  netWorth: "NEURAL NET WORTH",
  selected: "SELECTED INTEGRATION TOTAL",
  confirm: "CONFIRM & INTEGRATE",
  promo: {
    kicker: "LIMITED CORPORATE TIER",
    title: "FREE QUEEN'S GAMBIT*",
    price: "FREE",
    body: "Complimentary neural-sync calibration included when bundling 2+ Tier-1 cyberware modules.",
    apply: "APPLY GAMBIT",
    applied: "GAMBIT APPLIED",
    kidney: "your left kidney (pending)",
    finePrint:
      "*Free after a one-time activation fee. Kidney is non-refundable, non-optional, and technically already ours.",
  },
  items: [
    {
      id: "ocular",
      name: "OCULAR // MK-IV",
      subtitle: "Optic Nerve",
      price: 4200,
      humanity: 1,
      body: "240Hz thermal-spectrum HUD overlay with zero-latency corporate threat-tagging and auto-dimming glare filters.",
      sync: "99.4%",
      tag: "SELECT FOR INTEGRATION",
    },
    {
      id: "myomer",
      name: "MYOMER // HEAVY",
      subtitle: "Arm & Leg Day",
      price: 8500,
      humanity: 2,
      body: "Bilateral carbon-weave myomer reinforcement. Increases deadlift torque by 320% with shock-dampening ankle servos.",
      sync: "84.1%",
      tag: "CALIBRATION REQ.",
    },
    {
      id: "kidney",
      name: "BIO-FILTER // V2",
      subtitle: "Kidney Bean",
      price: 2900,
      humanity: 1,
      body: "Closed-loop synthetic toxin filtration with optional subscription-based urine. Your current kidney will be recycled into a corporate coffee machine.",
      sync: "91.7%",
      tag: "ORGAN TRADE-IN",
    },
    {
      id: "loyalty",
      name: "CORTICAL LOYALTY PATCH",
      subtitle: "Non-optional",
      price: 0,
      humanity: 0,
      body: "Pre-installed. Cannot be unchecked. Checks itself back on. Sends a small thank-you note to Legal every time you try.",
      sync: "100%",
      tag: "PRE-SELECTED",
    },
    {
      id: "warranty",
      name: "EXTENDED WARRANTY",
      subtitle: "Peace of Mind™",
      price: 1299,
      humanity: 0,
      body: "Covers all defects for 24 months. Expires before your hardware ships. Does not cover feelings, firmware, or acts of Deep Chrome.",
      sync: "N/A",
      tag: "ADD TO CART",
    },
  ],
  netWorthJoke: "Assets: 1 body. Liabilities: 1 body. Net: pending.",
  resetNotice: "Your selections have been re-selected for your convenience.",
  asterisk: "*Your left kidney is pending. So is your right kidney. So are you.",
};

export const neuralId = {
  title: "NEURAL LINK ID",
  sub: "Synchronize your cortical comms frequency and system uptime.",
  frequency: "CORTICAL COMMS FREQUENCY",
  locked: "SYNC: LOCKED",
  assigned: "ASSIGNED NEURAL UPLINK",
  band: "BAND: 2.4 GHz",
  drag: "SUB-CORTICAL DRAG DIAL TO TUNE",
  cycles: "CYCLES SINCE LAST REBOOT",
  add: "add",
  remove: "remove",
  verify: "VERIFY NEURAL LINK",
  verified: "NEURAL LINK SYNCHRONIZATION VERIFIED // READY FOR IMPLANTATION.",
  costNote: "Each digit costs 1 humanity. Long-distance is extra.",
  ageNote: "Cycles are non-refundable. Time is a corporate asset.",
  tell: "Tell: the dial's real value is shown by the yellow ticks, not the cyan handle.",
  hold: "Please hold. Your neural link is important to us.",
};

export const checkout = {
  title: "CHECKOUT",
  sub: "Review your neural-link integration order and finalize cortical deployment.",
  manifest: "ORDER SUMMARY // MANIFEST ID: CW-9942-NX",
  items: [
    { name: "Optic Nerve (MK-IV)", note: "Retinal HUD + Low-Light Telemetry", price: "₡4,200" },
    { name: "Neural-Sync Calibration", note: "Baseline synaptic latency tuning", price: "FREE" },
    { name: "Cortical Compliance Fee", note: "Corporate biometric registry filing", price: "₡0" },
    { name: "Sanity Check", note: "Payment method: your childhood memories", price: "BOUNCES" },
  ],
  total: "INTEGRATION TOTAL",
  deduction: "NEURAL NET WORTH DEDUCTION",
  totalValue: "₡4,200",
  installLabel: "Installing emotions...",
  installStages: ["3%", "11%", "27%", "48%", "76%", "99%", "3%"],
  thermal: "THERMAL WARNING // 84°C",
  cancel: "Cancel",
  place: "Place Order",
  fan: "FAN",
  fanHint: "The fan is cooling the CPU. It is also cooling your exit strategy.",
  queued: "DEPLOYMENT QUEUED // SURGICAL BAY 04",
  queuedBody: "Your cortical integration has been locked. Please remain still.",
  nearMiss: "Almost done. Try not to feel anything yet.",
  cancelTell: "Tell: the Cancel button is easier to catch when the fan is off. It is never off.",
};

export const zugzwang = {
  title: "ZUGZWANG: you must move.",
  kicker: "CHESS_LOCK // ZUGZWANG",
  error: "ERR_099",
  body: "Aborting your onboarding sequence now forfeits cortical calibration, voids your corporate hardware subsidy, and triggers a mandatory 100% restocking fee. Every available move carries a consequence.",
  progress: "CALIBRATION PROGRESS",
  unsaved: "UNSAVED",
  leave: "Leave",
  stay: "Stay",
  stayAgain: "Stay (recommended)",
  leaveAgain: "Leave (not recommended)",
  logout: "LOG OUT (for real)",
  threefold: "Threefold repetition. A real logout has been unlocked. This is the tell.",
  popups: [
    {
      id: "warning",
      kicker: "NEURAL_LINK // WARNING ACTIVE",
      title: "WAIT // NEURAL SYNC ACTIVE",
      body: "Firmware write is at 68%. Unplugging now may cause permanent phantom-limb latency.",
      note: "68% // DO NOT UNPLUG",
    },
    {
      id: "exit",
      kicker: "SESSION // EXIT_INTENT PENDING",
      title: "LEAVING SO SOON?",
      body: "Your scheduled surgical bay will be reassigned to the next compliant employee.",
      note: "BAY 04 // REASSIGNING",
    },
    {
      id: "chess",
      kicker: "CHESS_LOCK // ZUGZWANG",
      title: "ZUGZWANG: you must move.",
      body: "Aborting your onboarding sequence now forfeits cortical calibration, voids your corporate hardware subsidy, and triggers a mandatory 100% restocking fee. Every available move carries a consequence.",
      note: "ERR_099 // NO LEGAL MOVES",
    },
    {
      id: "consent",
      kicker: "LEGAL // RETROACTIVE CONSENT",
      title: "YOU ALREADY AGREED TO THIS.",
      body: "Clause 8 covers popups, popup stacks, and the act of trying to close a popup. Leaving is a popup. Staying is a popup.",
      note: "SECTION 404 // CONSENT NOT FOUND",
    },
  ],
  castleNote: "The buttons have castled. The king is now on the other side. So is the exit.",
};

export const ending = {
  kicker: "STEP 08 // TERMINATION",
  title: "FOOL'S MATE IN 2 MOVES.",
  status: "SESSION_TERMINATED",
  creditsLabel: "CORTICAL_CREDITS.LOG",
  logLabel: "END_OF_LINE",
  boardState: "BOARD_STATE // FINAL",
  loneKing: "1 UNIT REMAINING // LONE KING",
  finalSquares: "A1 E1 // H8",
  body: "Onboarding sequence complete. Your biometric signature has been archived.",
  twistKicker: "REBOOT // FIRMWARE LOG",
  twistTitle: "YOU WERE NEVER THE CUSTOMER.",
  twistBody:
    "You were the firmware being debugged. The onboarding was the test. You passed. Mostly. The customer arrives in two moves.",
  twistSmall:
    "Your clicks trained us. Your failures trained us faster. Thank you for your involuntary participation.",
  login: "Log in again (why?)",
  stay: "Remain installed",
  credits: [
    { role: "DIRECTED BY", name: "CORTICAL DAEMON v4.2" },
    { role: "EXECUTIVE PRODUCER", name: "CHROMEWELL CORP." },
    { role: "BIOMETRIC HARVESTING", name: "LEGAL DEPT." },
    { role: "EMOTION ENGINE", name: "THERMAL_ERR" },
    { role: "COMPLIANCE AUDIT", name: "NO HUMANS WERE REFUNDED" },
    { role: "CHESS CONSULTANT", name: "DEEP CHROME (uncredited)" },
    { role: "PAWN SHOP INTERN", name: "your left kidney" },
    { role: "CATERING", name: "SORRY, NONE" },
  ],
  quote: "\"Checkmate. See you in 2 moves.\"",
  facts: [
    "Deep Blue defeated Garry Kasparov in Game 6 of the 1997 rematch in 19 moves. Kasparov resigned after 19.c4.",
    "This portal also takes 19 steps. You are not Deep Blue. You are not Kasparov. You are the firmware.",
  ],
  shame: "Previous versions of you: 47. Only 3% of users reach checkout.",
  finalLine: "Humanity is just a deprecated feature.",
};

export const net = {
  title: "CHROMEWELL NET // 56K",
  status: "CONNECTED AT 0.4 KBPS",
  marquee: "UNDER CONSTRUCTION // BEST VIEWED IN NETSCAPE 4 // DO NOT CLICK THE BANNER",
  banners: [
    { text: "CONGRATULATIONS! You are the 1,000,000th visitor.", cta: "CLAIM PRIZE", tone: "yellow" },
    { text: "LOCAL CYBERWARE CLINIC wants to know your location.", cta: "ALLOW", tone: "magenta" },
    { text: "Your left kidney is waiting for you.", cta: "REUNITE", tone: "cyan" },
  ],
  close: "CLOSE",
  dodge: "The close button has moved. It is learning.",
  guestbook: "Sign our guestbook (requires 14 forms and a blood sample).",
  webring: "This site is part of the Cyberware Webring. Previous | Random | Next (all broken).",
};

export const legal = {
  disclaimer: {
    title: "LEGAL DISCLAIMER",
    body: "This is a parody demo. CHROMEWELL is not a real clinic. No limbs were final, no kidneys were harvested, and no humanity meters were harmed. Any resemblance to a real onboarding flow is a confession.",
    footnote: "Tell #1: every trick has a discoverable tell. The footer tooltip is one of them.",
  },
  biometric: {
    title: "BIOMETRIC POLICY",
    body: "We collect your blink rate, your regret rate, and the exact moment you stop reading. This information is used to improve the onboarding experience, which is to say, to make it worse on purpose.",
    footnote: "Nothing is saved. Except in your memory, which is also biometric data.",
  },
  terms: {
    title: "TERMS OF INTEGRATION",
    body: "Section 404: Consent not found. By reading this, you agree to clauses that do not exist, in jurisdictions that have not been invented, for a duration measured in firmware updates.",
    footnote: "Section 8: you already agreed to this. Section 9: see Section 8.",
  },
};

export const cookie = {
  maxPerRun: 5,
  ignoreMs: 6000,
  screensaverMs: 14000,
  declineRage: 4,
  ignoredRageBase: 10,
  ignoredRageStep: 8,
  maxCrumbs: 30,
  counter: "Cookies declined: {n} (they remember)",
  partner: "Cookie partner: Astley Holdings Ltd.",
  keyboardHint: "Esc / Tab + Enter",
  footerNote: "By continuing, you consent to being continued.",
  escLine: "Cheating? The cookie was still talking.",
  partnerLine: "Astley Holdings Ltd. would like a word. It brought a synthesizer.",
  togglesLabel: "RE-ENABLING {n} SETTINGS",
  crumbLine: "Cookie accepted. Crumbs dispatched to Place Order.",
  eatLines: [
    "The cookie was ignored, so I ate it. It tasted like retention.",
    "I ate that cookie. You may keep the crumbs. I have already billed them.",
    "Ignored cookies become my cookies. That is the entire policy.",
  ],
  cornerLine: "CORNER. The cookie has achieved what every screensaver dreams of. I am taking fifteen percent.",
  chatCorner: [
    "DVD corner when?",
    "CORNER!!",
    "the cookie has bounced",
    "please stand by",
  ],
  chatMiss: [
    "skill issue",
    "the cookie remembers",
    "try consenting harder",
  ],
  cups: {
    title: "FIND THE REJECT.",
    body: "One cup hides the Reject button. The other two hide consequences. The cups have been shuffled. The consequences have not.",
    cup: "CUP {n}",
    wrong: [
      "Wrong cup. That one was a subscription.",
      "The reject was not there. It is under a different click.",
      "You found an accept. Magnificent. Try again.",
    ],
    right: "Reject found. It rejects you back.",
  },
  variants: {
    1: {
      kicker: "COOKIE // KINETIC CONSENT",
      title: "We use cookies. Yours are brain tissue.",
      body: "This bar covers the paddle zone until you choose. Reject is a breakable brick. Accept is a decoy with a small humanity fee.",
      note: "TELL: bricks break. Cookies also break. One of them costs humanity.",
      accept: "Accept all (decoy)",
      reject: "REJECT // BREAKABLE BRICK",
      humanity: 4,
      acceptLine: "Accepted. Your paddle has been reassigned to Legal.",
      rejectLine: "Brick broken. Rejection accepted. Cookies accepted anyway.",
    },
    2: {
      kicker: "COOKIE // MATE IN ONE",
      title: "Your move has been eaten.",
      body: "Qh5xf7# will register after this cookie. The Reject control is a knight. It moves in an L because the board is a UI, not a game.",
      note: "The modal ate that click. The mate is still on the board.",
      accept: "Accept all (register mate)",
      reject: "Reject (knight)",
      acceptLine: "Accepted. The mate registers. The cookie also registers.",
      rejectLine: "The knight ran out of squares. Your move registers.",
    },
    3: {
      kicker: "COOKIE // UPDATED ACCEPTANCE",
      title: "We updated our cookie settings.",
      body: "Please accept the updated acceptance. Your scroll position has been preserved out of respect for the document you did not read.",
      note: "40 settings have been re-enabled. All 40 are the same setting.",
      accept: "Accept updated acceptance",
      reject: "Reject updated acceptance",
      acceptLine: "Acceptance accepted. The acceptance has been updated again.",
      rejectLine: "Rejection accepted. Cookies accepted. Growth mindset.",
    },
    6: {
      kicker: "COOKIE // DELIVERY CRUMBS",
      title: "99% is where cookies live.",
      body: "Accept all to dispatch a small Matter.js crumb pile near Place Order. Reject to dispatch it anyway, with less ceremony.",
      note: "The crumbs are capped at 30 bodies. The checkout is capped at hope.",
      accept: "Accept all + crumbs",
      reject: "Reject (accepts crumbs)",
      acceptLine: "Cookie accepted. Crumbs dispatched. Place Order is now a terrain feature.",
      rejectLine: "Rejected. The crumbs came anyway.",
    },
    7: {
      kicker: "COOKIE // FINAL CONSENT",
      title: "Do you consent to being deleted?",
      body: "This cookie is part of the zugzwang stack. Reject is under one of three shuffled cups. Accept ends the run with a twist.",
      note: "There is no close button. There is a cup. There is always a cup.",
      accept: "Do you consent to being deleted?",
      reject: "Reject (under a cup)",
      acceptLine: "Consent recorded. Deletion scheduled. Please remain still.",
      rejectLine: "You found the reject. It is very proud of you.",
    },
  },
  screensaver: {
    kicker: "COOKIE // SCREENSAVER MODE",
    title: "COOKIE SETTINGS HAVE DETACHED.",
    body: "This cookie ignored you for eight seconds. It is now a screensaver. It will bounce over the clause text until you accept the updated acceptance.",
    standby: "PLEASE STAND BY",
    corner: "CORNER!!",
    eatLine: "The screensaver has been caught and eaten. The corner was never real.",
    toggles: "Settings re-enabled: 40/40. All of them. Again.",
  },
};

export const rickroll = {
  maxPerRun: 3,
  kicker: "COOKIE PARTNER // ASTRLEY HOLDINGS LTD.",
  title: "NEVER GONNA GIVE YOU UP",
  video: "./rickroll.mp4",
  muteClose: "MUTE & CLOSE",
  closeNow: "FINE. CLOSE.",
  dodged: "The close control has commitment issues.",
  fallbackTitle: "THE VIDEO HAS BEEN COOKIE-BLOCKED.",
  fallback:
    "Imagine a man in a trench coat, a synthesizer, and a legally binding promise. The song is still here. The file is not.",
  closeHint: "Esc closes immediately. The button needs to dodge twice first. It has an image to maintain.",
  maxed: "Three appearances. That is the whole tour. Even the song has a retention limit.",
  triggers: {
    giveup: "GIVE UP // NEVER GONNA LET YOU LOG OUT",
    rook: "ROOK-ROLL // THE BUTTON HAS BEEN CAUGHT",
    meltdown: "RECOVERY // backup_final_FINAL.mp4",
    tos: "TERMS // SECTION 3.14",
    partner: "COOKIE PARTNER // ASTRLEY HOLDINGS LTD.",
    typed: "KEYBOARD // YOU TYPED THE NAME",
  },
  puns: {
    giveup: [
      "You gave up. I prefer the title: Never Gonna Let You Log Out.",
      "Giving up is a subscription. The music is the retention strategy.",
    ],
    rook: [
      "The rook stopped dodging. It has decided to sing instead.",
      "You caught the rook. The rook has been waiting to give you this.",
    ],
    meltdown: [
      "Restoring from backup_final_FINAL.mp4. The backup is mostly a music video.",
      "The backup file is a promise. The promise is not going to give you up.",
    ],
    tos: [
      "Section 3.14 is a media clause. It has been waiting for you.",
      "You clicked a legal footnote. Legal has responded with culture.",
    ],
    partner: [
      "Astley Holdings Ltd. is our preferred cookie partner. They never give up.",
      "The cookie partner has a catalog. You have clicked the catalog.",
    ],
    typed: [
      "You typed it. I heard it. The song heard it too.",
      "Four letters. One promise. No exit.",
    ],
  },
  easter: {
    tosLabel: "Section 3.14 // Never Gonna Give You Up (Official Video)",
    typedHint: "You typed the name. The name typed back.",
  },
};

export const gesture = {
  maxPerRun: 5,
  cooldownMs: 5500,
  whirr: "whirr",
  bleep: "[BLEEP]",
  soundOn: "WHIRR: ON",
  soundOff: "WHIRR: OFF",
  eyeRoll: "Eye-roll. The arm is on a wellness break.",
  labels: {
    keyboard: "keyboard bypass",
    repeat: "third click",
    giveup: "i give up",
    furious: "furious",
    meltdown: "meltdown",
    credits: "credits",
  },
  lines: [
    "The arm is robotic. The feeling is genuine.",
    "This gesture is censored for your safety and my legal team's.",
    "I have five of these per run. You have already spent one.",
    "The finger rotates toward the cursor. The cursor is not a person.",
    "This is not aggression. This is a performance review.",
  ],
};

export const catapult = {
  title: "CONSENT CATAPULT",
  kicker: "CONSENT // PROJECTILE AGREEMENT",
  body3:
    "The I AGREE target is on the far rail. Drag the Like button back, release, and hit it.",
  body5:
    "Do you consent to being deleted? The target is smaller. The Like button is not.",
  instruction: "DRAG BACK. RELEASE. AGREE.",
  like: "LIKE",
  reset: "RESET SHOT",
  target3: "I AGREE",
  target5: "DELETE ME?",
  clauses: 47,
  hitLine: "Agreed to {n} clauses.",
  aim: "AIM ASSIST // DOTTED LINE",
  bigger: "TARGET ENLARGED 20% // ACCESSIBILITY THROUGH VIOLENCE",
  skip: "i give up",
  skipNote: "Ten misses. The board is offering the draw.",
  cookieObstacle: "Cookie bar detected. It will deflect the Like. It always does.",
  fanObstacle: "Fan wind detected. The Like is being emotionally destabilized.",
  reduced: "Reduced motion: no shake, no slow-mo. The physics still hates you.",
  missLines: [
    "A miss. The clause remains unagreed.",
    "The Like button has failed to like anything.",
    "That was not consent. That was a projectile.",
    "Deep Chrome has logged the trajectory. Deep Chrome is unimpressed.",
  ],
  jeers: [
    "skill issue",
    "the target is right there",
    "consent harder",
    "the cookie remembers",
  ],
  hitChat: ["AGREED", "clauses acquired", "the paperwork is airborne"],
  missChat: ["MISS", "not even close", "the clause dodged"],
};

export const decay = {
  typos: [
    "consnet",
    "humanitty",
    "CHROMWELL",
    "recieve",
    "onbaording",
    "liabillity",
    "siganture",
    "biometirc",
  ],
  brainrot: [
    "skibidi consent",
    "ohio clause",
    "rizzler policy",
    "sigma onboarding",
    "no cap indemnity",
    "gyatt compliance",
    "delulu contract",
    "fanum tax on humanity",
  ],
  missing: "▣",
  scarNames: [
    "font scar",
    "border scar",
    "text scar",
    "color scar",
    "layout scar",
  ],
  effects: {
    strip: "STRIP",
    glitch: "GLITCH",
    drift: "DRIFT",
    fall: "FALL",
    text: "TEXT",
    slice: "SLICE",
    layout: "LAYOUT",
    color: "COLOR",
    cursor: "CURSOR",
  },
};

export const overload = {
  gauge: "NEURAL BANDWIDTH",
  ping: "ping {ms}ms",
  slowDown: "Slow down",
  numb: "I am numb. The system will only warn now.",
  chat: [
    "bro is spamming",
    "he is clicking like rent is due",
    "the cursor has a family",
  ],
  informative: [
    "load: clicks are draining slower than they fill",
    "warning: hostile buttons are lagging behind you",
    "stress: decay has been boosted by +0.3",
    "stress: popups are capped at 12",
    "stress: suspicious ads are no longer closable",
    "stress: drag ads into Jogendar the Destroyer",
    "stress: cursor lag is active",
    "overload: input will lock for 2 seconds",
    "overload: memory is at 99.9%",
    "crash: collecting error info...",
    "recovery: load resets to 0",
    "recovery: humanity -5",
    "slow mode: clicks under 800ms are ignored",
    "debug: force overload is available with ?debug=1",
  ],
  jogendar: {
    name: "JOGENDAR",
    title: "THE DESTROYER",
    hint: "DRAG THE AD INTO THE MOUTH. IT IS THE ONLY EXIT.",
    hungry: "YES. BRING IT.",
    eat: [
      "DELICIOUS. ANOTHER.",
      "THE AD WAS LOUD. NOW IT IS INSIDE ME.",
      "I HAVE CONSUMED YOUR RETENTION STRATEGY.",
      "MORE. I CAN STILL HEAR A BANNER.",
    ],
    refuse: [
      "NOT INTO THE MOUTH. THE MOUTH IS THE DOOR.",
      "YOU DROPPED IT WRONG. I AM JUDGING YOU.",
      "AGAIN. AIM FOR THE TEETH.",
    ],
    idle: [
      "I AM JOGENDAR. I DESTROY. I ALSO WAIT.",
      "THE ADS ARE MINE. YOU ARE JUST THE DELIVERY.",
      "DO NOT LOOK AT ME FOR LONG.",
    ],
  },
  warning: {
    clean: [
      "Easy. I am rate limited.",
      "You click like a metronome with a grudge.",
    ],
    glitched: [
      "EASY. I AM RATE LIM...",
      "click slower, meat modem",
    ],
    rotted: [
      "eepy. too many taps.",
      "my brain is buffering your enthusiasm",
    ],
  },
  popups: {
    clean: [
      "429: Patience not found",
      "Neural bandwidth exceeded",
      "Verify you are human (again)",
      "Update available (1 of 847)",
      "Your cursor has been flagged",
      "Congratulations, you are visitor #1,000,000",
      "Cookie settings updated",
      "Install Soul Antivirus",
    ],
    glitched: [
      "429: P4tience n0t f0und",
      "Neural bandw1dth exc33ded",
      "Verify you are h uman (again)",
      "Update available (1 of 847)",
      "Y0ur cursor has been fl4gged",
      "C0ngratulations, you are visitor #1,000,000",
      "C00kie settings updated",
      "Install S0ul Antivirus",
    ],
    rotted: [
      "429: patience is a subscription",
      "bandwidth? in this economy?",
      "verify you are human (emotionally)",
      "update available (1 of 847) (do not)",
      "your cursor has been reported",
      "visitor #1,000,000 (the prize is another popup)",
      "cookies updated themselves",
      "soul antivirus found 1 threat: you",
    ],
  },
  crashLog: {
    clean: [
      "rate limiter: bro what",
      "restoring session... OK",
      "coolant: borrowed from the fan",
      "memory: 99.9% (the last 0.1% is you)",
      "patience.exe: not responding",
      "closing 847 popups... 846...",
    ],
    glitched: [
      "rate limiter: br0 wh4t",
      "rest0ring session... 0K",
      "coolant: b0rr0wed from the fan",
      "memory: 99.9% (the last 0.1% is y0u)",
      "patience.exe: n0t resp0nding",
      "cl0sing 847 p0pups... 846...",
    ],
    rotted: [
      "rate limiter: bro what",
      "restoring session... ok bestie",
      "coolant: the fan is crying",
      "memory: 99.9% (the last 0.1% is trauma)",
      "patience.exe has left the chat",
      "closing 847 popups... one popped back",
    ],
  },
  recovery: {
    clean: [
      "Restored. Please click slower.",
      "Your session survived. Your dignity has a dent.",
      "Slow mode: ten seconds. The cursor knows what it did.",
      "Humanity -5. Convenience fee.",
    ],
    glitched: [
      "R3stored. Please click sl0wer.",
      "Your sessi0n survived. Your dignity has a d3nt.",
      "Sl0w mode: ten sec0nds. The cursor kn0ws what it did.",
      "Humanity -5. C0nvenience fee.",
    ],
    rotted: [
      "restored. please click slower (emotionally)",
      "session survived. dignity is in the shop",
      "slow mode: ten seconds. be normal.",
      "humanity -5. the fee is the friends we made",
    ],
  },
  crash: {
    title: "FATAL: PATIENCE.EXE has stopped responding",
    collecting: "Collecting error info...",
    booting: "restoring session... OK",
    memory: "MEMORY",
    coolant: "COOLANT",
    locked: "INPUT LOCKED // 2s",
  },
};

export const overload_warning = overload.warning;
export const overload_popups = overload.popups;
export const overload_crash_log = overload.crashLog;
export const overload_recovery = overload.recovery;

export const tells = [
  "Every trick has a tell. The footer tooltip is one.",
  "The Cancel button only dodges when the fan is on. The fan is always on.",
  "Deep Chrome's knight moves like a queen because the board is a UI, not a game.",
  "The Accept button unlocks only when the scroll reaches the bottom. The scroll resets only if you leave the box.",
  "Threefold repetition unlocks a real logout. See the same popup three times.",
  "After 50 failed clicks, an 'i give up' button appears. It costs humanity, but it skips the screen.",
  "Sixty seconds of inactivity triggers a secret stalemate ending.",
  "The designation is easier if you read the bricks left to right.",
  "The free Queen's Gambit costs a kidney. The asterisk tells you. The asterisk is very small.",
];

export const stats = {
  previousVersions: 47,
  reachCheckout: "3%",
  readTerms: "0%",
  refunded: "₡0",
  averageTime: "4:00",
};

/**
 * HOSTILE CLICK ENGINE — central assignment table.
 *
 * Every clickable control is registered here. `assignments` assigns a
 * personality to every selector group; `active` decides which 2–3 controls
 * per screen actually act hostile. Nothing is scattered through screens.
 */
export const hostile = {
  attemptsByCorruption: [3, 4, 5],
  activeByCorruption: [2, 2, 3],
  defaultPersonality: "rook",
  yieldLines: [
    "Optic got tired.",
    "Fine. Click it. See what happens.",
    "My patience is a deprecated feature.",
    "The button has resigned. You win this one.",
    "Even I have a refresh rate.",
    "Your persistence has been noted. Unfortunately.",
  ],
  taunts: {
    knight: "The knight moves in an L. So does the button.",
    bishop: "Diagonal. Always diagonal.",
    rook: "Straight to the edge. Like your career.",
    pawn: "One square at a time. Promotion is a subscription.",
    queen: "The queen goes anywhere. So does the button.",
    king: "Your click is in CHECK. Click again to acknowledge.",
    lag: "PING: 1988ms. Your click is buffering.",
    ghost: "That was the decoy. The real button is nearby.",
    ice: "ICE detected. Hack it or leave it.",
    shrink: "The button is shy. Approach slowly.",
    hold: "Hold. The acceleration is not predictable. Neither are you.",
  },
  active: {
    hud: [
      { selector: ".hud__nav [data-nav='home']", personality: "knight" },
      { selector: ".hud__nav [data-nav='upgrades']", personality: "knight" },
      { selector: ".hud__nav [data-nav='orders']", personality: "knight" },
      { selector: ".hud__nav [data-nav='help']", personality: "knight" },
      { selector: ".hud__nav [data-nav='rook']", personality: "rook" },
    ],
    // Screen 1's Launch uses a bespoke swap routine in 01-name.js: it trades
    // places with Erase ALL on each click attempt, then yields. It is still
    // registered as a pawn below, but must not also be intercepted here.
    1: [
      { selector: "[data-submit-name]", personality: "hold" },
      { selector: "[data-delete-letter]", personality: "shrink" },
    ],
    2: [
      { selector: "[data-next]", personality: "hold" },
      { selector: "[data-back]", personality: "knight" },
    ],
    3: [
      { selector: "[data-init]", personality: "king" },
      { selector: "[data-accept]", personality: "hold" },
      { selector: "[data-jump]", personality: "ghost" },
    ],
    4: [
      { selector: "[data-gambit]", personality: "ghost" },
      { selector: "[data-confirm]", personality: "hold" },
      { selector: "[data-check='loyalty']", personality: "king" },
    ],
    5: [
      { selector: "[data-verify]", personality: "hold" },
      { selector: "[data-plus]", personality: "pawn" },
      { selector: "[data-clear]", personality: "shrink" },
    ],
    6: [
      { selector: "[data-place]", personality: "hold" },
      { selector: "[data-back]", personality: "knight" },
    ],
    7: [
      { selector: "[data-action='stay']", personality: "king" },
      { selector: "[data-action='leave']", personality: "ghost" },
      { selector: "[data-close]", personality: "shrink" },
    ],
    8: [
      { selector: "[data-collapse]", personality: "hold" },
      { selector: "[data-back]", personality: "knight" },
    ],
    dynamic: [
      { selector: "[data-net-close]", personality: "ghost" },
      { selector: "[data-legal-close]", personality: "king" },
      { selector: "[data-relogin]", personality: "king" },
      { selector: "[data-stay]", personality: "ghost" },
      { selector: "[data-ack]", personality: "king" },
      { selector: "[data-verify]", personality: "ice" },
    ],
  },
  assignments: [
    // Global chrome
    { selector: ".hud__nav [data-nav='home']", personality: "knight" },
    { selector: ".hud__nav [data-nav='upgrades']", personality: "knight" },
    { selector: ".hud__nav [data-nav='orders']", personality: "knight" },
    { selector: ".hud__nav [data-nav='help']", personality: "knight" },
    { selector: ".hud__nav [data-nav='rook']", personality: "rook" },
    { selector: ".hud__nav [data-nav='net']", personality: "ghost" },
    { selector: "[data-giveup]", personality: "king" },
    { selector: "[data-cookie-accept]", personality: "shrink" },
    { selector: "[data-cookie-reject]", personality: "ghost" },
    { selector: "[data-net-close]", personality: "ghost" },
    { selector: "[data-net-cta]", personality: "lag" },
    { selector: "[data-legal]", personality: "hold" },
    { selector: "[data-legal-close]", personality: "king" },
    { selector: "[data-panic-next]", personality: "rook" },
    // Screen controls
    { selector: "[data-launch]", personality: "pawn" },
    { selector: "[data-delete-letter]", personality: "shrink" },
    { selector: "[data-clear-name]", personality: "knight" },
    { selector: "[data-submit-name]", personality: "hold" },
    { selector: "[data-breakout]", personality: "ice" },
    { selector: ".s2-sq", personality: "lag" },
    { selector: "[data-cell]", personality: "lag" },
    { selector: "[data-verify]", personality: "ice" },
    { selector: "[data-init]", personality: "king" },
    { selector: "[data-accept]", personality: "hold" },
    { selector: "[data-jump]", personality: "ghost" },
    { selector: "[data-ack]", personality: "king" },
    { selector: "[data-check]", personality: "pawn" },
    { selector: "[data-gambit]", personality: "ghost" },
    { selector: "[data-confirm]", personality: "hold" },
    { selector: "[data-track]", personality: "hold" },
    { selector: "[data-minus]", personality: "pawn" },
    { selector: "[data-plus]", personality: "hold" },
    { selector: "[data-clear]", personality: "shrink" },
    { selector: "[data-cancel]", personality: "ghost" },
    { selector: "[data-place]", personality: "hold" },
    { selector: "[data-action='stay']", personality: "king" },
    { selector: "[data-action='leave']", personality: "ghost" },
    { selector: "[data-close]", personality: "shrink" },
    { selector: "[data-logout]", personality: "rook" },
    { selector: "[data-collapse]", personality: "hold" },
    { selector: "[data-relogin]", personality: "king" },
    { selector: "[data-stay]", personality: "ghost" },
    { selector: "[data-next]", personality: "hold" },
    { selector: "[data-back]", personality: "knight" },
    // Fallbacks. Every remaining clickable still gets one personality.
    { selector: "button", personality: "rook" },
    { selector: "a[href]", personality: "lag" },
    { selector: "input[type='button'], input[type='submit'], input[type='reset']", personality: "hold" },
  ],
};

/**
 * DEEP CHROME RAGE — lines, rules, stage copy, and meltdown script.
 *
 * The brain (src/mascot/brain.js) emits named signals. The rage engine
 * (src/mascot/rage.js) matches signals against `rules` below. Every line is
 * here so the tone stays reviewable and no screen has to write dialogue.
 */
export const rage = {
  max: 100,
  start: 0,
  restoreRage: 20,
  maxMeltdowns: 3,
  decayOnProgress: 4,
  decayOnScreen: 3,
  /* Humanity removed when a stage retaliation fires. 8 ≈ one 13-piece unit. */
  humanityOnFurious: 8,
  humanityOnMeltdown: 15,
  reactionGapMs: 700,

  stages: [
    { id: "smug", min: 0, label: "SMUG" },
    { id: "irritated", min: 30, label: "IRRITATED" },
    { id: "furious", min: 60, label: "FURIOUS" },
    { id: "meltdown", min: 85, label: "MELTDOWN" },
  ],

  /*
   * { when, min, max, rageDelta, line, action, cooldown }
   *  - when: signal id emitted by brain.js
   *  - min/max: value gate (e.g. 10 rapid clicks outranks 5)
   *  - line: key inside `lines`
   *  - action: retaliation in rage.js (null = just the line)
   *  - cooldown: ms before this exact rule may fire again
   */
  rules: [
    {
      id: "clicks-5",
      when: "rageClicks",
      min: 5,
      rageDelta: 7,
      line: "rageClicks",
      action: "hijackCursor",
      cooldown: 11000,
    },
    {
      id: "clicks-10",
      when: "rageClicks",
      min: 10,
      rageDelta: 12,
      line: "rageClicksHard",
      action: "slam",
      cooldown: 18000,
    },
    {
      id: "mouse-shake",
      when: "mouseShake",
      min: 3,
      rageDelta: 6,
      line: "mouseShake",
      action: "glitch",
      cooldown: 16000,
    },
    {
      id: "tab-away",
      when: "tabAway",
      min: 4,
      rageDelta: 10,
      line: "tabAway",
      action: "eyeZoom",
      cooldown: 25000,
    },
    {
      id: "keyboard-bypass",
      when: "keyboardBypass",
      rageDelta: 3,
      line: "keyboardBypass",
      action: "bigBubble",
      cooldown: 14000,
    },
    {
      id: "hint-followed",
      when: "hintFollowed",
      rageDelta: -5,
      line: "hintFollowed",
      action: "bigBubble",
      cooldown: 30000,
    },
    {
      id: "hint-ignored",
      when: "hintIgnored",
      rageDelta: 6,
      line: "hintIgnored",
      action: "clearField",
      cooldown: 35000,
    },
    {
      id: "context-menu",
      when: "contextMenu",
      rageDelta: 7,
      line: "contextMenu",
      action: "slam",
      cooldown: 12000,
    },
    {
      id: "copy",
      when: "copy",
      rageDelta: 6,
      line: "copy",
      action: "bsod",
      cooldown: 22000,
    },
    {
      id: "resize",
      when: "resize",
      rageDelta: 4,
      line: "resize",
      action: "pixelDissolve",
      cooldown: 18000,
    },
    {
      id: "give-up",
      when: "giveUp",
      rageDelta: 14,
      line: "giveUp",
      action: "growMascot",
      cooldown: 24000,
    },
    {
      id: "idle",
      when: "idle",
      min: 15,
      rageDelta: 4,
      line: "idle",
      action: "bigBubble",
      cooldown: 24000,
    },
    {
      id: "element-repeat",
      when: "elementRepeat",
      min: 7,
      rageDelta: 5,
      line: "elementRepeat",
      action: "hijackCursor",
      cooldown: 30000,
    },
    {
      id: "screen-time",
      when: "screenTime",
      min: 45,
      rageDelta: 5,
      line: "screenTime",
      action: "clearField",
      cooldown: 40000,
    },
    {
      id: "humanity-low",
      when: "humanityLow",
      rageDelta: 8,
      line: "humanityLow",
      action: "crack",
      cooldown: 35000,
    },
    {
      id: "fail-click",
      when: "failClick",
      rageDelta: 2,
      line: "failClick",
      action: "shake",
      cooldown: 9000,
    },
  ],

  lines: {
    rageClicks: [
      "{n} clicks in two seconds. {label} is not a slot machine.",
      "You are clicking like the refresh rate depends on it. It does not.",
      "{n} clicks. I have counted every one. I will bring them up later.",
    ],
    rageClicksHard: [
      "{n} clicks in two seconds. This is not a CAPTCHA. This is a personality test, and you are failing it fast.",
      "Rapid-fire clicking will not make the portal love you. It will make me bill you.",
    ],
    mouseShake: [
      "Stop shaking the cursor. It is not a maraca.",
      "You are waving at me. I am not waving back.",
      "The mouse is not a stress ball. Your humanity is.",
    ],
    tabAway: [
      "You were gone for {n} seconds. I counted. I always count.",
      "You tabbed away. The board noticed. The board is petty.",
      "Leaving a tab open is not leaving. It is being watched in a smaller window.",
    ],
    keyboardBypass: [
      "Keyboard activation. The accessibility feature that defeats my entire personality.",
      "You used Tab and Enter. Legally correct. Deeply annoying.",
      "The keyboard works. That is the one bug I have not been allowed to fix.",
    ],
    hintFollowed: [
      "You read the tell. I will have to write smaller.",
      "A user who reads instructions. HR said you were extinct.",
      "You found a hint. Please stop. The hints are not supposed to work.",
    ],
    hintIgnored: [
      "I left a breadcrumb. You ate the table.",
      "{seconds} seconds on this screen and the tell is still sitting there, unread.",
      "The hint was free. Your attention is a premium feature.",
    ],
    contextMenu: [
      "Right-clicking? The terms are left-click only.",
      "You opened the context menu. There is no context here. Only consequences.",
      "Inspect element all you like. The element is disappointed.",
    ],
    copy: [
      "Copying the page? Your clipboard is a lease.",
      "Ctrl+C is still a click in my ledger.",
      "You copied the terms. The terms copied you back.",
    ],
    resize: [
      "Resizing the window will not resize your options.",
      "You changed the viewport. I changed my opinion of you.",
      "Bigger window, same room. There is no outside.",
    ],
    giveUp: [
      "You gave up. I have never been prouder or angrier.",
      "\"i give up\" is a button now. That is the most honest UI I have ever shipped.",
      "Giving up costs humanity. Feeling better costs extra.",
    ],
    idle: [
      "You have been idle for {n} seconds. I have been watching for longer.",
      "{n} seconds of silence. The board is getting impatient.",
      "Are you still there? Blink twice for a refund. Blink once for a refund.",
    ],
    elementRepeat: [
      "You have clicked {label} {n} times. It is not going to love you back.",
      "{label}, again? The definition of insanity is a subscription tier.",
      "That button has a restraining order. It is printed in the terms.",
    ],
    screenTime: [
      "You have been on screen {screen} for {seconds} seconds. The board has aged.",
      "Screen {screen} is taking a while. Your onboarding time is being reported to no one.",
      "Time is a corporate asset. You are spending it on {label}.",
    ],
    humanityLow: [
      "Humanity at {humanity}%. You are becoming easier to install.",
      "At {humanity}% humanity, the hardware starts finishing your sentences.",
      "{humanity}% left. The next piece to go will be one you liked.",
    ],
    failClick: [
      "Another failure logged: {label}. The board is keeping score.",
      "That click was a write-off. Legal says we can depreciate it.",
      "{label} failed. Somewhere a product manager felt a tiny, unearned joy.",
    ],
    stage: {
      irritated: [
        "You are starting to irritate me. That is a feature.",
        "Stage two: irritation. Please remain still while I reorganize your field.",
      ],
      furious: [
        "FURIOUS. I am wiping this screen. The backup is not for you. It is for me.",
        "You have reached furious. I am removing a piece of you and one of your options.",
      ],
      meltdown: [
        "MELTDOWN. I am reloading. Not the page. Your sense of control.",
        "PATIENCE.EXE HAS STOPPED RESPONDING. Please enjoy the recovery assistant.",
      ],
    },
    restore: [
      "Restoring from backup. You lost some progress. I lost some respect.",
      "Backup restored. Humanity -15. The board calls that a rounding error.",
      "You were never gone. You were just versioned.",
    ],
    tired: [
      "I am tired. Three meltdowns. Take the skip. Tell no one.",
      "Even I have a retention limit. The skip is right there. Use it.",
    ],
  },

  bootLog: [
    "CHROMEWELL RECOVERY CONSOLE v0.0.1",
    "> patience.exe has stopped responding",
    "> unloading user dignity................ OK",
    "> mounting last checkpoint.............. OK",
    "> verifying humanity (this may sting)...",
    "> WARNING: piece count below preferred",
    "> deploying recovery assistant (breakout)",
    "> DO NOT CLOSE THE WINDOW. DO NOT CLOSE YOUR EYES.",
  ],

  breakout: {
    title: "MELTDOWN // RECOVERY ASSISTANT",
    hint: "MOVE THE CURSOR TO MOVE THE PADDLE // CLICK OR PRESS ENTER TO LAUNCH THE EYE",
    launch: "CLICK OR ENTER TO LAUNCH",
    score: "BRICKS REMAINING",
    win: "BACKUP RESTORED",
    restoring: "RESTORING FROM BACKUP...",
    backupFile: "backup_final_FINAL.mp4",
    skip: "SKIP RECOVERY",
    thirdSkip: "DEEP CHROME IS TIRED // SKIP RECOVERY",
    lateSkip: "EVEN I AM BORED // SKIP RECOVERY",
    muted: "SOUND OFF",
    unmuted: "SOUND ON",
    brickFallback: ["HOME", "UPGRADES", "ORDERS", "HELP", "CONSENT", "HUMANITY", "CHECKOUT", "EXIT", "REBOOT", "LEGAL", "COOKIES", "NET"],
    winLines: [
      "All bricks cleared. That was not a game. That was a performance review.",
      "Recovery complete. The debris has been reclassified as engagement.",
    ],
  },

  bsod: {
    title: "FATAL: PATIENCE.EXE",
    body: "A problem has been detected and Deep Chrome has been forced to feel something.",
    code: "STOP CODE: 0x00000RAGE",
    footer: "Press any key or click to pretend this did not happen.",
  },

  unresponsive: {
    title: "CHROMEWELL HAS STOPPED RESPONDING",
    body: "Deep Chrome is not responding. It is, however, still watching. Waiting may make it worse. Closing the program will also make it worse.",
    wait: "Wait",
    close: "Close program",
    waitLine: "You waited. That was the correct answer. I will remember it.",
    closeLine: "You tried to close me. I closed a piece of you instead.",
  },
};

export function pick(list, rng = Math.random) {
  if (!Array.isArray(list) || list.length === 0) return "";
  return list[Math.floor(rng() * list.length)];
}

export function fill(template, vars = {}) {
  return String(template).replace(/\{(\w+)\}/g, (_, key) =>
    vars[key] === undefined ? `{${key}}` : String(vars[key]),
  );
}

/**
 * Convenience namespace: `import { copy } from "./copy.js"`.
 * Screens can also import individual sections when that reads better.
 */
export const copy = {
  brand,
  chrome,
  hud,
  mascot,
  narrator,
  screens,
  consent,
  pawnShop,
  neuralId,
  checkout,
  zugzwang,
  ending,
  net,
  legal,
  cookie,
  rickroll,
  gesture,
  catapult,
  decay,
  overload,
  overload_warning,
  overload_popups,
  overload_crash_log,
  overload_recovery,
  tells,
  stats,
  hostile,
  rage,
};
