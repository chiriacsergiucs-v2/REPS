// Metro bundles an imported clip or picture; TypeScript needs its type.
declare module '*.mp4' {
  const source: number;
  export default source;
}
declare module '*.png' {
  const source: number;
  export default source;
}
