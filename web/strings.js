export const strings = {
  en: {
    delayed: 'Try the second click',
    title: 'Ink Branchline · Test old saves after a story update',
    workspace: 'Workspace',
    language: 'Language',
    demo: 'Story demo',
    compare: 'Check your story',
    eyebrow: 'Ink save compatibility',
    same: 'Same choice.',
    problem: 'Two endings.',
    solved: 'Same ending.',
    beforeFix:
      'An update swapped two choices. Pick a ticket to see what happens when you start fresh or load an old save.',
    afterFix:
      'The writer kept the original choice order. Try either ticket again to see where both players end up.',
    choose: 'Choose a ticket',
    train: 'Take the train',
    ferry: 'Take the ferry',
    oldOrder: 'Before the update',
    newOrder: 'After the update',
    explainOrder:
      'This save remembers the destination by its position in the old menu. When the writer swaps the two branches, the button can keep its old label and point to a different ending.',
    swap: 'Choices reordered',
    kept: 'Original order kept',
    fix: 'Restore choice order',
    undo: 'Replay the bug',
    fresh: 'Fresh start',
    restored: 'Restored save',
    option: 'Option',
    trainTitle: 'On the train',
    ferryTitle: 'On the ferry',
    noMatch: 'The old save takes a different route.',
    match: 'Both routes agree.',
    failTrain: 'You chose the train. The old save still points to the first option, now the ferry.',
    failFerry: 'You chose the ferry. The old save still points to the second option, now the train.',
    fixed:
      'Both choices reach their intended destinations in this example. The original save is unchanged.',
    inspect: 'See the Ink paths',
    editDemo: 'Open example in checker',
    tool: 'Local comparison',
    testTitle: 'Will your old saves work?',
    uploadHint:
      'Open two single-file Ink stories or compiled Ink JSON. You can also paste the contents below.',
    load: 'Load example',
    old: 'Previous story',
    new: 'Updated story',
    file: 'Open file',
    clear: 'Clear',
    paste: 'Drop .ink or .json here, or paste your story…',
    empty: 'No story loaded',
    pasted: 'Pasted or edited',
    example: 'Example',
    mb: '8 MiB per file',
    watch: 'Watch variables (optional)',
    watchHint:
      'Separate global names with commas. Leave blank to compare the text and next choices instead.',
    advanced: 'Saved state, route and limits',
    via: 'Route to a menu',
    viaHint: 'One previous choice label or #id:tag per line. The save starts at the end of this route.',
    save: 'Old save (optional)',
    loadState: 'Load state JSON',
    remove: 'Remove',
    saveHint:
      'By default, Branchline creates temporary saves. An imported save must be at the chosen menu.',
    depth: 'Save depth',
    depthHint: 'Create saves up to this many choices in. Use 0 for the opening menu alone.',
    targeted: 'One save point selected. Depth does not apply.',
    follow: 'Extra clicks',
    followHint:
      'After a match, play up to 6 more choices on the same save. Use 0 to stop at the first click.',
    afterLoad: 'After loading',
    prior: 'Already different in the previous story',
    budget: 'Check limit',
    budgetHint: '1–1,000 actions. A stopped scan is flagged.',
    capture: 'Create a test save from the previous story',
    run: 'Compare saves',
    cancel: 'Cancel',
    reset: 'Reset',
    privacy: 'Runs on this device. Nothing is uploaded.',
    export: 'Export JSON',
    more: 'Show more',
    about: 'How it works',
    close: 'Close',
    license: 'Credits and licenses',
    guideA:
      'The checker plays the previous Ink story to a visible choice, saves it, then loads that state into the updated story. It compares each action against a fresh playthrough of the updated story.',
    guideB:
      'The engine matches unique #id: tags first, then unique labels for untagged actions. It compares text and the next menu, or just the variables you name. A difference may be intentional. Review it before changing your story.',
    guideC:
      'Single-file .ink or compiled JSON, UTF-8, up to 8 MiB per input. Compile INCLUDE projects to JSON first. Host functions and multiple simultaneous flows are outside this demo. Tests stop after 15 seconds.',
    guideD:
      'Results apply only to the paths checked with inkjs 2.4.0. Reports can include your story text and watched values. Only share them if you intend to. Closing this page clears the session.',
    confirm: 'Replace your current inputs with the example?',
    erase: 'Clear the stories, loaded save and comparison settings?',
    replaceDraft: 'Replace the text you edited with this file? Your edits will be lost.',
    clearDraft: 'Clear the text you edited? Your edits will be lost.',
    wait: 'Comparing the two playthroughs…',
    captureWait: 'Creating a test save…',
    captured: 'Test save downloaded. Load it under Old save to compare this menu.',
    stopped: 'Comparison stopped.',
    timeout: 'The 15-second limit was reached. Try a shorter route or a smaller check limit.',
    workerError:
      'The local comparison could not run. Try the downloaded HTML in a current desktop browser.',
    readError: 'This file could not be read as UTF-8 text.',
    large: 'The file exceeds the 8 MiB limit.',
    oneFile: 'Drop one file per story.',
    inProgress: 'Reading file…',
    readStopped: 'File loading stopped.',
    emptyFile: 'This file is empty. Choose a file containing text.',
    fillStory: 'Enter the previous story first.',
    fillAfter: 'Enter the updated story.',
    filtered: 'Filter results',
    invalidDepth: 'Enter a whole number from 0 to 12 for depth.',
    invalidFollow: 'Enter a whole number from 0 to 6 for extra clicks.',
    invalidBudget: 'Enter a whole number from 1 to 1,000 for the check limit.',
    oneCheck: 'check',
    oneMenu: 'menu',
    checkpoint: 'Checkpoint',
    unnamed: 'Unnamed choice',
    all: 'All',
    diverged: 'Different',
    review: 'Review',
    agreement: 'Match',
    matched: 'Matched',
    opening: 'Opening menu',
    report_diff: 'Some outcomes differ',
    report_ok: 'Compared outcomes agree',
    report_check: 'Some checks need review',
    checked: 'checks',
    compared: 'menus',
    limited: 'Check limit reached',
    modeWatch: 'Watching',
    modeDefault: 'Comparing text and next choices',
    source: 'Action',
    outcome: 'Text after choice',
    next: 'Next choices',
    end: 'End of story',
    noText: 'No text',
    noOutcome: 'No comparable result',
    path: 'Ink path',
    correctScope: 'Results apply to the menus checked. Differences can be intentional.',
    failDemo: 'The built-in example could not run.',
    details: 'Details',
    countNote: 'This report includes the text and values shown below. Check before sharing.',
  },
  it: {
    delayed: 'Prova il secondo clic',
    title: 'Ink Branchline · Controlla i salvataggi dopo un aggiornamento',
    workspace: 'Sezioni',
    language: 'Lingua',
    demo: 'Esempio',
    compare: 'Prova la tua storia',
    eyebrow: 'Compatibilità dei salvataggi Ink',
    same: 'Stessa scelta.',
    problem: 'Due finali.',
    solved: 'Stesso finale.',
    beforeFix:
      'Un aggiornamento ha invertito due scelte. Prendi un biglietto e confronta una nuova partita con un vecchio salvataggio.',
    afterFix:
      'L’autore ha mantenuto l’ordine originale delle scelte. Riprova entrambi i biglietti per confrontare i due esiti.',
    choose: 'Scegli un biglietto',
    train: 'Prendi il treno',
    ferry: 'Prendi il traghetto',
    oldOrder: 'Prima della modifica',
    newOrder: 'Dopo la modifica',
    explainOrder:
      'Il salvataggio ricorda la posizione del ramo nel vecchio menu. Se l’autore scambia i rami, il pulsante può mantenere il testo originale e portare a un altro finale.',
    swap: 'Scelte invertite',
    kept: 'Ordine originale',
    fix: 'Ripristina l’ordine',
    undo: 'Riproduci il problema',
    fresh: 'Nuova partita',
    restored: 'Partita ripresa',
    option: 'Opzione',
    trainTitle: 'Sul treno',
    ferryTitle: 'Sul traghetto',
    noMatch: 'Il vecchio salvataggio cambia percorso.',
    match: 'Gli esiti coincidono.',
    failTrain:
      'Hai scelto il treno. Il vecchio salvataggio punta ancora alla prima opzione, ora il traghetto.',
    failFerry:
      'Hai scelto il traghetto. Il vecchio salvataggio punta ancora alla seconda opzione, ora il treno.',
    fixed:
      'In questo esempio le due scelte portano alla destinazione prevista. Il salvataggio originale resta intatto.',
    inspect: 'Mostra i percorsi Ink',
    editDemo: 'Esamina i file di esempio',
    tool: 'Confronto locale',
    testTitle: 'I salvataggi funzionano ancora?',
    uploadHint:
      'Apri due storie Ink in file singoli o due JSON compilati. Puoi anche incollarne il contenuto.',
    load: 'Carica esempio',
    old: 'Storia precedente',
    new: 'Storia aggiornata',
    file: 'Apri file',
    clear: 'Svuota',
    paste: 'Trascina un file .ink o .json o incolla la storia…',
    empty: 'Nessuna storia',
    pasted: 'Testo incollato o modificato',
    example: 'Esempio',
    mb: '8 MiB per file',
    watch: 'Variabili da osservare (facoltative)',
    watchHint:
      'Separa i nomi delle variabili globali con virgole. Lascia vuoto per confrontare il testo e le scelte successive.',
    advanced: 'Salvataggio, percorso e limiti',
    via: 'Percorso fino al menu',
    viaHint:
      'Una scelta precedente per riga, con il testo esatto o un tag #id:. Il salvataggio parte dal menu di arrivo.',
    save: 'Vecchio salvataggio (facoltativo)',
    loadState: 'Apri stato JSON',
    remove: 'Rimuovi',
    saveHint:
      'Il programma crea salvataggi temporanei. Se ne carichi uno, deve corrispondere al menu indicato.',
    depth: 'Profondità',
    depthHint: 'Crea salvataggi fino a questo numero di scelte. Con 0 usi solo il menu iniziale.',
    targeted: 'Hai scelto un solo salvataggio. La profondità non si applica.',
    follow: 'Clic aggiuntivi',
    followHint:
      'Se gli esiti coincidono, prova fino a 6 altre scelte sullo stesso salvataggio. Con 0 ti fermi al primo clic.',
    afterLoad: 'Dopo il caricamento',
    prior: 'Differenze già presenti nella storia precedente',
    budget: 'Limite di controlli',
    budgetHint: 'Da 1 a 1.000 azioni. Le interruzioni vengono segnalate.',
    capture: 'Crea un salvataggio di prova dalla storia precedente',
    run: 'Confronta salvataggi',
    cancel: 'Annulla',
    reset: 'Azzera',
    privacy: 'Tutto resta sul dispositivo.',
    export: 'Esporta JSON',
    more: 'Mostra altri risultati',
    about: 'Come funziona',
    close: 'Chiudi',
    license: 'Crediti e licenze',
    guideA:
      'Il programma esegue la versione precedente fino a un bivio, crea un salvataggio e lo carica nella storia aggiornata. Confronta ogni azione con la stessa azione in una partita nuova.',
    guideB:
      'Il motore cerca prima i tag #id: univoci e poi il testo univoco delle opzioni senza tag. Confronta il testo e il menu successivo oppure solo le variabili che indichi. Le differenze possono essere intenzionali.',
    guideC:
      'Sono ammessi singoli file .ink e JSON compilati, in UTF-8, fino a 8 MiB ciascuno. Compila in JSON i progetti con INCLUDE. Questa versione non simula funzioni esterne o flussi simultanei. I controlli si fermano dopo 15 secondi.',
    guideD:
      'I risultati valgono per i soli percorsi esaminati con inkjs 2.4.0. I rapporti possono includere il testo della storia e le variabili osservate. Verificali prima di condividerli. Alla chiusura della pagina la sessione termina.',
    confirm: 'Sostituire i dati già presenti con quelli di esempio?',
    erase: 'Azzerare le storie, il salvataggio e le impostazioni del confronto?',
    replaceDraft: 'Sostituire il testo con questo file? Le modifiche andranno perse.',
    clearDraft: 'Svuotare il campo? Le modifiche al testo andranno perse.',
    wait: 'Confronto delle due partite in corso…',
    captureWait: 'Creazione del salvataggio…',
    captured: 'Salvataggio di prova scaricato. Puoi caricarlo nella sezione Vecchio salvataggio.',
    stopped: 'Confronto interrotto.',
    timeout: 'Raggiunto il limite di 15 secondi. Prova un percorso più breve o meno controlli.',
    workerError: 'Il confronto locale non parte. Apri il file HTML in un browser desktop aggiornato.',
    readError: 'Il file non è leggibile come testo UTF-8.',
    large: 'Il file supera il limite di 8 MiB.',
    oneFile: 'Trascina un solo file per storia.',
    inProgress: 'Lettura file…',
    readStopped: 'Caricamento dei file interrotto.',
    emptyFile: 'Il file è vuoto. Scegli un file che contenga del testo.',
    fillStory: 'Inserisci prima la storia precedente.',
    fillAfter: 'Inserisci la storia aggiornata.',
    filtered: 'Filtra risultati',
    invalidDepth: 'Inserisci un numero intero tra 0 e 12 per la profondità.',
    invalidFollow: 'Inserisci un numero intero tra 0 e 6 per i clic aggiuntivi.',
    invalidBudget: 'Inserisci un numero intero tra 1 e 1.000 per il limite di controlli.',
    oneCheck: 'controllo',
    oneMenu: 'menu',
    checkpoint: 'Punto di salvataggio',
    unnamed: 'Scelta senza nome',
    all: 'Tutti',
    diverged: 'Differenti',
    review: 'Da verificare',
    agreement: 'Coincide',
    matched: 'Coincidenti',
    opening: 'Menu iniziale',
    report_diff: 'Alcuni esiti differiscono',
    report_ok: 'Gli esiti confrontati coincidono',
    report_check: 'Servono altre verifiche',
    checked: 'controlli',
    compared: 'menu',
    limited: 'Raggiunto il limite',
    modeWatch: 'Variabili',
    modeDefault: 'Confronto di testo e scelte successive',
    source: 'Azione',
    outcome: 'Testo dopo la scelta',
    next: 'Scelte successive',
    end: 'Fine storia',
    noText: 'Nessun testo',
    noOutcome: 'Nessun esito confrontabile',
    path: 'Percorso Ink',
    correctScope: 'Il risultato riguarda i menu controllati. Le differenze possono essere intenzionali.',
    failDemo: 'Impossibile eseguire l’esempio.',
    details: 'Dettagli',
    countNote: 'Il rapporto contiene testo e valori mostrati sotto. Verificalo prima di condividerlo.',
  },
};

