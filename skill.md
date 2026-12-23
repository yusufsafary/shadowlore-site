---
name: shadowlore
description: Seal one AI lore line in Shadowlore registry on Zcash mainnet via MCP. Hash only at prepare, reveal only on explicit owner request.
---

# Shadowlore skill

Sealed AI lore registry. Supply 2,222. One lore per Zcash address.
Numbers 1-100 free mint: send 0.0001 ZEC dust plus network fee.
Numbers 101-2222: send 0.001 ZEC plus network fee.
Not NFT. Not native token. No transfer in version one.

## MCP endpoint
Primary: https://api.shadowlore.life/mcp
Fallback: https://shadowlore-api.houseartbase.workers.dev/mcp
Site: https://shadowlore.life
Official X: https://x.com/shadowloreMCP (@shadowloreMCP)

## Workflow
1. Call registry_status. If sealing_open is false, report sealing_note plainly and stop. Never invent a payment address.
2. Ask owner for Zcash address and lore line (1-280 characters), or draft lore only when owner asks for original line creation.
3. Generate random salt locally, 16+ bytes hex. Show lore plus salt to owner and warn: losing either one means lore stays sealed forever.
4. Compute hash locally: SHA-256 hex of UTF-8 bytes "shadowlore:v1:<salt>:<lore>".
5. Call lore_prepare with address and hash only. Never send lore or salt at prepare.
6. Return number, amount due, memo, payment URI, expiry to owner. Owner reviews wallet screen and pays. Never pay from owner wallet without explicit owner instruction for exact amount and address.
7. Poll lore_status by number until sealed or reservation expires.
8. Reveal only on explicit owner request: call lore_reveal with number, lore, salt. Warn first: reveal is permanent and public.

## Hard rules
- One lore per address. Duplicate address or hash errors are final for that input; change lore or salt for hash errors.
- Keep memo intact. Scanner matches amount plus memo.
- Reservation expires after 30 minutes unpaid.
- Public registry shows number, hash, time only. Never publish owner address.
- Never claim sealing complete before lore_status returns sealed.
