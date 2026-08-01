# ADR 0001: Organize Frontend by Business Domain

Status: Accepted
Date: 2026-08-01

## Context

Organizing the frontend primarily by technical type, such as global
`components`, `hooks`, and `services` directories, spreads related feature code
across the repository.

The frontend should make business domains easy to locate, understand, modify,
and test without requiring broad repository exploration.

## Decision

Organize `frontend/src` into application composition, business domains, shared
code, and global resources.

```text
src/
├── app/
│   ├── providers/
│   ├── routes/
│   └── App.tsx
├── domains/
│   └── <domain>/
│       ├── components/
│       ├── hooks/
│       ├── services/
│       ├── types/
│       ├── utils/
│       └── index.ts
├── shared/
│   ├── components/
│   ├── hooks/
│   ├── services/
│   ├── types/
│   └── utils/
├── assets/
├── styles/
└── main.tsx
```
