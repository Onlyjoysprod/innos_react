/// <reference types="vite/client" />

// Vite supports `?inline` CSS imports (resolves to the raw CSS text instead
// of a side-effect stylesheet injection) but doesn't ship a type declaration
// for it — mount.tsx uses this to get Mantine's CSS as a string it can
// inject into the Shadow DOM by hand, since a normal side-effect `import
// '...css'` would insert a <link>/<style> into the real document head,
// completely bypassing the shadow boundary this whole app exists to enforce.
declare module '*?inline' {
  const content: string
  export default content
}
