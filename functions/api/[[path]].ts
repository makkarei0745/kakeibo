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
        error: {
          code: 'SERVICE_BINDING_MISSING',
          message:
            'Pages に Service binding（KAKEIBO_API → kakeibo-api）がありません。Settings → Bindings を確認し再デプロイしてください。',
        },
      }),
      { status: 503, headers: { 'content-type': 'application/json' } },
    );
  }
  return context.env.KAKEIBO_API.fetch(context.request);
};