// Test setup: import @testing-library/jest-dom matchers and isolate request caches between tests.
import "@testing-library/jest-dom";
import { afterEach } from "vitest";
import { clearAllRequestCaches } from "../lib/requestCache";

afterEach(() => {
  clearAllRequestCaches();
});
