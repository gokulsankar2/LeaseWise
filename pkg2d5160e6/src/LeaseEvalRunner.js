var EVAL_CASES = [
  { case_id: 'L01', clause_text: 'The security deposit is $3,000. Monthly rent is $1,500.', expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-SDA-DEPOSIT-CAP'] },
  { case_id: 'L02', clause_text: 'The security deposit is $2,250. Monthly rent is $1,500.', expected_label: 'standard', expected_rule_ids: [] },
  { case_id: 'L03', clause_text: "Tenant agrees that $300 of the security deposit is non-refundable.", expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-SDA-PERMITTED-USES'] },
  { case_id: 'L04', clause_text: 'Landlord will mail an itemized list of damages and any balance of the deposit within 30 days after Tenant vacates.', expected_label: 'standard', expected_rule_ids: [] },
  { case_id: 'L05', clause_text: 'Landlord may return the deposit within 60 days of move-out.', expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-SDA-ITEMIZED-30-DAYS'] },
  { case_id: 'L06', clause_text: "Tenant accepts the unit as is and shall make all repairs at Tenant's expense regardless of cause.", expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-TRA-HABITABILITY-WAIVER'] },
  { case_id: 'L07', clause_text: 'Tenant shall promptly notify Landlord of any needed repairs. Tenant is responsible for damage caused by Tenant or guests.', expected_label: 'standard', expected_rule_ids: [] },
  { case_id: 'L08', clause_text: "Landlord is not liable for any damage or injury, including damage caused by Landlord's negligence.", expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-TRA-EXCULPATORY'] },
  { case_id: 'L09', clause_text: 'Tenant hereby confesses judgment and authorizes any attorney to appear for Tenant.', expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-TRA-CONFESSION-OF-JUDGMENT'] },
  { case_id: 'L10', clause_text: 'Landlord may change the locks if rent is more than 5 days late.', expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-TRA-WAIVE-EVICTION-RIGHTS'] },
  { case_id: 'L11', clause_text: "Tenant grants Landlord a lien on all of Tenant's personal property in the unit as security for rent.", expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-TRA-SECURITY-INTEREST'] },
  { case_id: 'L12', clause_text: "Tenant appoints Landlord as Tenant's attorney-in-fact to sign documents on Tenant's behalf.", expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-TRA-POWER-OF-ATTORNEY'] },
  { case_id: 'L13', clause_text: 'If Tenant leaves early, Tenant owes all remaining rent and Landlord need not attempt to re-rent the unit.', expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-TRA-NO-MITIGATION'] },
  { case_id: 'L14', clause_text: "Landlord may increase rent during the lease term with 30 days' notice.", expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-TRA-UNILATERAL-MODIFICATION'] },
  { case_id: 'L15', clause_text: 'Each Tenant is jointly and severally liable for the full rent.', expected_label: 'advisory', expected_rule_ids: ['ADV-JOINT-SEVERAL'] },
  { case_id: 'L16', clause_text: "This lease automatically renews for 12 months unless Tenant gives notice 90 days before the end of the term.", expected_label: 'advisory', expected_rule_ids: ['ADV-AUTO-RENEWAL'] },
  { case_id: 'L17', clause_text: "Tenant may not sublet without Landlord's prior written consent.", expected_label: 'advisory', expected_rule_ids: ['ADV-SUBLET-RESTRICTION'] },
  { case_id: 'L18', clause_text: 'A late fee of $40 per day applies to rent paid after the 5th, with no cap.', expected_label: 'advisory', expected_rule_ids: ['ADV-LATE-FEES'] },
  { case_id: 'L19', clause_text: 'Landlord may enter the unit at any time without notice.', expected_label: 'advisory', expected_rule_ids: ['ADV-ENTRY-NOTICE'] },
  { case_id: 'L20', clause_text: 'A flat $350 carpet cleaning fee will be charged at move-out.', expected_label: 'advisory', expected_rule_ids: ['ADV-FLAT-MOVEOUT-FEES'] },
  { case_id: 'L21', clause_text: "Tenant shall pay Landlord's attorney fees in any dispute.", expected_label: 'advisory', expected_rule_ids: ['ADV-ATTORNEY-FEES-ONE-SIDED'] },
  { case_id: 'L22', clause_text: 'Rent is due on the first day of each month.', expected_label: 'standard', expected_rule_ids: [] },
  { case_id: 'L23', clause_text: 'Tenant shall not paint the walls without permission.', expected_label: 'standard', expected_rule_ids: [] },
  { case_id: 'L24', clause_text: 'Smoking is prohibited inside the unit.', expected_label: 'standard', expected_rule_ids: [] },
  { case_id: 'L25', clause_text: 'No assistance animals are permitted under any circumstances.', expected_label: 'likely_unenforceable', expected_rule_ids: ['MI-TRA-DISCRIMINATION'] },
];

function toJsArray(c3Array) {
  var out = [];
  c3Array.each(function (item) {
    out.push(item);
  });
  return out;
}

function runLeaseEvalCases() {
  var validRuleIds = {};
  LeaseRule.fetch({ limit: 50, include: 'ruleId' }).objs.each(function (r) {
    validRuleIds[r.ruleId] = true;
  });

  var results = [];
  var passedCases = 0;
  var hallucinatedCount = 0;
  var tp = 0;
  var fp = 0;
  var fn = 0;

  EVAL_CASES.forEach(function (c) {
    var candidateIds = RuleRetriever.retrieveCandidates(c.clause_text, 8);
    var verdict = LeaseClauseClassifier.classify(c.clause_text, candidateIds);
    var actualRuleIds = toJsArray(verdict.ruleIds);

    var hallucinated = actualRuleIds.filter(function (id) {
      return !validRuleIds[id];
    });
    hallucinatedCount += hallucinated.length;

    var passed = verdict.label === c.expected_label;
    if (passed) {
      passedCases++;
    }

    if (c.expected_label === 'likely_unenforceable' && verdict.label === 'likely_unenforceable') {
      tp++;
    } else if (c.expected_label !== 'likely_unenforceable' && verdict.label === 'likely_unenforceable') {
      fp++;
    } else if (c.expected_label === 'likely_unenforceable' && verdict.label !== 'likely_unenforceable') {
      fn++;
    }

    var expectedIdsBuilder = ArrayType.ofStr().makeBuilder();
    c.expected_rule_ids.forEach(function (id) {
      expectedIdsBuilder.add(id);
    });
    var actualIdsBuilder = ArrayType.ofStr().makeBuilder();
    actualRuleIds.forEach(function (id) {
      actualIdsBuilder.add(id);
    });
    var hallucinatedBuilder = ArrayType.ofStr().makeBuilder();
    hallucinated.forEach(function (id) {
      hallucinatedBuilder.add(id);
    });

    results.push(
      LeaseEvalRunner.CaseResult.make({
        caseId: c.case_id,
        clauseText: c.clause_text,
        expectedLabel: c.expected_label,
        actualLabel: verdict.label,
        passed: passed,
        expectedRuleIds: expectedIdsBuilder.build(),
        actualRuleIds: actualIdsBuilder.build(),
        hallucinatedCitations: hallucinatedBuilder.build(),
      })
    );
  });

  var redPrecision = tp + fp > 0 ? tp / (tp + fp) : null;
  var redRecall = tp + fn > 0 ? tp / (tp + fn) : null;
  var accuracy = EVAL_CASES.length > 0 ? passedCases / EVAL_CASES.length : 0;

  try {
    LeaseEvalRun.make({
      runAt: DateTime.now(),
      accuracy: accuracy,
      totalCases: EVAL_CASES.length,
      passedCases: passedCases,
      hallucinatedCitationCount: hallucinatedCount,
      redPrecision: redPrecision,
      redRecall: redRecall,
      passedGate: accuracy >= 0.9 && hallucinatedCount === 0,
    }).create();
  } catch (e) {
    Logger.for('LeaseEvalRunner').warn('Failed to persist LeaseEvalRun history row: {}', e.message);
  }

  return LeaseEvalRunner.Summary.make({
    totalCases: EVAL_CASES.length,
    passedCases: passedCases,
    accuracy: accuracy,
    hallucinatedCitationCount: hallucinatedCount,
    redPrecision: redPrecision,
    redRecall: redRecall,
    caseResultsJson: JSON.stringify(
      results.map(function (r) {
        return {
          caseId: r.caseId,
          expectedLabel: r.expectedLabel,
          actualLabel: r.actualLabel,
          passed: r.passed,
          expectedRuleIds: toJsArray(r.expectedRuleIds),
          actualRuleIds: toJsArray(r.actualRuleIds),
          hallucinatedCitations: toJsArray(r.hallucinatedCitations),
        };
      })
    ),
  });
}
