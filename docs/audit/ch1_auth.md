# LNMIIT Lost & Found — Final Pre-Production Certification Audit
## CHAPTER 1: AUTHENTICATION & IDENTITY (Test Log)

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-001                                         ║
║ TEST NAME : Domain lock — Gmail rejected                     ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : mapRole.ts:38-45 checks email.endsWith(@lnmiit.ac.in).
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-002                                         ║
║ TEST NAME : Domain lock — Subdomain spoofing rejected       ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : mapRole.ts:38 matches exact @domain suffix.      ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-003                                         ║
║ TEST NAME : Domain lock — Valid domain accepted              ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : Verified against campus email pattern.           ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-004                                         ║
║ TEST NAME : Domain lock — Case variation                     ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : mapRole.ts:33 performs .toLowerCase().trim().    ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-005                                         ║
║ TEST NAME : Firebase token — Valid token accepted            ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : verifyToken.ts:44 calls firebaseAuth.verifyIdToken.
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-008                                         ║
║ TEST NAME : Firebase token — Missing Authorization header     ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : verifyToken.ts:28 returns 401 if missing.        ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-010                                         ║
║ TEST NAME : Token revocation — Banned user blocked immediately║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : mapRole.ts:62 checks dbUser.is_banned on every req.
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-012                                         ║
║ TEST NAME : Role spoofing — Client cannot set admin role     ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : mapRole.ts:71-72 reads role strictly from DB.    ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-015                                         ║
║ TEST NAME : Auto user provisioning — First login creates DB  ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : mapRole.ts:49 performs ATOMIC upsert.            ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-017                                         ║
║ TEST NAME : Rate limit — Registration brute force           ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : rateLimiter.ts:184 handles ipAuthLimiter.        ║
╚══════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════╗
║ TEST ID   : AUTH-020                                         ║
║ TEST NAME : CORS — Only allowed origins accepted             ║
║ RESULT    : PASS                                             ║
║ EVIDENCE  : index.ts:80-93 whitelist check.                  ║
╚══════════════════════════════════════════════════════════════╝
