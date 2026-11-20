import "@testing-library/jest-dom";
import { configure } from "@testing-library/react";
import { setupServer } from "msw/node";
import { handlers } from "@/test/handlers";
import "@/i18n";

// A loaded CI runner can push a render past the 1s default.
configure({ asyncUtilTimeout: 3_000 });

export const server = setupServer(...handlers);

// "error" rather than "warn": a request nothing handles is a test lying about what the API does.
beforeAll(() => {
	server.listen({ onUnhandledRequest: "error" });
});

afterEach(() => {
	server.resetHandlers();
	// Any test that renders the shell remembers the bot's look, which would answer the next test before its request did.
	localStorage.removeItem("testify:botLook");
});

afterAll(() => {
	server.close();
});

// jsdom has no `matchMedia`, and the motion hooks read it.
window.matchMedia = jest.fn().mockImplementation((query: string) => ({
	matches: false,
	media: query,
	onchange: null,
	addEventListener: jest.fn(),
	removeEventListener: jest.fn(),
	dispatchEvent: jest.fn(),
}));

// jsdom lays nothing out, so these are stubbed; every browser the build targets has both.
globalThis.ResizeObserver = class {
	observe = jest.fn();
	unobserve = jest.fn();
	disconnect = jest.fn();
};

// `whileInView` in framer-motion reads this; jsdom has no viewport to intersect with.
globalThis.IntersectionObserver = class {
	observe = jest.fn();
	unobserve = jest.fn();
	disconnect = jest.fn();
	takeRecords = jest.fn(() => []);
	root = null;
	rootMargin = "";
	thresholds = [];
};

Element.prototype.scrollIntoView = jest.fn();
Element.prototype.setPointerCapture = jest.fn();
Element.prototype.releasePointerCapture = jest.fn();
Element.prototype.hasPointerCapture = jest.fn().mockReturnValue(false);

// jsdom returns "" for `getComputedStyle(el).transform` instead of the spec's "none", which crashes vaul's `getTranslate`.
const originalGetComputedStyle = window.getComputedStyle.bind(window);
window.getComputedStyle = (element, pseudoElt) => {
	const style = originalGetComputedStyle(element, pseudoElt);
	if (style.transform === "") {
		Object.defineProperty(style, "transform", { value: "none", configurable: true });
	}
	return style;
};

// Node's fetch demands an absolute URL where a browser resolves against the document, so the harness supplies the origin.
const nodeFetch = globalThis.fetch;
globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) =>
	nodeFetch(typeof input === "string" && input.startsWith("/") ? new URL(input, window.location.origin) : input, init);
