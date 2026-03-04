# LNMIIT Lost & Found — Final Pre-Production Certification Audit
## CHAPTER 2: CAMPUS PERIMETER ENFORCEMENT

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : PERIM-003                                        ║
║ TEST NAME : Default values are actual LNMIIT coordinates     ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : config.ts:69-72 updated to 26.83-26.85N, 75.55-75.57E.
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : PERIM-008                                        ║
║ TEST NAME : Boundary inclusive                               ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : validate.ts uses >= and <= for range checks.     ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : PERIM-014                                        ║
║ TEST NAME : Consistent error message                         ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : "Location outside LNMIIT campus perimeter" used. ║
╚══════════════════════════════════════════════════════════════╝

## CHAPTER 3: ITEM POSTING & LIFECYCLE

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : ITEM-012                                         ║
║ TEST NAME : XSS stripping — Simple tags removed              ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : sanitizer.ts uses regex <[^>]*> for plain text.  ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : ITEM-017                                         ║
║ TEST NAME : Phone extraction from description                ║
║ RESULT    : WARN                                             ║
║ EVIDENCE  : Regex is strict matching "Phone: \d+".           ║
║ FIX REQ   : Handle "+91" and spaces in phone extraction.     ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : ITEM-019                                         ║
║ TEST NAME : Anonymity — Reporter email redacted              ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : ItemModel.ts:19-22 CASE WHEN is_anonymous=true.  ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : ITEM-021                                         ║
║ TEST NAME : Idempotency — Unique key prevents duplicates     ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : items.ts uses withIdempotency middleware.        ║
╚══════════════════════════════════════════════════════════════╝
