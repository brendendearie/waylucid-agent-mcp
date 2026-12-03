# A five-minute demo

Use synthetic data and the mock planner. Start with `pnpm check`, then `pnpm playground`; open http://127.0.0.1:43123. The scenario deck across the top runs each step in one click: a card sets the role, loads the request, and runs it against the live desk.

## 1. Make permissions visible

Choose **S-01 Operator files the case**. Show the contact lookup, case creation, and linked task in the transcript, then point to the new records in the desk snapshot. In the catalog plate, eleven tools stand as blocks and four lie flat as dashed outlines: those four are not advertised to an operator.

Choose **S-02 Viewer is refused**. The plate flattens to seven low blocks, the write tools disappear from the list, and the same request is blocked before its first call. Direct calls to hidden tools also fail; the tests assert unchanged state on denial.

## 2. Show a failure that matters

Choose **S-04 A read stays read-only**. The request says "follow-up" and must still only list tasks. Then choose **S-03 Negation does not write**: the deliberately limited grammar refuses the negated instruction.

A permitted write can still be the wrong action. Explain authorization versus intent, without claiming arbitrary language understanding.

## 3. Inspect the contract

Open `cases.update` in the tool list as operator, then as supervisor: only supervisor can send `tags`. Show the protocol regression that submits this field as operator and checks rejection plus unchanged state. Explain that lower roles get a note count, not note bodies.

Resetting the fictional desk requires supervisor. The role selector is a simulator, not a login.

Choose **S-05 Resolve waits for approval**. The plan stops before its first call and lists both planned calls, with the one that needs confirmation marked. Choose "Approve and run": the case resolves and the transcript records the prompt that was approved. Open `tests/confirmation.test.ts` to show a forged, replayed, and re-targeted challenge each leaving the desk unchanged.

## 4. Show repeatable evidence

Run the golden set from the eval panel. Open the harness-safety tests for malformed/ambiguous plans and the boundary tests for forbidden calls. Run `pnpm figures` to show that the counts quoted in the README are compared with a fresh run. Show actual results and explain what each gate proves.

Close with limitations: local role simulation, one-shot planning, in-memory state, no rollback. Discuss the controls a customer integration would require next.

## Reading the interface

State is carried by form, not color: a solid bar is completed, a dashed and hatched box is blocked, a double rule is failed, and an inverted tag marks a tool that changes or closes a record. The scheme switcher changes the hue and nothing else.

## Design review questions

- Why enforce boundaries in both catalog design and server dispatch?
- What happens when step three fails after step two writes?
- Why is selecting the first search result unsafe?
- What would a live-model evaluation need beyond deterministic fixtures?
- Where should approval live when a tool is labeled destructive?
