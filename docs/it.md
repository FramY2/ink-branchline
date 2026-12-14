# Ink Branchline in italiano

**Il salvataggio si carica. La scelta porta ancora nel posto giusto?**

[Scarica Ink-Branchline.html](https://github.com/FramY2/ink-branchline/releases/latest/download/Ink-Branchline.html), apri il file nel browser e seleziona **IT**. Nella demo scegli il treno. Con una nuova partita salirai sul treno. Caricando il vecchio salvataggio finirai sul traghetto. La versione aggiornata ha invertito due scelte e il salvataggio punta ancora al ramo che prima corrispondeva al treno.

Prova anche il traghetto. Poi ripristina l’ordine nella demo. La pagina esegue un terzo esempio già corretto. I tuoi file restano invariati.

## Con la tua storia

1. Apri la scheda di verifica. Carica o incolla la versione precedente e quella aggiornata. Usa file `.ink` autonomi o JSON compilati, fino a 8 MiB ciascuno. Se ci sono direttive `INCLUDE`, compila prima la storia completa.
2. Lascia vuote le variabili per confrontare il testo prodotto e le etichette delle scelte successive. Per controllare soltanto alcuni valori, indica i nomi delle variabili globali separati da virgole.
3. Per impostazione predefinita il programma genera salvataggi temporanei. Puoi anche caricare lo stato JSON originale di inkjs, salvato davanti a un menu. Per i salvataggi successivi al menu iniziale indica le scelte fatte prima del salvataggio, una per riga. Sono accettati il testo della scelta o un tag univoco come `#id:train`.
4. Avvia il confronto. Espandi ogni risultato per verificare la scelta, la posizione, il testo, le variabili e i percorsi interni di Ink. Puoi esportare il rapporto JSON completo anche quando è attivo un filtro.

Il confronto avviene nel browser. Il rapporto può contenere parti della storia e valori personali. Verificalo prima di condividerlo.

## Se l’errore compare al secondo clic

Nella scheda di verifica scegli **Prova il secondo clic**. L’esempio apre `examples/delayed-before.ink` e `examples/delayed-after.ink`, lascia vuote le variabili e imposta **Profondità** a 0 e **Clic aggiuntivi** a 1. La prima scelta mostra sempre “Ticket accepted”. Premendo “Board” la destinazione cambia.

La profondità specifica dove creare nuovi salvataggi nella vecchia storia. I clic aggiuntivi fanno proseguire una partita già ripresa. Per ogni ramo il confronto si ferma alla prima differenza o incertezza. Il limite complessivo predefinito è di 40 controlli.

## Da terminale

Con Node.js 22.14 o più recente, dalla cartella del progetto esegui i comandi seguenti.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node bin/ink-branchline.mjs examples/before.ink examples/after.ink --watch destination
node bin/ink-branchline.mjs examples/before.ink examples/fixed.ink --watch destination
~~~

Il primo confronto esce con codice 1 perché rileva due differenze. Il secondo esce con 0 perché i due esiti coincidono. Il codice 2 segnala controlli incompleti o incerti. Il codice 3 indica un errore negli input o nell'esecuzione.

Una differenza può essere voluta. Un risultato positivo copre soltanto i casi controllati. Le funzioni esterne del gioco, i formati di salvataggio personalizzati e i flussi simultanei richiedono test nell’applicazione che ospita la storia.

[Guida completa alla CLI e all’Action](cli.md) · [Prove con una storia pubblica e limiti](validation.md) · [Torna alla pagina principale](../README.md)
