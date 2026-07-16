import { createTheme, type MantineColorsTuple } from '@mantine/core'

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
})
