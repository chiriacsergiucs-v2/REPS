// Metro bundles an imported clip; TypeScript needs its type.
declare module '*.mp4' {
  const source: number;
  export default source;
}
