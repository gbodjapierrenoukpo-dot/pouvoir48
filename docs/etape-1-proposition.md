# Pouvoir 48 · Étape 1 : proposition à valider

Ce document contient trois propositions : les axes de profil, le schéma JSON bilingue et l'arborescence du projet. Il se termine par quelques décisions qui vous reviennent. Rien n'est construit avant votre validation.

---

## 0. Source reçue

- **Ouvrage :** *Power, les 48 lois du pouvoir*, Robert Greene (conception de Joost Elffers), **traduction française**. Le PDF fait 441 pages avec l'index. La loi 1 commence page 1, la loi 48 page 419.
- **Éditeur :** le fichier ne contient pas de page de copyright. L'éditeur et l'année de cette traduction ne sont donc pas vérifiables depuis le fichier.
- **Structure de chaque loi :** énoncé, récit de transgression, interprétation, récit d'observance, interprétation, « Les clés du pouvoir », Image, Autorité, **A contrario**.
- **Utilisation :** aucun passage n'est repris. Les titres officiels des lois sont cités. Tout le reste est reformulé.
- Le PDF reste hors de l'application : il n'est ni mis en cache par le service worker, ni versionné.

---

## 1. Axes de profil

### Principe : 9 axes globaux, 3 à 4 par loi

Chaque loi mesure **3 à 4 axes** pris dans une liste commune de **9 axes**. Grâce à cette liste commune, le radar du tableau de bord agrège toutes les lois passées. Chaque loi garde son propre libellé pour l'axe : la loi 1 affiche par exemple « Mettre le chef en valeur » sur l'axe HIE.

| Code | FR | RU | Ce que l'axe mesure |
|---|---|---|---|
| `LEC` | Lecture de situation | Чтение обстановки | Percevoir les rapports de force, les non-dits et les intérêts en jeu |
| `MAI` | Maîtrise de soi | Самообладание | Ego, colère, impulsivité, réaction sous pression |
| `DIS` | Discrétion | Сдержанность | Ce que l'on dit, ce que l'on révèle, à qui et quand |
| `HIE` | Tact hiérarchique | Такт в отношениях с начальством | Servir le chef sans lui faire ombrage ni s'effacer |
| `REP` | Réputation et image | Репутация и образ | Crédibilité, tenue, cohérence entre l'image et les actes |
| `DEF` | Défense contre la manipulation | Защита от манипуляций | Reconnaître une tactique utilisée contre soi et y répondre |
| `AUD` | Audace et initiative | Решительность и инициатива | Oser agir, prendre la responsabilité, ne pas rester timoré |
| `STR` | Stratégie et timing | Стратегия и выбор момента | Planifier, patienter, savoir s'arrêter |
| `COH` | Influence et cohésion | Влияние и сплочённость | Entraîner par l'exemple et l'intérêt commun, souder le groupe |

### Score 0–100 et zone d'équilibre

Un score élevé n'est pas toujours le meilleur. Chaque section « A contrario » du livre le montre : trop de silence finit par inquiéter le chef, trop d'audace devient de l'imprudence. Pour en tenir compte, chaque axe d'une loi définit une **zone cible**, par exemple `[60, 85]` pour la discrétion dans la loi 4.

- Un score **sous la zone** signale un déficit, et le plan d'action renforce l'axe.
- Un score **au-dessus de la zone** signale un excès, et le plan d'action tempère l'axe. Exemple : un élève trop muet reçoit une action pour « oser rendre compte clairement ».
- Un score **dans la zone** déclenche des actions de consolidation de niveau « assumer ».

### Calcul du score

Chaque option de réponse porte des poids entiers de −3 à +3 par axe. Pour chaque axe, le score vaut `(somme obtenue − minimum possible) / (maximum possible − minimum possible) × 100`. Les bornes sont calculées sur les questions effectivement rencontrées : dans un scénario ramifié, l'élève ne voit qu'une branche, et le calcul en tient compte.

### Exemple pour les trois lois modèles

| Loi | Axes (libellé propre à la loi) |
|---|---|
| **1. Ne surpassez jamais le maître** | HIE « Mettre le chef en valeur » · MAI « Tenir son ego » · LEC « Sentir l'insécurité d'un supérieur » · DEF « Repérer qui te pousse à briller contre lui » |
| **3. Dissimulez vos intentions** (version saine : discrétion opérationnelle) | DIS « Ne pas annoncer ses plans trop tôt » · STR « Préparer avant d'exposer » · DEF « Détecter un écran de fumée » · REP « Rester digne de confiance » (garde-fou : discret ne veut pas dire menteur) |
| **4. Dites-en toujours moins que nécessaire** | DIS « Économie de parole » · MAI « Ne pas combler le silence » · HIE « Rendre compte juste et bref » (garde-fou contre le mutisme) · DEF « Ne pas se laisser tirer les vers du nez » |

