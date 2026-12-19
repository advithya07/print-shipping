# Design System — Print Shipping

## Color Tokens
- Ground (plaster off-white): `#f2f2f2`
- Object plinth: `#e8e7e4`
- Elevated card surface (hover / modals): `#ffffff`
- Primary ink: `#111111`
- Secondary ink: `#4e4e4e`
- Muted ink: `#666666`
- Echo depth stack: `#bfbfbf`, `#c9c9c9`, `#d1d1d1`, `#d9d9d9`
- Hairline border: `rgba(30, 30, 30, 0.12)`
- Footer surface: `#1e1e1e`
- Footer primary ink: `#f6f6f6`
- Footer secondary ink: `#b4b4b4`

## Typography
- Display: `Clash Display` (500, 600, 700), tight negative tracking (`-0.02em` to `-0.04em`), tight leading (`0.9` to `1.06`)
- Body & UI: `Satoshi` (400, 500, 700), crisp tabular numerals for INR prices, grams, hours, and counts
- Editorial accent: `Boska` italic (400, 500, 700) used strictly for single emphasis words in narrative headings

## Motion & Micro-interactions
- Editorial clip-path reveals: `700ms cubic-bezier(0.77, 0, 0.175, 1)`
- Image wash: `grayscale(22%)` resting → `grayscale(0%)` + `scale(1.05)` on hover
- Service icons: `64x64px` geometric container rotating `12deg` on card hover with ink inversion
- Drawers & modals: slide-in right (`360ms cubic-bezier(0.22, 1, 0.36, 1)`) and crisp fade backdrop
- Respects `prefers-reduced-motion: reduce`

## Layout Rhythm
- Sticky `80px` blurred header (`rgba(242,242,242,0.9)`, `backdrop-filter: blur(12px)`)
- Max container width `1380px` with responsive padding (`20px` / `32px` / `48px`)
- Full-viewport Typographic Echo Stack hero (`PRINTED` 5-layer stack)
- Vertical `1px` hairline narrative divider into 3-column principles grid
- Asymmetrical 12-column showcase grid (`8-col` wide rect, `4-col` tall `500px` pill with hover ring, `5-col` circular `aspect-square`, `7-col` wide rect)
- 3-column unboxed catalog grid (`4:4` studio plinths)
- 3-column bordered service cards (`14px` radius, hover to `#ffffff`)
- Deep `#1e1e1e` 4-column footer with newsletter signup