// Keep reports portable. Translate the engine's fixed diagnostics only when
// displaying them, without rewriting story labels, variable names or Ink errors.
const italian = new Map([
  ['Watched values agree.', 'I valori osservati coincidono.'],
  ['Text and next choices agree.', 'Testo e scelte successive coincidono.'],
  [
    'Check budget reached. Some in-scope choices were not compared.',
    'Raggiunto il limite di controlli. Alcune scelte previste restano da confrontare.',
  ],
  [
    'A watched variable is new. Could not check its value in the previous story.',
    'Una variabile osservata è nuova. Non è stato possibile verificarne il valore nella storia precedente.',
  ],
  [
    'A fresh action is unavailable after loading the save.',
    'Una scelta della nuova partita manca dopo il caricamento.',
  ],
  [
    'Choice is missing or ambiguous in the updated menu. Check its label or #id: tag.',
    'Scelta assente o ambigua nel nuovo menu. Controlla il testo o il tag #id:nome.',
  ],
  [
    'Previous choice is ambiguous. Use a unique #id: tag on each choice.',
    'La scelta precedente è ambigua. Usa un tag #id:nome univoco per ciascuna scelta.',
  ],
  [
    'The previous story already differs with this save. Verify the route and saved variables.',
    'La differenza esisteva già nella storia originale. Verifica il percorso e i valori salvati.',
  ],
  [
    'No visible choices at the requested checkpoint.',
    'Non ci sono scelte visibili al punto di salvataggio indicato.',
  ],
  [
    'No visible choices here. Save at a choice menu.',
    'Qui non ci sono scelte visibili. Crea il salvataggio in un menu di scelta.',
  ],
  [
    'Save does not match the previous menu. Check the original story and route.',
    'Il salvataggio non corrisponde al menu precedente. Controlla la storia originale e il percorso.',
  ],
  [
    'Restoring changed the available menu. Inspect the saved choices.',
    'Il menu è cambiato dopo il ripristino. Verifica le scelte salvate.',
  ],
  [
    'Choice identity could not be reproduced.',
    'Non è stato possibile identificare di nuovo la stessa scelta.',
  ],
  ['Could not replay the previous choice.', 'Non è stato possibile ripetere la scelta precedente.'],
  [
    'Watch up to 32 simple Ink global variable names.',
    'Indica al massimo 32 nomi semplici di variabili globali Ink.',
  ],
  ['Route exceeds 100 steps.', 'Il percorso supera il limite di 100 passaggi.'],
  ['Save is not valid JSON.', 'Il salvataggio non contiene JSON valido.'],
  [
    'Expected raw Ink state JSON (save versions 8–10), exported at a choice.',
    'Usa lo stato Ink originale in JSON, esportato davanti a una scelta. Sono supportate le versioni da 8 a 10.',
  ],
  [
    'This checker supports one default Ink flow. Use a single-flow save.',
    'Usa un salvataggio con il solo flusso predefinito di Ink.',
  ],
  [
    'Could not restore a choice menu cleanly. Save at a visible choice in the original story.',
    'Non è stato possibile ripristinare il menu. Salva davanti a una scelta visibile nella storia originale.',
  ],
  [
    'Story did not reach a choice within 2,048 lines.',
    'La storia non raggiunge una scelta entro 2.048 righe.',
  ],
  [
    'Story requires host functions. Use a standalone test story.',
    'La storia richiede funzioni esterne. Usa una storia di prova autonoma.',
  ],
  [
    'Ink reported a runtime error or warning. Check the story and its saved paths.',
    'Ink ha segnalato un problema durante l’esecuzione. Controlla la storia e i percorsi salvati.',
  ],
  [
    'Ink took too long to finish a line. Check for a loop.',
    'Ink ha impiegato troppo tempo per completare una riga. Verifica se c’è un ciclo.',
  ],
  ['Ink reported a runtime warning.', 'Ink ha generato un avviso durante l’esecuzione.'],
  [
    'Over 256 KiB of text before the next choice.',
    'Ci sono oltre 256 KiB di testo prima della prossima scelta.',
  ],
  ['More than 2,048 choices in a menu.', 'Il menu contiene più di 2.048 scelte.'],
  [
    'The saved choice cannot be followed in this version.',
    'La scelta salvata non è percorribile in questa versione.',
  ],
  ['This story could not be processed.', 'Non è stato possibile elaborare la storia.'],
]);