---

## 2. Fidélité au livre et lois sensibles

**Décision validée :** chaque loi est présentée **telle que Greene la formule**, dans l'esprit du livre et sans adoucissement. Cela couvre l'idée centrale, les transgressions, les clés et l'a contrario. Pour les lois ouvertement manipulatrices (2, 3, 7, 12, 14, 15, 17, 20, 21, 22, 26, 27, 31, 32, 33, 39, 42, 43, 44, entre autres), l'angle « Appliquer » expose la tactique telle quelle : son mécanisme, pourquoi elle fonctionne et ce que le livre en dit. Les scénarios du diagnostic et du bilan ne pénalisent pas le choix « machiavélique ». Ils mesurent si l'élève a compris la logique du pouvoir.

L'angle « Se défendre » et le « Dilemme d'officier » restent présents pour chaque loi. Ils faisaient partie de votre cahier des charges.

Le champ `ethics.mode` change de sens :
- `direct` : la pratique terrain applique la loi au réel, sur de vraies personnes.
- `sensitive` : la loi exige, prise à la lettre, de tromper, d'espionner, de désigner un bouc émissaire, de provoquer ou d'exploiter la faiblesse d'une **vraie** personne. Dans ce cas, les **actions terrain de 48 h** restent du côté de l'observation, de l'analyse et de la répétition mentale. Exemples : repérer qui applique cette loi autour de soi, décortiquer comment elle est utilisée, préparer mentalement la manœuvre sur un cas fictif. Elles peuvent aussi appliquer la loi sur un terrain légitime : compétition sportive, exercice tactique, concours entre promotions, négociation d'un créneau ou d'une ressource.

**Limite que je fixe :** je ne rédigerai pas d'action qui demande de tromper, de piéger ou de nuire à un camarade ou à un instructeur réel. La raison est double. Le tort serait réel pour la personne visée, et l'élève risquerait l'exclusion d'une école militaire étrangère. Le contenu de la loi, lui, reste intact.

Toutes les personnes des scénarios sont fictives : grades et prénoms génériques, nationalités variées, aucune ressemblance avec une personne réelle.

---

## 3. Schéma JSON bilingue

Le fichier complet se trouve dans [`schema/law.schema.json`](../schema/law.schema.json). Il y a **un fichier par loi** (`content/laws/law-01.json` et suivants) et **tout champ texte est un objet `{ "fr": "...", "ru": "..." }`**.

### Vue d'ensemble d'une loi (exemple abrégé)

```jsonc
{
  "schemaVersion": 1,
  "id": "law-04",
  "number": 4,
  "title": { "fr": "Dites-en toujours moins que nécessaire",
             "ru": "Всегда говорите меньше, чем кажется необходимым",
             "en": "Always Say Less Than Necessary" },
  "ethics": { "mode": "direct", "note": { "fr": "…", "ru": "…" } },

  "summary": {
    "core":          { "fr": "…", "ru": "…" },
    "transgressions": [ { "fr": "…", "ru": "…" } ],   // erreurs typiques
    "vigilance":      [ { "fr": "…", "ru": "…" } ]    // points de vigilance (dont l'« a contrario »)
  },
  "apply":  { "fr": "…", "ru": "…" },   // angle « Appliquer »
  "defend": { "fr": "…", "ru": "…" },   // angle « Se défendre »

  "axes": [
    { "id": "DIS", "label": { "fr": "Économie de parole", "ru": "Экономия слов" },
      "low":  { "fr": "Tu en dis trop", "ru": "…" },
      "high": { "fr": "Ton silence inquiète", "ru": "…" },
      "target": [60, 85] }
  ],

  "diagnostic": { "estimatedMin": 6, "items": [ /* 6 à 8 items, au moins 3 formats différents */ ] },
  "actions":    [ /* banque de 9 à 12 actions */ ],
  "bilan":      { "estimatedMin": 6, "items": [ /* nouveaux scénarios */ ],
                  "selfAssessment": [ /* 3 à 4 questions d'autoévaluation (échelle 1 à 5) */ ] },
  "review":     { "items": [ /* 3 items pour la révision J+7 et J+30 */ ] },
  "dilemma":    { "situation": {…}, "question": {…}, "guidance": {…} },
  "glossary":   [ { "fr": "rendre compte", "ru": "доложить", "en": "report" } ]  // pour le mode côte à côte
}
```

### Les 4 formats d'items (diagnostic, bilan, révision, examen)

Chaque item porte un `context` qui le situe dans la vie militaire : `superieur`, `section`, `commandement`, `instructeur`, `equipe`, `promotions`, `international`, `rumeurs`, `consignes` ou `internat`.

