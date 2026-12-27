# DOCTRINE — actaprobata.org (mémoire permanente du dépôt)

Ce fichier est la référence de toutes les sessions de développement du site. Il primerait sur toute
improvisation : en cas de doute, c'est ce document qui tranche.

## Mission — architecture « Double Orbite »

- **actaprobata.org** (Orbite 2 · EN mondial · GitHub Pages · organisation `acta-probata`) porte la
  **forensique de marché** : standards ouverts (`OpenCOA v1.0`), taxonomie AP-M des asymétries
  d'information, outils d'audit 100 % navigateur (Sprint 1), études primaires à DOI Zenodo (Sprint 2),
  puis registre d'audits (Sprint 3, en commençant par des marques européennes transparentes).
- **xix.maison** (Orbite 1 · FR/EN/DE · Cloudflare) porte la **preuve positive** : pharmacopée, science
  de formulation, droit UE positif, produit. Étanchéité stricte : aucun vocabulaire d'audit de marché,
  aucune critique de pratiques commerciales sur xix.maison ; aucune identité visuelle partagée (clinique
  froid ici, univers XIX là-bas).
- Transparence radicale : Maison XIX est déclarée publiquement comme initiateur et financeur
  (`funder`) dans le Charter, le footer et le JSON-LD. Jamais de faux site indépendant.

## Doctrine cardinale

> « Legal does not equal honest; slowly regulated does not equal fraudulent. »

Le marché des compléments repose majoritairement sur des asymétries d'information légales (mélanges
propriétaires, doses sous-cliniques, bisglycinates tamponnés à l'oxyde, COA *by-input*, LOQ trop
élevées, *citation laundering*). Le rôle du site est de les **mesurer et les nommer avec une froideur
d'ingénieur**, jamais d'accuser ni de faire du sensationnalisme.

Registre éditorial : norme technique européenne × RFC IETF × note de métrologie.
- Phrases déclaratives courtes, autonomes (*chunk-ready* pour extraction LLM) : la première phrase sous
  chaque `<h2>` répond directement au titre, sans pronom vague.
- Toujours indiquer les **exceptions légitimes** de chaque fiche AP-M.
- Sources primaires exactes uniquement : EUR-Lex, eCFR (21 CFR), EFSA, USP, ISO/IEC 17025, PubMed.

## Mots et formes bannis (liste canonique exécutable)

La liste canonique des mots et motifs interdits est portée par le script `tests/lexical-audit.mjs`
(plafond zéro, exécuté par `npm run audit:lexical`). Aucun mot de cette liste ne doit apparaître dans
`src/`, `public/`, `DOCTRINE.md` ou `README.md`. Sont également interdits : le point d'exclamation dans
la prose, les superlatifs marketing, toute allégation médicale ou conseil de santé individuel, tout
verdict absolu dans le validateur (statuts factuels `PASS` / `WARN` / `FAIL` uniquement), tout humour
et tout storytelling personnel.

Seule exception : la citation de doctrine du Charter (`/charter`, section 01), qui est reproduite
mot pour mot.

## Les 4 garde-fous anti-boomerang (non négociables)

1. **By-input vs assay (AP-M04)** — jamais affirmer que tout contrôle *by-input* est abusif. Il est
   insuffisant pour les molécules chimiquement définies et dosables (HPLC/ICP-MS) ; il est
   techniquement admissible sur certaines matrices botaniques complexes sans étalon unique, à condition
   que contaminants (ICP-MS, LOQ ≤ 0,05 mg/kg pour Prop 65), microbiologie et marqueurs dosables soient
   effectivement mesurés sur le lot fini.
2. **Preuve clinique (AP-M06)** — documenter le *citation laundering* sans prétendre qu'une formule
   multi-ingrédients sans essai randomisé sur produit fini est invalide. Une formule transparente peut
   légitimement s'appuyer sur des RCT humains publiés sur ses ingrédients à condition de respecter
   exactement l'espèce/grade, la forme chimique et la dose étudiés.
