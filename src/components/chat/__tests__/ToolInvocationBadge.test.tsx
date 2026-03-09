import { test, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ToolInvocationBadge } from "../ToolInvocationBadge";
import type { ToolInvocation } from "ai";

afterEach(() => {
  cleanup();
});

function makeInvocation(overrides: Partial<ToolInvocation> & { args?: Record<string, unknown> }): ToolInvocation {
  return {
    toolCallId: "test-id",
    toolName: "str_replace_editor",
    args: {},
    state: "result",
    result: "Success",
    ...overrides,
  } as ToolInvocation;
}

test("shows 'Creating {file}' for str_replace_editor create command", () => {
  render(
    <ToolInvocationBadge
      toolInvocation={makeInvocation({ args: { command: "create", path: "src/components/Card.jsx" } })}
    />
  );
  expect(screen.getByText("Creating Card.jsx")).toBeDefined();
});

test("shows 'Editing {file}' for str_replace_editor str_replace command", () => {
  render(
    <ToolInvocationBadge
      toolInvocation={makeInvocation({ args: { command: "str_replace", path: "src/App.jsx" } })}
    />
  );
  expect(screen.getByText("Editing App.jsx")).toBeDefined();
});

test("shows 'Editing {file}' for str_replace_editor insert command", () => {
  render(
    <ToolInvocationBadge
      toolInvocation={makeInvocation({ args: { command: "insert", path: "src/App.jsx" } })}
    />
  );
  expect(screen.getByText("Editing App.jsx")).toBeDefined();
});

test("shows 'Viewing {file}' for str_replace_editor view command", () => {
  render(
    <ToolInvocationBadge
      toolInvocation={makeInvocation({ args: { command: "view", path: "src/index.tsx" } })}
    />
  );
  expect(screen.getByText("Viewing index.tsx")).toBeDefined();
});

test("shows 'Undoing edit in {file}' for str_replace_editor undo_edit command", () => {
  render(
    <ToolInvocationBadge
      toolInvocation={makeInvocation({ args: { command: "undo_edit", path: "src/Button.tsx" } })}
    />
  );
  expect(screen.getByText("Undoing edit in Button.tsx")).toBeDefined();
});

test("shows 'Deleting {file}' for file_manager delete command", () => {
  render(
    <ToolInvocationBadge
      toolInvocation={makeInvocation({ toolName: "file_manager", args: { command: "delete", path: "src/Old.tsx" } })}
    />
  );
  expect(screen.getByText("Deleting Old.tsx")).toBeDefined();
});

test("shows 'Renaming {file}' for file_manager rename command", () => {
  render(
    <ToolInvocationBadge
      toolInvocation={makeInvocation({ toolName: "file_manager", args: { command: "rename", path: "src/Old.tsx", new_path: "src/New.tsx" } })}
    />
  );
  expect(screen.getByText("Renaming Old.tsx")).toBeDefined();
});

test("falls back to raw tool name for unknown tool", () => {
  render(
    <ToolInvocationBadge
      toolInvocation={makeInvocation({ toolName: "unknown_tool", args: {} })}
    />
  );
  expect(screen.getByText("unknown_tool")).toBeDefined();
});

test("shows green dot when done", () => {
  const { container } = render(
    <ToolInvocationBadge
      toolInvocation={makeInvocation({ state: "result", result: "Success", args: { command: "create", path: "Card.jsx" } })}
    />
  );
  expect(container.querySelector(".bg-emerald-500")).toBeDefined();
});

test("shows spinner when in progress", () => {
  const { container } = render(
    <ToolInvocationBadge
      toolInvocation={makeInvocation({ state: "call", args: { command: "create", path: "Card.jsx" } } as any)}
    />
  );
  expect(container.querySelector(".animate-spin")).toBeDefined();
});
