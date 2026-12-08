import { ArrowRight } from "lucide-react";
import { ImageWithFallback } from "../../components/ImageWithFallback";
import { SavedNote } from "../../components/SavedNote";
import { useRemote } from "../../hooks/useRemote";
import { fetchSpaceNews } from "../../services/api";

/** Latest articles as cards. */
export function SpaceNews({ limit, onViewAll }: { limit: number; onViewAll?: () => void }) {
  const { data: articles, error, savedAt } = useRemote(() => fetchSpaceNews(limit), `news-${limit}`, 600000);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl text-[var(--space-text)] glow-text">Latest Space News</h2>
          <p className="text-sm text-[var(--space-text-dim)] mt-1">From the Spaceflight News API</p>
          <SavedNote at={savedAt} />
        </div>
        {onViewAll && (
          <button
            type="button"
            className="px-4 py-2 rounded-lg border border-[var(--space-border)] bg-[var(--space-card)] text-sm text-[var(--space-text)] hover:border-[var(--space-accent)] transition-all flex items-center gap-2"
            onClick={onViewAll}
          >
            View All <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {!articles && (
        <p className="text-[var(--space-text-dim)]" role="status">
          {error ? "News is unavailable" : "Loading news..."}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {articles?.map((article) => (
          <a
            key={article.id}
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="wireframe-border card-3d rounded-lg overflow-hidden block"
          >
            <div className="relative h-48 overflow-hidden">
              <ImageWithFallback src={article.image_url} alt="" className="w-full h-full object-cover" />
            </div>
            <div className="p-5">
              <h3 className="text-[var(--space-text)] mb-2">{article.title}</h3>
              <p className="text-sm text-[var(--space-text-dim)] mb-4 line-clamp-2">{article.summary}</p>
              <p className="text-xs text-[var(--space-accent)]">
                {article.news_site} · {new Date(article.published_at).toLocaleDateString()}
              </p>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
