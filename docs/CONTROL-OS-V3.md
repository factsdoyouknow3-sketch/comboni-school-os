# Comboni School OS — Control OS V3

This upgrade replaces the old teacher/director “room hunting” experience with two role-first command surfaces while preserving the existing student/guardian product.

## Director: Command Center

The director lands on one control surface. The page is intentionally sparse: one AI command bar, six physical 3D action objects, a small metric rail, a “Needs attention” queue, and an import studio.

The six action objects map directly to the existing school graph:

- People → students, teachers, access codes
- Classes → sections, homerooms, assignments
- Results → assessment completion and publishing
- Attendance → daily register state
- Timetable → whole-school schedule
- Publish → news and gallery workflows

The visual system is neutral ivory + charcoal + gold + muted sage, with glass, inset highlights, bevels, soft material surfaces and restrained 3D shadows. It avoids a dashboard packed with cards and numbers.

## Teacher: Today Cockpit

The teacher lands on “Today”. The first screen answers four things immediately:

1. what lesson is happening/next,
2. what action is needed,
3. the homeroom pulse (class averages only),
4. what is newly unread.

Homeroom attendance appears only for teachers assigned to a homeroom. A teacher without a homeroom never sees that control.

## School access codes

Students and teachers can authenticate with school-issued `name + accessCode`.

Director/admin code generation is bulk-first:

- selecting Student codes issues/reuses codes for the active student population,
- selecting Teacher codes issues/reuses codes for the active teacher population,
- existing codes are preserved by default,
- explicit rotation is available through the access-code API.

Student codes are designed to remain permanent across academic-year rollover; the year marker is stored separately so changing grade/section does not require a new student identity.

## Results → homeroom privacy boundary

When a teacher publishes an assessment:

- each affected student receives the normal individual result notification,
- the homeroom teacher for that section receives a notification containing the assessment/subject and section average,
- individual student marks are not included in the homeroom notification.

The existing teacher section-results API remains responsible for the homeroom matrix and subject averages.

## Top 50

Students now have a fixed 3D Top 50 control. The ranking API aggregates published results from the active academic year, calculates each student's published-score percentage, sorts the live table, and returns 50 rows. The screen polls every few seconds so a newly published result appears quickly without a full reload.

## AI Import Studio

A director can upload a PDF/CSV/TXT file from the Command Center. The server stores the original file and asks the configured School AI agent to return:

```json
{
  "reply": "Concise explanation",
  "plan": {
    "summary": "What will change",
    "conflicts": [],
    "operations": []
  }
}
```

Supported plan operations are intentionally narrow:

- `student.upsert`
- `teacher.upsert`
- `assignment.upsert`
- `sectionTeacher.set`
- `timetable.replace`

The app supplies the AI with exact current-year reference IDs for sections, subjects, teachers and subject assignments. This lets the model interpret a human PDF while the server remains the source of truth.

### Apply rules

The server re-validates the plan. It refuses:

- ambiguous people,
- unknown sections/subjects/teachers,
- malformed timetable rows,
- unsupported operation types,
- plans with unresolved conflicts,
- oversized plans.

New students receive generated school access codes automatically. Existing academic history is not deleted when a student's current-year placement changes; the current-year enrollment is updated/upserted separately.

Every applied plan is written to the audit log.

## AI provider contract

Set these environment variables:

```env
SCHOOL_AI_URL="https://your-school-ai-gateway.example/api/control"
SCHOOL_AI_KEY="..."
SCHOOL_AI_MODEL="school-control"
```

The gateway receives:

```json
{
  "model": "school-control",
  "system": "...",
  "message": "...",
  "context": {
    "sections": [],
    "subjects": [],
    "teachers": [],
    "assignments": []
  },
  "file": {
    "name": "roster.pdf",
    "mime": "application/pdf",
    "base64": "...",
    "preview": "..."
  }
}
```

It must return at minimum `reply`. For structured imports it should also return `plan` using the schema above. The application never gives the AI direct database credentials.

## Deployment note

This source package contains the complete V3 application-side control layer, but the PDF understanding itself is provider-dependent. Without `SCHOOL_AI_URL`, uploaded PDFs are stored and staged; they are not silently parsed or modified. Configure a capable document AI gateway before production use of PDF-to-database automation.

The source was syntax-checked for all modified TypeScript/TSX files. A full Next.js build could not be run in the packaging environment because `node_modules` was not available and dependency installation timed out.
