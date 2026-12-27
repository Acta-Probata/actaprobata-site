# actaprobata.org

Static site (Astro) for **Acta Probata** — open forensic documentation standards for dietary supplements.

- Production: <https://actaprobata.org> (GitHub Pages, organisation `acta-probata`)
- Governance and doctrine: `/charter` page and [`DOCTRINE.md`](./DOCTRINE.md)
- Standards: OpenCOA v1.0 (`/standards/opencoa`), AP-M taxonomy (`/taxonomy`, `/specs/ap-m01` to `ap-m06`)

## Development

```bash
npm install
npm run build      # static output in dist/
npm run preview    # local preview
npm test           # schema, example, taxonomy and validator tests (node:test)
npm run audit:lexical
```

## Deployment

Push to `main` triggers `.github/workflows/deploy.yml`, which builds `dist/` and deploys it with GitHub
Pages (custom domain `actaprobata.org`).

## Licensing

Specifications, taxonomy, JSON schemas and example documents are published under CC BY 4.0.
