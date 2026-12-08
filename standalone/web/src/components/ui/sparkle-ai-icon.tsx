import * as React from "react"

import { cn } from "@/lib/utils"
import { AiSpinner } from "./ai-spinner"

/**
 * SparkleAiIcon — the custom "C3 AI Assistant" sparkle mark (Figma node
 * 45182-16525, "AI Chat / Sparkle"). This is NOT a lucide icon; it is an inline
 * SVG component (same pattern as `C3Logo` in top-nav-bar.tsx).
 *
 * Renders at 16×16. Three stars filled with the "Agentic Gradient" linear
 * gradient (#C799FF @0 → #2266F0 @52.5% → #B84491 @100%). Each star gets its own
 * linearGradient with distinct coordinates per the Figma node.
 *
 * <linearGradient> and CSS-class ids are derived from React.useId() so multiple
 * instances on the same page don't collide.
 *
 * Figma node 45182-16525 defines FIVE states, all implemented here:
 *   - "idle"    — 3 static gradient stars filling the 16×16 box (big center,
 *                 up top-right, down bottom-right).
 *   - "working" — "Working in BG": the SAME Idle sparkle (identical size and
 *                 position — verified against Figma State=Idle vs Working) with
 *                 the `AiSpinner` ring (the Figma Spinner/AI SUBCOMPONENT,
 *                 node 45182-16803 nested inside Working 45182-16795) composed
 *                 AROUND it: a 26×26 ring centered on the 16px icon, extending
 *                 5px beyond every edge (the Figma clearance). The ring is the
 *                 shared `<AiSpinner>` component, scaled to 26px; its track is
 *                 --basic-border-border #e5e5e5 (the AiSpinner default, which the
 *                 standalone Spinner/AI node also uses). The sparkle stays the
 *                 same size as Idle; the ring haloes around it. Arc rotates 360°
 *                 in an infinite ~0.8s loop.
   *   - "working-in-chat" — the chat "AI working" loop: the three stars SHUFFLE in
 *                 a circle — they orbit the icon center CLOCKWISE as a
 *                 constellation along a circular ARC (not a straight chord),
 *                 while the sizes hand off per slot (the star arriving at the
 *                 big/left slot grows; the big star shrinks as it orbits away).
 *                 The loop is CONSTANT clockwise rotation — each star advances a
 *                 full 360° per iteration and the keyframe closes at start+360°,
 *                 so there is no backward unwind at the seam.
 *                 This reproduces the Figma prototype's Smart-Animate between
 *                 State=Start (45182-16530) and State=End (45182-16555), studied
 *                 frame-by-frame from a screen recording of the running
 *                 prototype. Distinct from "working" (that is the top-nav spinner
 *                 ring); use "working-in-chat" for the in-chat working indicator.
 *   - "start"   — a chat-context ENTER animation: the Idle stars scale-in
 *                 (0.6→1) and fade-in (0→1) over ~350ms ease-out, once.
 *   - "end"     — a chat-context EXIT animation: the Idle stars scale-out
 *                 (1→0.6) and fade-out (1→0) over ~300ms ease-in, once.
 *
 * USAGE: When the icon is used in a BUTTON in the top nav bar, only **Idle** and
 * **Working in BG** (spinner) should be displayed. **working-in-chat** is the
 * in-chat generating indicator (the star shuffle). **Start** and **End** are
 * enter/exit animations meant for a **chat** context (the icon
 * appearing/disappearing in chat).
 *
 * DEVIATION (working-in-chat motion): built from a frame-by-frame reading of a
 * screen recording of the Figma prototype (the Smart-Animate transition itself
 * is not machine-readable: get_motion_context returns no timeline). The star
 * artwork is the REAL idle big-star path (recentered + scaled per slot, so the
 * shuffling stars are pixel-identical to the idle sparkle); the stars travel on
 * a CIRCULAR arc about the icon center (polar rotate+radius placement) rotating
 * CLOCKWISE as a constellation, so the small satellites curve around the right
 * side — matching the recording — and the loop is a constant clockwise rotation
 * (no backward unwind at the seam). The ~0.75s-per-leg timing matches the
 * recording's character, but exact Smart-Animate duration/easing are a best fit.
 *
 * DEVIATION (Start/End motion): In Figma, Start/End are mask-sweep enter/exit
 * animations whose exact keyframe timeline was not captured — the exported
 * mask shapes (a polygon + a circle) are opacity:0 helpers and the visible
 * artwork is the same gradient stars as Idle. Rather than invent new star
 * geometry, Start/End reuse the Idle stars and approximate the reveal/hide as a
 * scale+fade transition. This is an approximation flagged as a deviation.
 *
 * All motion (spinner spin + working-in-chat shuffle + Start/End transitions) is
 * disabled under `prefers-reduced-motion: reduce`, falling back to a static rest
 * state.
 */
