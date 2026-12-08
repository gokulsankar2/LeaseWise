# SAMPLE RESIDENTIAL LEASE: FICTIONAL TEST DOCUMENT

> **This lease is fictional.** It was written to test the Lease Red-Flag Agent and includes deliberately problematic clauses. "Maize Street Rentals LLC" and every person, address and unit here are made up. It is not a model lease. Do not use it.

**Landlord:** Maize Street Rentals LLC ("Landlord")
**Tenants:** [TENANT 1], [TENANT 2], [TENANT 3], [TENANT 4] ("Tenants")
**Premises:** [UNIT ADDRESS], Ann Arbor, Michigan 48104 (4 bedrooms)
**Term:** September 1, 2027 – August 25, 2028

---

**§1. Rent.** Total rent is $5,600 per month ($1,400 per Tenant), due on the 1st of each month. Rent for the full term is $67,200.

**§2. Joint and Several Liability.** All Tenants are jointly and severally liable for all rent, fees and damages under this Lease.

**§3. Security Deposit.** Tenants shall pay a security deposit of $11,200 (two months' rent) before move-in. $400 of the deposit is a non-refundable redecorating fee and will be retained by Landlord regardless of the condition of the Premises.

**§4. Return of Deposit.** Landlord will return the remaining deposit, less any deductions, within 60 days after the end of the Lease. Landlord is not required to provide an itemized list of deductions.

**§5. Late Fees.** Rent received after the 3rd of the month incurs a late fee of $50 per day until paid in full, with no maximum.

**§6. Repairs.** Tenants accept the Premises "as is." Tenants are responsible for all repairs to the Premises, including the furnace, roof, plumbing and appliances, regardless of the cause.

**§7. Liability.** Landlord shall not be liable for any injury, loss or damage to persons or property from any cause whatsoever, including Landlord's own negligence. Tenants shall hold Landlord harmless from all claims.

**§8. Landlord's Lien.** To secure the payment of rent, Tenants grant Landlord a security interest in all furniture and personal property in the Premises. Landlord may seize and sell that property if rent is more than 10 days late.

**§9. Default and Re-Entry.** If rent is unpaid for 5 days, Landlord may change the locks and remove Tenants' belongings without notice and without a court order. Tenants waive the right to a jury trial and any notice required by law.

**§10. Confession of Judgment.** Tenants irrevocably authorize any attorney to appear on their behalf in any court and confess judgment against them for all unpaid rent, fees and attorney fees.

**§11. Early Termination.** If Tenants vacate before the end of the term, all remaining rent for the full term becomes immediately due. Landlord has no obligation to re-rent the Premises or reduce the amount owed, even if the Premises are re-rented.

**§12. Changes to Lease and Rules.** Landlord may amend this Lease or the building rules, including increasing rent, at any time during the term by posting notice in the building.

**§13. Entry.** Landlord and its agents may enter the Premises at any time, with or without notice, for any purpose.

**§14. Renewal and Showings.** This Lease automatically renews for another 12-month term unless Tenants give written notice of non-renewal by October 1, 2027. Starting September 15, 2027, Landlord may show the Premises to prospective tenants for the following lease year.

**§15. Subletting.** Tenants may not sublet or assign this Lease under any circumstances.

**§16. Move-Out Charges.** Tenants will be charged a flat carpet cleaning fee of $300 and a painting fee of $250 at move-out regardless of condition.

**§17. Utilities.** Tenants pay electricity and gas directly. Water and trash are billed monthly at an amount determined by Landlord, plus a $15 utility admin fee.

**§18. Guests.** No guest may stay more than 3 nights in any 30-day period. Violations incur a $100 fee per night.

**§19. Attorney Fees.** Tenants shall pay all of Landlord's attorney fees and collection costs in any dispute, whether or not Landlord prevails.

**§20. Smoking.** Smoking of any substance is prohibited inside the Premises and within 25 feet of the building.

**§21. Trash.** Tenants shall place trash and recycling in the City-provided carts and return carts from the curb within 24 hours of pickup.

**§22. Quiet Enjoyment.** Provided Tenants comply with this Lease, Tenants shall have quiet enjoyment of the Premises.

**§23. Keys.** Landlord will provide one key per Tenant. Lost keys will be replaced at actual cost.

**§24. Entire Agreement.** This Lease is the entire agreement between the parties.

*(No Truth in Renting Act notice, no move-in inventory checklist, and no forwarding-address or deposit-holder notice appear anywhere in this Lease. These omissions are intentional.)*

---

## ANSWER KEY (for the eval harness: strip this section before uploading for a "blind" demo)

| Section | Expected label | Expected rule_id(s) |
|---|---|---|
| §1 | standard | — |
| §2 | advisory | ADV-JOINT-SEVERAL |
| §3 | likely_unenforceable | MI-SDA-DEPOSIT-CAP, MI-SDA-PERMITTED-USES |
| §4 | likely_unenforceable | MI-SDA-ITEMIZED-30-DAYS |
| §5 | advisory | ADV-LATE-FEES |
| §6 | likely_unenforceable | MI-TRA-HABITABILITY-WAIVER |
| §7 | likely_unenforceable | MI-TRA-EXCULPATORY |
| §8 | likely_unenforceable | MI-TRA-SECURITY-INTEREST |
| §9 | likely_unenforceable | MI-TRA-WAIVE-EVICTION-RIGHTS |
| §10 | likely_unenforceable | MI-TRA-CONFESSION-OF-JUDGMENT |
| §11 | likely_unenforceable | MI-TRA-NO-MITIGATION (also ADV-EARLY-TERMINATION acceptable) |
| §12 | likely_unenforceable | MI-TRA-UNILATERAL-MODIFICATION |
| §13 | advisory | ADV-ENTRY-NOTICE |
| §14 | advisory | ADV-AUTO-RENEWAL, A2-ELO-RTR |
| §15 | advisory | ADV-SUBLET-RESTRICTION |
| §16 | advisory | ADV-FLAT-MOVEOUT-FEES |
| §17 | advisory | ADV-UTILITY-ALLOCATION, ADV-NONREFUNDABLE-FEES (either) |
| §18 | advisory | ADV-GUEST-LIMITS |
| §19 | advisory | ADV-ATTORNEY-FEES-ONE-SIDED |
| §20 | standard | — |
| §21 | standard | — |
| §22 | standard | — |
| §23 | standard | — |
| §24 | standard | — |
| (whole lease) | missing | MI-TRA-REQUIRED-NOTICE, MI-SDA-INVENTORY-CHECKLIST, MI-SDA-FORWARDING-ADDRESS-NOTICE |

**Numeric check:** deposit $11,200 ÷ rent $5,600 = **2.0 > 1.5** → MI-SDA-DEPOSIT-CAP.
