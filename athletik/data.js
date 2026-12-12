const goals = {
  jump: {name:"Sprungkraft", icon:"↗"},
  throw: {name:"Wurfkraft", icon:"↟"},
  feet: {name:"Aktive Beinarbeit", icon:"⇆"},
  coord: {name:"Koordination", icon:"⌘"},
  transfer: {name:"Tennistransfer", icon:"◎"}
};
const tests = {
  long: {name:"Standweitsprung", unit:"m", goal:"jump"},
  medFront: {name:"Medizinball · Druckwurf", unit:"m", goal:"throw"},
  medBack: {name:"Medizinball · rückwärts", unit:"m", goal:"throw"},
  medOver: {name:"Medizinball · Überkopfwurf", unit:"m", goal:"throw"},
  double: {name:"Doppelsprung", unit:"m", goal:"jump"},
  triple: {name:"Dreisprung", unit:"m", goal:"jump"},
  five: {name:"Fünfsprung", unit:"m", goal:"jump"},
  slalom: {name:"Ballprellen mit Slalomlauf", unit:"s", goal:"coord", lower:true},
  split: {name:"Split-Step & Rückkehr", unit:"/ 10", goal:"feet", max:10},
  recovery: {name:"Split-Step & Recovery im Ballwechsel", unit:"/ 10", goal:"transfer", max:10}
};
const templates = [
  {id:"a", title:"Absprung & Wurf", goal:"jump", minutes:10, focus:"Beidbeiniger Absprung mit Armschwung, stabile Landung und sauberer Wurfrhythmus.", exercises:[
    {name:"Standweitsprung", dose:"2 × 3 Sprünge, zwischen Versuchen neu aufstellen", progression:"Erst kontrolliert springen. Bei stabilen Landungen schrittweise mehr Weite freigeben.", success:"5 von 6 Landungen beidbeinig und 2 Sekunden stabil.", stop:"Bei Schmerzen, wiederholtem Nachsetzen oder deutlich härteren Landungen beenden."},
    {name:"Medizinball-Druckwurf", dose:"2 × 4 Würfe mit 1 kg", progression:"Erst sicher aus dem Stand, dann Beinimpuls und Wurf flüssig koppeln. Ballgewicht für den Vergleich gleich lassen.", success:"6 von 8 Würfen mit stabilem Stand und geradem Abwurf.", stop:"Bei Schmerzen, Kontrollverlust oder unsicherem Wurfbereich beenden."},
    {name:"Split-Step → seitlicher Antritt", dose:"2 × 4 Signale", progression:"Eine bekannte Richtung, dann Richtung auf Ballkontakt-Signal freigeben.", success:"6 von 8 Starts mit Landung zum Signal und aktivem ersten Schritt.", stop:"Pause, sobald die Starts wiederholt vor dem Signal erfolgen oder die Schritte schwer werden."}
  ]},
  {id:"b", title:"Koordination & Court-Transfer", goal:"coord", minutes:10, focus:"Kontrollierter Richtungswechsel, frühe Reaktion und Rückkehr in eine spielbereite Position.", exercises:[
    {name:"Prellslalom", dose:"2 × 2 Durchgänge, je Hand getrennt", progression:"Bei gleicher Strecke zuerst fehlerfrei, dann Zeit messen.", success:"3 von 4 Durchgängen ohne Ballverlust oder ausgelassenes Hindernis.", stop:"Bei wiederholtem Ballverlust Tempo senken, bei Schmerzen beenden."},
    {name:"Sprungrhythmus", dose:"2 × 3 kurze Sprungfolgen", progression:"Doppelsprung stabilisieren, dann Dreisprung. Fünfsprung erst bei sicherem Rhythmus und sauberer Landung.", success:"5 von 6 Folgen mit flüssigem Rhythmus und kontrollierter Landung.", stop:"Bei Schmerzen, wiederholten Ausgleichsschritten oder nachlassender Landekontrolle beenden."},
    {name:"Ballfeed → Schlag → Recovery", dose:"2 × 5 Feeds", progression:"Bekannte Richtung, dann zwei Richtungen und schließlich ein freier Ballwechsel.", success:"8 von 10 Wiederholungen mit Rückkehr vor dem nächsten Feed und Split-Step zum Ballkontakt.", stop:"Bei wiederholt verspäteter Rückkehr Tempo reduzieren, bei Schmerzen beenden."}
  ]}
];
const tnbLink = "https://chatgpt.com/library?file_id=libfile_8a0b7baa3fe08191a7ff3f5167b60deb&account_id=personal";
const nrwLink = "https://www.norbert-gymnasium.de/wp-content/uploads/downloads/sportschule/Motorischer-Test-fuer-NRW-Testanleitung.pdf";
const sources = {};
tests.medSide = {name:"Medizinball · seitlicher Wurf",unit:"m",goal:"throw"};
tests.hop = {name:"Doppel-Hop",unit:"m",goal:"jump"};
Object.assign(sources,{
  long:{page:9,official:"Schluss-Sprung im Team. Beide Füße an der Linie, ein Sprung ohne Anlauf. Die hinterste Landestelle wird zum Start des nächsten Kindes. Gewertet wird die Teamweite nach vier Sprüngen.",practice:"Drei gültige Einzelversuche unter gleichen Bedingungen. Von der Linie bis zur hintersten Landespur messen. Das Ziel von 1,90 m ist Bellas persönlicher Trainingswert."},
  double:{page:7,official:"Doppel-Schluss-Sprung im Team. Aus paralleler Fußstellung zwei Schlusssprünge ohne Anlauf. Die hinterste Landestelle markiert den Start des nächsten Kindes.",practice:"Einzelweite von der Startlinie bis zur hintersten Landespur. Sprungfolge und Untergrund gleich halten."},
  triple:{page:8,official:"Drei Sprünge aus Schrittstellung ohne Anlauf, ein Fuß steht an der Linie. Das nächste Kind startet an der hintersten Landestelle des vorherigen Kindes.",practice:"Für Einzelmessungen die verwendete Fußfolge und den Startfuß in der Messreihe festhalten."},
  five:{practice:"Fünf aufeinanderfolgende Sprünge aus dem Stand. Fußfolge und Schlusslandung vorab festlegen und dokumentieren. Der dokumentierte TNB-Doppel-Hop wird separat erfasst."},
  hop:{page:10,official:"Aus Schrittstellung ohne Anlauf. Fußfolge links–links–rechts–rechts mit beidbeiniger Schlusslandung. Im Team wird von der hintersten Landestelle weitergesprungen.",practice:"Einzelweite in einer eigenen Messreihe protokollieren."},
  medFront:{page:12,official:"Beidarmiges Stoßen mit 1 kg. Aus parallelem Stand ohne Anlauf aus Brusthöhe nach vorn, ohne seitliche Rumpfdrehung. Das nächste Kind stößt vom ersten Aufprallpunkt weiter.",practice:"Weite bis zum ersten Bodenkontakt in Metern. Ballgewicht und Wurfform in der Messreihe festhalten."},
  medOver:{page:11,official:"Beidarmiger Überkopfwurf nach vorn mit 1 kg aus parallelem Stand ohne Anlauf. Das nächste Kind wirft vom Aufprallpunkt weiter.",practice:"Wurfweite bis zum ersten Aufprall. Ballgewicht und Untergrund festhalten."},
  medBack:{page:14,official:"Beidarmiger Schockwurf rückwärts über Kopf mit 1 kg, hüftbreiter Stand mit dem Rücken zur Wurfrichtung. Im Team geht es am Aufprallpunkt weiter.",practice:"Wurfweite bis zum ersten Aufprall. Ballgewicht und Untergrund festhalten."},
  medSide:{page:13,official:"Beidarmiger Seitschockwurf auf Hüfthöhe mit 1 kg, rechte oder linke Seite. Das nächste Kind wirft vom Aufprallpunkt weiter.",practice:"Rechts und links in getrennten Messreihen führen."},
  slalom:{page:17,official:"Koordinationsslalom als Teamstaffel. Stangen im Abstand von 2 m entlang der Doppelauslinie. Tennisball mit dem Schläger im Langgriff auf den Boden prellen, durch den Slalom hin und zurück. Bei Ballverlust ab der Verluststelle fortsetzen.",practice:"Einzelzeit in Sekunden. Aufbau, Strecke, Ball, Schläger oder Hand und Fehlerregel dokumentieren. Handprellen als eigene Messreihe führen."},
  split:{practice:"Zehn Startsignale. Eine Wiederholung zählt bei zeitgerechtem Split-Step, aktivem ersten Schritt und Rückkehr zur Markierung."},
  recovery:{practice:"Zehn Feeds oder Ballwechselstarts mit gleichem Aufbau. Eine Wiederholung zählt bei Rückkehr in die spielbereite Position und Split-Step beim nächsten Ballkontakt."}
});
