// В качестве fallback используются протокол/hostname самой текущей страницы
// (а не захардкоженный 'localhost'), чтобы фронтенд оставался same-site сам с
// собой независимо от того, как был открыт dev-сервер — localhost, 127.0.0.1
// или LAN IP. Захардкоженный fallback 'localhost' ломал refresh-token cookie
// (SameSite=Lax): браузеры считают localhost и 127.0.0.1 разными сайтами,
// несмотря на то что оба loopback, поэтому cookie, установленная при логине с
// origin localhost, никогда не отправлялась обратно при refresh-запросе с
// origin 127.0.0.1 — каждая перезагрузка страницы разлогинивала пользователя.
// Та же категория бага, что и незаданный VITE_API_BASE_URL на реальном
// деплое; это просто покрывает ещё и случай "забыли задать локально".
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? `${window.location.protocol}//${window.location.hostname}:8000`
