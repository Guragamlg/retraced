/**
 * Plain language copy.
 *
 * Every string in here is written for a visitor with no biometrics background:
 * short sentences, everyday nouns, no acronym introduced before it is explained.
 * It is kept in one file so the whole register can be reviewed and checked for
 * dashes and filler in a single pass.
 */

export type GuideStep = {
  /** Short imperative label. */
  title: string;
  /** One sentence, no jargon. */
  body: string;
  /** Optional plain gloss of the technical term the step replaces. */
  jargon?: { term: string; plain: string };
};

export const PLAIN = {
  toggleLabel: "Simple language",
  toggleHint: "Plain steps, no jargon",

  landing: {
    eyebrow: "How this works",
    lead: "Three plain steps, no experience needed.",
    steps: [
      {
        title: "Pick a fingerprint",
        body: "Put a finger on the reader, or choose one of the sample prints on this page to try it without hardware.",
        jargon: { term: "capture", plain: "the frame the reader sends" },
      },
      {
        title: "Clean up the faded lines",
        body: "Old or worn prints have faint lines. The page brightens those lines so the computer can read them, the same way you might hold old paper up to a lamp.",
        jargon: { term: "CLAHE", plain: "brightening the faint lines" },
      },
      {
        title: "Check who it matches",
        body: "Two small computer programs each guess whose fingerprint it is. If both guess the same person, you can trust the answer more.",
        jargon: { term: "consensus", plain: "both programs agreeing" },
      },
    ] satisfies GuideStep[],
    privacyNote: "Your fingerprint picture stays on your own device. It is never sent anywhere.",
    heroLead:
      "This page checks a fingerprint without sending it to a company server. Both small computer programs run right here in your browser.",
    heroTitle: "The fingerprint never leaves the browser.",
  },

  studio: {
    eyebrow: "Simple guide",
    lead: "Three steps, left to right. The reader does the first one for you.",
    steps: [
      {
        title: "Step 1: Scan a finger",
        body: "Put a finger on the reader, or choose a file. The print draws itself onto the hand and stays inside this browser tab.",
        jargon: { term: "capture source", plain: "where the picture comes from" },
      },
      {
        title: "Step 2: Watch the print land",
        body: "The switch labelled CLAHE brightens faint ridge lines. Leave it on for old or worn prints, and turn it off to compare against the original.",
        jargon: { term: "preprocessing", plain: "tidying the picture first" },
      },
      {
        title: "Step 3: Check who it matches",
        body: "The page lists the five most likely people with a confidence score for each. A reader scan runs by itself. Nothing is saved unless you sign in and press save.",
        jargon: { term: "inference", plain: "the programs making their guess" },
      },
    ] satisfies GuideStep[],
    modes: {
      standard: "Standard technical",
      simple: "Simple language",
    },
    guideLabels: {
      mode: "Which program to use",
      modeHint: "Edge Fast is quicker. Forensic Deep is more careful. Consensus uses both.",
      threshold: "How sure the answer must be",
      thresholdHint: "Raise this if a wrong match would be a problem. Lower it if too many correct prints are being turned away.",
      run: "Run verification",
      runHint: "This only reads the print. It does not save anything.",
      save: "Save to the log",
      saveHint: "Needs a free account. Only the result and the timing are stored, never the picture.",
      results: "What the programs guessed",
      resultsHint: "Top five guesses, highest first. The score is how sure the program is.",
    },
    awaiting: {
      title: "The programs are not installed yet",
      body: "An administrator still needs to upload the two model files. Everything else on this page already works: you can pick a print, watch the lines brighten, and see the size of the data the programs will read.",
    },
  },

  dashboard: {
    eyebrow: "Simple guide",
    lead: "This page is the record of every scan you have saved.",
    steps: [
      {
        title: "The four boxes at the top",
        body: "How many scans you saved, how many were confident enough to count, how fast your computer was, and which of the two programs you used most.",
        jargon: { term: "KPI", plain: "the summary boxes" },
      },
      {
        title: "The table underneath",
        body: "One row per saved scan. You can search it, filter it, and download it as a spreadsheet or a data file.",
        jargon: { term: "audit ledger", plain: "the saved scan list" },
      },
      {
        title: "The people list",
        body: "The students and staff whose prints the programs can recognise. Add a name once and it appears next to their code everywhere.",
        jargon: { term: "subject directory", plain: "the people list" },
      },
    ] satisfies GuideStep[],
    empty: "No scans saved yet. Run one in the workbench and press save.",
  },

  glossary: [
    { term: "Model", plain: "A file that has learned to recognise fingerprints from examples." },
    { term: "Tensor", plain: "The picture turned into a grid of numbers so a model can read it." },
    { term: "WASM", plain: "A way to run a fast program inside a web page." },
    { term: "Threshold", plain: "The score a guess has to beat before it counts." },
  ],
} as const;
