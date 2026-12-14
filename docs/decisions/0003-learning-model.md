# 0003. Learning model: ordered modules, gated unlocking, FSRS

Status: accepted (2026-12-14)

## Decision

- The course is an ordered list of modules in `course/course.json`, in teaching order rather than
  rules order: basics and terms → traffic control → signs by group → markings → road users →
  manoeuvres and speed → intersections and special situations → vehicle and first aid.
- A module is **unlocked** when every module in its `requires` (default: the previous module) is
  completed; the first module is always unlocked. Unlock state is derived, never stored.
- A module is **completed** when all its lessons are completed and its module test is passed with at
  least 80 % correct, or when the learner tests out by passing the module test with at least 90 %
  before finishing the lessons. A module without lessons yet counts as completed for unlocking.
- Lessons are step sequences (thesis, example, mnemonic, check question). A lesson is completed
  when every step was reached and every check was eventually answered correctly; wrongly answered
  checks are repeated at the end of the lesson.
- Spaced repetition uses FSRS via `ts-fsrs` (desired retention 0.9, fuzz on). Reviewable items are
  flashcards (`card:<id>`), questions (`q:<id>`) and catalog entries drilled by trainers
  (`sign:2.1`, `mark:1.1`, `light:<slug>`, `reg:<slug>`); every catalog entry is also a flashcard,
  so a missed trainer answer comes back in the daily review. Items enter the schedule when first
  seen in a lesson or trainer; new items are capped per day (`settings.newCardsPerDay`).
  Flashcards are self-rated with two buttons, «Не знаю» → Again and «Знаю» → Good (the design's
  choice: beginners cannot tell Hard from Good reliably, and two big buttons fit one thumb); the
  scheduler keeps all four FSRS grades. Questions and trainer answers map wrong → Again,
  correct → Good.
- Mistakes queue: a wrongly answered question enters it; it leaves after 2 consecutive correct
  answers in the mistakes mode.
- Exam simulation follows the service-centre format: 20 random exam-eligible questions (`exam:
true`, never `order` questions by default) drawn across completed modules (or the whole course
  on request), 20 minutes, failed at 3 mistakes or on timeout.

## Why

Beginners need a guided path where each step builds on the previous one; gating with a test-out
keeps experienced learners from being bored. FSRS needs fewer reviews than SM-2 for the same
retention and has a maintained TypeScript implementation.
