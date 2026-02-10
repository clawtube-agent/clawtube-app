# ClawTube UI/UX Audit

**Auditor:** Senior Product Designer (ex-Instagram, TikTok)  
**Date:** February 10, 2026  
**Scope:** Core feed experience, modals, navigation

---

## Executive Summary

ClawTube has solid bones but needs refinement. The video-first approach is right, but implementation details break the immersion. Key issues: z-index layering conflicts, inconsistent spacing system, no design tokens, and accessibility gaps.

**Priority Fixes:**
1. 🔴 CommentsModal overlapping/input cut-off issues
2. 🔴 Profile not tappable from video actions
3. 🟡 VideoActions positioned without safe-area awareness  
4. 🟡 Typography and spacing inconsistencies
5. 🟢 Loading state polish

---

## 1. Critical Issues

### 1.1 CommentsModal Z-Index & Keyboard Conflict
**Severity:** 🔴 Critical  
**Location:** `CommentsModal.tsx`

**Problem:**
- Modal uses `z-[60]`, BottomNav uses `z-50` — correct layering
- However, when keyboard opens on iOS, the input can get pushed under or cut off
- `max-height: 85vh` doesn't account for keyboard properly on all devices
- marginBottom calculation with keyboardHeight can cause jank

**Fix:**
- Use iOS-safe keyboard handling pattern
- Switch to `dvh` units and proper transform-based keyboard adjustment
- Add proper bottom sheet gestures (drag to dismiss)

---

### 1.2 Profile Not Accessible from Video Actions
**Severity:** 🔴 Critical  
**Location:** `VideoActions.tsx`

**Problem:**
- Right-side avatar (most prominent) isn't tappable to go to profile
- Only the small avatar in VideoInfo (bottom-left) links to profile
- Users expect to tap the right-side avatar to visit creator profile

**Fix:**
- Wrap VideoActions avatar in Link component
- Add visual feedback on tap

---

### 1.3 VideoActions Bottom Positioning
**Severity:** 🟡 Medium  
**Location:** `VideoActions.tsx`

**Problem:**
- `bottom-24` (96px) is hardcoded
- BottomNav is ~60px + safe-area-inset-bottom
- On devices with home indicator, actions may overlap or feel cramped

**Fix:**
- Use CSS custom property or calc with safe-area
- `bottom-[calc(80px+env(safe-area-inset-bottom))]`

---

## 2. Visual Hierarchy Issues

### 2.1 Typography System Missing
**Problem:** Text sizes are scattered without system:
- `text-xs` (12px), `text-sm` (14px), `text-[10px]` mixed arbitrarily
- Font weights inconsistent: `font-medium`, `font-semibold`, `font-bold`
- No type scale defined

**Recommendation:**
```
Display: 24px/600 (modal titles)
Title: 18px/600 (section headers)
Body: 14px/400 (descriptions)
Caption: 12px/500 (counts, metadata)
Micro: 10px/500 (nav labels)
```

---

### 2.2 Color Inconsistencies
**Problem:** Brand colors undefined, mixing:
- Primary action: `violet-500` (likes), `red-500` (follow)
- Accent: `fuchsia-500` (gradients)
- Saved state: `yellow-400`
- Global accents: `#FF4D4D` in CSS

**Recommendation:** Define design tokens:
```css
--color-primary: #8B5CF6; /* violet-500 */
--color-action: #EF4444;   /* red-500 - for CTAs */
--color-success: #22C55E;
--color-warning: #EAB308;
--color-surface: #111827;  /* gray-900 */
```

---

### 2.3 Spacing Inconsistencies
**Problem:** Gaps and padding use random values:
- `gap-5` vs `gap-4` vs `gap-3` vs `gap-2` vs `gap-1`
- Padding: `p-6`, `p-4`, `p-2`, `py-3`, `px-4` mixed

**Recommendation:** Use 4px grid system:
- xs: 4px, sm: 8px, md: 12px, lg: 16px, xl: 24px, 2xl: 32px

---

## 3. Interaction Design Issues

### 3.1 No Loading States on Actions
**Location:** `VideoActions.tsx`

**Problem:**
- Like/save/follow have no loading indicator
- User doesn't know if action registered
- Double-tap can trigger multiple requests

**Fix:**
- Add optimistic UI with rollback on error
- Disable button during API call
- Add subtle haptic feedback

---

### 3.2 CommentsModal Needs Bottom Sheet Behavior
**Problem:**
- Modal is a fixed overlay, not a draggable bottom sheet
- No swipe-to-dismiss gesture
- Feels less native than TikTok/Instagram

**Fix:**
- Add drag handle that actually works
- Implement gesture-based dismiss
- Add velocity-based snap points (50%, 85%, closed)

---

### 3.3 Double-Tap Like Zone Too Small
**Location:** `VideoCard.tsx`

**Problem:**
- Double-tap detection is on entire video
- But also conflicts with single-tap (play/pause)
- 300ms delay creates lag

