// jsdom 25, installed under another name so the server can use it next to the jsdom the tests
// use. Newer jsdom needs an ES-only package that Vercel's functions can't load. Only an empty
// window for DOMPurify is needed.
declare module "jsdom-legacy" {
  export class JSDOM {
    constructor(html?: string);
    readonly window: Window & typeof globalThis;
  }
}
