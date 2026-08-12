import { createTheme, Switch, type MantineColorsTuple } from '@mantine/core'

const accent: MantineColorsTuple = [
  '#E3FCFC',
  '#C0F7F8',
  '#94F0F2',
  '#63E7EA',
  '#3BDFE3',
  '#12D3D8',
  '#00CED1',
  '#00A9AC',
  '#008688',
  '#006466',
]

export const theme = createTheme({
  fontFamily:
    'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  primaryColor: 'blue',
  defaultRadius: 'md',
  colors: { accent },
  components: {
    // Switch's root has no width of its own — inside a Stack (flex column,
    // default align-items: stretch) it silently expands to the Stack's full
    // width, so clicking the empty space next to the visually small track
    // toggles it. Constraining it to its own content width fixes every
    // Switch in the app at once; it's a no-op wherever a Switch already sits
    // in a row (Group) that never stretched it in the first place.
    Switch: Switch.extend({
      styles: { root: { width: 'fit-content' } },
    }),
  },
})
