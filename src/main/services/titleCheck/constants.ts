export const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
export const DEFAULT_TIMEOUT_MS = 5500;
export const CACHE_TTL_MS = 10 * 60 * 1000;
export const MAX_CACHE_ENTRIES = 200;
export const BATCH_CONCURRENCY = 2;
export const SIMILARITY_WARNING_THRESHOLD = 75;

export const ZONGHENG_SEARCH_URL =
  'https://search.zongheng.com/search/book?keyword={query}&pageNo=1&pageNum=8';
export const BAIKE_LEMMA_URL =
  'https://baike.baidu.com/api/openapi/BaikeLemmaCardApi?scope=103&format=json&appid=379020&bk_key={query}&bk_length=120';
export const BAIDU_SUGREC_URL = 'https://www.baidu.com/sugrec?prod=pc&wd={query}';

export const BAIKE_WORK_PATTERN =
  /小说|连载|创作|作品|起点|晋江|番茄|纵横|七猫|飞卢|漫画|动漫|剧|作者|网文|文学|出版|玄幻|都市|言情|悬疑|科幻|历史|仙侠|奇幻/;
export const WEB_ENTITY_SUFFIX_PATTERN =
  /^(百度百科|百科|动漫|动画|电视剧|网剧|演员表|漫画|有声书|广播剧|作者|主角|女主|男主|大结局|结局|书评|豆瓣|起点|晋江|番茄|七猫|纵横|人物关系|境界划分|第\d+章)/;
