# MediConnect — Design Analysis

Reference: Hostinger "St. Catherine's Regional Hospital" template
<https://www.hostinger.com/templates/website/hospital/st-catherine-s-regional-hospital-regional-hospital>

Captured locally at:

- `docs/reference/desktop.png` — 1440 px viewport, full page (8157 px tall)
- `docs/reference/mobile.png` — 390 px viewport, full page (9510 px tall)

The brief is to reproduce the **structure, typographic voice and visual system**, not the
content. MediConnect is a cross-hospital records platform, so the marketing surface borrows
the template's editorial calm while the product surface (auth, records, dashboards) extends
the same system into dense, functional screens.

---

## 1. What the reference actually does

### 1.1 Composition

- Full-bleed **deep navy hero** (`#003969`) with a hospital photograph, a thin white
  wordmark, a utility strip ("Emergency care. Every day. Every hour." / "Emergency? Get
  help now") and a transparent header that sits on the image.
- Headline is **enormous** (128 px at 1440), weight 800, line-height ~1.03, letter-spacing
  −8.3 px, two lines, sentence case with a hard stop. A pale grey second line
  ("At every stage.") creates hierarchy without a second colour.
- A short supporting line at 18 px, then a **stat band** at the bottom of the hero:
  `400` beds / `24/7` emergency / `5` stars — numbers at 40 px, labels at 10 px uppercase.
- Below the hero, a **quick-links strip** on white with four items separated by thin rules
  and small line icons.
- Alternating section bands: white → blue → white → pale blue → white → blue → navy.
  Each band has generous vertical padding (104 px) and 72 px side gutters.
- **Numbered eyebrows** (`01 / CARE & SERVICES`, `02 / …`) at 10 px, uppercase, wide
  tracking, primary blue on white or white at 75 % on blue.
- Section headers are **two-column**: big headline left (61 px), short paragraph right
  (14 px), with an optional text link. This is the template's strongest signature.
- Services are a **row list**, not a card grid: 34 px title, one-line description, thin
  divider, circular outline arrow button at the right. Hover fills the arrow.
- The blue "expertise" band uses **white type on saturated blue**, a 3-up photo mosaic,
  and a 4-column stat row with oversized numerals.
- Doctor cards are **portrait blocks** on pale blue (`#E6F0FA`), no rounded corners, with
  name + specialty below and a tiny "View profile" link. No shadows.
- "A little clarity" is a pale-blue band with a **two-column FAQ list** of underlined rows
  and a full-width blue button.
- The booking band is blue with a **white form card** at right: labels above inputs,
  inputs are 1 px bordered rectangles with 3 px radius, submit is a solid blue button.
- Footer is deep navy, 4 columns of 11 px links, then an enormous cropped wordmark in
  translucent white at the very bottom.

### 1.2 Type

- **Manrope** throughout, 400/600/700/800.
- Body 15–18 px, line-height 1.5–1.7, grey `#58595B` on white.
- Headings: 800, tight tracking (−0.05em to −0.065em), line-height 1.02–1.12.
- Labels/eyebrows/buttons: 10–12 px, 600–700, uppercase or near-uppercase, tracking
  +0.08em to +0.16em.
- Numerals are used as graphic elements (400 / 24/7 / 5 / You.).

### 1.3 Colour

| Role | Value |
| --- | --- |
| Deep navy (footer, hero base) | `#003969` |
| Hospital blue (primary) | `#005EB8` |
| Pale blue (surfaces, portraits) | `#E6F0FA` |
| Body grey | `#58595B` |
| White | `#FFFFFF` |
| Translucent white | `rgba(255,255,255,.75)` / `.9` |

No gradients, no glass, no neon, no purple. Photography supplies warmth; the palette is
strictly institutional blue.

### 1.4 Geometry

- Radius: **3 px** on buttons, inputs and cards; **50 %** only on circular icon buttons.
  Images and photo blocks are square-cornered.
- Borders: 1 px, low-contrast blue-grey. Shadows are effectively absent; hierarchy comes
  from band colour and rules.
- Buttons: 16 px × 22 px padding, 11 px / 700 label, 3 px radius. Primary = blue fill,
  secondary = white fill on blue, ghost = 1 px white/blue border.
- Spacing rhythm: 8 px base; 24/32/48/72/104 px steps.

### 1.5 Motion

The template is restrained: short fades and small translates, no bounce, no parallax
theatre. MediConnect standardises this as **160–200 ms ease-out** for hovers, menus,
dialogs and route transitions, and respects `prefers-reduced-motion`.

---

## 2. How MediConnect translates it

### 2.1 Public site

| Reference block | MediConnect block |
| --- | --- |
| Navy photo hero + huge headline | Navy hero over a Tamil Nadu hospital photograph: "One record. Every hospital." + live network stats |
| Quick links strip | Records / Consent / Appointments / Emergency — four utility links |
| 01 Care & services row list | 01 The network — three hospitals as editorial rows with city, beds, departments |
| 02 Blue expertise band + stats | 02 One patient, one identity — unified ID, consent, audit; 40k records / 3 hospitals / 24/7 |
| 03 Find a doctor | 03 Find a doctor — searchable directory cards on pale blue |
| 04 Pale FAQ band | 04 Consent, explained — two-column accordion rows |
| 05 Careers split | 05 For clinicians — split photo + role list |
| 06 Blue booking band + white form | 06 Book a visit — guest appointment request form |
| Navy footer + giant wordmark | Same, with MediConnect wordmark and hospital network columns |

The public site is **one long editorial page** plus `/doctors`, `/book`, auth pages and
legal/contact. It reuses the template's band rhythm rather than a generic SaaS landing
page (no centred hero, no three feature cards, no gradient text).

### 2.2 Product surface

The product must stay recognisably the same brand while supporting tables, forms and
dashboards:

- **App shell:** 248 px white sidebar, 1 px right rule, navy wordmark, 11 px uppercase
  section labels, blue active row with a 3 px left marker. Top bar 64 px with breadcrumb,
  search, notifications, avatar. Content max-width 1320 px on a white canvas; pale blue
  used only for inset panels and empty states.
- **Page headers:** eyebrow + 40–48 px headline + one-line description + actions, aligned
  to the same two-column logic as the marketing sections.
- **Data tables:** no card chrome; 1 px row rules, 11 px uppercase column headers, 14 px
  cells, hover row tint `#F4F8FC`. Status is a 3 px-radius outline chip with a 6 px dot.
- **Stat blocks:** oversized numerals (36–44 px) with 10 px uppercase labels, separated by
  vertical rules — the hero stat band reused in dashboards.
- **Forms:** label above, 1 px border, 3 px radius, 44 px height, blue focus ring; errors
  in `#B02727` with an icon, never colour alone.
- **Empty/loading/error:** skeleton rows with the same column rhythm; empty states use a
  pale-blue panel with a line icon, one sentence and one action; errors state what failed
  and offer retry.
- **Emergency/break-glass:** the only place a warmer accent appears (`#B02727`), always
  paired with the word "Emergency" and an audit note. No red is used decoratively.

### 2.3 Mobile app

Expo app mirrors the product surface: white canvas, navy header block per screen, 11 px
eyebrows, 28–32 px titles, row lists with thin rules, 3 px chips. Bottom tabs: Home,
Records, Appointments, Access. Touch targets ≥ 44 px. The public marketing hero is not
reproduced on mobile; the app opens on a navy identity block with the patient's unified ID
and QR shortcut.

---

## 3. Rules we will not break

1. Manrope only (self-hosted via `@fontsource/manrope`), no second display face.
2. Palette limited to navy / blue / pale blue / white / grey + semantic red, amber, green.
3. No gradients, glassmorphism, blobs, emoji, 3D icons or purple.
4. 3 px radius for rectangles; circles only for icon buttons and avatars.
5. Icons from `lucide-react` / `lucide-react-native` only, 1.5 px stroke.
6. Headlines are sentence case with tight tracking; labels are uppercase with wide tracking.
7. Every screen has loading, empty and error states; every input has a label; focus is
   always visible; contrast meets WCAG AA.
8. Motion 150–200 ms ease-out; no animation that blocks reading.

---

## 4. Accessibility & responsiveness commitments

- Minimum contrast 4.5:1 for body, 3:1 for large text and UI boundaries. Blue `#005EB8`
  on white is 5.9:1; white on blue is 5.9:1; navy `#003969` on white is 12.2:1.
- Skip link on the public site and app shell; landmark regions; one `h1` per page.
- All icon-only buttons carry `aria-label`; decorative icons `aria-hidden`.
- Tables use `<caption class="sr-only">`, `scope="col"`, and a responsive stacked mode
  below 720 px where rows become labelled definition lists.
- Forms: `label for`, `aria-describedby` for hints and errors, `aria-invalid`, error
  summary with `role="alert"`, no placeholder-only labels.
- Dialogs trap focus, close on Escape, restore focus; menus are keyboard operable.
- Breakpoints: 360, 480, 768, 1024, 1280, 1440. No horizontal scroll at 360 px.
- `prefers-reduced-motion` disables transforms and shortens transitions to 0.01 ms.

---

## 5. Content voice

- Calm, specific, clinical. Short sentences. No exclamation marks.
- Indian context: Tamil Nadu hospitals, Chennai/Madurai/Coimbatore, IST times, ₹ fees,
  Tamil Nadu phone formats (+91 44 …), Aadhaar-free identifiers (`MC-XXXXXXXX`).
- Never claim HIPAA or ABDM certification. Use: "designed with privacy-by-design
  principles", "consent-first record sharing", "every access is audited".
