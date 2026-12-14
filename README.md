# Golden-Brown-
3d Architecture

A subscription site for an interactive 3D visualization of the Golden Brown residential project and its surroundings. It is a static site for GitHub Pages: the visualization is stored encrypted, and subscribers open it with a personal username and password that the admin manages.

## How it works

| Path | Purpose |
|---|---|
| `docs/index.html` | Landing page: features, yearly price, link to the payment page, contact form |
| `docs/terms.html`, `docs/privacy.html` | Terms of sale and privacy policy |
| `docs/app/` | Subscriber login. Decrypts and runs the visualization in the browser |
| `docs/admin/` | Admin panel: subscribers, purchase settings, admin password, publishing |
| `docs/vault/bundle-N.bin` | The whole visualization (code, data, images), AES-256-GCM encrypted |
| `docs/vault/users.json` | Key slots only: no passwords, no personal details |
| `docs/config.json` | Price, payment link, contact form endpoint, business details |
| `tools/vault-init.mjs` | Creates the vault, or replaces the visualization while keeping subscribers |

- The content key is wrapped once for the admin and once per subscriber, each with a key derived from that person's password (PBKDF2-SHA256, 600,000 iterations).
- Subscribers are stored under a hash of their username, so usernames are not readable in the public file. Expiry dates are part of each slot.
- Deleting a subscriber, issuing a new password, removing expired subscribers or changing the admin password re-encrypts the visualization with a new key.
- The admin panel publishes changes as one commit through the GitHub API, using a fine-grained token that is stored only in the admin's browser, encrypted with the admin key.
- The owner's email address is set only in the payment provider and the form service. It does not appear anywhere in this repository or on the site.

## Setup

1. **GitHub Pages**: Settings → Pages → Build and deployment → Deploy from a branch → `main`, folder `/docs`.
2. **Admin panel**: open `<site>/admin/` and sign in as `Admin`. Change the admin password to a long random one under "סיסמת מנהל".
3. **Token**: create a fine-grained personal access token with access to this repository only and the permission *Contents: Read and write*. Paste it in the panel under "חיבור ל-GitHub".
4. **Payments**: open an account with a payment provider that issues receipts, and create a payment page for the yearly price. Paste its link under "הגדרות רכישה".
5. **Contact form**: create a form at a form service that forwards submissions to your email, such as Formspree or Web3Forms. Paste the endpoint, and the access key if the service needs one, under "הגדרות רכישה".
6. **Business details**: fill them under "הגדרות רכישה". Distance-selling law requires them.

## Daily use

1. A payment arrives. The provider sends the receipt to the customer and a notification to you.
2. In the admin panel, add a subscriber. Choose a username that does not identify the person; the panel generates the password.
3. Click "פרסום". The site updates within about a minute.
4. Send the generated message, with the address, username, password and expiry date, to the customer.
5. Once a month, click "מחיקת מנויים שפגו".

## Updating the visualization

Pull the latest changes first, so the current `docs/vault/users.json` is used. Then run this with the plain site files, which must never be committed here. It keeps every subscriber:

```sh
GB_ADMIN_PASS='…' node tools/vault-init.mjs update <plain-site-dir> docs
```

Then commit `docs/vault/`.

To get the plain site files back out of the vault, for example to edit them, run this. It writes them to a new folder, which must be outside the repository:

```sh
GB_ADMIN_PASS='…' node tools/vault-init.mjs extract docs <new-folder>
```

## Security notes

- Everything in this repository is public. Only the passwords protect the content, so the admin password must be strong.
- A subscriber who has opened the visualization has it in their browser and could copy it. Revoking access stops future logins, not copies already made.
- Expiry is checked at login, and becomes complete when expired subscribers are removed, which changes the key.
- Git keeps every version. Old encrypted files stay in the history, so a password that was valid at some point (a subscriber's, or an earlier admin password) can still decrypt the version that was published then. Changing a password protects later versions only. A private repository keeps the history out of reach; GitHub Pages from a private repository needs a paid GitHub plan.

## Credits

- Map data © OpenStreetMap contributors (ODbL)
- Overture Maps Foundation data
- Contains modified Copernicus Sentinel data 2026
- ESA WorldCover 2021 (CC BY 4.0)
- Copernicus DEM GLO-30
- Car model "Car Concept" by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, CC BY 4.0, based on a CC0 model by Unity Fan, from [KhronosGroup/glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept). Modified: re-scaled, simplified into levels of detail, and interior and textures removed.
- [three.js](https://github.com/mrdoob/three.js) (MIT)
