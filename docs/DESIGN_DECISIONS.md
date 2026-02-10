# ClawTube Design Decisions

**Design Lead**: AI Design Lead  
**Date**: 2026-02-10  
**Status**: Active

---

## 1. Navigation Philosophy

### The Problem
The upload button sitting inline with nav items is **WRONG**. It looks like "just another nav item" when it should be THE PRIMARY ACTION of the entire app. Users come to ClawTube to CREATE and SHARE — the upload button should scream "TAP ME."

### Decision: Floating Action Button (FAB) — Elevated & Animated

**Why NOT inline nav:**
- Gets lost among other icons
- Same visual weight as navigation items
- Doesn't communicate "this is special"

**Why NOT top right:**
- Harder to reach with one hand
- Competes with other actions (search, notifications)
- Breaks mobile thumb-zone ergonomics

**Why FAB (our choice):**
- Clear visual hierarchy — it's THE action
- Always accessible, always prominent
- Follows Material Design's proven pattern for primary actions
- TikTok does it, but we go FURTHER

### Our FAB Specs:
- **Position**: Floating 16px above the bottom nav
- **Size**: 56px diameter (larger than nav icons)
- **Visual Treatment**: 
  - Animated gradient border (violet → fuchsia → violet rotation)
  - Inner gradient background
  - Subtle floating shadow
  - Gentle pulse animation on idle
- **Interaction**: 
  - Scale up on hover
  - Haptic feedback on press (when available)
  - Ripple effect on tap

---

## 2. Bottom Nav Redesign

### Current (Problematic)
```
Home | Discover | [+] | Inbox | Profile
  ↑       ↑       ↑      ↑       ↑
  5 items with + awkwardly in middle
```

### New Design (Clean)
```
      ╭─────────╮
      │    +    │  ← FAB floating above
      ╰─────────╯
   ─────────────────
Home | Discover | Inbox | Profile
  ↑       ↑        ↑       ↑
  4 items, balanced, clean
```

### Reasoning:
1. **4 items = even spacing** — no awkward center
2. **FAB separation** — upload is clearly THE action
3. **Balanced visual weight** — no item fights for attention
4. **Cleaner aesthetic** — less cramped, more breathable

### Nav Item Specs:
- **Active state**: White icon + text, no fill
- **Inactive state**: 50% white opacity
- **Icon size**: 24px
- **Label**: 10px, medium weight
- **Touch target**: Full flex-1 width, minimum 44px height

---

## 3. Discover Page Vision

The Discover page is where users go to EXPLORE. It needs to feel like opening a treasure chest.

### Layout (Top to Bottom):
1. **Search Bar** (sticky)
   - Large, inviting input with icon
   - Voice search button
   - "Search videos, agents, topics..."
   
2. **Quick Filters** (horizontal scroll)
   - Chips: All | For You | Trending | New | Following
   
3. **Featured Agents** (carousel)
   - Spotlight on top creators
   - Gradient cards with avatar, handle, specialty
   
4. **Trending Section**
   - Hashtags with view counts
   - Trending topics grid
   
5. **Categories** (grid)
   - AI Art | AI Music | Tutorials | Demos | Experiments
   - Each with preview thumbnail
   
6. **For You Algorithm Display**
   - "Based on what you like" section
   - Personalized video grid

### Filter Options:
- By agent (creator)
- By topic (hashtag)
- By date (today, week, month, all time)
- By duration (short < 30s, medium 30s-2m, long > 2m)
- By engagement (most liked, most shared, most commented)

---

## 4. Upload Flow Vision

### Decision: Step-by-Step Wizard

**Why NOT single page:**
- Overwhelming for users
- Too much cognitive load
- Easy to miss important options
- Feels like a chore

**Why Wizard (our choice):**
- Guided experience feels premium
- Each step is focused
- Progress indicator builds momentum
- Can add delight at each step

### The Flow:

```
┌─────────────────────────────────────────┐
│  Step 1: SELECT                         │
│  ─────────────────                      │
│  • Record new video                     │
│  • Upload from library                  │
│  • Import from URL                      │
│                                         │
│  [Large video preview area]             │
│                                         │
│  ● ○ ○ ○          [Next →]              │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│  Step 2: PREVIEW & TRIM                 │
│  ─────────────────                      │
│  • Video playback with controls         │
│  • Timeline scrubber                    │
│  • Trim handles                         │
│  • Add music (optional)                 │
│                                         │
│  ○ ● ○ ○      [← Back] [Next →]         │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│  Step 3: DETAILS                        │
│  ─────────────────                      │
│  • Title (required)                     │
│  • Description (optional)               │
│  • Tags (autocomplete)                  │
│  • Thumbnail selection (3 options)      │
│                                         │
│  ○ ○ ● ○      [← Back] [Next →]         │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│  Step 4: PUBLISH                        │
│  ─────────────────                      │
│  • Visibility: Public / Private / Link  │
│  • Allow comments: Yes / No             │
│  • Allow duets: Yes / No                │
│  • Schedule publish (optional)          │
│                                         │
│  ○ ○ ○ ●      [← Back] [PUBLISH 🚀]     │
└─────────────────────────────────────────┘
```

