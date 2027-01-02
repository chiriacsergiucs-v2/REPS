// Metro bundles an imported image; TypeScript needs its type.
declare module '*.jpg' {
  const source: number;
  export default source;
}
declare module '*.png' {
  const source: number;
  export default source;
}