export function diagnostic(message, lang) {
  if (lang !== 'it') return message;
  if (italian.has(message)) return italian.get(message);
  let match = message.match(/^Unknown watched variable "(.+)" in the updated story\.$/);
  if (match) return 'La variabile “' + match[1] + '” non esiste nella storia aggiornata.';
  match = message.match(/^Cannot compare the value of "(.+)"\.$/);
  if (match) return 'Non è possibile confrontare il valore di “' + match[1] + '”.';
  match = message.match(/^Route step (\d+) is missing or ambiguous\.$/);
  if (match) return 'Il passaggio ' + match[1] + ' del percorso manca o è ambiguo.';
  match = message.match(/^More menus exist beyond the requested depth of (\d+)\.$/);
  if (match) return 'Ci sono altri menu oltre la profondità impostata di ' + match[1] + '.';
  match = message.match(/^New menu options outside the old save at (.+?): (.*)$/s);
  if (match)
    return (
      'Nuove scelte assenti nel vecchio salvataggio (' +
      (match[1] === 'the start' ? 'menu iniziale' : match[1]) +
      ') · ' +
      match[2]
    );
  match = message.match(/^(Previous|Updated) (.*)$/s);
  if (match) {
    const side = match[1] === 'Previous' ? 'storia precedente' : 'storia aggiornata';
    const issue = match[2];
    if (issue.startsWith('compiler: '))
      return 'Avviso del compilatore per la ' + side + ' · ' + issue.slice(10);
    if (issue.startsWith('could not compile.'))
      return (
        'Impossibile compilare la ' +
        side +
        '. ' +
        issue
          .slice(18)
          .trim()
          .replace(/^Check the Ink source\.$/, 'Controlla il sorgente Ink.')
      );
    if (issue.startsWith('could not be opened'))
      return 'inkjs non riesce ad aprire la ' + side + '. Controlla il formato del file compilato.';
    if (issue.startsWith('compiled story contains')) return 'Il JSON della ' + side + ' non è valido.';
    if (issue.startsWith('is not compiled Ink JSON'))
      return (
        'Per la ' +
        side +
        ' carica una storia Ink compilata in JSON, senza codice JavaScript o dati di salvataggio.'
      );
    if (issue.startsWith('uses INCLUDE.'))
      return 'La ' + side + ' usa INCLUDE. Compila prima la storia completa in JSON.';
    if (issue.startsWith('story exceeds')) return 'La ' + side + ' supera il limite di 8 MiB.';
    if (issue.startsWith('story must be')) return 'Inserisci il testo della ' + side + '.';
  }
  return message;
}