function SparkleAiIcon({
  state = "idle",
  className,
  ...props
}: React.ComponentProps<"svg"> & {
  /** Which of the five Figma states to render. */
  state?: "idle" | "working" | "working-in-chat" | "start" | "end"
}) {
  const rawId = React.useId()
  // useId() can contain characters (":") that are invalid in CSS selectors and
  // SVG/DOM ids in some contexts; normalize to a safe token.
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "")
  const gid = `sparkle-${uid}`

  // Shared gradient stop set (the "Agentic Gradient"). A plain element (not a
  // nested component) so it doesn't trip react-hooks/static-components; reused
  // by reference across the gradients below.
  const stops = (
    <>
      <stop stopColor="#C799FF" />
      <stop offset="0.525" stopColor="#2266F0" />
      <stop offset="1" stopColor="#B84491" />
    </>
  )

  // Per-instance scoped keyframes. Guarded by prefers-reduced-motion so reduced
  // users get the static end state (spinner stops; start/end land at rest).
  //
  // working-in-chat SHUFFLE: three stars orbit the icon center CLOCKWISE on a
  // common circle, each advancing one slot per leg while sizes hand off (the slot
  // a star arrives at owns its size — the "big"/left slot grows it, the two small
  // right slots shrink it). We reuse the REAL idle big-star path (measured center
  // (7.111, 8), span 12.444px); each group recenters it to the origin, then a
  // polar transform (rotate about the icon center + place on the orbit radius)
  // puts it at a slot. The three idle slot centers, as polar offsets from the
  // icon center (8, 8):
  //   big slot      (7.111, 8)  → offset (-0.889,  0)  → r=0.889  θ=180°  size 1
  //   up/top-right  (12.889, 4) → offset ( 4.889, -4)  → r≈6.317  θ=-39.3° size 0.357
  //   down/bot-rt   (12.889, 12)→ offset ( 4.889,  4)  → r≈6.317  θ=+39.3° size 0.357
  // Stars travel on an ARC (interpolating `rotate(θ)` sweeps the angle around the
  // center) — not a straight chord — so the trio rotates as a constellation and
  // the small satellites curve around the right side (matches the recording),
  // rather than sliding up/down a vertical line.
  //
  // DIRECTION + SEAMLESS LOOP: the recording rotates CLOCKWISE and loops
  // *constantly* clockwise with no pause and no backward unwind. In CSS (+y down)
  // INCREASING `rotate()` degrees = clockwise. So each star's angle advances
  // MONOTONICALLY over the whole loop and the keyframe CLOSES by returning to the
  // start angle PLUS 360° (geometrically identical, so seamless) — never back to
  // the start angle itself, which is what produced the "rotate CCW at the end"
  // seam. Each leg carries a star to the NEXT slot clockwise; after three legs it
  // has gone a full +360° and the next iteration continues the same direction.
  // Clockwise slot order from big: big(180°) → down(180+140.7=320.7°? ...). The
  // clockwise neighbor of big(180°) is up/top-right at −39.3°≡320.7° going the
  // short way is CCW; clockwise (increasing angle) from 180° reaches down(39.3°)
  // at 180+219.3. To keep legs short AND clockwise we traverse the slots in their
  // natural clockwise order on the circle: down(39.3°) → up(−39.3°≡ −39.3)… the
  // monotic-increasing encoding that visits big then the two smalls clockwise is:
  //   big(180) → up(320.7) → down(399.3=39.3+360) → big(540=180+360).
  // Angles only ever INCREASE (180→320.7→399.3→540), i.e. always clockwise, and
  // 540 ≡ 180 so the loop is seamless. Each star is the same track phase-shifted
  // by one slot so the trio always fills all three positions.
  // Timing: three identical legs over the loop. Each leg = one third of the loop
  // (33.333%): a MOVE to the next slot, then an equal DWELL. Making every leg's
  // move and dwell identical — INCLUDING the third leg, which ends at a dwell
  // (92%→100%) rather than moving right up to 100% — keeps the pause between
  // cycles the SAME at the loop seam as between the in-loop legs. (Previously leg
  // 3 had no trailing dwell, so the seam pause was 0% while the other two were
  // 8%, making the loop boundary detectable as a shorter pause.)
  const kf = (a: string, b: string, c: string, d: string) => `
    0%     { transform: ${a}; }
    25.33% { transform: ${b}; }
    33.33% { transform: ${b}; }
    58.66% { transform: ${c}; }
    66.66% { transform: ${c}; }
    92%    { transform: ${d}; }
    100%   { transform: ${d}; }`
  // Star path center → recenter to origin so scale is about the star's middle.
  const starCx = 7.111
  const starCy = 8
  // Icon center (the orbit pivot).
  const cx = 8
  const cy = 8
  // A slot as a polar placement about the icon center: rotate by `deg` (CSS deg,
  // clockwise since +y is down), move out by radius `r`, apply size `s`, then
  // recenter the star path. `deg` is written as an explicit, monotonically-
  // increasing angle (not reduced mod 360) so every leg sweeps CLOCKWISE and the
  // loop closes by +360° with no backward unwind.
  //
  // UPRIGHT STARS: the orbit `rotate(deg)` would otherwise also spin the star's
  // own artwork by `deg`, landing the small stars tilted ±39.3° (and the big star
  // + its gradient flipped 180°). The recording shows every star stays upright
  // while it orbits, so we COUNTER-rotate by `-deg` after moving out along the
  // radius: position follows the circle, orientation stays 0°. Every keyframe
  // uses the same function list, so CSS interpolates both rotates pairwise and
  // their sum is always 0°.
  const polar = (deg: number, r: number, s: number) =>
    `translate(${cx}px, ${cy}px) rotate(${deg}deg) translate(${r}px, 0px) rotate(${-deg}deg) scale(${s}) translate(${-starCx}px, ${-starCy}px)`
  // Orbit radius for the two small slots (both ≈6.317 from center); the big slot
  // sits essentially at the center (r≈0.889), rendered big.
  const rSmall = 6.317
  const rBig = 0.889
  // Monotonic clockwise angle stops (deg). The track visits big(180) → up(320.7)
  // → down(399.3) → big(540≡180). Each star rides this SAME track, started one
  // slot further along, so the three always occupy {big, up, down}.
  // Star 0: big(180) → up(320.7) → down(399.3) → big(540)
  const S0a = polar(180, rBig, 1)
  const S0b = polar(320.7, rSmall, 0.357)
  const S0c = polar(399.3, rSmall, 0.357)
  const S0d = polar(540, rBig, 1)
  // Star 1: up(320.7) → down(399.3) → big(540) → up(680.7)
  const S1a = polar(320.7, rSmall, 0.357)
  const S1b = polar(399.3, rSmall, 0.357)
  const S1c = polar(540, rBig, 1)
  const S1d = polar(680.7, rSmall, 0.357)
  // Star 2: down(39.3) → big(180) → up(320.7) → down(399.3)
  const S2a = polar(39.3, rSmall, 0.357)
  const S2b = polar(180, rBig, 1)
  const S2c = polar(320.7, rSmall, 0.357)
  const S2d = polar(399.3, rSmall, 0.357)
  // Kept for the reduced-motion rest state (static idle-equivalent slots).
  const P0 = S0a
  const P1 = S2a
  const P2 = S0b
  const styles = `
    @keyframes ${gid}-shuffle0 {${kf(S0a, S0b, S0c, S0d)}}
    @keyframes ${gid}-shuffle1 {${kf(S1a, S1b, S1c, S1d)}}
    @keyframes ${gid}-shuffle2 {${kf(S2a, S2b, S2c, S2d)}}
    @keyframes ${gid}-enter {
      from { opacity: 0; transform: scale(0.6); }
      to   { opacity: 1; transform: scale(1); }
    }
    @keyframes ${gid}-exit {
      from { opacity: 1; transform: scale(1); }
      to   { opacity: 0; transform: scale(0.6); }
    }
    .${gid}-shuffle0, .${gid}-shuffle1, .${gid}-shuffle2 {
      transform-box: view-box;
      transform-origin: 0 0;
      animation-duration: 4.5s;
      animation-iteration-count: infinite;
      animation-timing-function: cubic-bezier(0.83, 0, 0.17, 1);
    }
    .${gid}-shuffle0 { animation-name: ${gid}-shuffle0; }
    .${gid}-shuffle1 { animation-name: ${gid}-shuffle1; }
    .${gid}-shuffle2 { animation-name: ${gid}-shuffle2; }
    .${gid}-enter {
      transform-box: view-box;
      transform-origin: 8px 8px;
      animation: ${gid}-enter 0.35s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    .${gid}-exit {
      transform-box: view-box;
      transform-origin: 8px 8px;
      animation: ${gid}-exit 0.3s cubic-bezier(0.4, 0, 1, 1) both;
    }
    @media (prefers-reduced-motion: reduce) {
      .${gid}-shuffle0 { animation: none; transform: ${P0}; }
      .${gid}-shuffle1 { animation: none; transform: ${P1}; }
      .${gid}-shuffle2 { animation: none; transform: ${P2}; }
      .${gid}-enter { animation: none; opacity: 1; transform: scale(1); }
      .${gid}-exit { animation: none; opacity: 0; transform: scale(0.6); }
    }
  `

  // --- Idle star artwork (reused by idle/start/end) --------------------------
  const idleStars = (
    <>
      {/* big star */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.65145 9.89904L4.85463 9.98224C4.97883 10.0331 5.0775 10.1316 5.12861 10.2557L5.21242 10.4591L6.64786 13.9129C6.8193 14.3254 7.40363 14.3254 7.57507 13.9129L9.01048 10.4594L9.09507 10.255C9.14593 10.1321 9.24349 10.0344 9.36631 9.98336L13.0241 8.46254C13.4365 8.29105 13.4364 7.70679 13.024 7.53536L9.36556 6.01487C9.24342 5.96411 9.14625 5.8672 9.09516 5.74521L9.00906 5.53962L7.57535 2.08733C7.404 1.67472 6.81953 1.67465 6.64808 2.08722L5.12748 5.74571C5.0765 5.86806 4.97919 5.96529 4.85679 6.01618L1.19829 7.53669C0.785792 7.70813 0.78579 8.29247 1.19829 8.4639L4.65145 9.89904Z"
        fill={`url(#${gid}-g0)`}
      />
      {/* up star */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11.9969 4.68749L12.0646 4.71635C12.1134 4.73718 12.1522 4.77622 12.1727 4.82518L12.2006 4.89183L12.7013 6.09651C12.771 6.26412 13.0084 6.26413 13.0781 6.09652L13.5788 4.89191L13.606 4.82552C13.6266 4.77526 13.6663 4.73529 13.7165 4.71445L14.9852 4.18851C15.153 4.11897 15.1531 3.88138 14.9854 3.81168L13.716 3.28411C13.666 3.26334 13.6263 3.22355 13.6057 3.1735L13.5783 3.10696L13.0778 1.90345C13.0081 1.73587 12.7707 1.73589 12.701 1.90349L12.2006 3.1076L12.1736 3.17249C12.1527 3.22264 12.1126 3.26237 12.0623 3.28288L11.9968 3.30958L10.7924 3.81015C10.6248 3.87981 10.6248 4.11724 10.7924 4.1869L11.9969 4.68749Z"
        fill={`url(#${gid}-g1)`}
      />
      {/* down star */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11.9969 12.6875L12.0646 12.7164C12.1134 12.7372 12.1522 12.7762 12.1727 12.8252L12.2006 12.8918L12.7013 14.0965C12.771 14.2641 13.0084 14.2641 13.0781 14.0965L13.5788 12.8919L13.606 12.8255C13.6266 12.7753 13.6663 12.7353 13.7165 12.7144L14.9852 12.1885C15.153 12.119 15.1531 11.8814 14.9854 11.8117L13.716 11.2841C13.666 11.2633 13.6263 11.2235 13.6057 11.1735L13.5783 11.107L13.0778 9.90345C13.0081 9.73587 12.7707 9.73589 12.701 9.90349L12.2006 11.1076L12.1732 11.1727C12.1524 11.2221 12.113 11.2613 12.0635 11.2819L10.7924 11.8101C10.6248 11.8798 10.6248 12.1172 10.7924 12.1869L11.9969 12.6875Z"
        fill={`url(#${gid}-g2)`}
      />
    </>
  )

  const idleDefs = (
    <>
      <linearGradient
        id={`${gid}-g0`}
        x1="2.84579"
        y1="5.0718"
        x2="5.62493"
        y2="14.3494"
        gradientUnits="userSpaceOnUse"
      >
        {stops}
      </linearGradient>
      <linearGradient
        id={`${gid}-g1`}
        x1="11.3404"
        y1="2.93741"
        x2="12.3484"
        y2="6.30314"
        gradientUnits="userSpaceOnUse"
      >
        {stops}
      </linearGradient>
      <linearGradient
        id={`${gid}-g2`}
        x1="11.3404"
        y1="10.9374"
        x2="12.3484"
        y2="14.3031"
        gradientUnits="userSpaceOnUse"
      >
        {stops}
      </linearGradient>
    </>
  )

  // --- Working in BG: the SAME Idle sparkle + the AiSpinner ring around it ----
  // Per Figma (State=Idle 45182-16526 vs State=Working in BG 45182-16795) the
  // three stars are IDENTICAL in both states. Working only ADDS a Spinner/AI
  // instance (node 45182-16803): a 26×26 ring centered on the 16×16 icon,
  // extending 5px beyond every edge. We now compose the shared <AiSpinner>
  // SUBCOMPONENT for that ring (see the return's `working` branch) instead of
  // inlining the ring paths — so the sparkle `<svg>` for `working` renders ONLY
  // the idle stars, and the ring is a sibling positioned over it.
  const workingStars = idleStars
  const workingDefs = idleDefs

  // --- working-in-chat: three REAL big-star paths that orbit + size-swap ------
  // Reuse the exact idle big-star path (not a parametric approximation) so the
  // shuffling stars are pixel-identical to the idle sparkle. Each group recenters
  // the path to the origin and the shuffle keyframe places/scales it at a slot.
  // The gradient (g0) is in userSpaceOnUse tied to the big star's geometry; it
  // rides along under the group transform, so each star keeps the agentic
  // gradient locked to it as it moves and scales.
  const bigStarD =
    "M4.65145 9.89904L4.85463 9.98224C4.97883 10.0331 5.0775 10.1316 5.12861 10.2557L5.21242 10.4591L6.64786 13.9129C6.8193 14.3254 7.40363 14.3254 7.57507 13.9129L9.01048 10.4594L9.09507 10.255C9.14593 10.1321 9.24349 10.0344 9.36631 9.98336L13.0241 8.46254C13.4365 8.29105 13.4364 7.70679 13.024 7.53536L9.36556 6.01487C9.24342 5.96411 9.14625 5.8672 9.09516 5.74521L9.00906 5.53962L7.57535 2.08733C7.404 1.67472 6.81953 1.67465 6.64808 2.08722L5.12748 5.74571C5.0765 5.86806 4.97919 5.96529 4.85679 6.01618L1.19829 7.53669C0.785792 7.70813 0.78579 8.29247 1.19829 8.4639L4.65145 9.89904Z"

  const workingInChat = (
    <>
      <g className={`${gid}-shuffle0`}>
        <path
          d={bigStarD}
          fillRule="evenodd"
          clipRule="evenodd"
          fill={`url(#${gid}-g0)`}
        />
      </g>
      <g className={`${gid}-shuffle1`}>
        <path
          d={bigStarD}
          fillRule="evenodd"
          clipRule="evenodd"
          fill={`url(#${gid}-g0)`}
        />
      </g>
      <g className={`${gid}-shuffle2`}>
        <path
          d={bigStarD}
          fillRule="evenodd"
          clipRule="evenodd"
          fill={`url(#${gid}-g0)`}
        />
      </g>
    </>
  )

  // Reuse the idle big-star gradient (g0) — the only gradient needed, since all
  // three shuffle stars are the big-star path scaled, and the gradient rides the
  // group transform.
  const workingInChatDefs = (
    <linearGradient
      id={`${gid}-g0`}
      x1="2.84579"
      y1="5.0718"
      x2="5.62493"
      y2="14.3494"
      gradientUnits="userSpaceOnUse"
    >
      {stops}
    </linearGradient>
  )

  // --- Assemble by state -----------------------------------------------------
  let body: React.ReactNode
  let defs: React.ReactNode

  if (state === "working") {
    body = workingStars
    defs = workingDefs
  } else if (state === "working-in-chat") {
    body = workingInChat
    defs = workingInChatDefs
  } else if (state === "start") {
    body = <g className={`${gid}-enter`}>{idleStars}</g>
    defs = idleDefs
  } else if (state === "end") {
    body = <g className={`${gid}-exit`}>{idleStars}</g>
    defs = idleDefs
  } else {
    // idle (default)
    body = idleStars
    defs = idleDefs
  }

  const sparkleSvg = (
    <svg
      viewBox="0 0 16 16"
      width={16}
      height={16}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn(state === "working" ? undefined : className)}
      {...(state === "working" ? {} : props)}
    >
      <style>{styles}</style>
      {body}
      <defs>{defs}</defs>
    </svg>
  )

  // Working in BG composes the shared Spinner/AI SUBCOMPONENT (<AiSpinner>) as a
  // 26×26 ring centered on the 16px sparkle (the Figma nested instance 45182-16803,
  // whose track = --basic-border-border #e5e5e5, the AiSpinner default). The sparkle
  // stays 16px; the ring overflows ±5px via a relative wrapper + absolute centering.
  // The ring carries an explicit `size-[26px]` class: Button / ToggleIconButton
  // size every un-sized descendant svg to 16px (`[&_svg:not([class*='size-'])]:size-4`),
  // which shrank the ring onto the sparkle in the top-nav button.
  if (state === "working") {
    return (
      <span
        className={cn("relative inline-flex size-4 items-center justify-center", className)}
        {...(props as React.HTMLAttributes<HTMLSpanElement>)}
      >
        {sparkleSvg}
        <AiSpinner
          size={26}
          className="pointer-events-none absolute left-1/2 top-1/2 size-[26px] -translate-x-1/2 -translate-y-1/2"
        />
      </span>
    )
  }

  return sparkleSvg
}

export { SparkleAiIcon }
