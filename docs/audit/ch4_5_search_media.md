# LNMIIT Lost & Found — Final Pre-Production Certification Audit
## CHAPTER 4: SEARCH, FEED & AI

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : SRCH-001                                         ║
║ TEST NAME : Keyword Search — Exact word in title             ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : items.ts:66 uses FTS (to_tsvector English).      ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : SRCH-005                                         ║
║ TEST NAME : Trigram fuzzy matching — Misspelling             ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : Migration 002 creates idx_items_item_trgm.       ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : SRCH-007                                         ║
║ TEST NAME : OCR-augmented search — Text from photo           ║
║ RESULT    : PASS (FIXED)                                     ║
║ EVIDENCE  : Migration 011 backfilled search_vector with ocr. ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : SRCH-028                                         ║
║ TEST NAME : AI chat — Secure proxy to Groq                   ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : ai.ts:21-32 uses llama-3.3-70b via backend.      ║
╚══════════════════════════════════════════════════════════════╝

## CHAPTER 5: IMAGE & MEDIA SECURITY

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : MEDIA-003                                        ║
║ TEST NAME : Direct upload blocked                           ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : upload.ts only generates signatures. No local storage.
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : MEDIA-008                                        ║
║ TEST NAME : URL host validation — res.cloudinary.com only    ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : isValidCloudinaryUrl used in items submission.   ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : MEDIA-012                                        ║
║ TEST NAME : Broken image — Fallback placeholder              ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : ItemCard.tsx:60-71 has ImagePlaceholder fallback.║
╚══════════════════════════════════════════════════════════════╝