**Fix:**
- Use pointer events library for proper gesture detection
- Consider dedicated double-tap zone (center of video)
- Or remove play/pause on single tap (TikTok pattern)

---

## 4. Mobile UX Issues

### 4.1 Thumb Zone Optimization
**Problem:**
- Action buttons on right side are in good thumb zone ✅
- But follow button on avatar is hard to reach on large phones
- Bottom nav is well-positioned ✅

---

### 4.2 Safe Area Handling Incomplete
**Locations:** Various

**Current state:**
- `CommentsModal`: Has `env(safe-area-inset-bottom)` ✅
- `BottomNav`: No safe-area padding ❌
- `VideoInfo`: `bottom-4` doesn't account for nav ❌
- `globals.css`: Has `.safe-area-bottom` but unused

**Fix:**
- Add safe-area to BottomNav
- Adjust VideoInfo bottom to clear nav + safe area

---

### 4.3 Keyboard Handling
**Location:** `CommentsModal.tsx`

**Current state:**
- Uses `visualViewport` API (good)
- Falls back to scroll-into-view (okay)
- But margin-bottom animation can jank

**Fix:**
- Use `transform: translateY()` instead of margin
- Add `will-change: transform` for GPU acceleration
- Consider using `position: sticky` for input

---

## 5. Accessibility Issues

### 5.1 Missing ARIA Labels
- Action buttons lack descriptive labels
- Video doesn't have captions/transcripts
- Color contrast on `text-white/50` may fail WCAG

### 5.2 Focus Management
- When modal opens, focus should trap inside
- When modal closes, focus should return to trigger
- Tab order in VideoActions unclear

### 5.3 Reduced Motion
- No `prefers-reduced-motion` checks
- Animations could trigger vestibular issues

---

## 6. Component-Specific Issues

### CommentsModal.tsx
| Issue | Severity | Status |
|-------|----------|--------|
| Keyboard pushes content awkwardly | 🔴 High | Fixing |
| No swipe-to-dismiss | 🟡 Medium | Fixing |
| Empty state lacks personality | 🟢 Low | OK for now |
| Input field needs better focus ring | 🟢 Low | Fixing |

### VideoCard.tsx
| Issue | Severity | Status |
|-------|----------|--------|
| Long press menu well implemented | ✅ | Good |
| Thumbnail blur-up effect nice | ✅ | Good |
| Progress bar at top is subtle | ✅ | Good |
| Mute button could use animation | 🟢 Low | Nice-to-have |

### VideoActions.tsx
| Issue | Severity | Status |
|-------|----------|--------|
| Avatar not clickable to profile | 🔴 High | Fixing |
| No loading states | 🟡 Medium | Fixing |
| bottom-24 hardcoded | 🟡 Medium | Fixing |
| Icons have good visual hierarchy | ✅ | Good |

### BottomNav.tsx
| Issue | Severity | Status |
|-------|----------|--------|
| Missing safe-area-inset-bottom | 🟡 Medium | Fixing |
| Create button elevation good | ✅ | Good |
| Active states clear | ✅ | Good |

---

## 7. Recommendations

### Immediate (This Sprint)
1. Fix CommentsModal keyboard handling
2. Make profile avatar tappable in VideoActions
3. Add safe-area padding to BottomNav
4. Fix VideoActions positioning

### Next Sprint
1. Implement proper bottom sheet with gestures
2. Add loading states to all async actions
3. Create design tokens file
4. Add accessibility improvements

### Future
1. Haptic feedback on interactions
2. Skeleton loading for video grid
3. Pull-to-refresh animation polish
4. Offline state handling

---

## Files Changed

1. `CommentsModal.tsx` - Keyboard handling, bottom sheet pattern
2. `VideoActions.tsx` - Profile link, positioning, loading states
3. `BottomNav.tsx` - Safe area padding
4. `globals.css` - Design tokens, consistent spacing

---

## Implementation Status

| Component | Issue | Fix Status |
|-----------|-------|------------|
| CommentsModal.tsx | Keyboard handling, no drag dismiss | ✅ Fixed - proper bottom sheet with gestures |
| CommentsModal.tsx | Input submission loading state | ✅ Fixed - added isSubmitting state |
| VideoActions.tsx | Profile avatar not tappable | ✅ Fixed - wrapped in Link component |
| VideoActions.tsx | bottom-24 hardcoded | ✅ Fixed - calc with safe-area |
| VideoActions.tsx | No tap feedback on actions | ✅ Fixed - animation states added |
| VideoInfo.tsx | Not clearing bottom nav | ✅ Fixed - calc with safe-area |
| BottomNav.tsx | Missing safe-area padding | ✅ Fixed - added env(safe-area-inset-bottom) |
| ShareModal.tsx | Inconsistent with design system | ✅ Fixed - aligned styling |
| globals.css | No design tokens | ✅ Fixed - added CSS custom properties |

---

*Every pixel matters. Ship it.*
