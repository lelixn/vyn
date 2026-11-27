# VYN — Design system

## Identity

VYN is a minimalist editorial creative atlas. The identity uses a warm off-white canvas, near-black ink, precise rules and a restrained coral/teal/gold accent palette with oversized type. No glass surfaces, neon gradients or generic dashboard chrome.

**Tagline:** Discover. Collect. Create.

## Tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `canvas` | `#F7F5F1` | `#0E0E0C` | page background |
| `surface` | `#FFFFFF` | `#171714` | cards, panels |
| `ink` | `#171714` | `#F5F2EC` | primary text |
| `muted` | `#77746E` | `#A5A199` | secondary text |
| `line` | `#DFDCD4` | `#2D2C28` | borders/rules |
| `signal` | `#E4573D` | `#FF6B4A` | actionable accent |
| `sea` | `#1F6F63` | `#6FC7B4` | success/secondary accent |
| `gold` | `#B8893B` | `#E3B765` | featured |

Type: **Fraunces** (display, optical sizing) + **Inter** (UI). Monospace labels use system mono for metadata.

Radius: 2px (editorial), 6px (controls), 999px (pills). Elevation is a 1px rule plus soft 24px shadow; never heavy drop shadows.

Motion: 160ms micro-interactions, 380ms page transitions, `cubic-bezier(0.2, 0.8, 0.2, 1)`. Respect `prefers-reduced-motion`.

## Components

`Button` (primary | secondary | ghost | signal, sm/md/lg), `IconButton`, `Input`, `Textarea`, `Select`, `Badge`, `Tag`, `Avatar`, `Card`, `Skeleton`, `EmptyState`, `ErrorState`, `Toast`, `Modal`, `Tabs`, `SegmentedControl`, `Rule`, `SectionHeading`, `Stat`, `Switch`, `Tooltip`.

Every primitive accepts `className`, is keyboard accessible, has visible focus rings, and exposes `aria-*` props. Forms show inline errors and never disable submit without an explanation.

## Layout grammar

- Max content width 1440px with 24–48px gutters.
- Landing uses newspaper-like modules with asymmetric column spans and 96px vertical rhythm.
- Explore uses CSS columns masonry (`break-inside: avoid`) with 2/3/4/5 columns by breakpoint and 16px gaps.
- Hover reveals a soft overlay with save/like actions; focus reveals the same actions for keyboard users.
- Studios use a three-zone shell: top bar, left tool rail, center canvas, right inspector.

## States

Every data surface implements: loading (shimmer), empty (illustrative rule + actionable CTA), error (message + retry), and populated. Optimistic writes roll back visibly on failure with a toast.

## Theming

`data-theme` on `<html>`; tokens are CSS variables in `globals.css`. Theme preference persists in `localStorage` and is set before hydration by an inline script to prevent flash.
