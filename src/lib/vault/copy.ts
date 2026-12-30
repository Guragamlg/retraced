/**
 * Private vault copy.
 *
 * Two registers of the same text. The standard one is written for someone who
 * already knows what a template is. The simple one never assumes that, and
 * explains the encryption without a single acronym left standing.
 *
 * Kept in one file so the whole register can be reviewed for dashes and filler
 * in a single pass, the same way the landing copy is.
 */

export const VAULT_COPY = {
  eyebrow: { standard: "Private vault", simple: "Your own locked cabinet" },

  title: {
    /** Split so the component can emphasise the second clause in calligraphy. */
    standard: ["Enrol judges, then read them", "through damage"] as const,
    simple: ["Save a judge, then test them", "with ink on the print"] as const,
  },

  lead: {
    standard:
      "Subjects are encrypted in this tab before they reach Supabase. Identification runs against your own vault, and nothing is uploaded that could be read by anybody else.",
    simple:
      "Each judge is scrambled in this browser before anything is saved. Only you can unscramble it, because only your browser holds the key.",
  },

  key: {
    panelTitle: { standard: "Vault key", simple: "The key" },
    panelLead: {
      standard:
        "A 256 bit AES-GCM key, generated here, stored in this browser, never transmitted. Every enrolled subject is sealed with it and a fresh 96 bit IV.",
      simple:
        "This is the lock for your cabinet. It is made inside this browser and never leaves it. Every judge you save is locked with it.",
    },
    create: { standard: "Create vault key", simple: "Make the key" },
    createWithPassphrase: { standard: "Create with passphrase", simple: "Make the key with a password" },
    ready: { standard: "Key ready", simple: "The key is ready" },
    fingerprint: { standard: "Key fingerprint", simple: "Key name" },
    passphraseBacked: { standard: "Passphrase wrapped", simple: "Password backup on" },
    generatedOnly: { standard: "Device only", simple: "Lives in this browser only" },
    storageWarning: {
      standard:
        "A key stored in one browser is lost if that browser is cleared. Export a backup before enrolling people you cannot re-scan.",
      simple:
        "If this browser is wiped, the key is gone. Save a backup before you add a judge you cannot scan again.",
    },
  },

  privacy: {
    badge: "Decrypted locally · AES-256-GCM · 0 raw prints uploaded",
    badgeSimple: "Unscrambled here · AES-256-GCM · no print was uploaded",
    inspect: { standard: "Inspect encrypted payload", simple: "Show what is actually saved" },
    inspectLead: {
      standard:
        "Every byte below is what Supabase holds. There is no image, no template and no key in any row, because none of those ever left the browser.",
      simple:
        "This is everything the database has. You will not find a picture, a fingerprint or a key, because none of them were ever sent.",
    },
    inspectEmpty: {
      standard: "No subjects enrolled yet, so there is no ciphertext to show.",
      simple: "No judges saved yet, so there is nothing to show here.",
    },
    noKeyOnServer: {
      standard: "Nothing in this table can be decrypted by the server, including by the anon key.",
      simple: "The server cannot open any of this, even with its own password.",
    },
  },

  enrol: {
    title: { standard: "Enrol a subject", simple: "Add a judge" },
    nameLabel: { standard: "Subject name", simple: "What to call this judge" },
    namePlaceholder: { standard: "Judge 1", simple: "Judge 1" },
    sourceReader: { standard: "Reader", simple: "Scanner" },
    sourceFile: { standard: "Upload", simple: "Photo or file" },
    sourceSample: { standard: "Sample", simple: "Test print" },
    submit: { standard: "Enrol subject", simple: "Save this judge" },
    resubmit: { standard: "Replace print", simple: "Replace the print" },
    stages: {
      enhancing: { standard: "Enhancing ridges", simple: "Brightening the lines" },
      describing: { standard: "Describing ridge tiles", simple: "Reading the line pattern" },
      signing: { standard: "Signing with the engine", simple: "Asking the computer program" },
      encrypting: { standard: "Encrypting template", simple: "Locking it up" },
      saving: { standard: "Writing ciphertext", simple: "Saving the locked copy" },
    },
    empty: {
      standard: "No subjects yet. Enrol two or three so identification has something to choose between.",
      simple: "Nobody saved yet. Add two or three so the page has something to choose between.",
    },
  },

  identify: {
    title: { standard: "Test a damaged print", simple: "Try a print with ink on it" },
    lead: {
      standard:
        "Pick a print, mark it the way a judge would damage it, then run identification against every subject in the vault.",
      simple:
        "Choose a print, scribble on it the way a judge might damage it, then see who the page thinks it is.",
    },
    run: { standard: "Identify", simple: "See who it is" },
    running: { standard: "Comparing", simple: "Looking" },
    toolPen: { standard: "Ink", simple: "Pen" },
    toolSmudge: { standard: "Smudge blur", simple: "Blur mark" },
    toolHide: { standard: "Hide", simple: "Cover" },
    toolErase: { standard: "Erase", simple: "Rub out" },
    brush: { standard: "Brush", simple: "Pen size" },
    obscured: { standard: "Obstructed", simple: "Covered up" },
    identified: { standard: "Identified", simple: "This is" },
    rejected: { standard: "No match", simple: "Nobody matches" },
    confidence: { standard: "Match confidence", simple: "How sure" },
    rank: { standard: "Ranked against the vault", simple: "Everyone, best first" },
    latency: { standard: "On this device", simple: "Time taken here" },
    reasonEmpty: {
      standard: "The vault is empty. Enrol at least one subject first.",
      simple: "Nobody is saved yet. Add a judge first.",
    },
    reasonBelow: {
      standard: "Nothing cleared the threshold. That print does not match this vault.",
      simple: "This print does not match anyone in your cabinet.",
    },
    reasonNoEvidence: {
      standard: "Too much of the print is covered to identify it honestly.",
      simple: "Too much of the print is covered to answer honestly.",
    },
  },

  compare: {
    title: { standard: "Without Retraced, against with it", simple: "A normal scanner, against this one" },
    without: { standard: "Conventional scanner", simple: "An ordinary scanner" },
    withoutLead: {
      standard:
        "Ridge continuity scanning follows each ridge from end to end. A pen stroke cuts every ridge it crosses, so the chain breaks and the print is thrown out before it is ever compared.",
      simple:
        "An ordinary scanner follows each line from start to finish. Ink cuts the lines, so it gives up before it even tries to compare.",
    },
    with: { standard: "Retraced edge pipeline", simple: "This page" },
    withLead: {
      standard:
        "CLAHE recovers the ridges around the damage, the ruined tiles are dropped instead of scored, and the surviving tiles are compared against every decrypted subject.",
      simple:
        "This page brightens the lines around the ink, ignores the ruined parts instead of counting them against you, and compares what is left with every judge.",
    },
    brokenChains: { standard: "Broken ridge chains", simple: "Lines cut by ink" },
    recovered: { standard: "Recovered by CLAHE", simple: "Brought back by brightening" },
    dropped: { standard: "Tiles dropped", simple: "Parts ignored" },
  },

  inspect: {
    title: { standard: "What Supabase holds", simple: "What the database has" },
    column: { standard: "Column", simple: "Field" },
    value: { standard: "Value", simple: "What is in it" },
    ciphertext: { standard: "ciphertext", simple: "scrambled data" },
    iv: { standard: "iv", simple: "random number per save" },
    algorithm: { standard: "algorithm", simple: "lock type" },
    name: { standard: "display_name", simple: "name you typed" },
    checksum: { standard: "template_checksum", simple: "pattern name" },
    truncated: { standard: "first 96 of", simple: "first 96 of" },
  },

  resolve: {
    signedOut: {
      standard: "Sign in to use the vault. Enrolment is scoped to your account, and RLS enforces it in the database.",
      simple: "Sign in first. Your cabinet belongs to your account, and the database enforces that.",
    },
    unsupported: {
      standard: "This browser cannot run Web Crypto in this context. Use Chrome, Edge, Firefox or Safari over https.",
      simple: "This browser cannot lock things in this context. Open the site over https in a current browser.",
    },
  },

  /** Short interface strings, both registers, for the labels that carry text. */
  ui: {
    penCrossout: { standard: "Pen crossout", simple: "Scribble across it" },
    hide25: { standard: "Hide 25%", simple: "Cover a quarter" },
    hide40: { standard: "Hide 40%", simple: "Cover most of it" },
    agedSkin: { standard: "Aged dry skin", simple: "Dry skin cracks" },
    undo: { standard: "Undo", simple: "Take back" },
    reset: { standard: "Reset", simple: "Start over" },
    loadFirst: { standard: "Load a print to mark it", simple: "Pick a print first" },
    obstructedArea: { standard: "Obstructed area", simple: "Covered up" },
    marks: { standard: "marks", simple: "marks" },
    mark: { standard: "mark", simple: "mark" },

    backupKey: { standard: "Backup key", simple: "Save a copy of the key" },
    restore: { standard: "Restore", simple: "Bring a copy back" },
    openBackup: { standard: "Open a backup", simple: "Open a saved copy" },
    chooseFile: { standard: "Choose file", simple: "Pick the file" },
    unlockDevice: { standard: "Unlock this device", simple: "Open it here" },
    passphrase: { standard: "Passphrase", simple: "Password" },
    passphrasePlaceholder: { standard: "At least 12 characters", simple: "12 characters or more" },
    passphraseHint: {
      standard: "Add a passphrase so the key can be recovered on another device",
      simple: "Add a password so you can get the key back on another device",
    },
    restoreFileLabel: { standard: "Restore from a backup file", simple: "Open a saved key file" },
    restorePassLabel: { standard: "Or open with the passphrase", simple: "Or type the password" },

    reader: { standard: "Reader", simple: "Scanner" },
    readerIdle: { standard: "idle", simple: "waiting" },
    readerLive: { standard: "live", simple: "on" },
    connectReader: { standard: "Connect reader", simple: "Turn the scanner on" },
    disconnect: { standard: "Disconnect", simple: "Turn off" },
    readerUnavailable: { standard: "WebHID unavailable", simple: "This browser cannot reach the scanner" },
    readerPaired: {
      standard: "Put a finger on the reader and the frame lands here.",
      simple: "Put a finger on the scanner and the picture shows up here.",
    },
    dropPrint: { standard: "Drop a print, or browse", simple: "Drop a picture here, or pick one" },
    browse: { standard: "Choose", simple: "Pick" },
    noCapture: { standard: "no capture", simple: "nothing yet" },
    notAnImage: {
      standard: "That file is not an image this browser can read.",
      simple: "That file is not a picture this browser can open.",
    },

    inVault: { standard: "In the vault", simple: "In your cabinet" },
    sealedBeforeSave: { standard: "sealed before save", simple: "locked before it is saved" },
    saved: { standard: "saved", simple: "saved" },
    toCompare: { standard: "to compare", simple: "to compare against" },
    delete: { standard: "Delete", simple: "Throw away" },
    keep: { standard: "Keep", simple: "Keep it" },
    dismiss: { standard: "dismiss", simple: "close" },
    noPrintYet: { standard: "No print yet", simple: "No picture yet" },
    duplicateName: {
      standard: "A subject with that name is already in the vault. Pick another name.",
      simple: "You already have a judge with that name. Pick a different one.",
    },
    rows: { standard: "rows", simple: "rows" },
    row: { standard: "row", simple: "row" },
    show: { standard: "show", simple: "show" },
    hide: { standard: "hide", simple: "close" },
    notApplicable: { standard: "n/a", simple: "none yet" },
    awaiting: { standard: "Awaiting a print", simple: "Waiting for a picture" },
    thrownOut: { standard: "Rejected", simple: "It gives up" },
    verdict: { standard: "Verdict", simple: "What it says" },
    unreadable: {
      standard: "rows in this table were sealed with a different key. Restore the original key, or delete those rows.",
      simple: "judges here were locked with a different key. Bring the old key back, or throw those rows away.",
    },
    unreadableOne: {
      standard: "row in this table was sealed with a different key. Restore the original key, or delete that row.",
      simple: "judge here was locked with a different key. Bring the old key back, or throw that row away.",
    },
  },
} as const;

/** Stages shown while enrolling, in order, for the progress strip. */
export const ENROL_STAGE_ORDER = ["enhancing", "describing", "encrypting", "saving"] as const;
