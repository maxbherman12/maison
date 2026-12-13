# iOS top safe area: pin the app frame to the viewport

**Status:** Draft for review

## Problem

On iPhones running iOS 26, the top of the project wall, the white `Maison`
header (Projects, Earnings, Settings), and the client page (`/c/[token]`) slide
under the Dynamic Island / status bar, where iOS draws its blurred bar over
them. It happens both in Safari and when Maison is opened from the home screen.

Flows (`FlowPanel`) are fine. Every screen already pads its top with
`env(safe-area-inset-top)`, and the viewport is `viewport-fit: cover`, so the
padding is not missing. The difference is positioning: `FlowPanel` is
`position: fixed; inset: 0`, while every broken screen is an in-flow child of
`<body>`, sized by `html, body { height: 100% }` with `overflow: hidden`.

That matches the iOS 26 regressions WebKit tracks (bugs 300523, 301108, 306465):
the in-flow document is shifted up behind the status bar, so padding computed from
the inset lands in the wrong place, while fixed boxes stay anchored to the
visible viewport.

## Approach

Make `<body>` the fixed frame every route already treats it as:
`fixed inset-0 flex flex-col overflow-hidden` in `app/layout.tsx`, replacing
`h-full`. Nothing scrolls the document today (`AppShell`'s `<main>`, the client
page's `<main>`, and the sign-in page own their scroll), so pinning the body
changes no layout on desktop or Android. It anchors every screen to the
visible viewport the way `FlowPanel` already is, and the existing
`env(safe-area-inset-top)` padding takes effect again.

The `height: 100%` on `html, body` in `globals.css` stays for `html`. On
`body` it becomes redundant but harmless; leave it, so nothing else that
depends on it changes.

## Alternatives considered

- **Drop `viewport-fit: cover`.** Safari would keep content out of the status
  bar itself, but the project's paint would no longer reach the top edge behind
  the clock, and it would lose the bottom inset handling the nav and footers
  depend on. The WebKit reports also say it does not fix the shift. Rejected.
- **Measure the offset in JavaScript** (`visualViewport.offsetTop`) and set a
  CSS variable. This adds a client effect to every page, flashes on first
  paint, and works around the symptom instead of the layout. Rejected.
- **Add `apple-mobile-web-app-status-bar-style`.** That only affects
  home-screen launches, and the bug also shows in Safari. Not enough on its own.

## Files

- `app/layout.tsx`: body classes.

## Verification

- `npx tsc --noEmit`, `pnpm build`.
- Desktop browser: projects, earnings, settings, the client page, and a flow
  still lay out and scroll as before.
- iPhone (iOS 26), Safari and home screen: the wall, the header, and the client
  page start below the Dynamic Island. This needs the user's device, through a
  Vercel preview of the branch.

## Risks

- Body scroll on any future route would need a scrolling child, which
  `AGENTS.md` already requires ("the shell owns the viewport").
