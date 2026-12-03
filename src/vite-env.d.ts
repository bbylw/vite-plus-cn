/// <reference types="vite-plus/client" />

declare const __VITE_PLUS_VERSION__: string;
declare const __VITE_PLUS_MINOR__: string;

declare module '*.md?raw' {
  const content: string;
  export default content;
}

declare module '*.md' {
  const content: string;
  export default content;
}
