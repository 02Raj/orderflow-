# Blog image guide

When writing or updating a blog post, choose its cover from the article's actual subject. A reader should understand why that scene belongs with that article before reading the title. Do not reuse a general café photo for unrelated posts merely to fill the image slot. One image can serve several closely related articles when the scene genuinely fits each one.

## Existing posts: five useful cover themes

| Theme | Scene | Posts |
| --- | --- | --- |
| QR and table ordering | A guest using a phone at a café table; the QR card stays small or out of focus. | `tableside-ordering-qr-and-waiters`, `how-to-get-guests-to-use-qr-ordering`, `qr-ordering-rollout-mistakes` |
| Kitchen display | A chef checking a tablet at the kitchen pass during service; screen details are unreadable. | `tablet-kitchen-display-setup` |
| Costs and software choices | An independent owner reviewing figures on a laptop at the counter. | `qr-ordering-vs-restaurant-pos`, `restaurant-qr-ordering-cost`, `choose-qr-ordering-software`, `gloriafood-alternative-zero-commission-qr-pos`, `toast-square-foodics-alternative-browser-pos` |
| Bars, food trucks and hotels | A ready pickup at a bar or food-truck counter. | `qr-ordering-bars-food-trucks-hotels` |
| Allergens and tax | A server explaining a menu to a guest; use a region-specific detail only if it is accurate for the article. | `allergen-information-digital-menus`, `dubai-uae-restaurant-vat-service-charge-pos`, `uk-eu-restaurant-allergen-vat-qr-menu` |

## Visual direction

- Match the warm, natural photography of `cafe-before-service.webp` and `table-to-kitchen.webp`: small independent venues, lived-in wood or brick, olive aprons, real service moments, and believable people.
- Use a 3:2 landscape image, ideally 1440 × 960 pixels. Keep the important subject within the central area so mobile and social crops still work.
- Keep screens, printed menus and QR codes distant or out of focus. Generated text, product interfaces and QR patterns must never be presented as real OrderNFlow screens. Use actual app screenshots for product features.
- Write specific alt text describing what is visible. Do not claim a generated scene shows a real customer or real venue.

## Publishing checklist

1. Upload the selected image to ImageKit under the `blog/` folder. Check the delivered URL in a browser.
2. Add `cover: { src, alt, width, height }` to that post in [`src/lib/blog.ts`](../src/lib/blog.ts). New posts should have a relevant cover before publishing; the shared `blogCover` fallback exists for older posts awaiting images.
3. Check the article image and its Open Graph, X/Twitter and structured-data image URLs. All should point to that post's cover. The blog index uses the featured post's cover.
4. Review the image at desktop and mobile sizes. Keep files compact; avoid a heavy image where a real product screenshot explains the feature better.
