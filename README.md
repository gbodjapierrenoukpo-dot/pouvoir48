# Pouvoir 48 · Власть 48

Entraînement progressif et bilingue (FR/RU) aux 48 lois du pouvoir de Robert Greene. C'est une PWA hors ligne, sans serveur ni dépendance.

## En ligne

https://gbodjapierrenoukpo-dot.github.io/pouvoir48/ : à installer sur le téléphone (voir `docs/installer-sur-telephone.md`).

## Lancer

```
node tools/serve.mjs        # http://localhost:8048
```

Sur téléphone, ouvrir l'adresse du serveur une première fois, puis « Ajouter à l'écran d'accueil ». Ensuite, l'appli fonctionne sans réseau.

## Vérifier

```
npm test                    # moteur 48 h, anti-triche horloge, scoring, plan, FR/RU, cyrillique, PWA
npm run validate            # rapport de complétude FR/RU et des écarts de longueur > 40 %
```

Pour le contrôle visuel du cyrillique à l'écran et dans l'aperçu PDF, ouvrir `tests/cyrillic.html` (page accessible aussi depuis Réglages).

## Organisation

- `js/engine/` : logique pure, testée sous Node.
  - `clock.js` : horloge de confiance.
  - `cycle.js` : les 4 phases et le déblocage.
  - `scoring.js` : calcul des scores.
  - `plan.js` : génération du plan d'action.
  - `validate.js` : validation du contenu.
  - `review.js` : révisions espacées J+7 et J+30 (réussite à 60 %, nouvel essai 3 jours après un échec ; un retour d'horloge annule les essais datés dans le futur).
  - `exam.js` : mode examen (10 ou 20 questions des lois terminées, tirage équilibré, 75 s par question au total, corrigé à la fin).
- `js/export/report.js` : carnet bilingue {fr, ru}, utilisé pour l'impression PDF et le téléchargement JSON.
- `js/ui/` : écrans (tableau de bord, loi, quiz, pratique, révision, examen, carnet, réglages) ; `components/runner.js` déroule les questions des révisions et de l'examen.
- `assets/fonts/` : PT Sans (ParaType, licence SIL OFL 1.1, voir `OFL.txt`), mise en cache hors ligne.
- `content/` : un JSON par loi, et chaque texte est un objet `{fr, ru}`. Le schéma se trouve dans `schema/law.schema.json`.
- `sw.js` : précache complet. Incrémenter `VERSION` à chaque livraison de contenu, et ajouter tout nouveau fichier de code à `PRECACHE` (un test le vérifie ; les lois sont précachées via `content/index.json`).

## Ajouter une loi

1. Créer `content/laws/law-NN.json` selon le schéma.
2. Dans `content/index.json`, renseigner `"file": "laws/law-NN.json"`.
3. Ajouter le fichier à `PRECACHE` dans `sw.js` et incrémenter `VERSION`.
4. Lancer `npm test` : il doit afficher 0 erreur et 0 alerte.

Le livre source (PDF) n'est ni servi, ni mis en cache, ni versionné.
