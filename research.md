# Research — Honor the skill contract: language, critical path, milestones, tests

*(Portée : dépôt `project-flow-diagram`, état au commit `b0b98b4`. Tout le dépôt fait ~450 lignes ; chaque fichier concerné a été lu intégralement. Références `path:line` vérifiées par grep.)*

## Summary

Le dépôt est un *skill* autonome pour agents de code : il transforme un plan de projet en diagramme de flux HTML gauche-à-droite. Le pipeline est un seul script Node sans dépendance, `render.js` (~123 lignes), qui lit une spec JSON (`flow.json`, l'exemple travaillé « Bedroom renovation »), dérive l'étendue en lignes de chaque bloc à partir du champ `covers[]`, valide les règles gauche-à-droite par des exceptions, et émet un HTML autonome (`example.html`, artefact commis) plus un tableau accessible. Les quatre problèmes de l'item se situent précisément dans ce pipeline : une note de lecture codée en dur en anglais (render.js:12–13, 110), un chemin critique et un total d'en-tête entièrement assertés à la main (`"critical": true` ×8 dans flow.json + total rédigé à la main dans le meta), aucun type `milestone` (le système de types est fermé à `render.js:11,60,63`), et aucun test ni garde de régénération (aucun fichier de test, aucune section `scripts` dans package.json).

## Findings

### 1. Le renderer — `render.js` (pipeline complet)

**Invocation** : `node render.js [spec.json] [output]`. Spec lue depuis `process.argv[2] || "flow.json"` (render.js:15) — c'est-à-dire au niveau module, à l'exécution du script, sans aucune fonction exportée ni `module.exports` ; tout est effet de bord au chargement. Sortie écrite via `fs.writeFileSync(process.argv[3] || "/dev/stdout", html)` (render.js:122) — la valeur par défaut `"/dev/stdout"` casse Windows ; la note de succès part sur stderr (`console.error`, render.js:123), donc elle ne pollue pas la sortie HTML.

**Noyau d'assignation de lignes** (render.js:18–54), les trois branches dans l'ordre :
1. **`rows` explicites** (render.js:40–41) : `[start, end]` déclaré dans la spec l'emporte sur toute dérivation — c'est l'unique endroit où des spans sont posés à la main (autorisé par SKILL.md §5 pour « splits a parent band »).
2. **Coque des `covers`** (render.js:42–45) : `start = min` des extents couverts, `end = max(start + MIN_ROWS[type] - 1, …ends couverts)` — le plancher de lisibilité s'applique aussi aux blocs couvrants.
3. **Empilement neuf** (render.js:46–49) : sans `covers`, le bloc prend les lignes libres suivantes dans sa colonne (`cursor.get(b.col) || 1`) ; taille = `items.length` pour un input, sinon `MIN_ROWS[b.type] || 2`.

**Validations** (exceptions non catchées → exit code 1, message sur stderr) :
- cover inconnu : render.js:36 ;
- cover non strictement à gauche (`dep.col >= b.col`) : render.js:37 ;
- chevauchement intra-colonne : render.js:26–27 (dans `claim`, appelé pour chaque bloc).

Boucle de traitement triée par `col` croissant (render.js:33) : un cover d'une colonne supérieure est vu avant d'avoir d'extent — mais la validation render.js:37 le rejette d'abord, donc `extent.get(id)` dans la branche coque (render.js:43) n'est jamais `undefined` pour un cover valide.

**Émission HTML** (render.js:56–120) :
- `cls(b)` (render.js:59–61) : le champ `critical` n'est consommé **que** ici (`b.critical && "crit"`), produisant la classe CSS `.crit{border-width:2.5px;border-color:#333}` (render.js:101) — le « marquage » du chemin critique en SKILL.md §3. Aucune autre lecture de `critical` nulle part dans le dépôt.
- `blockHtml` (render.js:63–70) : deux formes seulement — `input` (liste d'items `qty`/`label`) et tout le reste (`h3` titre + `span.dur` durée + `p` contraintes). Aucune branche par type au-delà d'input ; un éventuel `milestone` passerait aujourd'hui dans la branche générique avec un plancher de 2 lignes (fallback `MIN_ROWS[b.type] || 2`, render.js:11,45,48).
- `tableRows` (render.js:73–78) : filtre uniquement `type !== "input"` ; la colonne durée echo telle quelle `b.duration` (render.js:76) — aucune validation ni transformation de `duration` n'existe.
- `READING_NOTE` (render.js:12–13, constante anglaise codée en dur) est concaténée à la ligne meta à render.js:110 : `` `<p class="meta">${esc(spec.meta)} · ${READING_NOTE}</p>` `` — noter que la note est interpolée **sans échappement** (contrairement à `spec.meta`).
- Tri d'émission à render.js:112 : `a.col - b.col || extent.get(a.id)[0] - extent.get(b.id)[0]` — tri stable (Node ≥ 11 ; engines déclare `node >= 14`, package.json:25–27), donc la sortie est déterministe et régénérable à l'octet près pour une spec donnée.
- `maxRow` (render.js:54) pilote `grid-template-rows:repeat(${maxRow},52px)` (render.js:92).

**Point relevé par l'item mais introuvable** : aucun `|| 0` n'existe dans le dépôt (grep `\|\| 0` : zéro match). Les comparateurs de tri sont à render.js:33 (`a.col - c.col`) et render.js:112 (ci-dessus). Le « vestigial `|| 0` » visé par l'item n'est pas présent dans le code actuel — soit déjà nettoyé, soit l'item vise en réalité les fallbacks voisins (`|| 1` à render.js:29,47 ; `|| 2` à render.js:45,48). Le nettoyeur devra statuer ; tout ce qui existe est listé ici.

### 2. La spec — `flow.json` (exemple travaillé)

11 blocs, colonnes 0–8 (flow.json:5–54) :
- col 0 : deux inputs, `materials` (6 items) et `admin` (2 items) ;
- chaîne principale col 1–8 : `approval` (wait) → `strip` → `skim` → `dry` (wait) → `sand` → `paint` → divergence col 7 (`wallpaper` avec `"rows": [1,5]`, flow.json:46 ; `skirting` avec `"rows": [6,8]`, flow.json:50) → `acceptance` (final) couvrant les deux.

**Champ `critical`** : présent sur 8 blocs — `approval` (flow.json:19), `strip` (23), `skim` (27), `dry` (31), `sand` (35), `paint` (39), `wallpaper` (43), `acceptance` (51). Seul `skirting` (flow.json:47) est non-critique parmi les non-inputs. Ces 8 drapeaux tracent exactement la plus longue chaîne du DAG des `covers` (voir §Patterns), i.e. ils sont redondants avec une dérivation.

**Total d'en-tête** : écrit à la main dans le meta, flow.json:3 : `"Total: ≈ 6–7 calendar days from approval request (48 h landlord lead + ~3–4 working days on site incl. 24 h drying) · Budget: €1,500"`. Aucun champ numérique `hours` n'existe dans la spec ni dans le renderer ; **aucun code ne calcule un chemin critique ou un total** — grep « hours » dans tout le dépôt : aucun résultat ; render.js ne contient aucune traversée de DAG au-delà de la coque d'extents. Les affirmations contraires de SKILL.md §3 et README:12 sont donc de la prose non implémentée.

**Langue** : spec entièrement anglaise (le repo est anglophone de bout en bout ; voir §Patterns pour la distinction repo vs sortie rendue).

### 3. L'artefact commis — `example.html`

Sortie exacte de `node render.js flow.json example.html` (commande documentée à README:23) — actuellement **synchronisé** avec flow.json : la ligne meta (example.html:31) contient le total manuscrit **plus la READING_NOTE anglaise** (donc la suppression de la note au render.js:110 et l'ajout au meta de flow.json modifieront cet artefact). `grid-template-rows:repeat(8,52px)` (example.html:29) reflète `maxRow = 8`. Le tableau accessible (example.html:100+) liste les 9 blocs non-input. La forme de garde de régénération est dictée par la déterminisme constaté en §1 : rendre vers un fichier temporaire et `diff` contre l'artefact commis donne un test d'égalité octet/octet fiable.

### 4. Le contrat — `SKILL.md`

- **§2 Header** (SKILL.md:22) : la ligne meta porte le total « derived from the blocks (critical path, waits included) » **et** « the explicit note: "Reads left to right: each block depends on and engulfs the results of everything to its left." » — c'est ce passage qui rend la READING_NOTE contractuellement partie de l'en-tête ; l'item 1 la déplace dans `spec.meta` (le §2 devra être réaligné).
- **§3 Modeling rigor** : « Critical path: mark it (heavier border) » (SKILL.md:31) — implémenté aujourd'hui par le champ manuel `critical`, pas par calcul ; « The header total is computed, never asserted » (SKILL.md:32) — **non implémenté** (voir §2) ; « Default output language: French » (SKILL.md:34) — c'est la clause violée par la READING_NOTE anglaise dans toute sortie française.
- **§5 Pipeline contract** (SKILL.md:44) : l'énumération fermée `type` (`input` | `task` | `wait` | `final`) et la liste des champs (`id`, `col`, `type`, `title`/`items`, `duration`, `constraints`, `critical`, `covers[]`, optionnel `rows`) — c'est ici que l'item 3 (`type: "milestone"`) et l'item 2 (ajout `hours`, retrait `critical`) doivent être reflétés.
- Frontmatter (SKILL.md:1–4) : le `description` du skill mentionne « tasks, dependencies and durations » — pas de jalons ; à considérer si l'on documente le milestone.
- §5 décrit aussi le comportement renderer actuel : « covers hull → row extent; uncovered blocks stack on fresh rows; validates same-column overlaps and left-to-right covers » (SKILL.md:46) — description fidèle du code render.js:18–54.

### 5. `package.json` et `bin.js` — packaging, absence de scripts

- **Aucune section `scripts`** dans package.json (lu intégralement, package.json:1–28) : pas de `test`, pas de devDependencies, aucun framework de test. `engines: node >= 14` (package.json:25–27). Un script `test` à créer tournera sous Node natif (`node --test` est disponible depuis Node 18 ; sinon le fichier de test peut être un simple exécutable assert-ou-crash).
- `files` à publier (package.json:8–17) : liste fermée — un nouveau fichier de test au racine ne sera **pas** publié sur npm et ne sera pas installé ; c'est probablement souhaitable, mais à savoir.
- `bin.js:11` : l'installateur copie exactement `["SKILL.md", "render.js", "flow.json", "example.html"]` — même remarque : le test ne sera pas déployé chez l'utilisateur, seuls les fichiers du skill le sont.

### 6. `README.md` — prose à réaligner

- README:12 : « The header's total duration is **computed from the critical path**, never asserted » — même écart prose/code que SKILL.md:32.
- README:18 : documente le champ `critical` dans flow.json — à retirer avec l'item 2.
- README:23 : la commande de régénération de l'exemple (`node render.js flow.json example.html`).
- README:45 : rappelle « French by default » pour les sorties rendues — cohérent avec SKILL.md:34.

## Patterns and tests

- **Unicité du pipeline** : il n'existe qu'une seule implémentation de chaque chose — un renderer (render.js), une spec d'exemple (flow.json), un artefact (example.html). Aucun code mort, aucune duplication. Le commit fondateur du pipeline (git log, `b0b98b4`) a précisément introduit « single-source pipeline (flow.json + render.js), honest example, English throughout ».
- **Langue** : tout le dépôt est en anglais (SKILL.md, README, commentaires render.js, spec flow.json), conformément à l'item (« English throughout the repo ») ; seule la **sortie rendue** est francophone par défaut (SKILL.md:34, README:45). Le texte rendu aujourd'hui est néanmoins anglais car l'exemple travaillé l'est ; la READING_NOTE est la seule chaîne utilisateur codée en dur dans le renderer.
- **DAG des covers de l'exemple** (matière du calcul de chemin critique, item 2) : arêtes = `covers` — admin→approval ; materials+approval→strip ; strip→skim→dry→sand→paint ; paint→wallpaper ; paint→skirting ; wallpaper+skirting→acceptance. Les blocs sans `duration` numérique future : les inputs (pas de champ `duration` du tout). La chaîne la plus longue aujourd'hui : approval→strip→skim→dry→sand→paint→wallpaper→acceptance — exactement les 8 drapeaux `critical`. Note pour la dérivation : les `rows` explicites (flow.json:46,50) sont déclaratifs en géométrie mais sans effet sémantique sur le DAG ; les couvertures croisées (`strip` couvre `materials`+`approval`) rendent la traversée un vrai DAG multi-prédécesseurs, pas une simple liste.
- **Style d'erreurs** : erreurs dures sous forme d'`Error` jetées au niveau module avec messages id-prefixed (« `${b.id}: covers unknown block …` », render.js:36–37, 26–27). Un test « bad spec throws » peut soit spawner `node render.js bad.json` et vérifier l'exit code/stderr, soit exiger un refactor de render.js en fonction exportée — aujourd'hui `require("./render.js")` exécuterait le pipeline immédiatement (lecture argv à render.js:15). C'est un fait structurant pour le design du test, pas une recommandation.
- **Aucun test existant** : `find . -name "*test*"` : aucun résultat ; aucun fichier `*.spec.*` ; aucune CI.
- **Validations existantes testables telles quelles** : cover inconnu (render.js:36), cover non-à-gauche (render.js:37), chevauchement intra-colonne (render.js:27). Le plancher de lisibilité (`MIN_ROWS`, render.js:11) et la coque (render.js:42–45) sont testables via les extents de l'exemple (verifiables contre example.html:33–99 : p.ex. `strip` en `grid-row:1/9`).

## Open questions

- **Le `|| 0` introuvable** : l'item demande de supprimer un `|| 0` vestigial dans le comparateur de tri ; il n'y en a aucun dans le code actuel (render.js:33 et render.js:112 sont propres). L'item vise-t-il les fallbacks `|| 1`/`|| 2` voisins (render.js:29,45,47,48), ou est-ce un no-op à constater dans le commit ?
- **Sémantique exacte de `hours: [min, max]`** : l'item dit « optional numeric » — rien dans le dépôt ne précise l'unité, ni comment un bloc sans `hours` (inputs, ou blocs optionnels) pèse dans le chemin critique (zéro ? exclu ?). Le texte de meta dérivé (l'actuel total est une phrase riche, flow.json:3, avec du contexte « from approval request », « Budget ») — l'item dit « replace the hand-written total with the derived value » : le format exact de la ligne meta dérivée (total seul ? total + budget conservé ?) n'est pas fixé par le code existant.
- **Rendu milestone** : l'item demande « slim accent-colored bar » et « "—" as duration » ; le code n'a ni palette d'accent (variables CSS : `--ink --line --input --action --final --bg`, render.js:87) ni branche de rendu par type autre qu'input/final/wait (render.js:60,63,101–102) — la couleur, la classe CSS et le style exact du jalon sont à créer, aucune convention existante ne les préfixe.
- **Poids des waits et du jalon dans le chemin critique** : SKILL.md:32 dit « waits included » ; le jalon est « zero-duration » par définition dans l'item — cohérent, mais le code actuel ne fournit aucune machinery de durées, donc tout est à définir (dont : le `duration` textuel « 2 × 3 h » de paint, flow.json:41, devient-il redondant avec `hours` ?).
- **Format des heures dans le meta de l'exemple** : le total actuel mélange jours calendaires et heures (flow.json:3) tandis que les `hours` seraient numéri — l'unité de rendu du total dérivé (heures ? jours ?) n'est pas tranchée par le code.
