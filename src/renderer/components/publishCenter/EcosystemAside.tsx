import { ExternalLink } from 'lucide-react';
import type { ReactElement } from 'react';

export function EcosystemAside(): ReactElement {
  return (
    <aside className="lg:col-span-5 p-5 rounded-2xl bg-surface border border-border space-y-4 text-xs">
      <div className="space-y-1.5">
        <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
          <ExternalLink className="w-4 h-4 text-cyber" />
          网文平台官方发布接口现状 &amp; 开源生态指南
        </h3>
        <p className="text-slate-400 leading-relaxed">
          番茄小说、起点（阅文）、七猫、飞卢等商业网文平台<strong className="text-slate-200">官方均未向个人作家开放公开的自动发文 REST API</strong>（仅提供官方作家专区网页端与作家助手 App）。
        </p>
      </div>

      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
        <div className="font-semibold text-emerald-300">推荐方案 1：内嵌官方作家后台（零封号风险）</div>
        <p className="text-slate-300 leading-relaxed">
          切到「创作者官站登录发布台」，一次扫码/手机号登录番茄、起点、七猫官方后台并持久化保存会话，配合左侧一键清洗复制与连载排期标记，安全稳定不触发任何反爬风控。
        </p>
      </div>

      <div className="p-3 rounded-xl bg-cyber/10 border border-cyber/30 space-y-1">
        <div className="font-semibold text-cyber">推荐方案 2：开放标准 API 一键直发</div>
        <p className="text-slate-300 leading-relaxed">
          如果你搭建了个人开源小说站（WordPress / Novel-Plus / GitBook / VitePress），或自部署了本地 HTTP 发布桥接服务，填入左侧 Webhook / WordPress / GitHub 配置即可实现真正的「单章/批量一键发布与定时排期」。
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="font-semibold text-slate-200">Webhook 标准 JSON 推送契约</div>
        <pre className="p-3 rounded-xl bg-canvas border border-border text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
{`POST <your-webhook-url>
{
  "event": "chapter.publish",
  "book": { "title": "书名", "styles": [...] },
  "chapter": {
    "chapterNo": 1,
    "volumeName": "第一卷",
    "title": "第1章：...",
    "content": "清洗后的纯正文...",
    "contentHtml": "<p>...</p>",
    "wordCount": 4020,
    "authorNote": "作家的话",
    "scheduledAt": "2026-12-16 08:00",
    "publishMode": "publish | draft | schedule"
  }
}`}
        </pre>
      </div>
    </aside>
  );
}