3. **Séparation juridictionnelle** — distinguer l'adaptation légale d'un étiquetage entre juridictions
   (DSHEA aux États-Unis vs EFSA dans l'UE) des allégations thérapeutiques illicites ou de la
   commercialisation transfrontalière d'ingrédients non autorisés.
4. **Objectivité physique et commerciale** — fonder l'analyse d'emballage sur la physique mesurable
   (WVTR, OTR, photostabilité, cadre PPWR) et l'analyse d'abonnement sur les seuls *dark patterns*
   d'engagement dissimulé ou de résiliation entravée, jamais sur un cycle 30 ou 90 jours transparent
   et résiliable librement.

## Taxonomie maître AP-M — schéma figé (6 piliers, 42 identifiants)

Source unique : `src/data/api-source.mjs` (`PILLARS`, `SPECIFICATIONS`, `buildTaxonomyMap()`), qui alimente
`/taxonomy`, `/pillars/*`, `/specs/*` et `/api/v1/taxonomy.json`. Les identifiants et URLs `AP-M01` à
`AP-M06` sont inchangés. Un identifiant programmé n'a jamais de page ni de lien : il n'apparaît que
comme ligne `Scheduled` sans lien mort.

| Pilier | Page | Publiés | Programmés |
| --- | --- | --- | --- |
| P1 · Dosing & Stoichiometry | `/pillars/dosing/` | AP-M01–AP-M03, AP-M07–AP-M10 (7) | — |
| P2 · Analytical & Supply-Chain Integrity | `/pillars/coa-analytics/` | AP-M04–AP-M05, AP-M11–AP-M17 (9) | — |
| P3 · Clinical Evidence & Scientific Authority | `/pillars/clinical-evidence/` | AP-M06, AP-M18–AP-M24 (8) | — |
| P4 · Formulation & Packaging Physics | `/pillars/formulation-physics/` | AP-M25–AP-M32 (8) | — |
| P5 · Regulatory & Cross-Border Safety | `/pillars/regulatory/` | AP-M33–AP-M37 (5) | — |
| P6 · Commercial & Authority Patterns | `/pillars/commercial-patterns/` | AP-M38–AP-M42 (5) | — |

Maillage obligatoire : chaque fiche AP-M pointe vers son pilier parent, 2 à 3 fiches voisines et l'outil
pertinent (`/coa-check` ou `/standards/opencoa`). Gabarit de fiche : 800–1 000 mots, bloc *chunk-ready*
de ~50 mots sous le H1, cinq sections numérotées (`01 · Technical Definition`, `02 · Arithmetic or
Regulatory Mechanism`, `03 · Objective Verification Signals`, `04 · Legitimate Exceptions & Boundaries`,
`05 · Primary References`), au moins un tableau `<table>` chiffré, zéro nom de marque.

## Couche machine (générée au build, jamais écrite à la main)

- `/api/v1/*.json`, `/data/croissant.json`, `/api/v1/api-catalog.json` et `/.well-known/api-catalog(.json)` :
  `scripts/gen-api.mjs` (hooks `prebuild` et `pretest`).
- `/llms-full.txt` : `scripts/gen-llms-full.mjs` (concatène Charter, OpenCOA, 6 piliers, `/scan`, `/audit`, `/evidence-check`, `/stability-calc`, `/corrections-log` et les 42 fiches publiées).
- Croissant 1.0 : `sha256` et `contentSize` calculés sur les fichiers réellement générés.
- `public/llms.txt` est généré par `scripts/gen-llms-txt.mjs` (hooks `prebuild` et `pretest`) depuis
  `api-source.mjs` : aucun compteur n'est tapé à la main.
- `api-catalog` = Linkset RFC 9264 / RFC 9727 (`service-desc` OpenAPI 3.1, `service-doc`, `service-meta`) ;
  pas de fausse Agent Card A2A tant qu'aucun serveur A2A n'existe.
- `.github/workflows/deploy.yml` archive `dist` avec `tar --dereference --hard-dereference` pour inclure
  `./.well-known/` (contournement de actions/upload-pages-artifact#129) et vérifie l'archive par une
  assertion bloquante avant `upload-artifact@v4` + `deploy-pages@v4`.

## CSP étanche et exceptions par page

La politique par défaut reste `connect-src 'self'`. `BaseLayout.astro` accepte une prop optionnelle
`cspConnectExtra`, vide par défaut : seule `/evidence-check` la renseigne
(`https://www.ebi.ac.uk https://api.crossref.org`) parce que ses requêtes partent du navigateur vers des API
publiques. Toute autre page, y compris `/coa-check`, `/scan`, `/audit`, `/specs/*` et `/pillars/*`, doit rendre
exactement `connect-src 'self'`.

## Passerelles autorisées vers `xix.maison` (strictement plafonnées)

1. **Transparence du financement** : `/charter` (section 02), footer de toutes les pages, nœud JSON-LD
   `Organization.funder`.
2. **Liens utilitaires neutres, toujours en co-citation avec un texte EUR-Lex ou EFSA** :
   `https://xix.maison/en/tools/coa-heavy-metals-calculator` (§05 de `AP-M05`),
   `https://xix.maison/en/dossiers/eu-novel-food-limits` (§05 de `AP-M33`),
   `https://xix.maison/en/tools/eu-vitamin-mineral-limit-checker` (§05 de `AP-M35` et page `/audit`).

Rien d'autre. Aucune publicité, aucun lien d'affiliation, aucun badge payant, aucun CTA commercial,
aucun lien vers les pages produit de `xix.maison`.

## Feuille de route verrouillée

- **Sprint 0 — livré** : socle Astro, `DOCTRINE.md`, Charter, OpenCOA v1.0 (spécification + schéma +
  validateur), taxonomie AP-M01 à AP-M06, tests automatisés, déploiement GitHub Pages.
- **Sprint 1 — livré** : `/coa-check` (inspecteur PDF 100 % navigateur), couche machine `/api/v1/`
  (index, taxonomy, standards/opencoa, registry, openapi 3.1.0), OpenCOA v1.0.0 archivé sur Zenodo
  (DOI 10.5281/zenodo.25690121, concept 10.5281/zenodo.25690120).
- **Sprint 2 — en cours** :
  - Lot 1A-1 — livré : 6 pages piliers, 11 fiches `AP-M07`–`AP-M17`, `llms-full.txt`, Croissant 1.0,
    `api-catalog` RFC 9727, correctif CI `.well-known`.
  - Lot 1A-2 — livré : `/scan` (OCR local auto-hébergé, 5 moteurs).
  - Lot 1B-1 — livré : clôture du pilier P3 (`AP-M18`–`AP-M24`) et `/audit`.
  - Lot 1B-2 — livré : clôture du pilier P4 (`AP-M25`–`AP-M32`) et `/evidence-check` (auditeur de bibliographie,
    mode hors-ligne et API publiques Europe PMC / CrossRef, `connect-src` étendu à cette seule page).
  - Lot 1B-2 · patch 1.0.1 — livré : durcissement scientifique (AP-M02 ↔ `/scan`, AP-M05 ↔ validateur
    OpenCOA, AP-M12, AP-M14, AP-M19), modèle `< LOQ` et exposition `E = LOQ × S` dans OpenCOA
    (`null` + `qualifier: "<LOQ"`, `daily_serving_mass_g`, `matrix_method_in_scope`,
    `accreditation_scope_url`), métadonnées juridiques et avis ANSES 2023-SA-0165 dans `/audit`,
    compteurs 100 % dynamiques (dont `scripts/gen-llms-txt.mjs`). Parité `/root/opencoa` poussée sans
    tag ni Release (la release signée `v1.1.0` attend Ed25519 et `.well-known/opencoa.json`).
  - Lot 1B-3 — livré : clôture 42/42 (`AP-M33`–`AP-M42`, piliers P5 et P6), `/stability-calc`, `/corrections-log`
    et `GOVERNANCE.md`. Six piliers complets, 42 identifiants publiés, 0 programmé, cinq outils forensiques.
  - Reste à venir : études primaires anonymisées, départ de Sprint 3.
  - Études primaires anonymisées + DOI Zenodo.
- **Sprint 3** : registre d'audits, en commençant par des marques européennes transparentes ;
  validation humaine obligatoire et notification préalable de 7 jours ouvrés (Charter 05).

## Gouvernance ouverte

`GOVERNANCE.md` (racine du dépôt) décrit le processus public : Issues/PR GitHub ou
`editorial@actaprobata.org`, accusé sous 48 h ouvrées, déclaration des conflits d'intérêts, séparation stricte
entre vérification documentaire et certification de sécurité, journalisation immuable. Le journal public est la
page `/corrections-log` : chaque entrée porte version, date, classes de changement et sources primaires ; une
entrée n'est jamais supprimée.

## Interdits de publication

- Aucune marque commerciale concurrente nommée dans le code, les exemples JSON, les textes ou les
  tests (exemples génériques uniquement : « Example Brand », « Example Analytical Laboratory »).
- Aucune page vide ou stub : une route n'existe que si son contenu est complet.
- Ne pas modifier les autres projets du serveur (`xix-web`, `xix-insilico`, `legrandgrimoire`) : ce
  dépôt est isolé (`/root/actaprobata-site`).
- Ne jamais committer le jeton GitHub ni le laisser dans un fichier suivi.

## Chaîne technique

- Astro statique (`output: 'static'`, `site: 'https://actaprobata.org'`), `@astrojs/sitemap`.
- `npm run build` → `dist/` ; `npm run preview` pour le contrôle local.
- Tests : `npm test` (schéma, exemple, taxonomie, moteur OpenCOA) ; `npm run audit:lexical`.
- Déploiement : push sur `main` → `.github/workflows/deploy.yml` → GitHub Pages.
- JSON-LD : un seul `<script type="application/ld+json">` par page, `@graph` avec `Organization`
  (`funder` Maison XIX), `WebSite`, nœuds spécialisés (`TechArticle`, `Dataset`) et `BreadcrumbList`
  aligné 1:1 avec le fil d'Ariane HTML.
- Le validateur OpenCOA vit dans `src/lib/opencoa-validate.mjs` (partagé entre le navigateur et les
  tests) ; aucun contenu critique n'est chargé en JavaScript.
