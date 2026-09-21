/// <reference types="vite/client" />

// Vite поддерживает импорты CSS с `?inline` (резолвится в сырой текст CSS вместо
// side-effect-инъекции стилей), но не поставляет для этого декларацию типов —
// mount.tsx использует это, чтобы получить CSS Mantine строкой и
// вручную внедрить её в Shadow DOM, поскольку обычный side-effect `import
// '...css'` вставил бы <link>/<style> в настоящий document head,
// полностью обходя shadow-границу, ради соблюдения которой всё это приложение и существует.
declare module '*?inline' {
  const content: string
  export default content
}