| `type` | Mécanique | Champs propres |
|---|---|---|
| `choice` | « Que fais-tu ? ». Avec `timeLimitSec`, c'est la version chronométrée ; si le temps s'écoule, `timeoutWeights` s'applique (l'hésitation est mesurée) | `options[{id, text, weights, feedback}]` |
| `branching` | Scénario ramifié : chaque choix mène au nœud suivant | `start`, `nodes{ n1: {prompt, options[{…, next}]}}` |
| `spot` | Repérer la tactique utilisée contre toi | `options[{id, text, correct, feedback}]`, `weightsCorrect`, `weightsWrong` |
| `rank` | Classer 3 ou 4 réponses de la meilleure à la pire | `options[]`, `idealOrder[]`, `weights` (appliqués proportionnellement à la proximité avec l'ordre idéal) |

### Action de la banque

```jsonc
{
  "id": "a04-try-2",
  "level": "try",                       // observe | try | own   (facile | moyenne | exigeante)
  "durationMin": 10,                    // ≤ 15, vérifié par le validateur
  "targets": [ { "axis": "DIS", "when": "low" } ],   // low | high | any
  "title":   { "fr": "…", "ru": "…" },
  "context": { "fr": "Au rassemblement du soir…", "ru": "На вечерней поверке…" },
  "steps":   { "fr": "…", "ru": "…" },
  "safety":  { "fr": "Ne jamais…", "ru": "Никогда не…" },   // règle de sécurité
  "success": { "fr": "…", "ru": "…" }                       // critère de réussite
}
```

### Génération du plan, déterministe et testée

1. Pour chaque axe, l'écart à la zone cible devient un besoin `low` ou `high`.
2. Pour chaque niveau (`observe`, `try`, `own`), on retient l'action qui couvre le plus grand besoin. Le plan cherche à couvrir **au moins deux axes différents** sur les trois actions.
3. Les égalités sont départagées par l'identifiant de l'action. Le résultat est donc reproductible et testable.
4. Une action marquée **« impossible »** est enregistrée avec sa raison (`pas d'occasion`, `emploi du temps`, `risque réglementaire`, `pas clair`). Elle est remplacée par la meilleure action suivante de même niveau. Si la raison est le risque réglementaire, l'action est aussi signalée pour relecture.

### Validateur `tools/validate-content.mjs` (sans dépendance)

- Structure conforme au schéma : champs requis, énumérations, `durationMin ≤ 15`, 3 à 4 axes, au moins 3 actions par niveau, `idealOrder` cohérent, nœuds `next` existants, aucun nœud inaccessible.
- **Bilinguisme :** tout objet `{fr, ru}` doit avoir ses deux champs non vides, sans espaces seuls et sans texte identique dans les deux langues. Le script vérifie aussi que le champ `ru` contient de l'alphabet cyrillique et que le champ `fr` n'en contient pas.
- **Longueurs :** une **alerte** est levée quand l'une des deux langues dépasse l'autre de plus de 40 %. Le texte le plus long doit rester sous 1,4 fois le plus court. Les textes de moins de 20 caractères sont tolérés.
- Le rapport liste chaque alerte avec son chemin, par exemple `law-04 › actions[2].safety`.

---

## 4. Moteur temporel : cycle de 48 h et anti-triche horloge

- **Rythme :** l'élève choisit 48 h (par défaut), 72 h ou 7 jours au début de chaque loi. L'application refuse toute valeur inférieure à 48 h.
- **Durée vérifiée :** l'application ne compare pas simplement « maintenant » et « début ». Elle tient un journal d'horodatages : chaque ouverture, puis un battement toutes les 60 s quand l'appli est ouverte. Elle mémorise aussi le **maximum jamais vu**.
- **Retour en arrière de l'horloge :** il est détecté quand `Date.now()` est inférieur au maximum vu, moins 5 min de tolérance. L'anomalie est journalisée. Le temps écoulé est recalculé depuis le maximum vu, et tout déblocage obtenu pendant la période suspecte est annulé.
- **Saut en avant pendant que l'appli est ouverte :** il est détecté par la dérive entre `Date.now()` et `performance.now()`.
- **Limite honnête :** hors ligne et sans serveur, un saut en avant fait **appli fermée** ne peut pas être prouvé sur le moment. Il est démasqué au retour à l'heure réelle, que le téléphone resynchronise tôt ou tard : le retour est vu comme un retour en arrière et le déblocage est annulé. En complément, deux journaux du soir tenus **à deux dates différentes** sont exigés pour valider la loi.
- **Machine à états par loi :** `locked → diagnostic → plan → practice → bilan → done`. La loi suivante passe à `available` seulement quand la durée vérifiée atteint le rythme choisi **et** que la phase 4 est validée.

---

## 5. Arborescence du projet

```
C:\Caude\power\
├─ index.html                  coquille de l'appli (mobile d'abord, thème sombre)
├─ manifest.webmanifest        PWA installable (Android, ordinateur)
├─ sw.js                       service worker : précache de tout, hors ligne total
├─ package.json                scripts : test, validate, serve (aucune dépendance npm)
├─ README.md
├─ .gitignore                  exclut le PDF du livre
│
├─ assets/
│  ├─ fonts/                   PT Sans (Paratype, licence OFL, conçue pour le russe)
│  │  ├─ PT_Sans-Web-Regular.ttf ├─ …-Bold.ttf ├─ …-Italic.ttf  └─ OFL.txt
│  └─ icons/                   icon-192.png, icon-512.png, maskable-512.png
│
├─ css/
│  ├─ app.css                  thème sombre, grands boutons, contraste en lumière faible
│  └─ print.css                export PDF bilingue (polices intégrées par le navigateur)
│
├─ js/
│  ├─ main.js                  démarrage, routeur à hash
│  ├─ i18n/lang.js             t(), bascule FR / RU / côte à côte, sans perte de progression
│  ├─ store/
│  │  ├─ db.js                 IndexedDB, avec localStorage en repli
│  │  └─ backup.js             sauvegarde et restauration d'un fichier JSON
│  ├─ engine/                  logique pure, sans accès au DOM, testée sous Node
│  │  ├─ clock.js              horodatage, maximum vu, détection des anomalies
│  │  ├─ cycle.js              machine à états et déblocage
│  │  ├─ scoring.js            scores 0–100 par axe, quatre formats
│  │  ├─ plan.js               génération du plan et remplacement « impossible »
│  │  ├─ content.js            chargement et validation légère des JSON
│  │  ├─ review.js             révision espacée J+7 / J+30            (étape 4)
│  │  └─ exam.js               mode examen                            (étape 4)
│  ├─ ui/
│  │  ├─ views/                dashboard, law-intro, diagnostic, plan, practice,
│  │  │                        journal, bilan, synthesis, settings, review*, exam*
│  │  └─ components/           radar.js (SVG), countdown.js, bitext.js,
│  │                           item-choice / item-branching / item-spot / item-rank
│  └─ export/print-view.js     vue d'impression du journal (FR et RU)  (étape 4)
│
├─ content/
│  ├─ index.json               liste des 48 lois : titres FR/RU/EN, fichier, présence
│  ├─ axes.json                les 9 axes globaux {fr, ru}
│  ├─ ui.json                  toutes les chaînes d'interface {fr, ru}
│  └─ laws/law-01.json … law-48.json
│
├─ schema/
│  ├─ law.schema.json          JSON Schema (auto-complétion dans VS Code)
│  └─ ui.schema.json
│
├─ tools/
│  └─ validate-content.mjs     complétude FR/RU, ratio 40 %, structure
│
├─ tests/                      node --test (Node 24 déjà installé ici)
│  ├─ clock.test.mjs           retour en arrière, saut en avant, tolérance
│  ├─ cycle.test.mjs           48 h / 72 h / 7 j, déblocage, annulation
│  ├─ scoring.test.mjs         normalisation, branches, timeout, classement
│  ├─ plan.test.mjs            choix des actions, diversité, « impossible »
│  ├─ content.test.mjs         lance le validateur sur tout content/
│  ├─ cyrillic.test.mjs        polices présentes, plage Unicode Cyrillic déclarée
│  └─ cyrillic.html            page de contrôle visuel FR et RU (écran et impression)
│
└─ docs/
   └─ etape-1-proposition.md   ce document
```

**Choix techniques :**
- **Sans framework et sans étape de build :** modules ES natifs. Les fichiers s'ouvrent et se modifient directement, ce qui reste robuste hors ligne.
- **Export PDF :** par une vue d'impression dédiée, puis « Enregistrer en PDF » dans le navigateur (Chrome Android ou ordinateur). La police PT Sans est intégrée automatiquement et le cyrillique s'affiche correctement, sans grosse bibliothèque PDF à embarquer.
- **Tests :** le moteur est écrit en logique pure, avec une horloge injectable. On peut ainsi simuler 48 h et des manipulations d'horloge dans les tests, sans attendre.

---

## 6. Décisions qui vous reviennent

1. **Ouverture du bilan :** je propose de l'ouvrir à partir de **H+40**, pour que l'élève puisse le faire le soir du deuxième jour. La loi suivante se débloque toujours à H+48 au plus tôt.
2. **Les 9 axes globaux :** conserver la liste ou l'ajuster. Je peux par exemple fusionner `COH` dans `LEC` pour obtenir un radar à 8 axes.
3. **Titres russes :** il existe plusieurs traductions russes (« 48 законов власти »). J'utiliserai les titres les plus répandus. Si votre édition russe en a d'autres, envoyez-les-moi.
4. **Deux journaux à deux dates différentes** comme condition supplémentaire de validation : à confirmer.
