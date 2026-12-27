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

## Passerelles autorisées vers `xix.maison` (strictement plafonnées)

1. **Transparence du financement** : `/charter` (section 02), footer de toutes les pages, nœud JSON-LD
   `Organization.funder`.
2. **Un seul lien utilitaire neutre** : section 05 de `AP-M05`, en co-citation avec EUR-Lex
   `(EU) 2023/915`, vers `https://xix.maison/en/tools/coa-heavy-metals-calculator`.

Rien d'autre. Aucune publicité, aucun lien d'affiliation, aucun badge payant, aucun CTA commercial,
aucun lien vers les pages produit de `xix.maison`.

## Feuille de route verrouillée

- **Sprint 0 — livré** : socle Astro, `DOCTRINE.md`, Charter, OpenCOA v1.0 (spécification + schéma +
  validateur), taxonomie AP-M01 à AP-M06, tests automatisés, déploiement GitHub Pages.
- **Sprint 1** : `/coa-check` (PDF COA metadata et structure), `/scan` (étiquettes et stœchiométrie),
  `/audit` (audit multi-flacons), extension de la série AP-M.
- **Sprint 2** : études primaires anonymisées + DOI Zenodo.
- **Sprint 3** : registre d'audits, en commençant par des marques européennes transparentes ;
  validation humaine obligatoire et notification préalable de 7 jours ouvrés (Charter 05).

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
