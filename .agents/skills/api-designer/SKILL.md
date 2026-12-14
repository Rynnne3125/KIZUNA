---
name: api-designer
description: Design and review Spring Boot REST endpoints in KIZUNA following /api/v1 conventions, DTO validation, RBAC, and OpenAPI documentation.
---

# KIZUNA API Designer Skill

## Conventions
1. **Routing:** Prefix all endpoints with `/api/v1/{domain}` (`auth`, `user`, `admin`, `curriculum`, `ai`, `placement`, `system`, `health`).
2. **Envelope:** Wrap standard JSON responses in `ApiResponse<T>` (`success`, `message`, `data`, `timestamp`). Document exceptions explicitly if a legacy endpoint returns a flat DTO (such as `/api/v1/placement/assessment`).
3. **Validation:** Annotate request DTOs with `jakarta.validation.constraints.*` and use `@Valid` on `@RequestBody` parameters. Return structured `400 Bad Request` via `GlobalExceptionHandler`.
4. **Authorization:** Explicitly declare the route rule in `SecurityConfig.java` and verify both positive (`200`/`201`) and negative (`401`/`403`) cases in integration tests.
5. **Documentation Sync:** Update `docs/04_SYSTEM_ARCHITECTURE_AND_API_SPECS.md` and `docs/api/openapi.yaml` (or SpringDoc annotations) in the same PR.
