// JSON 데이터 읽기. 화면에서는 data/*.json을 직접 import하지 말고 이 파일의 함수만 쓴다.
import productsJson from "../../data/products.json";
import brandsJson from "../../data/brands.json";
import reviewsJson from "../../data/review-summaries.json";
import overlayPhotosJson from "../../data/overlay-photos.json";
import type { Brand, Category, GenderFilter, OverlayPhoto, Product, ReviewSummary, SubCategory } from "../types/fitmap";

export const products = productsJson as Product[];
export const brands = brandsJson as Brand[];
const reviews = reviewsJson as ReviewSummary[];

export const getProduct = (id: string) => products.find((p) => p.id === id);
export const getBrand = (id: string) => brands.find((b) => b.id === id);
const overlayPhotos = overlayPhotosJson as OverlayPhoto[];
/** 트레이싱지에 깔 상품 평면 사진. 없으면 도식 그림을 쓴다 */
export const getOverlayPhoto = (productId: string) => overlayPhotos.find((o) => o.productId === productId) ?? null;
/** 기준 옷이 FIT MAP 상품에서 불러온 옷이면 그 상품(예전에 저장한 기준 옷은 이름·브랜드로 찾는다) */
export const sourceProductOf = (ref: { sourceProductId?: string; name: string; brandName?: string }) =>
  (ref.sourceProductId ? getProduct(ref.sourceProductId) : undefined) ??
  products.find((p) => p.name === ref.name && (!ref.brandName || p.brandName === ref.brandName));
export const getReview = (productId: string) => reviews.find((r) => r.productId === productId) ?? null;

export const brandsByCategory = (category: Category) => brands.filter((b) => b.categories.includes(category));

export const productsByBrand = (brandId: string, category?: Category) =>
  products.filter((p) => p.brandId === brandId && (!category || p.category === category));

export const CATEGORY_LABEL: Record<Category, string> = { top: "상의", bottom: "하의" };

/** 목록 성별 필터 이름(무신사처럼 전체가 기본) */
export const GENDER_FILTER_LABEL: Record<GenderFilter, string> = { all: "전체", men: "남성", women: "여성" };

/** 성별 필터에 맞는 상품인가. 전체면 모두 */
export const matchesGender = (p: Product, filter: GenderFilter) => filter === "all" || p.gender === filter;

export const SUB_LABEL: Record<SubCategory, string> = {
  tshirt: "티셔츠",
  shirt: "셔츠",
  knit: "니트",
  sweat: "스웨트·플리스",
  outer: "아우터",
  denim: "데님",
  slacks: "슬랙스",
  cotton: "코튼",
  jogger: "조거",
  etc: "기타",
};

/** 화면에 보여주고 정렬에 쓰는 가격: 할인가가 있으면 할인가, 없으면 정가. 둘 다 없으면 null */
export const displayPrice = (p: Product) => p.price.sale ?? p.price.regular ?? null;

/** 사이즈별 실측이 있어 기준 옷으로 불러올 수 있는 상품인지 */
export const hasMeasurements = (p: Product) => p.sizes.length > 0;

/** 검색어 정리: 소문자로 바꾸고 공백을 없앤다 */
export const normalizeQuery = (q: string) => q.trim().toLowerCase().replace(/\s+/g, "");

/** 상품 검색(브랜드명·상품명·세부 카테고리·상의/하의). query는 normalizeQuery를 거친 값 */
export const matchesQuery = (p: Product, query: string) =>
  [p.brandName, p.name, SUB_LABEL[p.subCategory], CATEGORY_LABEL[p.category]].join("").toLowerCase().replace(/\s+/g, "").includes(query);

export const won = (n: number | null) => (n === null ? "-" : `${n.toLocaleString("ko-KR")}원`);

/** 카테고리 메뉴 주소(/category/[slug])와 상품 필터 */
export const CATEGORY_SLUGS: Record<string, { label: string; match: (p: Product) => boolean; group: Category | "outer" }> = {
  top: { label: "상의 전체", match: (p) => p.category === "top" && p.subCategory !== "outer", group: "top" },
  tshirt: { label: "티셔츠", match: (p) => p.subCategory === "tshirt", group: "top" },
  shirt: { label: "셔츠", match: (p) => p.subCategory === "shirt", group: "top" },
  knit: { label: "니트", match: (p) => p.subCategory === "knit", group: "top" },
  sweat: { label: "스웨트·플리스", match: (p) => p.subCategory === "sweat", group: "top" },
  bottom: { label: "하의 전체", match: (p) => p.category === "bottom", group: "bottom" },
  denim: { label: "데님", match: (p) => p.subCategory === "denim", group: "bottom" },
  slacks: { label: "슬랙스", match: (p) => p.subCategory === "slacks", group: "bottom" },
  cotton: { label: "코튼", match: (p) => p.subCategory === "cotton", group: "bottom" },
  jogger: { label: "조거", match: (p) => p.subCategory === "jogger", group: "bottom" },
  outer: { label: "아우터 전체", match: (p) => p.subCategory === "outer", group: "outer" },
};
