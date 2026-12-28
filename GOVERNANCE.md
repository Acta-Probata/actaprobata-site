# GOVERNANCE — Acta Probata

This document states how a specification, a tool or a correction is produced and reviewed at
`actaprobata.org`. It complements the Charter (`/charter`) and the project memory (`DOCTRINE.md`).

## 1. Open revision process

Every specification of the AP-M series is a public draft before it is published, and remains open
to correction after publication. The process has one channel and one format:

- **GitHub** — open an issue or a pull request on `github.com/acta-probata/actaprobata-site` for a
  tool or a page, and on `github.com/Acta-Probata/opencoa` for the OpenCOA schema and validator.
  The repository history is the audit trail of the change.
- **Email** — `editorial@actaprobata.org` for a reader who does not hold a GitHub account, or for a
  correction that contains confidential material (a contract, an unpublished certificate).

A submission is expected to contain: the identifier concerned (for example AP-M31), the statement
at issue, the primary source that contradicts or completes it, and the proposed wording. A
submission without a primary source is recorded but cannot by itself amend a specification.

Who may submit: chemists, pharmacists, toxicologists, physicians, quality managers, analytical
laboratories and the brands themselves. A submission is assessed on its evidence, not on the
identity of the sender; a brand that reports an error in a page is treated like any other reader.

## 2. Review commitment

- A receipt is acknowledged within **48 business hours**.
- A submission that identifies a factual error with a primary source is either corrected, or
  answered with the reason why the published reading stands, within the same window.
- A correction is published with a timestamp, a version number and a line in the public log at
  `/corrections-log`. Silent edits are not made: the previous wording remains readable in the
  repository history.

## 3. Origin, governance and declared conflict of interest

- **Origin and funding.** Acta Probata is an initiative developed and financed by Maison XIX and carried by the
  same founding direction. The two projects share one interest: documentary and analytical verifiability. No
  advertising, affiliate link, paid seal or consultancy revenue exists on the site.
- **Declared economic interest.** Maison XIX has a commercial interest in higher verification standards in the
  sector. The conflict is declared rather than denied.
- **Verifiable today:** open specifications under CC BY 4.0, public source code, deterministic and reproducible
  methods, the public log at `/corrections-log/`. **Still being constituted:** a named external scientific review
  board and third-party audits.
- **Strict equality of treatment.** Maison XIX is assessed on the same binary criteria as any other brand, appears
  at its alphabetical rank, and carries the mention `[Funder · Self-Audit]` only once its formula and the
  certificate of analysis of batch 001 are public.
- **Unfavourable findings are published.** At launch these include the absence of a clinical trial on the finished
  product, the absence of gram-scale minerals or omega-3, and a high price position. Nothing prevents a third-party
  brand from publishing stronger documentary evidence.
- **No funder veto.** No funder holds a right of silent modification over constants, verdicts or methods. Any
  normative change is traced on GitHub and in `/corrections-log/`; a factual error reported by a third party is
  verified and corrected within 48 business hours.

## 4. Disclosure of interests

- Maison XIX is declared publicly as the initiator and funder of Acta Probata (`funder` in the
  Charter, the site footer and the `Organization` node of the JSON-LD). No other funding is
  accepted, and no advertising, affiliate link or paid seal exists anywhere on the site.
- A contributor who submits a correction states any commercial relationship with the product or
  the ingredient discussed. The declaration is published with the correction when one is made.
- An employee or consultant of a brand may submit a correction; the published entry records the
  relationship.

## 4. Two separate activities

The Charter defines two distinct activities, and this separation is operational:

1. **Documentary verification** — what Acta Probata does: it classifies a public document, compares
   a claim with a register or a text, and reports a factual status (PASS, WARN, FAIL, INFO).
2. **Certification of safety or of conformity** — what Acta Probata does not do: it issues no
   product certification, no safety opinion, no medical advice and no purchase recommendation. A
   tool output is a reading of a document, not an approval of a product.

A brand may not describe an Acta Probata page, or a status returned by a tool, as a certification,
an endorsement or a safety assessment.

## 5. Immutable correction log

Every published change to a specification, a validator rule, an API artefact or a tool is recorded
in `/corrections-log` with:

- the version concerned (`v1.0.0`, `v1.0.1`, `v1.1.0` …),
- the date,
- the classes of change made, stated in plain words,
- the identity of the primary sources that motivated the change.

An entry is never removed. A later entry may supersede an earlier reading; the earlier entry stays
in the table with its date so that a reader who relied on it can follow the correction.

## 6. Versions

- A **major** version changes a field name, a type, a required member or a normative rule in a way
  that breaks a conforming document.
- A **minor** version adds a rule or an optional field.
- A **patch** corrects a wording, an arithmetic reading or a validation message without changing
  the shape of a conforming document.

The OpenCOA standard publishes its versions with a persistent DOI. The signed release of the schema
(release `v1.1.0` at the time of writing) is planned with an Ed25519 signature and a discovery
document at `/.well-known/opencoa.json`; until then, the signed DOI of record is `v1.0.0`
(`10.5281/zenodo.25690121`).
