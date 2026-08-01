# ADR 0003: Separate Frontend Presentation From Behavior

Status: Accepted
Date: 2026-08-01

## Context

Frontend components become difficult to understand and test when rendering,
state management, side effects, data access, and domain logic are implemented
in the same file.

A consistent separation is required without introducing abstractions for
trivial view behavior.

## Decision

Separate frontend responsibilities into presentation components, React hooks,
pure utilities, and services.

### Components

Component files are primarily responsible for:

- rendering UI;
- composing child components;
- binding props and event handlers;
- simple conditional rendering;
- delegating behavior to hooks and pure functions.

Components must not directly contain:

- API calls;
- complex state orchestration;
- non-trivial effects;
- reusable domain calculations;
- data transformation unrelated to rendering.

Small view-specific expressions and handlers may remain in the component when
extracting them would add unnecessary indirection.

### Hooks

Use hooks for behavior that depends on React, including:

- local or shared React state;
- effects and lifecycle behavior;
- derived reactive state;
- integration with TanStack Query, React Router, forms, or other React APIs;
- coordination between UI events and domain operations.

Hooks should expose the smallest interface needed by the component.

Do not place framework-independent logic in hooks only to remove it from a
component.

### Utilities

Use `utils` for small, pure, framework-independent functions such as:

- calculations;
- formatting;
- parsing;
- mapping and normalization;
- deterministic validation helpers.

Utilities must not:

- use React APIs;
- perform network or persistence operations;
- depend on mutable global state;
- become a generic destination for unrelated logic.

Domain-specific utilities belong inside their domain. Only domain-independent
utilities belong in `shared/utils`.

### Services

Use services for:

- API communication;
- external integrations;
- persistence adapters;
- framework-independent domain operations that coordinate external resources.

Components must not call Axios or external infrastructure directly.

## Example

```tsx
export function OrderSummary() {
  const { order, isLoading, submit } = useOrderSummary();

  if (isLoading) {
    return <OrderSummarySkeleton />;
  }

  return (
    <OrderSummaryView
      order={order}
      formattedTotal={formatCurrency(order.total)}
      onSubmit={submit}
    />
  );
}
```
