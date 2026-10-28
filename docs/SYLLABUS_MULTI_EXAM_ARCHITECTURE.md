# Multi-Class & Multi-Exam Syllabus Architecture

> **Audience:** Developers, platform administrators, content editors, and institution staff
> **Version:** 2.4 — database-backed authoring and student progress separation

## Overview

School Connect supports syllabus content for multiple classes and exams. Published curriculum and student progress are deliberately stored separately:

- `syllabus_chapters` contains chapters and micro-topics published by teachers or administrators.
- `syllabus_master_catalog` is the shared catalog introduced for class/exam discovery.
- `student_syllabus_records` and `student_syllabus_progress` contain student-owned completion state.
- `exam_options` and `class_options` provide the dynamic choices used by authoring screens.

This separation prevents an author's `completed` flags from leaking into student progress and allows one published chapter to target several exams.

## Content shape

A chapter is scoped by:

- `standard_class` — for example, `Class 12`.
- `subject` — for example, `Physics`.
- `exams` — a JSON array such as `["JEE Main", "WBJEE"]`.
- `target_exam` — retained for compatibility with older rows and backfilled into `exams`.
- `topics` — JSON micro-topics with stable IDs, names, difficulty, and syllabus status.

Student completion is merged by topic ID and then by normalized topic name when republishing changes an ID. Published topic content remains authoritative, while the student's own completion state is preserved.

## Authoring flow

1. A teacher, institution administrator, or platform owner opens **Curriculum & Exams / Syllabus Studio**.
2. Class and exam choices come from the live catalogs rather than hardcoded lists.
3. The client updates optimistically and calls `/api/syllabus/chapters`.
4. The server authenticates the caller and verifies the authoring capability.
5. The server validates and normalizes the payload, then writes through the service-role database client.
6. If publishing fails, the client rolls back and displays the real error instead of reporting false success.

The route supports filtered reads, publish/upsert, and removal. Published topics never persist author-side `completed` values.

## Authorization

- Everyone may read published curriculum.
- Direct chapter writes are restricted to `teacher` and `institution_admin` profiles.
- The platform owner is identified by configured email and publishes through the authenticated server route.
- Student progress policies only permit access to the owning student's rows.

PostgreSQL combines permissive policies with `OR`. Therefore, legacy broad write policies must be dropped before staff-only policies are created; otherwise a broad policy silently bypasses the intended checks.

## Database deployment

The authoritative incremental migrations are:

- `supabase/migrations/046_syllabus_class_scoping_and_master_catalog.sql`
- `supabase/migrations/047_syllabus_authoring.sql`

For an existing deployment, apply pending migrations in order. Migration 047 adds the `exams` column, closes the exam-option schema drift, backfills old `target_exam` values, and reasserts chapter policies.

For a fresh project, run:

- `supabase/dashboard_setup.sql`

The public copies are generated from that canonical file:

- `public/dashboard_setup.sql`
- `public/setup_part*.sql`

Do not edit generated public setup files manually. After changing the canonical setup file, run:

```bash
npm run sync:setup-sql
npm run check:schema
```

## Verification

Before merging syllabus or schema changes, run:

```bash
npm run lint
npm test
npm run build
npm run check:schema
```

`check:schema` verifies frontend/schema compatibility, migration/setup coverage, generated setup synchronization, authentication DDL, and SQL applicability.

## Operational notes

- Use stable topic IDs whenever possible.
- Never store student completion in published chapter topics.
- Do not add a client payload column without adding it to both an incremental migration and the fresh-project setup.
- Do not introduce broad `FOR ALL ... USING (true)` policies for authoring tables.
- A deployment missing migration 047 should fail visibly; it must not fake a successful publish.

---

## Retired 2026-10-27 (migration 20261027173512)

`syllabus_master_catalog` aur `student_syllabus_progress` kabhi app code se read/write nahi hue — `syllabus_chapters` + `src/lib/syllabusHydration.ts` hi asli path hai. Dono tables (aur unke policies/indexes) hata diye gaye hain. Niche unka zikr historical context ke liye bacha hai; naye code me inhe mat use karna.
