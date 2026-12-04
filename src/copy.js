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
  moveLog: "MOVE LOG",
  algebraic: "ALGEBRAIC",
  moves: "MOVES",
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
  tells: "Move log is decorative. Deep Chrome is not a chess engine. It is a business model.",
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

/**
 * The 19-step notation log. One entry per major onboarding beat.
 * Homage: Deep Blue–Kasparov, 1997 rematch, Game 6 — Deep Blue won in 19
 * moves; Kasparov resigned after 19.c4. The chess here is deliberately fake.
 */
export const moveScript = [
  { notation: "1. Launch? e4", label: "Breakout launched" },
  { notation: "1... e5", label: "Designation accepted" },
  { notation: "2. Prove human. Bc4", label: "Humanity check opened" },
  { notation: "2... Nf6", label: "Illegal move detected" },
  { notation: "3. Consent. Qh5", label: "Terms scrolled" },
  { notation: "3... Nc6", label: "Scroll reset" },
  { notation: "4. Accept? Bxf7+", label: "Clause accepted" },
  { notation: "4... Kxf7", label: "Free gambit claimed" },
  { notation: "5. Kidney? Qf3+", label: "Left kidney pending" },
  { notation: "5... Ke6", label: "Neural dial tuned" },
  { notation: "6. Verify. Qd5+", label: "Link verified" },
  { notation: "6... Kf6", label: "Emotions installing" },
  { notation: "7. Checkout. Qg5+", label: "Progress reached 99%" },
  { notation: "7... Kh8", label: "Zugzwang popup" },
  { notation: "8. Stay? Qh6", label: "Castled" },
  { notation: "8... Qxh7+", label: "Leave clicked" },
  { notation: "9. Fool's mate. Qxh7#", label: "Credits roll" },
  { notation: "9... Kxh7", label: "Firmware debugged" },
  { notation: "0–1", label: "Deep Chrome wins" },
];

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

export const tells = [
  "Every trick has a tell. The footer tooltip is one.",
  "The move log is fake. The chess is fake. The humanity meter is real.",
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
  moveScript,
  consent,
  pawnShop,
  neuralId,
  checkout,
  zugzwang,
  ending,
  net,
  legal,
  tells,
  stats,
};
