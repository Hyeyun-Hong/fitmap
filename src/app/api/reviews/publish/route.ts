import { getProduct } from "@/lib/data";
import { checkEditor, editorError } from "@/lib/editorAuth";
import { toReviewSummary } from "@/lib/prompts";

// 편집자가 확인한 리뷰 요약을 data/review-summaries.json에 반영하는 PR을 연다.
// main에 직접 쓰지 않는다(CLAUDE.md Git 규칙). 팀원이 PR을 병합하면 Vercel이 다시 배포해 모두에게 보인다.
const FILE = "data/review-summaries.json";
const BRANCH = "reviews-editor";

async function gh(path: string, init: RequestInit = {}) {
  const repo = process.env.GITHUB_REPO ?? "Hyeyun-Hong/fitmap";
  return fetch(`https://api.github.com/repos/${repo}${path}`, {
    ...init,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      "x-github-api-version": "2022-11-28",
      "content-type": "application/json",
    },
    cache: "no-store",
  });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { password?: unknown; review?: { productId?: unknown } };
  const auth = checkEditor(body.password);
  if (auth !== "ok") return editorError(auth);
  if (!process.env.GITHUB_TOKEN) {
    return Response.json({ error: "공개 반영용 GITHUB_TOKEN이 설정되지 않았어요. 'JSON 복사'로 팀원에게 전달해 주세요." }, { status: 503 });
  }
  const productId = typeof body.review?.productId === "string" ? body.review.productId : "";
  const product = getProduct(productId);
  if (!product) return Response.json({ error: "상품을 찾지 못했어요." }, { status: 400 });
  const src = body.review as Record<string, unknown>;
  const collectedAt = typeof (src.source as { collectedAt?: unknown })?.collectedAt === "string" ? (src.source as { collectedAt: string }).collectedAt : null;
  const review = toReviewSummary(src, productId, collectedAt ?? new Date().toISOString().slice(0, 10));
  review.source = { description: String((src.source as { description?: unknown })?.description ?? review.source.description).slice(0, 120), collectedAt: review.source.collectedAt };

  try {
    // 열린 PR이 없으면 편집 브랜치를 main 최신으로 맞춘 뒤 쓴다(지난 PR과의 충돌 방지)
    const owner = (process.env.GITHUB_REPO ?? "Hyeyun-Hong/fitmap").split("/")[0];
    const prs = (await (await gh(`/pulls?state=open&head=${owner}:${BRANCH}`)).json()) as { html_url: string }[];
    const openPr = Array.isArray(prs) ? prs[0] : undefined;
    if (!openPr) {
      const main = (await (await gh("/git/ref/heads/main")).json()) as { object?: { sha: string } };
      if (!main.object) throw new Error("main");
      const ref = await gh(`/git/ref/heads/${BRANCH}`);
      const r = ref.ok
        ? await gh(`/git/refs/heads/${BRANCH}`, { method: "PATCH", body: JSON.stringify({ sha: main.object.sha, force: true }) })
        : await gh("/git/refs", { method: "POST", body: JSON.stringify({ ref: `refs/heads/${BRANCH}`, sha: main.object.sha }) });
      if (!r.ok) throw new Error("branch");
    }

    const file = (await (await gh(`/contents/${FILE}?ref=${BRANCH}`)).json()) as { content?: string; sha?: string };
    if (!file.content || !file.sha) throw new Error("file");
    const list = JSON.parse(Buffer.from(file.content, "base64").toString("utf8")) as { productId: string }[];
    const i = list.findIndex((x) => x.productId === productId);
    if (i >= 0) list[i] = review;
    else list.push(review);

    const put = await gh(`/contents/${FILE}`, {
      method: "PUT",
      body: JSON.stringify({
        message: `리뷰 요약 갱신: ${product.brandName} ${product.name} (${productId})`,
        content: Buffer.from(JSON.stringify(list, null, 1) + "\n", "utf8").toString("base64"),
        sha: file.sha,
        branch: BRANCH,
      }),
    });
    if (!put.ok) throw new Error("put");

    let url = openPr?.html_url;
    if (!url) {
      const pr = await gh("/pulls", {
        method: "POST",
        body: JSON.stringify({
          title: "편집자 리뷰 요약 반영",
          head: BRANCH,
          base: "main",
          body: "/editor에서 편집자가 확인한 리뷰 요약입니다. Vercel 미리보기에서 상품 상세의 '리뷰 요약'을 확인한 뒤 병합해 주세요.",
        }),
      });
      url = ((await pr.json()) as { html_url?: string }).html_url;
    }
    return Response.json({ ok: true, prUrl: url ?? null });
  } catch {
    return Response.json({ error: "GitHub 반영에 실패했어요. 토큰 권한(Contents·Pull requests 쓰기)을 확인해 주세요." }, { status: 502 });
  }
}
