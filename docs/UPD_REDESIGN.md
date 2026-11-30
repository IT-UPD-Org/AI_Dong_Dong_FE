# UPD AI interface migration

## Baseline and scope

Pulled `main_deploy_version` to `ee63274` before editing. The redesign adapts
`UPD-AI_1/landing.html` and `chat.html` to the existing React application; the
HTML demo scripts are not copied into the runtime.

- Landing: emerald hero stage, Roslindale UPD AI title, original Dong Dong
  mascot/podium, product video, assistant/knowledge/administration sections.
- Public header/footer: original university logo variants, smaller mark/wordmark
  on narrow screens, existing account/language/theme navigation retained.
- Chat: branded welcome, display-name greeting, reference-style composer,
  typography and jade/cream surfaces. Existing streaming, stop/regenerate,
  attachments, mentions, voice, effort controls, safe Markdown, document source
  cards and preview interactions remain in their original components.
- Mobile: retain the newer top bar/off-canvas drawer from the pulled responsive
  work, rather than reverting to the static demo's bottom navigation.
- App startup: removed the full-screen animated PageLoader and its preview query
  entry from App. Pages render immediately; real auth/chat/upload loading states
  remain. Existing unused loader source files are retained, not executed.
- Shared semantic tokens apply the supplied light/dark palette across existing
  routes. Public header height is 64/80px plus border/safe area; public map and
  auth page viewport calculations consume the same token.

## Original resources

All 14 supplied files under `UPD-AI_1/assets/{brand,fonts,mascot}` were copied
unchanged into `public/assets/`, preserving directory structure. `.DS_Store` is
not a web resource and is excluded. SHA-256 comparison matched every copied
file with its source.

Fonts are served locally: LC Possible Sans (regular/medium/bold) for body text,
Roslindale Cyrillic Display Condensed (regular/medium/bold) for display headings.
The previous remote Google font import and unused Geist runtime import were
removed. Native monospace remains for code. `index.html` preloads the regular
body/display fonts and uses the supplied favicon.

Use root-relative URLs (`/assets/...`) so resources work on `/c/:id` and nested
routes. `BrandLogo` chooses the green/white text variants using the existing
`.dark` theme, without adding a second theme store. Existing video
`/assets/video/present_video.mp4` remains: it is referenced by the sample HTML
but was not supplied in its asset folder.

## Behavior and permissions preserved

No API changes, fake replies, seeded chat history, fake file uploads or auth
bypasses are shipped. Existing `itupd-theme` / `app_language` preferences remain
in use. The initial HTML theme now matches the existing light-default provider,
while saved dark/system preferences still work.

Students still cannot browse the knowledge catalogue; teachers/admins can.
`LinkKnowledge`/`LinkFile` resolve individual documents on demand. Admin routes,
campus map, Career Tree and account/quota workflows remain available.

## Verification and limitations

- Production build and full Vitest suite passed: **196 tests in 18 files**.
- Added brand, landing and chat presentation regressions; existing chat/file,
  linked-document, wayfinding, admin, theme and mobile-menu checks still pass.
- Local browser inspection used temporary mocked APIs, not production data.
  Landing, empty chat and a populated chat had no root horizontal overflow at
  360, 390, 414, 768, 1280 and 1440px. Chat composer stayed inside its viewport.
  Local logo/mascot/font resources loaded and computed fonts/palette matched
  LC Possible / Roslindale and the light/dark jade tokens. Mocked conversation
  document source cards still exposed preview/download actions.
- Authenticated map inspection at 360, 768 and 1280px found no root overflow and
  the workspace bottom aligned with the viewport. No real API writes were made.
- After the desktop reconnected, a landing screenshot confirmed the original
  mascot renders and the normal login button is jade green (hover is inverted
  to the foreground color). The mascot decoded at 985 × 1400; HTTP checks returned
  200 for both original WebP and PNG assets. An earlier missing-image report was
  traced to a 502 response while the local dev server was stopped, not a missing
  source file. Pixel-perfect comparison, real mobile keyboard/safe-area behavior
  and full production integrations remain unverified. A backgrounded browser
  paused the animation-driven landing loader during earlier inspection.
- Existing Vite large-bundle advisory remains.
