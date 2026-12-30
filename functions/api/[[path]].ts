/**
 * Pages `*.pages.dev` 上で /api/* を Worker `kakeibo-api` に転送（無料・同一オリジン）。
 * ダッシュボードで Service binding: KAKEIBO_API → kakeibo-api
 */
interface Env {
  KAKEIBO_API: Fetcher;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  if (!context.env.KAKEIBO_API) {
    return new Response(
      JSON.stringify({
        error: 'Service binding KAKEIBO_API is not configured on this Pages project.',
      }),
      { status: 503, headers: { 'content-type': 'application/json' } },
    );
  }
  return context.env.KAKEIBO_API.fetch(context.request);
};