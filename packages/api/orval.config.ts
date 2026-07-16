import { defineConfig } from 'orval'

export default defineConfig({
  innos: {
    input: {
      target: process.env.INNOS_API_SCHEMA_URL ?? 'http://localhost:8000/api/schema/',
    },
    output: {
      mode: 'tags-split',
      target: './generated/endpoints',
      schemas: './generated/models',
      client: 'react-query',
      httpClient: 'fetch',
      baseUrl: '',
      override: {
        mutator: {
          path: './src/http-client.ts',
          name: 'httpClient',
        },
        query: {
          useQuery: true,
          useInfinite: false,
        },
      },
      clean: true,
      formatter: 'prettier',
    },
  },
})