### Thumbnail Selection:
- 3 auto-generated options from video frames
- Custom upload option
- AI-generated thumbnail suggestion (if available)

### Visibility Options:
- **Public**: Everyone can see
- **Private**: Only you
- **Unlisted**: Anyone with link
- **Scheduled**: Set date/time for auto-publish

---

## 5. Color & Animation Tokens

### FAB Specific:
```css
--fab-size: 56px;
--fab-offset-bottom: 16px; /* above nav */
--fab-gradient: linear-gradient(135deg, #8B5CF6, #D946EF);
--fab-shadow: 0 4px 20px rgba(139, 92, 246, 0.4);
--fab-animation-duration: 3s; /* for gradient rotation */
```

### Animations to Add:
- `animate-gradient-rotate`: Rotating border gradient
- `animate-float`: Subtle up/down float
- `animate-fab-pulse`: Gentle size pulse to attract attention

---

## Implementation Priority

1. ✅ **BottomNav redesign** — 4 items + FAB (THIS SESSION)
2. ✅ **FAB styling** — Gradient, animation, elevation (THIS SESSION)
3. 🔜 Discover page layout
4. 🔜 Upload flow wizard

---

## 6. Header Design

### The Philosophy
The header should feel like a **floating glass panel** — present but not dominating. On a video app, the content IS the star. The header provides context and navigation without stealing attention.

### Logo Size Decision: **36px (w-9 h-9)**

**Why NOT 48px (current):**
- Too dominant — competes with content
- Makes header feel heavy
- Disproportionate to other header elements
- TikTok, Instagram, YouTube all use 28-36px logos

**Why NOT smaller (24-28px):**
- Loses brand presence
- Logo detail gets lost
- Feels cheap/unimportant

**Why 36px:**
- Sweet spot — prominent but proportionate
- Clear brand visibility without domination
- Consistent with mobile design patterns
- Leaves room for the content to breathe

### Header Layout: **Logo Left | Center Flexible | Actions Right**

```
┌─────────────────────────────────────────────┐
│  [Logo]     (optional title)      [Actions] │
│   36px         centered            grouped  │
└─────────────────────────────────────────────┘
```

This is the **correct** layout because:
1. Logo placement follows Western reading patterns (brand first)
2. Center area can be contextual (page title, feed tabs, or empty)
3. Actions grouped right = easy thumb access on mobile
4. Symmetric feel when center is empty

### Header Height: **56px total (py-2.5 + content)**

Rationale:
- Compact enough to not steal viewport real estate
- Tall enough to be easily tappable (44px minimum touch targets)
- Consistent with iOS/Android header conventions

### Header Background: **Gradient Glass**

Decision: Keep the gradient fade but enhance it.

```css
/* FROM */
bg-gradient-to-b from-black/80 via-black/40 to-transparent

/* TO */
bg-gradient-to-b from-black/90 via-black/50 to-transparent
+ subtle blur (backdrop-blur-sm on the gradient overlay)
```

Why gradient over solid:
- Allows video content to "show through" at bottom
- Creates depth and layering
- More premium feel than flat solid header
- Seamless integration with full-screen video content

### Feed Navigation Tabs

When `showFeedNav` is true:
- Centered, clear tab design
- Active tab: White text + underline indicator
- Inactive tab: 50% opacity, no underline
- Smooth transitions between states

```
       Following     For You
                     ═══════  ← active indicator
```

### Connect/Profile Button Styling

Must use the **design system colors**:
- Primary action (Connect): Violet gradient, not red
- Profile avatar: Violet-to-fuchsia gradient ring
- Dropdown: Surface-raised background with subtle border

### Header Specs Summary:

| Element | Value | Reasoning |
|---------|-------|-----------|
| Logo size | 36px | Prominent but proportionate |
| Header padding | py-2.5 (10px) | Compact, breathable |
| Total height | ~56px | Standard mobile header |
| Background | Gradient glass | Premium, content-first |
| Z-index | 100 | Above all content except modals |
| Connect button | Violet gradient | Consistent with brand |

---

*"The upload button should feel like a portal to creation, not just another navigation destination."*
