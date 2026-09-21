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
    // У root у Switch нет собственной ширины — внутри Stack (flex column,
    // align-items: stretch по умолчанию) он молча растягивается на всю ширину
    // Stack, поэтому клик по пустому месту рядом с визуально маленьким
    // треком тоже переключает его. Ограничение шириной собственного контента
    // чинит все Switch в приложении разом; это no-op там, где Switch уже
    // сидит в строке (Group), которая изначально его не растягивала.
    Switch: Switch.extend({
      styles: { root: { width: 'fit-content' } },
    }),
  },
})
