import { configureHttpClient } from '@innos/api'

// Зашивается на этапе сборки через build-аргумент VITE_API_BASE_URL из Dockerfile.frontend
// для реального деплоя — этот embed-скрипт запускается на произвольных сторонних
// хост-страницах, поэтому (в отличие от apps/admin) он НИКОГДА не может считать, что "тот же хостнейм,
// что у страницы, на которой он выполняется" хоть что-то говорит о том, где живёт бэкенд.
// Фолбэк `${hostname}:8000` имеет смысл только для локальной разработки, где этот
// скрипт и Django-бэкенд действительно работают на одной машине.
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? `${window.location.protocol}//${window.location.hostname}:8000`

configureHttpClient({ baseUrl: API_BASE_URL })
